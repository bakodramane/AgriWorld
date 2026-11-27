"""Publish compact static assets for the frontend.

Layout (all under public/data/):
  catalog.json             modules, lenses, series metadata, areas, flags, headline statistics, release
  series/<id>.json         one file per series: values per area aligned to the series' periods
  areas/<code>.json        one file per area: all its series (for profiles), plus rankings
  geo/world.geojson        merged boundaries (simplified to TopoJSON by scripts/build-geo.mjs)
"""

from __future__ import annotations

import json
import math
import shutil
from collections import defaultdict
from pathlib import Path

import polars as pl

from ..transformation.geography import Area

PUBLISHED_EXCLUDED_STATUSES = {"projection", "forecast"}
RANKABLE_KINDS = {"country"}
NUMERIC_STATUSES = {"official", "external", "estimated", "imputed", "provisional", "break",
                    "low_reliability", "unflagged", "derived"}


def sig(value: float | None, digits: int = 12) -> float | int | None:
    """Round to `digits` significant digits: removes binary floating-point noise while preserving every
    digit FAOSTAT publishes (values carry at most 6 decimals and 10 integer digits)."""
    if value is None or (isinstance(value, float) and not math.isfinite(value)):
        return None
    if value == 0:
        return 0
    rounded = float(f"{value:.{digits}g}")
    return int(rounded) if rounded.is_integer() and abs(rounded) < 2**53 else rounded


def safe_name(series_id: str) -> str:
    return series_id.replace("@", "__")


def _period_key_expr() -> pl.Expr:
    """Census observations are keyed by WCA round; others by their period label."""
    return pl.when(pl.col("period_type") == "census").then(pl.lit("WCA ") + pl.col("census_round")).otherwise(pl.col("period"))


def prepare_published(obs: pl.DataFrame) -> pl.DataFrame:
    df = obs.filter(~pl.col("status").is_in(list(PUBLISHED_EXCLUDED_STATUSES)))
    df = df.with_columns(pkey=_period_key_expr())
    # Census: one observation per area and round (latest census year within the round).
    census = df.filter(pl.col("period_type") == "census").sort("period_end").group_by(
        ["series_id", "area_code", "pkey"], maintain_order=True).last()
    return pl.concat([df.filter(pl.col("period_type") != "census"), census.select(df.columns)], how="vertical_relaxed")


def series_payload(sdf: pl.DataFrame) -> dict:
    periods = (sdf.group_by("pkey").agg(pl.col("period_start").min(), pl.col("period_end").max())
               .sort(["period_start", "period_end"]))
    keys = periods["pkey"].to_list()
    index = {k: i for i, k in enumerate(keys)}
    n = len(keys)
    values: dict[str, list] = {}
    flags: dict[str, list[str]] = {}
    censored: dict[str, dict[str, str]] = defaultdict(dict)
    notes: dict[str, dict[str, str]] = defaultdict(dict)
    labels: dict[str, dict[str, str]] = defaultdict(dict)
    for row in sdf.select("area_code", "pkey", "value", "flag", "censored", "note", "period", "period_type").iter_rows(named=True):
        a = str(row["area_code"])
        if a not in values:
            values[a], flags[a] = [None] * n, ["-"] * n
        i = index[row["pkey"]]
        values[a][i] = sig(row["value"])
        flags[a][i] = (row["flag"] or "?")[:1]
        if row["censored"]:
            censored[a][str(i)] = row["censored"]
        if row["note"]:
            notes[a][str(i)] = row["note"]
        if row["period_type"] == "census":
            labels[a][str(i)] = row["period"]
    payload = {
        "periods": keys,
        "period_start": periods["period_start"].to_list(),
        "period_end": periods["period_end"].to_list(),
        "values": values,
        "flags": {a: "".join(f) for a, f in flags.items()},
    }
    if censored:
        payload["censored"] = censored
    if notes:
        payload["notes"] = notes
    if labels:
        payload["period_labels"] = labels
    return payload


def competition_ranks(pairs: list[tuple[int, float]]) -> dict[int, int]:
    """Standard competition ranking (1224), descending. Ties share the best rank."""
    ordered = sorted(pairs, key=lambda p: -p[1])
    ranks: dict[int, int] = {}
    prev_value, prev_rank = None, 0
    for pos, (area, value) in enumerate(ordered, start=1):
        rank = prev_rank if value == prev_value else pos
        ranks[area] = rank
        prev_value, prev_rank = value, rank
    return ranks


