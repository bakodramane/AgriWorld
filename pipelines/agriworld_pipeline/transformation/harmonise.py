"""Harmonise FAOSTAT normalised bulk CSV files into the AgriWorld observation model.

Processing is lazy and streaming (Polars `scan_csv` + filter pushdown), so multi-gigabyte
files such as the trade domain are never loaded into memory in full.
"""

from __future__ import annotations

import csv
import io
import logging
import re
from dataclasses import dataclass, field
from pathlib import Path

import polars as pl
from charset_normalizer import from_bytes

log = logging.getLogger("agriworld.harmonise")

# Columns every FAOSTAT normalised file must contain (per family). Absence = schema change.
REQUIRED_BASE = {"Area Code", "Area Code (M49)", "Area", "Unit", "Value", "Flag"}
KNOWN_OPTIONAL = {"Note", "Item Code (CPC)", "Item Code (FBS)", "Year Code", "Source Code", "Source",
                  "Sex Code", "Sex", "Release Code", "Release", "WCA Round code", "WCA Round",
                  "Census Year Code", "Census Year", "Indicator Code", "Indicator", "Item Code", "Item",
                  "Element Code", "Element", "Year"}

# FAOSTAT observation flags → AgriWorld observation status. Descriptions are read from each
# archive's Flags file; this mapping defines how the interface treats them.
FLAG_STATUS = {
    "A": "official",
    "X": "external",          # figure from an external organisation (e.g. UN, ILO)
    "E": "estimated",
    "I": "imputed",
    "F": "forecast",
    "P": "provisional",
    "B": "break",             # time-series break (value present)
    "U": "low_reliability",
    "M": "not_applicable",    # missing; data cannot exist
    "L": "missing",           # missing; data exist but were not collected
    "O": "missing",
    "Q": "suppressed",        # missing; suppressed / confidential
}
MISSING_STATUSES = {"not_applicable", "missing", "suppressed"}

OBS_SCHEMA = {
    "source_id": pl.Utf8, "dataset_id": pl.Utf8, "domain_code": pl.Utf8, "series_id": pl.Utf8,
    "area_code": pl.Int32, "m49": pl.Utf8, "area_label": pl.Utf8,
    "item_code": pl.Utf8, "item_label": pl.Utf8, "element_code": pl.Utf8, "element_label": pl.Utf8,
    "period": pl.Utf8, "period_start": pl.Int32, "period_end": pl.Int32, "period_type": pl.Utf8,
    "unit": pl.Utf8, "unit_original": pl.Utf8, "value": pl.Float64, "value_original": pl.Utf8,
    "censored": pl.Utf8, "flag": pl.Utf8, "status": pl.Utf8, "note": pl.Utf8,
    "sex": pl.Utf8, "census_round": pl.Utf8, "source_detail": pl.Utf8,
    "release_id": pl.Utf8, "source_url": pl.Utf8, "last_update": pl.Utf8, "transformations": pl.Utf8,
}


class SchemaChangeError(RuntimeError):
    pass


@dataclass
class DomainSpec:
    code: str
    item_column: str = "Item Code"
    item_label_column: str = "Item"
    element_column: str = "Element Code"
    element_label_column: str = "Element"
    filters: dict[str, str] = field(default_factory=dict)
    period_type: str = "annual"


def detect_encoding(path: Path, sample_bytes: int = 1 << 20) -> str:
    """Return 'utf8' when the sample decodes as UTF-8, otherwise the detected encoding."""
    with path.open("rb") as fh:
        sample = fh.read(sample_bytes)
    # Trim a possibly truncated trailing multi-byte sequence before testing.
    for cut in range(0, 4):
        try:
            sample[: len(sample) - cut].decode("utf-8")
            return "utf8"
        except UnicodeDecodeError:
            continue
    # FAOSTAT files are UTF-8 or Western European legacy encodings: restrict the candidates to
    # avoid exotic mis-detections on short samples.
    best = from_bytes(sample, cp_isolation=["utf_16", "cp1252", "iso8859_15", "latin_1"]).best()
    return best.encoding if best else "cp1252"


def ensure_utf8(path: Path) -> Path:
    """Transcode a non-UTF-8 CSV to UTF-8 (streamed) and return the path to read."""
    enc = detect_encoding(path)
    if enc == "utf8":
        return path
    out = path.with_suffix(".utf8.csv")
    if not out.is_file() or out.stat().st_mtime < path.stat().st_mtime:
        log.info("Transcoding %s from %s to UTF-8", path.name, enc)
        with path.open("r", encoding=enc, newline="") as src, out.open("w", encoding="utf-8", newline="") as dst:
            for chunk in iter(lambda: src.read(1 << 20), ""):
                dst.write(chunk)
    return out


