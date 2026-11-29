import hashlib
import io
import json
import zipfile

import pytest
from agriworld_pipeline.acquisition.api import FaostatAPI, FaostatAuthError, resolve_mode
from agriworld_pipeline.acquisition.bulk import UnsafeArchiveError, classify_members, download, safe_extract
from agriworld_pipeline.acquisition.catalogue import parse_catalogue
from agriworld_pipeline.http import redact
from agriworld_pipeline.settings import load_settings

from conftest import FakeResponse, FakeSession, make_zip


def _zip_bytes(members):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        for k, v in members.items():
            zf.writestr(k, v)
    return buf.getvalue()


# ---------------- catalogue discovery ----------------
def test_parse_catalogue_valid():
    payload = {"Datasets": {"Dataset": [{"DatasetCode": "QCL", "DatasetName": "Production", "FileRows": "12",
                                          "FileLocation": "https://bulks-faostat.fao.org/production/x.zip", "DateUpdate": "2025-12-31T00:00:00"}]}}
    cat = parse_catalogue(payload)
    assert cat["QCL"].file_rows == 12 and cat["QCL"].date_update.startswith("2025")


@pytest.mark.parametrize("payload", [{}, {"Datasets": {}}, {"Datasets": {"Dataset": []}}])
def test_parse_catalogue_schema_change(payload):
    with pytest.raises(ValueError):
        parse_catalogue(payload)


def test_parse_catalogue_rejects_foreign_host():
    payload = {"Datasets": {"Dataset": [{"DatasetCode": "X", "FileLocation": "https://evil.example/x.zip"}]}}
    with pytest.raises(ValueError, match="unexpected download host"):
        parse_catalogue(payload)


# ---------------- downloads ----------------
def test_download_then_not_modified(tmp_path):
    body = _zip_bytes({"a.csv": "x"})

    def handler(method, url, headers, params):
        if headers.get("If-None-Match") == '"v1"':
            return FakeResponse(304)
        return FakeResponse(200, body, {"Content-Length": str(len(body)), "ETag": '"v1"', "Last-Modified": "Mon"})

    s = FakeSession(handler)
    target = tmp_path / "d.zip"
    r1 = download("https://bulks-faostat.fao.org/x.zip", target, s)
    assert not r1.from_cache and r1.sha256 == hashlib.sha256(body).hexdigest()
    r2 = download("https://bulks-faostat.fao.org/x.zip", target, s)
    assert r2.from_cache and r2.sha256 == r1.sha256
    assert s.calls[-1][2]["If-None-Match"] == '"v1"'


def test_download_resumes_partial_file(tmp_path):
    body = _zip_bytes({"a.csv": "y" * 5000})
    target = tmp_path / "d.zip"
    part = tmp_path / "d.zip.part"
    part.write_bytes(body[:100])

    def handler(method, url, headers, params):
        assert headers.get("Range") == "bytes=100-"
        rest = body[100:]
        return FakeResponse(206, rest, {"Content-Length": str(len(rest))})

    r = download("https://bulks-faostat.fao.org/x.zip", target, FakeSession(handler))
    assert target.read_bytes() == body and r.size_bytes == len(body)


def test_download_incomplete_raises_and_keeps_partial(tmp_path):
    body = _zip_bytes({"a.csv": "z"})

    def handler(method, url, headers, params):
        return FakeResponse(200, body[:10], {"Content-Length": str(len(body))})

    with pytest.raises(IOError, match="Incomplete"):
        download("https://bulks-faostat.fao.org/x.zip", tmp_path / "d.zip", FakeSession(handler))
    assert (tmp_path / "d.zip.part").exists()


def test_download_http_failure(tmp_path):
    import requests
    with pytest.raises(requests.HTTPError):
        download("https://bulks-faostat.fao.org/x.zip", tmp_path / "d.zip", FakeSession(lambda *a: FakeResponse(503)))


def test_download_rejects_non_zip(tmp_path):
    def handler(*a):
        return FakeResponse(200, b"<html>error</html>", {"Content-Length": "18"})
    with pytest.raises(IOError, match="not a valid ZIP"):
        download("https://bulks-faostat.fao.org/x.zip", tmp_path / "d.zip", FakeSession(handler))


# ---------------- safe extraction ----------------
def test_safe_extract_rejects_traversal(tmp_path):
    z = make_zip(tmp_path / "bad.zip", {"../evil.csv": b"x"})
    with pytest.raises(UnsafeArchiveError):
        safe_extract(z, tmp_path / "out")
    assert not (tmp_path / "evil.csv").exists()


def test_safe_extract_rejects_absolute(tmp_path):
    z = make_zip(tmp_path / "bad.zip", {"/etc/evil.csv": b"x"})
    with pytest.raises(UnsafeArchiveError):
        safe_extract(z, tmp_path / "out")


def test_safe_extract_rejects_zip_bomb(tmp_path):
    z = make_zip(tmp_path / "bomb.zip", {"a.csv": b"0" * 5_000_000})
    with pytest.raises(UnsafeArchiveError, match="suspicious"):
        safe_extract(z, tmp_path / "out")


