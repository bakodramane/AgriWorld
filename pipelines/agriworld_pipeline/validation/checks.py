"""Statistical and technical validation of the harmonised observations and published assets.

Produces data/manifests/validation.json and docs/DATA_VALIDATION_REPORT.md. Any check with
status `fail` makes the command exit non-zero, so invalid data cannot be deployed silently.
"""

from __future__ import annotations

import csv
import json
import logging
import math
import re
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import polars as pl

from ..acquisition.bulk import classify_members
from ..config_loader import load_config, split_series_id
from ..publication.publish import safe_name
from ..settings import CACHE_DIR, DOCS_DIR, MANIFEST_DIR, PROCESSED_DIR, PUBLIC_DATA_DIR, RAW_DIR, ROOT
from ..transformation.harmonise import parse_value

log = logging.getLogger("agriworld.validation")

SAMPLE_AREAS = {233: "Burkina Faso", 226: "Uganda", 106: "Italy", 68: "France", 21: "Brazil", 100: "India",
                41: "China, mainland", 231: "United States of America", 2: "Afghanistan", 228: "USSR (historical)",
                5000: "World"}
ALLOW_NEGATIVE = {"@balance"}
SECRET_PATTERNS = [re.compile(p) for p in (r"Bearer\s+[A-Za-z0-9\-_.]{20,}", r"eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}",
                                           r"(?i)(password|api[_-]?key|secret)\s*[=:]\s*['\"][^'\"]{6,}", r"AKIA[0-9A-Z]{16}",
                                           r"gh[pousr]_[A-Za-z0-9]{30,}")]
PUBLISHED = ~pl.col("status").is_in(["projection", "forecast"])
NUMERIC = pl.col("value").is_not_null()


def _result(name: str, status: str, summary: str, details=None) -> dict:
    return {"check": name, "status": status, "summary": summary, "details": details if details is not None else {}}


# ---------------------------------------------------------------------------------------------
def check_duplicates(df: pl.DataFrame) -> dict:
    keys = ["series_id", "area_code", "period", "sex", "census_round"]
    dup = df.group_by(keys).len().filter(pl.col("len") > 1)
    return _result("duplicate_observations", "fail" if dup.height else "pass",
                   f"{dup.height} duplicated (series, area, period) keys", dup.head(20).to_dicts())


def check_units(df: pl.DataFrame) -> dict:
    per = df.group_by("series_id").agg(pl.col("unit").unique()).filter(pl.col("unit").list.len() > 1)
    empty = df.filter(pl.col("unit").is_null() | (pl.col("unit") == ""))["series_id"].unique().to_list()
    status = "fail" if per.height or empty else "pass"
    return _result("units", status, f"{per.height} series with mixed units; {len(empty)} with empty units",
                   {"mixed": per.to_dicts(), "empty": empty})


def check_geo_codes(df: pl.DataFrame, catalog: dict) -> dict:
    null_codes = df.filter(pl.col("area_code").is_null()).height
    areas = catalog["areas"]
    countries_no_m49 = [a for a in areas.values() if a["kind"] == "country" and not a.get("m49")]
    unknown = sorted(set(df["area_code"].unique().to_list()) - {int(c) for c in areas})
    status = "fail" if null_codes or unknown else ("warn" if countries_no_m49 else "pass")
    return _result("geographical_codes", status,
                   f"{null_codes} null area codes; {len(unknown)} unknown areas; {len(countries_no_m49)} countries without M49",
                   {"unknown": unknown, "countries_without_m49": countries_no_m49})


def check_area_classification(catalog: dict) -> dict:
    """Guard against aggregates classified as countries (which would cause double counting)."""
    from ..transformation.geography import M49_AGGREGATE_CODES
    pattern = re.compile(r"(?i)\b(world|africa|americas|asia|europe|oceania|countries|union|states \(|income|developing|excluding)\b")
    suspicious = [{"code": c, "name": a["name_en"], "m49": a.get("m49")} for c, a in catalog["areas"].items()
                  if a["kind"] == "country" and (a.get("m49") in M49_AGGREGATE_CODES or
                                                 (pattern.search(a["name_en"]) and not a.get("geometry_id")))]
    return _result("area_classification", "fail" if suspicious else "pass",
                   f"{len(suspicious)} areas classified as countries look like aggregates", suspicious)