def write_json(path: Path, obj) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    path.write_text(text, encoding="utf-8")
    return len(text.encode("utf-8"))


def publish(
    obs: pl.DataFrame,
    series_meta: dict[str, dict],
    areas: dict[int, Area],
    lenses: dict[str, dict],
    modules: list[dict],
    commodity_sets: dict,
    flags: dict[str, dict],
    release: dict,
    geometry: dict,
    out_dir: Path,
    headline_series: list[str],
) -> dict:
    df = prepare_published(obs)
    for sub in ("series", "areas"):
        shutil.rmtree(out_dir / sub, ignore_errors=True)
    stats = {"series_files": 0, "area_files": 0, "bytes": 0}

    eligible = {a.code for a in areas.values() if a.kind in RANKABLE_KINDS}
    profile: dict[int, dict] = defaultdict(lambda: {"series": {}, "ranks": {}})
    ranked_count: dict[str, dict[str, int]] = {}

    for sid, sdf in df.partition_by("series_id", as_dict=True).items():
        sid = sid[0] if isinstance(sid, tuple) else sid
        payload = series_payload(sdf)
        meta = series_meta[sid]
        meta.update(periods=payload["periods"], n_areas=len(payload["values"]),
                    n_countries=sum(1 for a in payload["values"] if int(a) in eligible))
        payload["id"] = sid
        payload["unit"] = meta["unit"]
        stats["bytes"] += write_json(out_dir / "series" / f"{safe_name(sid)}.json", payload)
        stats["series_files"] += 1

        # Per-area series for profiles + rankings in each area's latest period with data
        keys = payload["periods"]
        for a, vals in payload["values"].items():
            if all(v is None for v in vals):
                continue
            entry = {"v": vals, "f": payload["flags"][a]}
            if a in payload.get("censored", {}):
                entry["c"] = payload["censored"][a]
            if a in payload.get("period_labels", {}):
                entry["l"] = payload["period_labels"][a]
            profile[int(a)]["series"][sid] = entry
        for i, key in enumerate(keys):
            pairs = [(int(a), v[i]) for a, v in payload["values"].items()
                     if int(a) in eligible and v[i] is not None]
            if not pairs:
                continue
            ranks = competition_ranks(pairs)
            for a, r in ranks.items():
                profile[a]["ranks"].setdefault(sid, {})[key] = r
            ranked_count.setdefault(sid, {})[key] = len(pairs)

    for code, data in profile.items():
        area = areas.get(code)
        if area is None:
            continue
        # Keep ranks only for the latest ranked period per series to bound file size.
        latest_ranks = {}
        for sid, by_period in data["ranks"].items():
            periods = series_meta[sid]["periods"]
            last = max(by_period, key=periods.index)
            latest_ranks[sid] = {"period": last, "rank": by_period[last], "of": ranked_count[sid][last]}
        body = {"code": code, "series": {sid: {"p": series_meta[sid]["periods"], **e} for sid, e in data["series"].items()},
                "ranks": latest_ranks}
        stats["bytes"] += write_json(out_dir / "areas" / f"{code}.json", body)
        stats["area_files"] += 1

    headlines = []
    for sid in headline_series:
        sdf = df.filter((pl.col("series_id") == sid) & (pl.col("area_code") == 5000) & pl.col("value").is_not_null())
        if sdf.height:
            row = sdf.sort("period_end").row(-1, named=True)
            headlines.append({"series": sid, "period": row["pkey"], "value": sig(row["value"]), "unit": row["unit"], "flag": row["flag"]})

    catalog = {
        "release": release,
        "modules": modules,
        "lenses": lenses,
        "commodity_sets": commodity_sets,
        "series": series_meta,
        "areas": {str(c): a.to_dict() for c, a in sorted(areas.items())},
        "flags": flags,
        "headlines": headlines,
    }
    stats["bytes"] += write_json(out_dir / "catalog.json", catalog)
    (out_dir / "geo").mkdir(parents=True, exist_ok=True)
    write_json(out_dir.parent.parent / "data" / "processed" / "geo" / "world.geojson", geometry)
    return stats
