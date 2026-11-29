"""Paths and environment configuration.

Credentials are read from the process environment or a local, Git-ignored `.env` file.
They are never written to disk, logged or published.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONFIG_DIR = ROOT / "config"
DATA_DIR = ROOT / "data"
RAW_DIR = DATA_DIR / "raw"
CACHE_DIR = DATA_DIR / "cache"
PROCESSED_DIR = DATA_DIR / "processed"
MANIFEST_DIR = DATA_DIR / "manifests"
PUBLIC_DATA_DIR = ROOT / "public" / "data"
DOCS_DIR = ROOT / "docs"

DEFAULT_API_BASE = "https://faostatservices.fao.org/api/v1"
DEFAULT_CATALOGUE = "https://bulks-faostat.fao.org/production/datasets_E.json"
FRENCH_CATALOGUE = "https://bulks-faostat.fao.org/production/datasets_F.json"
VALID_MODES = ("bulk", "api", "auto")


def _load_dotenv(path: Path) -> dict[str, str]:
    """Minimal `.env` reader (KEY=VALUE lines, # comments). No interpolation."""
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


@dataclass(frozen=True)
class Settings:
    mode: str = "auto"
    api_base_url: str = DEFAULT_API_BASE
    catalogue_url: str = DEFAULT_CATALOGUE
    api_username: str | None = field(default=None, repr=False)
    api_password: str | None = field(default=None, repr=False)
    api_token: str | None = field(default=None, repr=False)

    @property
    def has_api_credentials(self) -> bool:
        return bool(self.api_token or (self.api_username and self.api_password))

    def secrets(self) -> list[str]:
        """Values that must be redacted wherever text is logged or persisted."""
        return [s for s in (self.api_username, self.api_password, self.api_token) if s]

    def describe(self) -> dict[str, object]:
        """Safe, credential-free description for logs and manifests."""
        return {
            "mode": self.mode,
            "api_base_url": self.api_base_url,
            "catalogue_url": self.catalogue_url,
            "api_credentials_configured": self.has_api_credentials,
        }


def load_settings(env: dict[str, str] | None = None, dotenv: Path | None = None) -> Settings:
    merged = _load_dotenv(dotenv if dotenv is not None else ROOT / ".env")
    merged.update({k: v for k, v in (env if env is not None else os.environ).items() if v != ""})
    mode = merged.get("FAOSTAT_DATA_MODE", "auto").lower()
    if mode not in VALID_MODES:
        raise ValueError(f"FAOSTAT_DATA_MODE must be one of {VALID_MODES}, got {mode!r}")
    return Settings(
        mode=mode,
        api_base_url=merged.get("FAOSTAT_API_BASE_URL", DEFAULT_API_BASE).rstrip("/"),
        catalogue_url=merged.get("FAOSTAT_BULK_CATALOGUE_URL", DEFAULT_CATALOGUE),
        # `FAOSTAT_USERNAME`/`FAOSTAT_PASSWORD` are accepted as aliases (the names used for the
        # repository secrets); the `FAOSTAT_API_*` names take precedence when both are set.
        api_username=merged.get("FAOSTAT_API_USERNAME") or merged.get("FAOSTAT_USERNAME") or None,
        api_password=merged.get("FAOSTAT_API_PASSWORD") or merged.get("FAOSTAT_PASSWORD") or None,
        api_token=merged.get("FAOSTAT_API_TOKEN") or merged.get("FAOSTAT_API_KEY") or None,
    )
