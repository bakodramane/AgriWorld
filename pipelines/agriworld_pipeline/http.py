"""HTTP helpers: retries with exponential backoff, polite rate limiting and secret redaction."""

from __future__ import annotations

import logging
import re
import time
from collections.abc import Iterable

import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

log = logging.getLogger("agriworld.http")

USER_AGENT = "AgriWorld-data-pipeline/0.1 (open-source statistical atlas prototype)"
_TOKEN_PATTERNS = [
    re.compile(r"(Bearer\s+)[A-Za-z0-9\-._~+/]+=*", re.I),
    re.compile(r"((?:token|password|api_key|apikey|access_token)=)[^&\s]+", re.I),
]


def redact(text: str, secrets: Iterable[str] = ()) -> str:
    """Remove bearer tokens, credential-looking query parameters and known secret values."""
    out = str(text)
    for secret in secrets:
        if secret:
            out = out.replace(secret, "***")
    for pattern in _TOKEN_PATTERNS:
        out = pattern.sub(r"\1***", out)
    return out


def make_session(total_retries: int = 5, backoff: float = 1.5) -> requests.Session:
    retry = Retry(
        total=total_retries,
        connect=total_retries,
        read=total_retries,
        backoff_factor=backoff,  # sleeps 0, 1.5, 3, 6, 12 … seconds
        status_forcelist=(429, 500, 502, 503, 504),
        allowed_methods=frozenset({"GET", "HEAD", "POST"}),
        respect_retry_after_header=True,
        raise_on_status=False,
    )
    session = requests.Session()
    session.headers["User-Agent"] = USER_AGENT
    adapter = HTTPAdapter(max_retries=retry)
    session.mount("https://", adapter)
    session.mount("http://", adapter)
    return session


class RateLimiter:
    """Ensures a minimum interval between successive requests (respecting API usage limits)."""

    def __init__(self, min_interval: float = 0.5) -> None:
        self.min_interval = min_interval
        self._last = 0.0

    def wait(self) -> None:
        elapsed = time.monotonic() - self._last
        if elapsed < self.min_interval:
            time.sleep(self.min_interval - elapsed)
        self._last = time.monotonic()