def test_safe_extract_and_classify(tmp_path):
    names = {"X_E_All_Data_(Normalized).csv": b"a", "X_E_AreaCodes.csv": b"b", "X_E_Flags.csv": b"c",
             "X_E_ItemCodes.csv": b"d", "X_E_Elements.csv": b"e"}
    z = make_zip(tmp_path / "ok.zip", names)
    files = safe_extract(z, tmp_path / "out")
    assert len(files) == 5
    roles = classify_members(list(names))
    assert roles["data"].startswith("X_E_All_Data") and roles["flags"] == "X_E_Flags.csv"


# ---------------- API client and credentials ----------------
def _settings(**env):
    return load_settings(env={"FAOSTAT_DATA_MODE": "auto", **env}, dotenv=None)


def test_settings_reject_invalid_mode():
    with pytest.raises(ValueError):
        load_settings(env={"FAOSTAT_DATA_MODE": "magic"}, dotenv=None)


def test_settings_describe_never_contains_secrets():
    s = _settings(FAOSTAT_API_USERNAME="user@example.org", FAOSTAT_API_PASSWORD="s3cr3t-pass")
    text = json.dumps(s.describe()) + repr(s)
    assert "s3cr3t-pass" not in text and "user@example.org" not in text
    assert s.describe()["api_credentials_configured"] is True


def test_settings_accept_secret_name_aliases():
    s = _settings(FAOSTAT_USERNAME="alias-user", FAOSTAT_PASSWORD="alias-pass")
    assert s.has_api_credentials and s.api_username == "alias-user" and s.api_password == "alias-pass"
    both = _settings(FAOSTAT_USERNAME="alias-user", FAOSTAT_PASSWORD="alias-pass",
                     FAOSTAT_API_USERNAME="api-user", FAOSTAT_API_PASSWORD="api-pass")
    assert (both.api_username, both.api_password) == ("api-user", "api-pass")
    assert "alias-pass" in s.secrets()


def test_api_login_and_bearer_header():
    def handler(method, url, headers, params):
        if url.endswith("/auth/login"):
            assert params == {"username": "u", "password": "p"}  # form body, not URL
            return FakeResponse(200, json_body={"AuthenticationResult": {"AccessToken": "tok123", "ExpiresIn": 3600}})
        assert headers["Authorization"] == "Bearer tok123"
        assert "tok123" not in url and "p" not in (params or {}).values()
        return FakeResponse(200, json_body={"data": [1]})

    api = FaostatAPI(_settings(FAOSTAT_API_USERNAME="u", FAOSTAT_API_PASSWORD="p"), FakeSession(handler), min_interval=0)
    assert api.get("groups/") == {"data": [1]}


def test_api_rejected_credentials():
    api = FaostatAPI(_settings(FAOSTAT_API_USERNAME="u", FAOSTAT_API_PASSWORD="bad"),
                     FakeSession(lambda *a: FakeResponse(401)), min_interval=0)
    with pytest.raises(FaostatAuthError, match="rejected"):
        api.login()
    assert api.check() is False


def test_api_reauthenticates_once_on_expired_token():
    state = {"logins": 0, "gets": 0}

    def handler(method, url, headers, params):
        if url.endswith("/auth/login"):
            state["logins"] += 1
            return FakeResponse(200, json_body={"AccessToken": f"t{state['logins']}"})
        state["gets"] += 1
        return FakeResponse(401) if headers["Authorization"] == "Bearer t1" else FakeResponse(200, json_body={"ok": True})

    api = FaostatAPI(_settings(FAOSTAT_API_USERNAME="u", FAOSTAT_API_PASSWORD="p"), FakeSession(handler), min_interval=0)
    assert api.get("groups/") == {"ok": True} and state["logins"] == 2


def test_resolve_mode_without_credentials_falls_back_to_bulk():
    s = _settings()
    assert resolve_mode(s, FaostatAPI(s, FakeSession(lambda *a: FakeResponse(401)))) == "bulk"


def test_resolve_mode_api_required_but_unavailable():
    s = load_settings(env={"FAOSTAT_DATA_MODE": "api"}, dotenv=None)
    with pytest.raises(FaostatAuthError):
        resolve_mode(s, FaostatAPI(s, FakeSession(lambda *a: FakeResponse(401))))


def test_redact_removes_tokens_and_secrets():
    text = "GET https://x/data?token=abc123&x=1 Authorization: Bearer eyJhbGciOi.payload.sig password=hunter2"
    out = redact(text, ["hunter2"])
    assert "abc123" not in out and "eyJhbGciOi" not in out and "hunter2" not in out


def test_api_status_report_in_github_actions(tmp_path, monkeypatch, capsys):
    from agriworld_pipeline.pipeline import _report_api_status

    summary = tmp_path / "summary.md"
    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    monkeypatch.setenv("GITHUB_STEP_SUMMARY", str(summary))
    _report_api_status(True, "bulk")
    assert "::warning title=FAOSTAT API::" in capsys.readouterr().out
    _report_api_status(True, "auto+api")
    _report_api_status(False, "bulk")
    assert "::warning" not in capsys.readouterr().out
    text = summary.read_text(encoding="utf-8")
    assert "authenticated access failed" in text and "auto+api" in text and "no credentials configured" in text
