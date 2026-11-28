"""National data adapter interface (see docs/COUNTRY_ADAPTATION.md).

A national deployment supplies *approved aggregate* statistics that follow
config/sources/national_adapter.schema.json. Adapters read them from CSV, Excel, Parquet,
an SDMX service or a national API, apply publication rules and statistical disclosure
control, and return rows in the AgriWorld harmonised observation model.
"""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Protocol

import polars as pl

from ..settings import CONFIG_DIR
from ..transformation.harmonise import parse_period

SCHEMA = json.loads((CONFIG_DIR / "sources" / "national_adapter.schema.json").read_text(encoding="utf-8"))
REQUIRED = SCHEMA["required"]
STATUSES = set(SCHEMA["properties"]["status"]["enum"])


@dataclass
class DisclosureRules:
    """Primary suppression rules applied before publication."""
    min_units: int = 3                      # cells with fewer contributing units are suppressed
    max_cv: float | None = 30.0             # survey estimates less precise than this are flagged low reliability
    suppress_restricted: bool = True        # rows not approved for publication are dropped


@dataclass
class AdapterReport:
    rows_in: int = 0
    rows_published: int = 0
    suppressed_small_cells: int = 0
    low_reliability: int = 0
    dropped_restricted: int = 0
    errors: list[str] = field(default_factory=list)


class NationalAdapter(Protocol):
    source_id: str

    def read(self) -> pl.DataFrame:
        """Return raw rows following the national schema."""
        ...


class FileAdapter:
    """CSV, Parquet or Excel (Excel requires the optional `fastexcel` package)."""

    def __init__(self, path: Path, source_id: str) -> None:
        self.path = Path(path)
        self.source_id = source_id

    def read(self) -> pl.DataFrame:
        suffix = self.path.suffix.lower()
        if suffix == ".csv":
            return pl.read_csv(self.path, infer_schema_length=0)
        if suffix == ".parquet":
            return pl.read_parquet(self.path).with_columns(pl.all().cast(pl.Utf8))
        if suffix in (".xlsx", ".xls"):
            return pl.read_excel(self.path).with_columns(pl.all().cast(pl.Utf8))
        raise ValueError(f"Unsupported national data format: {suffix}")


def validate_rows(df: pl.DataFrame) -> list[str]:
    errors = [f"missing required column {c!r}" for c in REQUIRED if c not in df.columns]
    if errors:
        return errors
    bad_status = sorted(set(df["status"].to_list()) - STATUSES)
    if bad_status:
        errors.append(f"unknown status values {bad_status}")
    bad_pub = sorted(set(df["publication"].to_list()) - {"public", "restricted"})
    if bad_pub:
        errors.append(f"unknown publication values {bad_pub}")
    dup = df.group_by(["indicator_code", "area_code", "period"] + (["dimension_code"] if "dimension_code" in df.columns else [])).len().filter(pl.col("len") > 1)
    if dup.height:
        errors.append(f"{dup.height} duplicated (indicator, area, period) keys")
    return errors


def to_observations(adapter: NationalAdapter, rules: DisclosureRules | None = None) -> tuple[pl.DataFrame, AdapterReport]:
    rules = rules or DisclosureRules()
    df = adapter.read()
    report = AdapterReport(rows_in=df.height)
    report.errors = validate_rows(df)
    if report.errors:
        raise ValueError("; ".join(report.errors))
    for col in ("value", "cv", "n_units", "dimension_code", "note", "indicator_label", "area_name"):
        if col not in df.columns:
            df = df.with_columns(pl.lit(None, pl.Utf8).alias(col))
    df = df.with_columns(pl.col("value").cast(pl.Float64, strict=False), pl.col("cv").cast(pl.Float64, strict=False),
                         pl.col("n_units").cast(pl.Int64, strict=False))
    if rules.suppress_restricted:
        report.dropped_restricted = df.filter(pl.col("publication") != "public").height
        df = df.filter(pl.col("publication") == "public")
    small = pl.col("n_units").is_not_null() & (pl.col("n_units") < rules.min_units)
    report.suppressed_small_cells = df.filter(small & pl.col("value").is_not_null()).height
    df = df.with_columns(value=pl.when(small).then(None).otherwise(pl.col("value")),
                         status=pl.when(small).then(pl.lit("suppressed")).otherwise(pl.col("status")))
    if rules.max_cv is not None:
        weak = pl.col("cv").is_not_null() & (pl.col("cv") > rules.max_cv) & (pl.col("status") != "suppressed")
        report.low_reliability = df.filter(weak).height
        df = df.with_columns(status=pl.when(weak).then(pl.lit("low_reliability")).otherwise(pl.col("status")))
    parsed = [parse_period(p) for p in df["period"].to_list()]
    out = df.select(
        source_id=pl.lit(adapter.source_id), dataset_id=pl.lit(adapter.source_id), domain_code=pl.lit("NAT"),
        series_id=pl.lit("NAT.") + pl.col("indicator_code") + pl.when(pl.col("dimension_code").is_not_null()).then(pl.lit(".") + pl.col("dimension_code")).otherwise(pl.lit("")),
        area_code_text=pl.col("area_code"), area_label=pl.col("area_name"), admin_level=pl.col("admin_level").cast(pl.Int8),
        item_code=pl.col("indicator_code"), item_label=pl.col("indicator_label"), element_code=pl.col("dimension_code"),
        period=pl.col("period"), unit=pl.col("unit"), value=pl.col("value"), status=pl.col("status"),
        cv=pl.col("cv"), note=pl.col("note"),
    ).with_columns(period_start=pl.Series([p[0] for p in parsed], dtype=pl.Int32), period_end=pl.Series([p[1] for p in parsed], dtype=pl.Int32))
    report.rows_published = out.height
    return out, report
