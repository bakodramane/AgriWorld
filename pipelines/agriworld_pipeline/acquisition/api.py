"""Client for the authenticated FAOSTAT API (production server).

Authentication follows the official OpenAPI specification
(https://www.fao.org/faostat/en/docs/redoc-static.html): `POST /auth/login` with form fields
`username` and `password` returns Cognito tokens; subsequent requests send
`Authorization: Bearer <AccessToken>`. A pre-issued token may be supplied instead.

Credentials are held in memory only, never logged (all messages pass through `redact`),
and never placed in URLs.
"""

from __future__ import annotations

import logging
import time
from typing import Any

import requests

from ..http import RateLimiter, make_session, redact
from ..settings import Settings

log = logging.getLogger("agriworld.api")


class FaostatAuthError(RuntimeError):
    pass


class FaostatAPIError(RuntimeError):
    pass


class FaostatAPI:
    def __init__(self, settings: Settings, session: requests.Session | None = None, min_interval: float = 0.5) -> None:
        if not settings.api_base_url.startswith("https://faostatservices.fao.org/"):
            log.warning("FAOSTAT_API_BASE_URL is not the official production server")
        self.settings = settings
        self.base = settings.api_base_url.rstrip("/")
        self.session = session or make_session()
        self.limiter = RateLimiter(min_interval)
        self._token: str | None = settings.api_token
        self._token_expiry: float = float("inf") if settings.api_token else 0.0

    # -- authentication ---------------------------------------------------------------
    def _safe(self, text: str) -> str:
        return redact(text, self.settings.secrets() + ([self._token] if self._token else []))

    def login(self) -> None:
        if not (self.settings.api_username and self.settings.api_password):
            raise FaostatAuthError("No FAOSTAT API credentials configured (FAOSTAT_API_USERNAME/PASSWORD, FAOSTAT_USERNAME/PASSWORD or FAOSTAT_API_TOKEN)")
        self.limiter.wait()
        try:
            resp = self.session.post(
                f"{self.base}/auth/login",
                data={"username": self.settings.api_username, "password": self.settings.api_password},
                timeout=60,
            )
        except requests.RequestException as exc:
            raise FaostatAuthError(self._safe(f"Login request failed: {exc}")) from None
        if resp.status_code in (400, 401, 403):
            raise FaostatAuthError(f"FAOSTAT API rejected the credentials (HTTP {resp.status_code})")
        if not resp.ok:
            raise FaostatAuthError(f"FAOSTAT API login failed (HTTP {resp.status_code})")
        body = resp.json()
        token = _find_token(body)
        if not token:
            raise FaostatAuthError("Login response did not contain an access token")
        self._token = token
        expires_in = _find_key(body, "ExpiresIn")
        self._token_expiry = time.monotonic() + (float(expires_in) if expires_in else 3000.0) - 60

    def _auth_header(self) -> dict[str, str]:
        if not self._token or time.monotonic() >= self._token_expiry:
            self.login()
        return {"Authorization": f"Bearer {self._token}"}

    # -- requests ---------------------------------------------------------------------
    def get(self, path: str, params: dict[str, Any] | None = None, lang: str = "en") -> Any:
        url = f"{self.base}/{lang}/{path.lstrip('/')}"
        for attempt in (1, 2):
            self.limiter.wait()
            try:
                resp = self.session.get(url, params=params, headers=self._auth_header(), timeout=120)
            except requests.RequestException as exc:
                raise FaostatAPIError(self._safe(f"GET {path} failed: {exc}")) from None
            if resp.status_code == 401 and attempt == 1 and self.settings.api_username:
                self._token_expiry = 0  # token expired: log in again once
                continue
            if resp.status_code in (401, 403):
                raise FaostatAuthError(f"FAOSTAT API refused access to {path} (HTTP {resp.status_code})")
            if not resp.ok:
                raise FaostatAPIError(f"GET {path} returned HTTP {resp.status_code}")
            return resp.json()
        raise FaostatAPIError(f"GET {path} failed after re-authentication")

    def check(self) -> bool:
        """True when authenticated access works. Never raises for missing credentials."""
        if not self.settings.has_api_credentials:
            return False
        try:
            self.get("groups/")
            return True
        except (FaostatAuthError, FaostatAPIError) as exc:
            log.warning("FAOSTAT API unavailable: %s", self._safe(str(exc)))
            return False

    # -- convenience endpoints (paths from the official OpenAPI specification) ---------
    def groups_and_domains(self, lang: str = "en") -> Any:
        return self.get("groupsanddomains", lang=lang)

    def dimensions(self, domain: str, lang: str = "en") -> Any:
        return self.get(f"dimensions/{domain}/", {"domain_code": domain}, lang)

    def codes(self, dimension: str, domain: str, lang: str = "en") -> Any:
        return self.get(f"codes/{dimension}/{domain}", lang=lang)

    def metadata(self, domain: str, lang: str = "en") -> Any:
        return self.get(f"metadata/{domain}", lang=lang)

    def bulk_downloads(self, domain: str, lang: str = "en") -> Any:
        return self.get(f"bulkdownloads/{domain}/", {"domain_code": domain}, lang)

    def data(self, domain: str, area: str | None = None, item: str | None = None, element: str | None = None,
             year: str | None = None, lang: str = "en") -> Any:
        params = {k: v for k, v in {"area": area, "item": item, "element": element, "year": year,
                                    "output_type": "objects"}.items() if v}
        return self.get(f"data/{domain}", params, lang)


def _find_key(obj: Any, key: str) -> Any:
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k.lower() == key.lower():
                return v
            found = _find_key(v, key)
            if found is not None:
                return found
    return None


def _find_token(body: Any) -> str | None:
    for key in ("AccessToken", "access_token", "IdToken", "token"):
        value = _find_key(body, key)
        if isinstance(value, str) and value:
            return value
    return None


def resolve_mode(settings: Settings, api: FaostatAPI | None = None) -> str:
    """Effective acquisition mode for bulk observation retrieval.

    `auto` uses the API only for metadata/targeted queries and always uses bulk files for
    full historical ingestion (the API is not suited to multi-million-row extracts).
    """
    if settings.mode == "bulk":
        return "bulk"
    api_ok = (api or FaostatAPI(settings)).check()
    if settings.mode == "api" and not api_ok:
        raise FaostatAuthError("FAOSTAT_DATA_MODE=api but authenticated API access is unavailable")
    return "api" if (settings.mode == "api" and api_ok) else ("auto+api" if api_ok else "bulk")
