"""Pipeline orchestration: discover → download → prepare → validate."""

from __future__ import annotations

import json
import logging
import os
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import polars as pl
import requests

from . import __version__
from .acquisition.api import FaostatAPI, resolve_mode
from .acquisition.bulk import classify_members, download, safe_extract, sha256_file
from .acquisition.catalogue import BulkDataset, fetch_catalogues, load_cached_catalogue, write_discovery_report
from .acquisition.remote_zip import read_remote_members
from .config_loader import ResolvedConfig, load_config, split_series_id
from .http import make_session
from .publication.publish import publish
from .settings import CACHE_DIR, MANIFEST_DIR, PROCESSED_DIR, PUBLIC_DATA_DIR, RAW_DIR, load_settings
from .transformation.derive import derive_all
from .transformation.geography import build_areas, build_geometry, load_geojson
from .transformation.harmonise import FLAG_STATUS, DomainSpec, harmonise_domain, read_code_list

log = logging.getLogger("agriworld.pipeline")

LICENCE = "CC BY 4.0 (FAO Database Terms of Use: https://www.fao.org/contact-us/terms/db-terms-of-use/en/)"
FR_SUFFIXES = ("CodeProduits.csv", "Codezones.csv", "Symboles.csv", "Éléments.csv", "Indicateurs.csv",
               "ItemCodes.csv", "AreaCodes.csv", "Flags.csv", "Elements.csv")
HEADLINES = ["QCL.1717.5510", "RL.6610.5110", "RL.6646.5110", "FS.210011.6132", "FS.210041.6121",
             "GT.6518.723113", "OA.3010.511", "QCL.866.5111"]


def _now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _catalogues(session: requests.Session, refresh: bool) -> tuple[dict[str, BulkDataset], dict[str, BulkDataset]]:
    settings = load_settings()
    if not refresh:
        en, fr = load_cached_catalogue("catalogue_en.json"), load_cached_catalogue("catalogue_fr.json")
        if en:
            return en, fr or {}
    return fetch_catalogues(settings.catalogue_url, session)


# --------------------------------------------------------------------------------------------
def _report_api_status(configured: bool, mode: str) -> None:
    """Make the API status visible in CI: configured credentials that fail must not go unnoticed.

    Missing or failing credentials never stop the run (bulk files remain the primary source).
    No credential value is ever written here.
    """
    if not configured:
        line = "FAOSTAT API: no credentials configured; using the public bulk files only."
    elif mode == "bulk":
        line = "FAOSTAT API: credentials are configured but authenticated access failed; using the public bulk files only."
    else:
        line = f"FAOSTAT API: authenticated access works (effective mode `{mode}`)."
    failed = configured and mode == "bulk"
    log.log(logging.WARNING if failed else logging.INFO, line)
    if os.environ.get("GITHUB_ACTIONS") == "true":
        if failed:
            print(f"::warning title=FAOSTAT API::{line}")
        summary = os.environ.get("GITHUB_STEP_SUMMARY")
        if summary:
            with open(summary, "a", encoding="utf-8") as fh:
                fh.write(f"- {line}\n")


def discover() -> dict:
    settings = load_settings()
    session = make_session()
    en, fr = fetch_catalogues(settings.catalogue_url, session)
    write_discovery_report(en, MANIFEST_DIR / "catalogue.json")
    cfg = load_config()
    api = FaostatAPI(settings, session)
    mode = resolve_mode(settings, api) if settings.mode != "bulk" else "bulk"
    selected = {c: en[c].to_dict() for c in cfg.raw["domains"] if c in en}
    missing = [c for c in cfg.raw["domains"] if c not in en]
    result = {"settings": settings.describe(), "effective_mode": mode, "datasets_available": len(en),
              "datasets_selected": list(selected), "selected_missing_from_catalogue": missing,
              "french_catalogue": bool(fr)}
    if mode != "bulk":
        result["api_groups"] = api.groups_and_domains()  # only reached with working credentials
    print(json.dumps(result, indent=2, default=str))
    _report_api_status(settings.has_api_credentials, mode)
    for code, d in selected.items():
        print(f"  {code:5} {d['date_update'][:10] if d['date_update'] else '?':10} {d['file_size']:>9}  {d['name']}")
    return result


