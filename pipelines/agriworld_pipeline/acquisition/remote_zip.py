"""Read individual members of a remote ZIP archive using HTTP Range requests.

Used to fetch small code lists (e.g. French item and area labels) from large bulk
archives without downloading the full observation files.
"""

from __future__ import annotations

import io
import zipfile

import requests

from ..http import make_session


class HTTPRangeFile(io.RawIOBase):
    """Minimal seekable, read-only file object backed by HTTP Range requests."""

    def __init__(self, url: str, session: requests.Session | None = None, block: int = 1 << 16) -> None:
        self.url = url
        self.session = session or make_session()
        head = self.session.head(url, timeout=60, allow_redirects=True)
        head.raise_for_status()
        if head.headers.get("Accept-Ranges", "").lower() != "bytes":
            raise IOError(f"Server does not support byte ranges for {url}")
        self.size = int(head.headers["Content-Length"])
        self.pos = 0
        self.block = block
        self._cache: dict[int, bytes] = {}
        self.bytes_fetched = 0

    def readable(self) -> bool:
        return True

    def seekable(self) -> bool:
        return True

    def tell(self) -> int:
        return self.pos

    def seek(self, offset: int, whence: int = io.SEEK_SET) -> int:
        base = {io.SEEK_SET: 0, io.SEEK_CUR: self.pos, io.SEEK_END: self.size}[whence]
        self.pos = max(0, min(self.size, base + offset))
        return self.pos

    def _block(self, index: int) -> bytes:
        if index not in self._cache:
            start = index * self.block
            end = min(self.size, start + self.block) - 1
            resp = self.session.get(self.url, headers={"Range": f"bytes={start}-{end}"}, timeout=120)
            if resp.status_code != 206:
                raise IOError(f"Expected 206 Partial Content, got {resp.status_code}")
            self._cache[index] = resp.content
            self.bytes_fetched += len(resp.content)
        return self._cache[index]

    def read(self, n: int = -1) -> bytes:
        if n is None or n < 0:
            n = self.size - self.pos
        out = bytearray()
        while n > 0 and self.pos < self.size:
            idx, off = divmod(self.pos, self.block)
            chunk = self._block(idx)[off : off + n]
            out += chunk
            self.pos += len(chunk)
            n -= len(chunk)
        return bytes(out)

    def readinto(self, b) -> int:  # type: ignore[override]
        data = self.read(len(b))
        b[: len(data)] = data
        return len(data)


def read_remote_members(url: str, suffixes: tuple[str, ...], session: requests.Session | None = None) -> dict[str, bytes]:
    """Return {member_name: bytes} for members whose names end with any of `suffixes`."""
    fh = HTTPRangeFile(url, session)
    out: dict[str, bytes] = {}
    with zipfile.ZipFile(fh) as zf:
        for info in zf.infolist():
            if info.filename.endswith(suffixes) and info.file_size < 50 * 1024**2:
                out[info.filename] = zf.read(info)
    return out
