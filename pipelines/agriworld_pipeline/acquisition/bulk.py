"""Official FAOSTAT bulk downloads: conditional, resumable, checksummed, safely extracted."""

from __future__ import annotations

import hashlib
import json
import logging
import shutil
import zipfile
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path, PurePosixPath

import requests

from ..http import make_session

log = logging.getLogger("agriworld.bulk")

CHUNK = 1 << 20
MAX_UNCOMPRESSED_BYTES = 8 * 1024**3  # guard against zip bombs
MAX_COMPRESSION_RATIO = 400


class UnsafeArchiveError(RuntimeError):
    pass


@dataclass
class DownloadResult:
    path: Path
    url: str
    sha256: str
    size_bytes: int
    etag: str | None
    last_modified: str | None
    downloaded_at: str
    from_cache: bool

    def to_dict(self) -> dict:
        d = self.__dict__.copy()
        d["path"] = str(self.path)
        return d


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(CHUNK), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _meta_path(target: Path) -> Path:
    return target.with_suffix(target.suffix + ".meta.json")


def download(url: str, target: Path, session: requests.Session | None = None, force: bool = False) -> DownloadResult:
    """Download `url` to `target`.

    - Sends If-None-Match / If-Modified-Since so unchanged files are not re-downloaded.
    - Resumes interrupted transfers from a `.part` file using HTTP Range when supported.
    - Records SHA-256, size, ETag and Last-Modified in a sidecar `.meta.json`.
    """
    session = session or make_session()
    target.parent.mkdir(parents=True, exist_ok=True)
    meta_file = _meta_path(target)
    meta = json.loads(meta_file.read_text()) if meta_file.is_file() else {}

    headers: dict[str, str] = {}
    if target.is_file() and not force and meta.get("sha256"):
        if meta.get("etag"):
            headers["If-None-Match"] = meta["etag"]
        if meta.get("last_modified"):
            headers["If-Modified-Since"] = meta["last_modified"]

    part = target.with_suffix(target.suffix + ".part")
    resume_from = part.stat().st_size if part.is_file() else 0
    if resume_from and not headers:
        headers["Range"] = f"bytes={resume_from}-"

    with session.get(url, headers=headers, stream=True, timeout=(30, 300)) as resp:
        if resp.status_code == 304:
            if sha256_file(target) != meta["sha256"]:
                log.warning("Cached %s failed checksum; forcing re-download", target.name)
                return download(url, target, session, force=True)
            log.info("Unchanged (304): %s", target.name)
            return DownloadResult(target, url, meta["sha256"], target.stat().st_size, meta.get("etag"),
                                  meta.get("last_modified"), meta.get("downloaded_at", ""), True)
        if resp.status_code == 416:  # stale partial file
            part.unlink(missing_ok=True)
            return download(url, target, session, force)
        resp.raise_for_status()
        mode = "ab" if resp.status_code == 206 else "wb"
        if mode == "wb":
            resume_from = 0
        expected = resp.headers.get("Content-Length")
        expected_total = int(expected) + resume_from if expected else None
        with part.open(mode) as fh:
            for chunk in resp.iter_content(CHUNK):
                fh.write(chunk)
        etag, last_modified = resp.headers.get("ETag"), resp.headers.get("Last-Modified")

    size = part.stat().st_size
    if expected_total is not None and size != expected_total:
        raise IOError(f"Incomplete download of {url}: {size} of {expected_total} bytes (partial file kept for resume)")
    if not zipfile.is_zipfile(part) and target.suffix == ".zip":
        part.unlink(missing_ok=True)
        raise IOError(f"Downloaded file from {url} is not a valid ZIP archive")
    part.replace(target)
    digest = sha256_file(target)
    now = datetime.now(timezone.utc).isoformat()
    meta = {"url": url, "sha256": digest, "size_bytes": size, "etag": etag, "last_modified": last_modified, "downloaded_at": now}
    meta_file.write_text(json.dumps(meta, indent=2))
    log.info("Downloaded %s (%.1f MB)", target.name, size / 1e6)
    return DownloadResult(target, url, digest, size, etag, last_modified, now, False)


def _is_safe_member(name: str) -> bool:
    p = PurePosixPath(name.replace("\\", "/"))
    return not (p.is_absolute() or ".." in p.parts or (p.parts and ":" in p.parts[0]))


def safe_extract(archive: Path, dest: Path, members: list[str] | None = None) -> list[Path]:
    """Extract a ZIP rejecting path traversal, absolute paths, symlinks and zip bombs."""
    dest.mkdir(parents=True, exist_ok=True)
    out: list[Path] = []
    with zipfile.ZipFile(archive) as zf:
        infos = zf.infolist()
        total = sum(i.file_size for i in infos)
        packed = max(1, sum(i.compress_size for i in infos))
        if total > MAX_UNCOMPRESSED_BYTES or total / packed > MAX_COMPRESSION_RATIO:
            raise UnsafeArchiveError(f"{archive.name}: suspicious uncompressed size {total} (ratio {total / packed:.0f})")
        for info in infos:
            if members is not None and info.filename not in members:
                continue
            if not _is_safe_member(info.filename):
                raise UnsafeArchiveError(f"{archive.name}: unsafe member path {info.filename!r}")
            if (info.external_attr >> 16) & 0o170000 == 0o120000:
                raise UnsafeArchiveError(f"{archive.name}: symlink member {info.filename!r}")
            if info.is_dir():
                continue
            target = dest / PurePosixPath(info.filename).name
            if target.is_file() and target.stat().st_size == info.file_size:
                out.append(target)
                continue
            with zf.open(info) as src, target.open("wb") as dst:
                shutil.copyfileobj(src, dst, CHUNK)
            out.append(target)
    return out


def classify_members(names: list[str]) -> dict[str, str | None]:
    """Identify the data/areas/items/elements/flags files inside a FAOSTAT normalised bulk archive."""
    def pick(pred):
        found = [n for n in names if pred(n)]
        return found[0] if found else None

    return {
        "data": pick(lambda n: "All_Data" in n or "Toutes_les_Donn" in n),
        "areas": pick(lambda n: n.endswith("AreaCodes.csv")),
        "items": pick(lambda n: n.endswith("ItemCodes.csv")),
        "elements": pick(lambda n: n.endswith("Elements.csv")),
        "flags": pick(lambda n: n.endswith("Flags.csv")),
    }