# --------------------------------------------------------------------------------------------
def download_all(force: bool = False) -> dict:
    session = make_session()
    en, fr = _catalogues(session, refresh=True)
    cfg = load_config()
    results = {}
    for code in cfg.raw["domains"]:
        ds = en[code]
        res = download(ds.url, RAW_DIR / "en" / f"{code}.zip", session, force=force)
        results[code] = res.to_dict()
        labels_file = CACHE_DIR / "labels_fr" / f"{code}.json"
        fr_ds = fr.get(code)
        fr_meta = labels_file.with_suffix(".meta.json")
        current = fr_meta.is_file() and json.loads(fr_meta.read_text()).get("date_update") == (fr_ds.date_update if fr_ds else None)
        if fr_ds and (force or not labels_file.is_file() or not current):
            try:
                members = read_remote_members(fr_ds.url, FR_SUFFIXES, session)
                labels_file.parent.mkdir(parents=True, exist_ok=True)
                labels_file.write_text(json.dumps({k: v.decode("utf-8-sig", errors="replace") for k, v in members.items()}), encoding="utf-8")
                fr_meta.write_text(json.dumps({"url": fr_ds.url, "date_update": fr_ds.date_update, "retrieved_at": _now()}))
            except (requests.RequestException, OSError, zipfile.BadZipFile) as exc:
                log.warning("French labels for %s unavailable: %s", code, exc)
    geo = cfg.geo["natural_earth"]
    for key in ("countries_url", "disputed_url"):
        url = geo[key]
        target = RAW_DIR / "geo" / Path(url).name
        if force or not target.is_file():
            resp = session.get(url, timeout=120)
            resp.raise_for_status()
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(resp.content)
        results[f"geo:{key}"] = {"path": str(target), "url": url, "sha256": sha256_file(target), "size_bytes": target.stat().st_size}
    (MANIFEST_DIR).mkdir(parents=True, exist_ok=True)
    (CACHE_DIR / "downloads.json").write_text(json.dumps(results, indent=2))
    return results


# --------------------------------------------------------------------------------------------
def _french_labels(code: str) -> dict[str, dict[str, str]]:
    path = CACHE_DIR / "labels_fr" / f"{code}.json"
    out: dict[str, dict[str, str]] = {"item": {}, "element": {}, "area": {}, "flag": {}}
    if not path.is_file():
        return out
    for name, text in json.loads(path.read_text(encoding="utf-8")).items():
        kind = ("item" if name.endswith(("CodeProduits.csv", "Indicateurs.csv")) else
                "area" if name.endswith("Codezones.csv") else
                "flag" if name.endswith("Symboles.csv") else
                "element" if name.endswith("Éléments.csv") else None)
        if not kind:
            continue
        for row in read_code_list(text):
            vals = list(row.values())
            if len(vals) >= 2 and vals[0]:
                out[kind][vals[0].lstrip("'")] = vals[-1].replace("; ", ", ").replace(";", ",")
    return out


def _flag_descriptions(members: dict[str, Path]) -> dict[str, str]:
    path = members.get("flags")
    if not path:
        return {}
    return {r[list(r)[0]]: r[list(r)[-1]] for r in read_code_list(path.read_bytes())}