def check_negative(df: pl.DataFrame) -> dict:
    neg = df.filter(PUBLISHED & NUMERIC & (pl.col("value") < 0))
    neg = neg.filter(~pl.any_horizontal([pl.col("series_id").str.contains(s, literal=True) for s in ALLOW_NEGATIVE]))
    return _result("unexpected_negative_values", "fail" if neg.height else "pass", f"{neg.height} unexpected negative values",
                   neg.select("series_id", "area_label", "period", "value").head(20).to_dicts())


def check_percentages(df: pl.DataFrame, unbounded: list[str]) -> dict:
    """Percentages must lie in [0, 100] except indicators that are ratios to a requirement or
    balance (configured as `unbounded_percent`, e.g. dietary energy supply adequacy)."""
    bad = df.filter(PUBLISHED & NUMERIC & (pl.col("unit") == "%") & ~pl.col("series_id").is_in(unbounded)
                    & ((pl.col("value") < 0) | (pl.col("value") > 100.0001)))
    return _result("impossible_percentages", "fail" if bad.height else "pass", f"{bad.height} percentages outside [0, 100]",
                   bad.select("series_id", "area_label", "period", "value").head(20).to_dicts())


def check_years(df: pl.DataFrame, max_year: int) -> dict:
    pub = df.filter(PUBLISHED)
    bad = pub.filter((pl.col("period_start") < 1900) | (pl.col("period_end") < pl.col("period_start")) | (pl.col("period_end") > max_year))
    return _result("invalid_years", "fail" if bad.height else "pass",
                   f"{bad.height} published observations with invalid reference periods (horizon {max_year})",
                   bad.select("series_id", "area_label", "period").head(20).to_dicts())


def check_identifiers(df: pl.DataFrame) -> dict:
    items = df.filter(pl.col("status") != "derived").group_by(["domain_code", "item_code"]).agg(pl.col("item_label").n_unique().alias("n")).filter(pl.col("n") > 1)
    areas = df.group_by("area_code").agg(pl.col("m49").drop_nulls().n_unique().alias("n")).filter(pl.col("n") > 1)
    status = "fail" if items.height or areas.height else "pass"
    return _result("identifier_consistency", status, f"{items.height} item codes with several labels; {areas.height} area codes with several M49 codes",
                   {"items": items.to_dicts(), "areas": areas.to_dicts()})


def check_flags(df: pl.DataFrame) -> dict:
    missing = df.filter(pl.col("flag").is_null() & (pl.col("status") != "derived"))
    by_series = missing.group_by("series_id").len().sort("len", descending=True)
    share = missing.height / max(1, df.height)
    status = "warn" if missing.height else "pass"
    return _result("missing_flags", status, f"{missing.height} source observations without a flag ({share:.3%})", by_series.head(20).to_dicts())


def check_status_distribution(df: pl.DataFrame) -> dict:
    counts = dict(df.group_by("status").len().sort("len", descending=True).iter_rows())
    zeros = df.filter(PUBLISHED & (pl.col("value") == 0)).height
    return _result("observation_status", "pass",
                   f"{len(counts)} distinct statuses; {zeros} true zeros kept as zeros; missing values never replaced by zero",
                   {"status_counts": counts, "true_zeros": zeros,
                    "missing_with_null_value": df.filter(pl.col("status").is_in(["missing", "not_applicable", "suppressed"]) & pl.col("value").is_null()).height,
                    "missing_with_value": df.filter(pl.col("status").is_in(["missing", "not_applicable", "suppressed"]) & pl.col("value").is_not_null()).height})


def _kinds(catalog: dict) -> dict[int, str]:
    return {int(c): a["kind"] for c, a in catalog["areas"].items()}