def read_header(path: Path) -> list[str]:
    with path.open("r", encoding="utf-8", errors="replace", newline="") as fh:
        return next(csv.reader(fh))


def validate_schema(columns: list[str], spec: DomainSpec) -> dict:
    """Check required columns. Raises SchemaChangeError when the file cannot be interpreted."""
    cols = set(columns)
    required = set(REQUIRED_BASE) | {spec.item_column, spec.element_column}
    has_period = "Year" in cols or "Census Year" in cols
    missing = sorted(required - cols)
    if missing or not has_period:
        raise SchemaChangeError(f"{spec.code}: missing expected columns {missing or ['Year']}; found {columns}")
    unexpected = sorted(cols - required - KNOWN_OPTIONAL)
    return {"columns": columns, "unexpected_columns": unexpected}


_PERIOD_RANGE = re.compile(r"^(\d{4})\s*-\s*(\d{4})$")
_PERIOD_SPLIT = re.compile(r"^(\d{4})/(\d{2,4})$")


def parse_period(label: str) -> tuple[int | None, int | None]:
    """'1961' → (1961, 1961); '2014-2016' → (2014, 2016); '2002/03' → (2002, 2003)."""
    label = (label or "").strip()
    if re.fullmatch(r"\d{4}", label):
        y = int(label)
        return y, y
    if m := _PERIOD_RANGE.match(label):
        return int(m.group(1)), int(m.group(2))
    if m := _PERIOD_SPLIT.match(label):
        start, end = m.group(1), m.group(2)
        end_year = int(start[:4 - len(end)] + end) if len(end) < 4 else int(end)
        if end_year < int(start):  # century rollover, e.g. '1999/00' -> 2000
            end_year += 100
        return int(start), end_year
    return None, None


_CENSORED = re.compile(r"^\s*([<>]=?)\s*(-?\d+(?:\.\d+)?)\s*$")


def parse_value(raw: str | None) -> tuple[float | None, str | None]:
    """Return (numeric value, censoring operator). '<2.5' → (None, '<2.5'); '' → (None, None)."""
    if raw is None:
        return None, None
    text = raw.strip()
    if text == "":
        return None, None
    try:
        return float(text), None
    except ValueError:
        pass
    if _CENSORED.match(text):
        return None, text.replace(" ", "")
    raise ValueError(f"Unparseable FAOSTAT value {raw!r}")


