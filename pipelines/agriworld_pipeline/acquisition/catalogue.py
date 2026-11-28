"""Discovery of datasets in the official FAOSTAT bulk download catalogue."""

from __future__ import annotations

import json
import logging
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path

import requests

from ..http import make_session
from ..settings import CACHE_DIR, FRENCH_CATALOGUE

log = logging.getLogger("agriworld.catalogue")


@dataclass(frozen=True)
class BulkDataset:
    code: str
    name: str
    description: str
    date_update: str | None
    file_size: str | None
    file_rows: int | None
    url: str
    compression: str | None
    file_type: str | None
    contact: str | None

    @classmethod
    def from_entry(cls, entry: dict) -> "BulkDataset":
        rows = entry.get("FileRows")
        try:
            rows = int(rows) if rows not in (None, "") else None
        except (TypeError, ValueError):
            rows = None
        return cls(
            code=str(entry["DatasetCode"]).strip(),
            name=str(entry.get("DatasetName", "")).strip(),
            description=str(entry.get("DatasetDescription", "") or "").strip(),
            date_update=entry.get("DateUpdate"),
            file_size=entry.get("FileSize"),
            file_rows=rows,
            url=str(entry["FileLocation"]).strip(),
            compression=entry.get("CompressionFormat"),
            file_type=entry.get("FileType"),
            contact=entry.get("Contact"),
        )

    def to_dict(self) -> dict:
        return asdict(self)


def parse_catalogue(payload: dict) -> dict[str, BulkDataset]:
    """Parse the catalogue JSON. Raises ValueError on unexpected structure (schema change)."""
    try:
        entries = payload["Datasets"]["Dataset"]
    except (KeyError, TypeError) as exc:
        raise ValueError("Unexpected FAOSTAT bulk catalogue structure: missing Datasets.Dataset") from exc
    if not isinstance(entries, list) or not entries:
        raise ValueError("FAOSTAT bulk catalogue contains no datasets")
    out: dict[str, BulkDataset] = {}
    for entry in entries:
        if "DatasetCode" not in entry or "FileLocation" not in entry:
            raise ValueError(f"Catalogue entry missing DatasetCode/FileLocation: {sorted(entry)[:6]}")
        ds = BulkDataset.from_entry(entry)
        if not ds.url.startswith("https://bulks-faostat.fao.org/"):
            raise ValueError(f"Refusing unexpected download host for {ds.code}: {ds.url}")
        out[ds.code] = ds
    return out


def fetch_catalogue(url: str, session: requests.Session | None = None, cache_name: str | None = None) -> dict[str, BulkDataset]:
    session = session or make_session()
    resp = session.get(url, timeout=60)
    resp.raise_for_status()
    payload = resp.json()
    if cache_name:
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        snapshot = {"retrieved_at": datetime.now(timezone.utc).isoformat(), "url": url, "payload": payload}
        (CACHE_DIR / cache_name).write_text(json.dumps(snapshot), encoding="utf-8")
    return parse_catalogue(payload)


def fetch_catalogues(english_url: str, session: requests.Session | None = None) -> tuple[dict[str, BulkDataset], dict[str, BulkDataset]]:
    session = session or make_session()
    en = fetch_catalogue(english_url, session, "catalogue_en.json")
    try:
        fr = fetch_catalogue(FRENCH_CATALOGUE, session, "catalogue_fr.json")
    except (requests.RequestException, ValueError) as exc:  # French labels are optional
        log.warning("French catalogue unavailable (%s); French labels will fall back to English", exc)
        fr = {}
    return en, fr


def load_cached_catalogue(name: str) -> dict[str, BulkDataset] | None:
    path = CACHE_DIR / name
    if not path.is_file():
        return None
    return parse_catalogue(json.loads(path.read_text(encoding="utf-8"))["payload"])


def write_discovery_report(datasets: dict[str, BulkDataset], path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    rows = [d.to_dict() for d in sorted(datasets.values(), key=lambda d: d.code)]
    path.write_text(json.dumps({"generated_at": datetime.now(timezone.utc).isoformat(), "datasets": rows}, indent=2), encoding="utf-8")