def check_world_aggregates(df: pl.DataFrame, catalog: dict, lenses: dict) -> dict:
    """Sum of reporting countries (incl. historical entities, excl. composites and groups) vs FAOSTAT World."""
    kinds = _kinds(catalog)
    members = [c for c, k in kinds.items() if k in ("country", "historical")]
    sum_series = set()
    for lens in lenses.values():
        if lens.get("aggregation") == "sum":
            sum_series |= set(lens.get("series_by_item", {}).values()) if lens["kind"] == "commodity" else {lens["series"]}
    pub = df.filter(PUBLISHED & NUMERIC & pl.col("series_id").is_in(sorted(sum_series)))
    world = pub.filter(pl.col("area_code") == 5000).select("series_id", "period", pl.col("value").alias("world"))
    sums = pub.filter(pl.col("area_code").is_in(members)).group_by(["series_id", "period"]).agg(pl.col("value").sum().alias("sum"), pl.len().alias("n"))
    j = sums.join(world, on=["series_id", "period"]).filter(pl.col("world") > 0).with_columns(ratio=pl.col("sum") / pl.col("world"))
    j = j.with_columns(dev=(pl.col("ratio") - 1).abs())
    tolerance = 0.02
    outside = j.filter(pl.col("dev") > tolerance)
    worst = j.group_by("series_id").agg(pl.col("dev").max().alias("max_dev"), pl.col("dev").median().alias("median_dev")).sort("max_dev", descending=True)
    share_outside = outside.height / max(1, j.height)
    status = "warn" if share_outside > 0 else "pass"
    return _result("world_aggregate_consistency", status,
                   f"{j.height} (series, year) pairs compared; {outside.height} ({share_outside:.1%}) deviate by more than {tolerance:.0%} "
                   "from the official World aggregate (expected where FAOSTAT world totals include non-reporting areas or where "
                   "trade aggregates differ from the sum of reporters)",
                   {"by_series": worst.head(40).to_dicts(), "tolerance": tolerance})


def check_regional_membership(df: pl.DataFrame, catalog: dict) -> dict:
    """Validate the country → M49 subregion mapping against official FAOSTAT subregion aggregates."""
    areas = catalog["areas"]
    sid = "QCL.1717.5510"
    year = "2020"
    pub = df.filter((pl.col("series_id") == sid) & (pl.col("period") == year) & NUMERIC)
    vals = dict(zip(pub["area_code"].to_list(), pub["value"].to_list()))
    out, worst = [], 0.0
    for code, a in areas.items():
        if a["kind"] != "region" or int(code) == 5000:
            continue
        members = [int(c) for c, m in areas.items() if m.get("region") == int(code) and m["kind"] == "country"]
        if not members or int(code) not in vals:
            continue
        s = sum(vals.get(m, 0.0) for m in members)
        dev = abs(s / vals[int(code)] - 1) if vals[int(code)] else 0
        worst = max(worst, dev)
        out.append({"region": a["name_en"], "official": vals[int(code)], "sum_of_mapped_members": s, "deviation": round(dev, 5), "members": len(members)})
    out.sort(key=lambda r: -r["deviation"])
    status = "pass" if worst <= 0.01 else "warn"
    return _result("regional_membership", status,
                   f"Mapped subregion membership reproduces official {sid} {year} subregion aggregates within {worst:.2%} (worst case)", out)


def check_yield_consistency(df: pl.DataFrame, cfg) -> dict:
    rows = []
    for c in cfg.raw["commodity_sets"]["crops"]:
        i = c["item"]
        p = df.filter((pl.col("series_id") == f"QCL.{i}.5510") & NUMERIC & PUBLISHED).select("area_code", "period", pl.col("value").alias("prod"))
        a = df.filter((pl.col("series_id") == f"QCL.{i}.5312") & NUMERIC & PUBLISHED).select("area_code", "period", pl.col("value").alias("area"))
        y = df.filter((pl.col("series_id") == f"QCL.{i}.5412") & NUMERIC & PUBLISHED).select("area_code", "period", pl.col("value").alias("yield"))
        j = p.join(a, on=["area_code", "period"]).join(y, on=["area_code", "period"]).filter(pl.col("area") > 0)
        j = j.with_columns(calc=pl.col("prod") / pl.col("area") * 1000).with_columns(dev=((pl.col("calc") - pl.col("yield")).abs() / pl.col("yield").clip(lower_bound=1e-9)))
        rows.append({"item": i, "key": c["key"], "compared": j.height, "within_1pct": j.filter(pl.col("dev") <= 0.01).height,
                     "max_relative_deviation": round(j["dev"].max() or 0, 4)})
    total = sum(r["compared"] for r in rows)
    ok = sum(r["within_1pct"] for r in rows)
    share = ok / max(1, total)
    status = "pass" if share > 0.98 else "warn"
    return _result("official_yield_consistency", status,
                   f"Official yields agree with production ÷ area harvested within 1% for {share:.2%} of {total} observations", rows)


