import io
import sys
import zipfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "pipelines"))

HEADER = "Area Code,Area Code (M49),Area,Item Code,Item,Element Code,Element,Year Code,Year,Unit,Value,Flag,Note\n"


@pytest.fixture
def sample_csv(tmp_path: Path) -> Path:
    rows = [
        '"233","\'854","Burkina Faso","15","Wheat","5510","Production","2020","2020","t","1234.5","A",',
        '"233","\'854","Burkina Faso","15","Wheat","5510","Production","2021","2021","t","0","E",',   # true zero
        '"233","\'854","Burkina Faso","15","Wheat","5510","Production","2022","2022","t","","M",',    # missing, cannot exist
        '"233","\'854","Burkina Faso","1057","Chickens","5112","Stocks","2020","2020","1000 An","40","I",',
        '"233","\'854","Burkina Faso","210041","PoU","6121","Value","20202022","2020-2022","%","<2.5","E",',
        '"5000","\'001","World","15","Wheat","5510","Production","2020","2020","t","10000","A",',
        '"233","\'854","Burkina Faso","15","Wheat","5510","Production","2031","2031","t","99","F",',  # beyond horizon
        '"233","\'854","Burkina Faso","999","Other","5510","Production","2020","2020","t","5","A",',  # not configured
    ]
    p = tmp_path / "Sample_E_All_Data_(Normalized).csv"
    p.write_text(HEADER + "\n".join(rows) + "\n", encoding="utf-8")
    return p


def make_zip(path: Path, members: dict[str, bytes]) -> Path:
    with zipfile.ZipFile(path, "w", zipfile.ZIP_DEFLATED) as zf:
        for name, data in members.items():
            zf.writestr(name, data)
    return path


class FakeResponse:
    def __init__(self, status=200, body=b"", headers=None, json_body=None):
        self.status_code = status
        self._body = body
        self.headers = headers or {}
        self._json = json_body
        self.ok = 200 <= status < 300
        self.content = body

    def json(self):
        return self._json

    def raise_for_status(self):
        if not self.ok:
            import requests
            raise requests.HTTPError(f"HTTP {self.status_code}")

    def iter_content(self, n):
        for i in range(0, len(self._body), n):
            yield self._body[i:i + n]

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


class FakeSession:
    """Scripted session: `routes` maps (method, url-suffix) to a callable(headers, data) -> FakeResponse."""

    def __init__(self, handler):
        self.handler = handler
        self.calls = []

    def get(self, url, headers=None, params=None, **kw):
        self.calls.append(("GET", url, dict(headers or {}), params))
        return self.handler("GET", url, headers or {}, params)

    def post(self, url, data=None, **kw):
        self.calls.append(("POST", url, {}, data))
        return self.handler("POST", url, {}, data)

    def head(self, url, **kw):
        return self.handler("HEAD", url, {}, None)


@pytest.fixture
def fake_response():
    return FakeResponse


@pytest.fixture
def fake_session():
    return FakeSession