def prepare() -> dict:
    cfg: ResolvedConfig = load_config()
    session = make_session()
    en, fr = _catalogues(session, refresh=False)
    downloads = json.loads((CACHE_DIR / "downloads.json").read_text())
    raw = cfg.raw
    frames, reports, flags_en, flags_fr, labels_fr = [], {}, {}, {}, {}
    names_fr: dict[int, str] = {}
    for code, dcfg in raw["domains"].items():
        dcfg = dcfg or {}
        ds = en[code]
        archive = RAW_DIR / "en" / f"{code}.zip"
        names = zipfile.ZipFile(archive).namelist()
        roles = classify_members(names)
        files = safe_extract(archive, CACHE_DIR / "extract" / code)
        by_name = {f.name: f for f in files}
        members = {role: by_name[n] for role, n in roles.items() if n}
        spec = DomainSpec(
            code=code,
            item_column=dcfg.get("item_column", "Item Code"),
            item_label_column=dcfg.get("item_label_column", "Item"),
            filters={k: str(v) for k, v in (dcfg.get("filters") or {}).items()},
            period_type="census" if dcfg.get("period_type") == "census" else "annual",
        )
        wanted = {(i, e): sid for i, e, sid in cfg.base_series.get(code, [])}
        log.info("Harmonising %s (%d series)", code, len(wanted))
        df, rep = harmonise_domain(
            members["data"], spec, wanted,
            release_id=f"{code}:{(ds.date_update or '')[:10]}", source_url=ds.url, last_update=ds.date_update,
            unit_conversions=raw.get("unit_conversions", {}), projections=raw.get("projections", {}),
            max_reference_year=int(raw["max_reference_year"]),
        )
        if rep["missing_series"]:
            raise RuntimeError(f"{code}: configured series not found in source: {rep['missing_series']}")
        frames.append(df)
        dl = downloads.get(code, {})
        rep.update(source_url=ds.url, dataset_name=ds.name, catalogue_date_update=ds.date_update,
                   catalogue_file_rows=ds.file_rows, downloaded_at=dl.get("downloaded_at"), sha256=dl.get("sha256"),
                   size_bytes=dl.get("size_bytes"), etag=dl.get("etag"), last_modified=dl.get("last_modified"),
                   licence=LICENCE,
                   areas=df.filter(pl.col("value").is_not_null())["area_code"].n_unique(),
                   period_min=df["period_start"].min(), period_max=df.filter(pl.col("status") != "projection")["period_end"].max(),
                   transformations=["safe ZIP extraction", "UTF-8 validation", "schema validation",
                                    "filter configured item/element codes" + (f" and {spec.filters}" if spec.filters else ""),
                                    "period parsing", "censored value parsing", "flag → status mapping",
                                    "unit harmonisation", "projection labelling"])
        reports[code] = rep
        for k, v in _flag_descriptions(members).items():
            flags_en.setdefault(k, v)
        fr_labels = _french_labels(code)
        labels_fr[code] = fr_labels
        for k, v in fr_labels["flag"].items():
            flags_fr.setdefault(k, v)
        for k, v in fr_labels["area"].items():
            if k.isdigit():
                names_fr.setdefault(int(k), v)

    obs = pl.concat(frames, how="vertical_relaxed")
    derived = derive_all(obs, cfg.derived)
    obs_all = pl.concat([obs, derived.select(obs.columns)], how="vertical_relaxed")

    # Areas and geometry
    area_rows = {}
    for row in obs.select("area_code", "m49", "area_label").unique(subset=["area_code"], keep="first").iter_rows():
        area_rows[int(row[0])] = {"m49": row[1], "name": row[2]}
    areas = build_areas(area_rows, names_fr, cfg.geo)
    ne = cfg.geo["natural_earth"]
    geometry, geo_report = build_geometry(
        load_geojson(RAW_DIR / "geo" / Path(ne["countries_url"]).name),
        load_geojson(RAW_DIR / "geo" / Path(ne["disputed_url"]).name), areas, cfg.geo)
    obs_all = obs_all.with_columns(
        iso3=pl.col("area_code").replace_strict({c: a.iso3 for c, a in areas.items()}, default=None, return_dtype=pl.Utf8))

    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    obs_all.write_parquet(PROCESSED_DIR / "observations.parquet", compression="zstd")

    # Series metadata
    series_meta: dict[str, dict] = {}
    first = obs_all.group_by("series_id").agg(
        pl.col("domain_code").first(), pl.col("item_code").first(), pl.col("item_label").first(),
        pl.col("element_code").first(), pl.col("element_label").first(), pl.col("unit").first(),
        pl.col("unit").n_unique().alias("n_units"), pl.col("period_type").first(),
        pl.col("source_url").first(), pl.col("last_update").first(), pl.col("transformations").first(),
        pl.col("flag").drop_nulls().unique().alias("flags_used"),
    )
    derived_by_id = {d.series_id: d for d in cfg.derived}
    for r in first.iter_rows(named=True):
        sid = r["series_id"]
        fr_l = labels_fr.get(r["domain_code"], {"item": {}, "element": {}})
        meta = {
            "domain": r["domain_code"], "domain_name": en[r["domain_code"]].name,
            "item_code": r["item_code"], "item": {"en": r["item_label"], "fr": fr_l["item"].get(r["item_code"])},
            "element_code": r["element_code"],
            "element": {"en": r["element_label"], "fr": fr_l["element"].get(r["element_code"])},
            "unit": r["unit"], "period_type": r["period_type"], "source_url": r["source_url"],
            "last_update": r["last_update"], "flags_used": sorted(r["flags_used"]),
        }
        if r["n_units"] > 1:
            raise RuntimeError(f"Series {sid} mixes units after harmonisation")
        if sid in derived_by_id:
            d = derived_by_id[sid]
            meta.update(derived=d.op, inputs=d.inputs, formula=r["transformations"], lens=d.lens)
            base = d.inputs[0]
            bd, bi, _ = split_series_id(base)
            meta["item"] = {"en": obs.filter(pl.col("series_id") == base)["item_label"][0], "fr": labels_fr.get(bd, {"item": {}})["item"].get(bi)}
        proj = raw.get("projections", {}).get(sid)
        if proj:
            meta["projection_note"] = proj["note"]
        series_meta[sid] = meta

    flags = {k: {"en": flags_en.get(k, k), "fr": flags_fr.get(k), "status": FLAG_STATUS.get(k, "unflagged")} for k in sorted(set(FLAG_STATUS) | set(flags_en))}
    release = {
        "pipeline_version": __version__, "prepared_at": _now(),
        "datasets": {c: {"name": r["dataset_name"], "date_update": r["catalogue_date_update"], "url": r["source_url"],
                         "downloaded_at": r["downloaded_at"], "sha256": r["sha256"]} for c, r in reports.items()},
        "max_reference_year": raw["max_reference_year"], "licence": LICENCE,
        "boundaries": f"Natural Earth {ne['version']} (public domain); not reviewed or approved by FAO or the UN",
    }
    stats = publish(obs_all, series_meta, areas, cfg.lenses, raw["modules"], raw["commodity_sets"], flags,
                    release, geometry, PUBLIC_DATA_DIR, HEADLINES)

    manifest = {
        "generated_at": _now(), "pipeline_version": __version__, "settings": load_settings().describe(),
        "datasets": reports, "derived_series": [d.series_id for d in cfg.derived],
        "observations_total": obs_all.height, "observations_published": int(obs_all.filter(~pl.col("status").is_in(["projection", "forecast"])).height),
        "series_total": obs_all["series_id"].n_unique(),
        "areas_total": len(areas), "areas_by_kind": {k: sum(1 for a in areas.values() if a.kind == k) for k in {a.kind for a in areas.values()}},
        "geography": geo_report, "published_assets": stats,
        "parquet": {"path": "data/processed/observations.parquet", "sha256": sha256_file(PROCESSED_DIR / "observations.parquet")},
    }
    MANIFEST_DIR.mkdir(parents=True, exist_ok=True)
    (MANIFEST_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2, default=str), encoding="utf-8")
    log.info("Prepared %d observations in %d series; published %d series files, %d area files (%.1f MB)",
             obs_all.height, manifest["series_total"], stats["series_files"], stats["area_files"], stats["bytes"] / 1e6)
    return manifest