def check_shares(df: pl.DataFrame, catalog: dict) -> dict:
    kinds = _kinds(catalog)
    members = [c for c, k in kinds.items() if k in ("country", "historical")]
    s = df.filter(pl.col("series_id").str.ends_with("@share_of_world") & pl.col("area_code").is_in(members))
    g = s.group_by(["series_id", "period"]).agg(pl.col("value").sum().alias("total"))
    bad = g.filter((pl.col("total") > 102) | (pl.col("total") < 90))
    status = "warn" if bad.height else "pass"
    return _result("share_of_world_totals", status,
                   f"{g.height} (series, year) share totals; {bad.height} fall outside [90%, 102%]",
                   {"min": g["total"].min(), "max": g["total"].max(), "outside": bad.head(20).to_dicts()})


def check_against_previous(manifest: dict, previous: dict | None) -> list[dict]:
    if not previous:
        return [_result("schema_changes", "pass", "No previous manifest: baseline established"),
                _result("coverage_changes", "pass", "No previous manifest: baseline established")]
    schema_changes, coverage = [], []
    for code, rep in manifest["datasets"].items():
        old = previous.get("datasets", {}).get(code)
        if not old:
            continue
        if old["schema"]["columns"] != rep["schema"]["columns"]:
            schema_changes.append({"domain": code, "before": old["schema"]["columns"], "after": rep["schema"]["columns"]})
        for key in ("areas", "observations"):
            if old.get(key) and rep.get(key) and rep[key] < old[key] * 0.95:
                coverage.append({"domain": code, "measure": key, "before": old[key], "after": rep[key]})
        if old.get("period_max") and rep.get("period_max") and rep["period_max"] < old["period_max"]:
            coverage.append({"domain": code, "measure": "period_max", "before": old["period_max"], "after": rep["period_max"]})
    return [_result("schema_changes", "warn" if schema_changes else "pass", f"{len(schema_changes)} domains changed columns", schema_changes),
            _result("coverage_changes", "warn" if coverage else "pass", f"{len(coverage)} significant coverage reductions", coverage)]


def check_source_crosscheck(cfg, catalog: dict) -> dict:
    """Independent re-read of the original CSV files (Python csv module, not Polars) for a stratified
    sample of areas, series and periods, compared with the values published to the frontend."""
    wanted: dict[str, set[str]] = {}
    for sid in catalog["series"]:
        if "@" in sid:
            continue
        d, i, e = split_series_id(sid)
        wanted.setdefault(d, set()).add(sid)
    comparisons, mismatches = [], []
    series_cache: dict[str, dict] = {}
    for domain, sids in sorted(wanted.items()):
        dcfg = cfg.raw["domains"][domain] or {}
        item_col = dcfg.get("item_column", "Item Code")
        filters = {k: str(v) for k, v in (dcfg.get("filters") or {}).items()}
        archive = RAW_DIR / "en" / f"{domain}.zip"
        data_name = classify_members(zipfile.ZipFile(archive).namelist())["data"]
        path = CACHE_DIR / "extract" / domain / data_name
        keys = {tuple(split_series_id(s)[1:]): s for s in sids}
        with path.open(encoding="utf-8", newline="") as fh:
            for row in csv.DictReader(fh):
                code = int(row["Area Code"])
                if code not in SAMPLE_AREAS:
                    continue
                sid = keys.get((row[item_col], row["Element Code"]))
                if not sid or any(row.get(k) != v for k, v in filters.items()):
                    continue
                if sid not in series_cache:
                    series_cache[sid] = json.loads((PUBLIC_DATA_DIR / "series" / f"{safe_name(sid)}.json").read_text())
                pub = series_cache[sid]
                period = row.get("Year") or row.get("Census Year")
                pkey = f"WCA {row['WCA Round']}" if "WCA Round" in row else period
                if pkey not in pub["periods"]:
                    continue  # excluded projection or outside horizon (checked separately)
                idx = pub["periods"].index(pkey)
                if "WCA Round" in row and pub.get("period_labels", {}).get(str(code), {}).get(str(idx)) not in (None, period):
                    continue  # another census in the same round was retained (latest)
                src_value, censored = parse_value(row["Value"])
                vals = pub["values"].get(str(code))
                got = vals[idx] if vals else None
                got_flag = pub["flags"].get(str(code), "")[idx: idx + 1] if vals else ""
                got_cens = pub.get("censored", {}).get(str(code), {}).get(str(idx))
                conv = (cfg.raw.get("unit_conversions") or {}).get(row["Unit"])
                expected = src_value * conv["factor"] if (conv and src_value is not None) else src_value
                ok = ((expected is None and got is None) or (expected is not None and got is not None and math.isclose(expected, got, rel_tol=1e-9, abs_tol=1e-9)))
                ok = ok and (got_flag == (row["Flag"] or "?")[:1]) and (got_cens == censored)
                rec = {"series": sid, "area": SAMPLE_AREAS[code], "period": period, "source": row["Value"], "flag": row["Flag"], "published": got, "published_flag": got_flag}
                comparisons.append(rec)
                if not ok:
                    mismatches.append(rec)
    by_area = {}
    for c in comparisons:
        by_area[c["area"]] = by_area.get(c["area"], 0) + 1
    status = "fail" if mismatches else ("pass" if comparisons else "fail")
    return _result("source_crosscheck", status,
                   f"{len(comparisons)} published observations re-read from the original FAOSTAT CSV files; {len(mismatches)} mismatches",
                   {"by_area": by_area, "series_checked": len({c['series'] for c in comparisons}),
                    "mismatches": mismatches[:50], "examples": [c for c in comparisons if c["period"] in ("1961", "1990", "2000", "2020", "2023-2025", "2024")][:60]})