def harmonise_domain(
    csv_path: Path,
    spec: DomainSpec,
    wanted: dict[tuple[str, str], str],
    *,
    release_id: str,
    source_url: str,
    last_update: str | None,
    unit_conversions: dict[str, dict],
    projections: dict[str, dict],
    max_reference_year: int,
) -> tuple[pl.DataFrame, dict]:
    """Extract and harmonise the (item, element) pairs in `wanted` ({(item, element): series_id}).

    Returns the harmonised observations and a processing report.
    """
    path = ensure_utf8(csv_path)
    header = read_header(path)
    schema_info = validate_schema(header, spec)

    period_col = "Year" if "Year" in header else "Census Year"
    lf = pl.scan_csv(path, infer_schema_length=0, encoding="utf8", quote_char='"')
    items = sorted({i for i, _ in wanted})
    elements = sorted({e for _, e in wanted})
    lf = lf.filter(pl.col(spec.item_column).is_in(items) & pl.col(spec.element_column).is_in(elements))
    for col, val in spec.filters.items():
        if col not in header:
            raise SchemaChangeError(f"{spec.code}: filter column {col!r} absent")
        lf = lf.filter(pl.col(col) == val)

    select = {
        "area_code": pl.col("Area Code"),
        "m49": pl.col("Area Code (M49)").str.replace("'", "", literal=True),
        "area_label": pl.col("Area"),
        "item_code": pl.col(spec.item_column),
        "item_label": pl.col(spec.item_label_column),
        "element_code": pl.col(spec.element_column),
        "element_label": pl.col(spec.element_label_column),
        "period": pl.col(period_col),
        "unit_original": pl.col("Unit").fill_null(""),
        "value_original": pl.col("Value"),
        "flag": pl.col("Flag"),
        "note": pl.col("Note") if "Note" in header else pl.lit(None, pl.Utf8),
        "sex": pl.col("Sex") if "Sex" in header else pl.lit(None, pl.Utf8),
        "census_round": pl.col("WCA Round") if "WCA Round" in header else pl.lit(None, pl.Utf8),
        "source_detail": pl.col("Source") if "Source" in header else (pl.col("Release") if "Release" in header else pl.lit(None, pl.Utf8)),
    }
    df = lf.select(**select).collect(engine="streaming")
    rows_in = df.height

    # Series identifiers
    key_map = pl.DataFrame(
        {"item_code": [i for i, _ in wanted], "element_code": [e for _, e in wanted], "series_id": list(wanted.values())}
    )
    df = df.join(key_map, on=["item_code", "element_code"], how="inner")

    # Periods
    periods = df.select("period").unique()
    parsed = [parse_period(p) for p in periods["period"].to_list()]
    periods = periods.with_columns(
        pl.Series("period_start", [p[0] for p in parsed], pl.Int32),
        pl.Series("period_end", [p[1] for p in parsed], pl.Int32),
    )
    df = df.join(periods, on="period", how="left")
    bad_periods = df.filter(pl.col("period_start").is_null())["period"].unique().to_list()
    if bad_periods:
        raise SchemaChangeError(f"{spec.code}: unparseable periods {bad_periods[:5]}")
    df = df.with_columns(
        period_type=pl.when(pl.lit(spec.period_type == "census")).then(pl.lit("census"))
        .when(pl.col("period_start") != pl.col("period_end")).then(pl.lit("multi_year"))
        .otherwise(pl.lit("annual"))
    )

    # Values: numeric, censored or missing
    values = df.select("value_original").unique()
    parsed_v = [parse_value(v) for v in values["value_original"].to_list()]
    values = values.with_columns(
        pl.Series("value", [v[0] for v in parsed_v], pl.Float64),
        pl.Series("censored", [v[1] for v in parsed_v], pl.Utf8),
    )
    df = df.join(values, on="value_original", how="left", nulls_equal=True)

    # Unit harmonisation
    df = df.with_columns(unit=pl.col("unit_original"), transformations=pl.lit("extracted from bulk"))
    for unit_from, conv in unit_conversions.items():
        cond = pl.col("unit_original") == unit_from
        df = df.with_columns(
            value=pl.when(cond).then(pl.col("value") * float(conv["factor"])).otherwise(pl.col("value")),
            unit=pl.when(cond).then(pl.lit(conv["to"])).otherwise(pl.col("unit")),
            transformations=pl.when(cond)
            .then(pl.col("transformations") + pl.lit(f"; unit {unit_from} -> {conv['to']} (x{conv['factor']})"))
            .otherwise(pl.col("transformations")),
        )

    # Observation status
    flag_status = pl.DataFrame({"flag": list(FLAG_STATUS), "status": list(FLAG_STATUS.values())})
    df = df.join(flag_status, on="flag", how="left")
    df = df.with_columns(
        status=pl.when(pl.col("censored").is_not_null()).then(pl.lit("censored"))
        .when(pl.col("status").is_null() & pl.col("value").is_null()).then(pl.lit("missing"))
        .when(pl.col("status").is_null()).then(pl.lit("unflagged"))
        .when(pl.col("value").is_null() & ~pl.col("status").is_in(list(MISSING_STATUSES))).then(pl.lit("missing"))
        .otherwise(pl.col("status"))
    )
    for series_id, proj in projections.items():
        df = df.with_columns(
            status=pl.when((pl.col("series_id") == series_id) & (pl.col("period_start") >= int(proj["from_year"])))
            .then(pl.lit("projection")).otherwise(pl.col("status"))
        )
    # Anything dated beyond the reference horizon is a projection by definition.
    df = df.with_columns(
        status=pl.when(pl.col("period_end") > max_reference_year).then(pl.lit("projection")).otherwise(pl.col("status"))
    )

    df = df.with_columns(
        source_id=pl.lit("FAOSTAT"), dataset_id=pl.lit(spec.code), domain_code=pl.lit(spec.code),
        area_code=pl.col("area_code").cast(pl.Int32),
        release_id=pl.lit(release_id), source_url=pl.lit(source_url), last_update=pl.lit(last_update),
    ).select(list(OBS_SCHEMA))

    report = {
        "domain": spec.code,
        "file": csv_path.name,
        "rows_matched": rows_in,
        "observations": df.height,
        "series": df["series_id"].n_unique(),
        "status_counts": dict(df.group_by("status").len().iter_rows()),
        "schema": schema_info,
        "missing_series": sorted(set(wanted.values()) - set(df["series_id"].unique().to_list())),
    }
    return df, report


def read_code_list(data: bytes | str) -> list[dict[str, str]]:
    text = data.decode("utf-8-sig", errors="replace") if isinstance(data, bytes) else data
    return [{k.strip(): (v or "").strip() for k, v in row.items()} for row in csv.DictReader(io.StringIO(text))]