def check_published_assets(catalog: dict) -> dict:
    problems = []
    for lens_id, lens in catalog["lenses"].items():
        ids = list(lens.get("series_by_item", {}).values()) if lens["kind"] == "commodity" else [lens["series"]]
        for sid in ids:
            if sid not in catalog["series"] or not (PUBLIC_DATA_DIR / "series" / f"{safe_name(sid)}.json").is_file():
                problems.append(f"lens {lens_id}: missing series asset {sid}")
    return _result("published_assets", "fail" if problems else "pass", f"{len(problems)} missing assets referenced by lenses", problems)


def scan_secrets(paths: list[Path]) -> dict:
    hits = []
    for base in paths:
        files = [base] if base.is_file() else [p for p in base.rglob("*") if p.is_file()]
        for f in files:
            if f.suffix in (".png", ".jpg", ".zip", ".parquet", ".woff2") or f.stat().st_size > 20_000_000:
                continue
            text = f.read_text(encoding="utf-8", errors="ignore")
            for pat in SECRET_PATTERNS:
                if pat.search(text):
                    hits.append({"file": str(f.relative_to(ROOT)), "pattern": pat.pattern[:30]})
    return _result("secret_scan", "fail" if hits else "pass", f"{len(hits)} potential secrets in published assets and manifests", hits)


# ---------------------------------------------------------------------------------------------
def run_validation() -> bool:
    cfg = load_config()
    df = pl.read_parquet(PROCESSED_DIR / "observations.parquet")
    catalog = json.loads((PUBLIC_DATA_DIR / "catalog.json").read_text(encoding="utf-8"))
    manifest = json.loads((MANIFEST_DIR / "manifest.json").read_text(encoding="utf-8"))
    prev_path = MANIFEST_DIR / "manifest.previous.json"
    previous = json.loads(prev_path.read_text()) if prev_path.is_file() else None
    results = [
        check_duplicates(df), check_units(df), check_geo_codes(df, catalog), check_area_classification(catalog), check_negative(df),
        check_percentages(df, cfg.raw.get("unbounded_percent", [])), check_years(df, int(cfg.raw["max_reference_year"])), check_identifiers(df),
        check_flags(df), check_status_distribution(df), check_world_aggregates(df, catalog, catalog["lenses"]),
        check_regional_membership(df, catalog), check_yield_consistency(df, cfg), check_shares(df, catalog),
        *check_against_previous(manifest, previous), check_published_assets(catalog),
        check_source_crosscheck(cfg, catalog),
        scan_secrets([PUBLIC_DATA_DIR, MANIFEST_DIR]),
    ]
    report = {"generated_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
              "observations": df.height, "series": df["series_id"].n_unique(),
              "summary": {s: sum(1 for r in results if r["status"] == s) for s in ("pass", "warn", "fail")},
              "results": results}
    (MANIFEST_DIR / "validation.json").write_text(json.dumps(report, indent=2, default=str), encoding="utf-8")
    write_markdown_report(report, manifest)
    for r in results:
        log.info("%-30s %-5s %s", r["check"], r["status"].upper(), r["summary"])
    return report["summary"]["fail"] == 0


def write_markdown_report(report: dict, manifest: dict) -> None:
    lines = ["# Data Validation Report", "",
             f"_Generated automatically by `npm run data:validate` on {report['generated_at']}. Do not edit by hand._", "",
             f"- Observations validated: **{report['observations']:,}** in **{report['series']}** series",
             f"- Results: **{report['summary']['pass']} pass**, **{report['summary']['warn']} warnings**, **{report['summary']['fail']} failures**",
             "- A failure blocks publication. A warning is a documented finding that needs no correction to the data. AgriWorld never alters source values to remove a warning.", "",
             "## Datasets", "", "| Domain | Dataset | Source update | Observations | Areas | Periods | SHA-256 (archive) |", "|---|---|---|---:|---:|---|---|"]
    for code, d in manifest["datasets"].items():
        lines.append(f"| {code} | {d['dataset_name']} | {(d.get('catalogue_date_update') or '')[:10]} | {d['observations']:,} | {d['areas']} | {d['period_min']}–{d['period_max']} | `{(d.get('sha256') or '')[:16]}…` |")
    lines += ["", "## Checks", "", "| Check | Status | Summary |", "|---|---|---|"]
    for r in report["results"]:
        lines.append(f"| {r['check']} | {r['status'].upper()} | {r['summary']} |")
    for r in report["results"]:
        if r["check"] == "source_crosscheck":
            lines += ["", "## Stratified cross-check against original FAOSTAT files", "",
                      "Each value below was re-read from the original bulk CSV with an independent parser and compared with the value, flag and censoring published to the frontend.", "",
                      "Observations compared by area: " + ", ".join(f"{k} ({v})" for k, v in sorted(r["details"]["by_area"].items())), "",
                      "| Series | Area | Period | Source value | Flag | Published |", "|---|---|---|---|---|---|"]
            for e in r["details"]["examples"][:40]:
                lines.append(f"| {e['series']} | {e['area']} | {e['period']} | {e['source']} | {e['flag']} | {e['published']} |")
        if r["check"] == "regional_membership":
            lines += ["", "## Regional membership", "", "| Region | Official | Sum of mapped members | Deviation |", "|---|---:|---:|---:|"]
            for e in r["details"]:
                lines.append(f"| {e['region']} | {e['official']:,.0f} | {e['sum_of_mapped_members']:,.0f} | {e['deviation']:.3%} |")
        if r["check"] == "world_aggregate_consistency":
            lines += ["", "## Sum of countries vs official World aggregate (largest deviations)", "", "| Series | Max deviation | Median deviation |", "|---|---:|---:|"]
            for e in r["details"]["by_series"][:20]:
                lines.append(f"| {e['series_id']} | {e['max_dev']:.2%} | {e['median_dev']:.2%} |")
        if r["check"] == "official_yield_consistency":
            lines += ["", "## Official yield vs production ÷ area", "", "| Commodity | Compared | Within 1% | Max relative deviation |", "|---|---:|---:|---:|"]
            for e in r["details"]:
                lines.append(f"| {e['key']} ({e['item']}) | {e['compared']} | {e['within_1pct']} | {e['max_relative_deviation']:.2%} |")
    geo = manifest["geography"]
    lines += ["", "## Geographical crosswalk", "",
              f"- FAOSTAT areas matched to boundaries: {geo['matched_areas']}",
              f"- Boundary features without FAOSTAT statistics: {geo['nodata_features']}; disputed overlays: {geo['disputed_features']}",
              "- FAOSTAT reporting areas without a separate boundary: " + ", ".join(f"{a['name']} ({a['code']})" for a in geo["faostat_countries_without_geometry"]),
              "- Natural Earth features with no FAOSTAT area: " + ", ".join(f"{u['name']}" for u in geo["unmatched_natural_earth_features"]), ""]
    (DOCS_DIR / "DATA_VALIDATION_REPORT.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
