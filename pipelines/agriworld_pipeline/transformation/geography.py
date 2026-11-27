"""Geographical crosswalk: FAOSTAT area code ↔ UN M49 ↔ ISO 3166 alpha-3 ↔ map geometry."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from pathlib import Path

from shapely.geometry import mapping, shape
from shapely.ops import unary_union

log = logging.getLogger("agriworld.geography")


@dataclass
class Area:
    code: int
    m49: str | None
    name_en: str
    name_fr: str | None = None
    kind: str = "country"  # country | region | group | composite | historical
    iso3: str | None = None
    geometry_id: str | None = None
    region: int | None = None       # FAOSTAT M49 subregion aggregate code
    continent: int | None = None    # FAOSTAT M49 region aggregate code
    successors: list[int] = field(default_factory=list)
    valid_until: int | None = None
    note: str | None = None

    def to_dict(self) -> dict:
        return {k: v for k, v in self.__dict__.items() if v not in (None, [], "")}


def normalise_m49(raw: str | None) -> str | None:
    if raw is None:
        return None
    text = str(raw).strip().lstrip("'")
    return text or None


# UN M49 codes of geographical regions and groupings (never individual countries).
M49_AGGREGATE_CODES = {"001", "002", "005", "009", "011", "013", "014", "015", "017", "018", "019", "021", "029",
                       "030", "034", "035", "039", "053", "054", "057", "061", "142", "143", "145", "150", "151",
                       "154", "155", "202", "419"}


def classify_area(code: int, geo_cfg: dict, name: str = "", m49: str | None = None) -> str:
    if code < 5000 and normalise_m49(m49) in M49_AGGREGATE_CODES:
        return "group"   # aggregates with FAOSTAT codes below 5000, e.g. 420 Sub-Saharan Africa (M49 202)
    if "excluding intra-trade" in name.lower() or code in geo_cfg.get("group_codes", []):
        return "group"   # trade-specific aggregates (e.g. EU (15) excluding intra-trade, code 266)
    if code in geo_cfg.get("composite_areas", {}):
        return "composite"
    if code in geo_cfg.get("historical_entities", {}):
        return "historical"
    if code >= 5000:
        regions = geo_cfg.get("regions", {})
        region_codes = set(regions) | {s for r in regions.values() for s in r["subregions"]} | {5000}
        return "region" if code in region_codes else "group"
    return "country"


def build_areas(area_rows: dict[int, dict], names_fr: dict[int, str], geo_cfg: dict) -> dict[int, Area]:
    """area_rows: {code: {'m49': str, 'name': str}} collected from the harmonised observations."""
    areas: dict[int, Area] = {}
    for code, row in sorted(area_rows.items()):
        kind = classify_area(code, geo_cfg, row["name"], row.get("m49"))
        a = Area(code=code, m49=normalise_m49(row.get("m49")), name_en=row["name"], name_fr=names_fr.get(code), kind=kind)
        if kind == "historical":
            h = geo_cfg["historical_entities"][code]
            a.successors, a.valid_until = list(h["successors"]), int(h["until"])
        if kind == "composite":
            a.note = geo_cfg["composite_areas"][code]["note"]
        areas[code] = a
    return areas


def build_geometry(countries_geojson: dict, disputed_geojson: dict, areas: dict[int, Area], geo_cfg: dict) -> tuple[dict, dict]:
    """Return (feature collection for the map, crosswalk report).

    Each output feature has properties: id (geometry id), kind (country | nodata | disputed),
    area (FAOSTAT code, for countries), name, lx/ly (label point).
    """
    overrides = geo_cfg.get("m49_overrides", {})
    no_data = geo_cfg.get("no_data_labels", {})
    by_m49 = {a.m49: a for a in areas.values() if a.kind == "country" and a.m49}
    subregion_map = geo_cfg.get("ne_subregion_to_fao", {})
    continent_of = {s: r for r, spec in geo_cfg.get("regions", {}).items() for s in spec["subregions"]}

    grouped: dict[int, list] = {}
    label_points: dict[int, tuple[float, float, float]] = {}
    nodata_features, unmatched = [], []
    for feat in countries_geojson["features"]:
        p = feat["properties"]
        a3 = p.get("ADM0_A3")
        m49 = overrides.get(a3) or (p.get("ISO_N3_EH") if p.get("ISO_N3_EH") not in (None, "-99") else None)
        area = by_m49.get(m49.zfill(3)) if m49 else None
        if area is None:
            name = no_data.get(a3, p.get("NAME_EN") or p.get("ADMIN"))
            nodata_features.append({"type": "Feature", "geometry": feat["geometry"],
                                    "properties": {"id": f"ne-{a3}", "kind": "nodata", "name": name,
                                                   "lx": p.get("LABEL_X"), "ly": p.get("LABEL_Y")}})
            if a3 not in no_data:
                unmatched.append({"ne_a3": a3, "name": p.get("ADMIN"), "iso_n3": m49})
            continue
        grouped.setdefault(area.code, []).append(shape(feat["geometry"]))
        if not area.iso3 and p.get("ISO_A3_EH") not in (None, "-99") and a3 not in overrides:
            area.iso3 = p["ISO_A3_EH"]
        if area.region is None and p.get("SUBREGION") in subregion_map and a3 not in overrides:
            area.region = int(subregion_map[p["SUBREGION"]])
            area.continent = continent_of.get(area.region)
        # Use the label point of the largest contributing feature
        weight = shape(feat["geometry"]).area
        if p.get("LABEL_X") is not None and weight > label_points.get(area.code, (0, 0, -1))[2]:
            label_points[area.code] = (p["LABEL_X"], p["LABEL_Y"], weight)

    features = []
    for code, geoms in sorted(grouped.items()):
        area = areas[code]
        area.geometry_id = f"fao-{code}"
        geom = unary_union(geoms) if len(geoms) > 1 else geoms[0]
        lx, ly, _ = label_points.get(code, (geom.representative_point().x, geom.representative_point().y, 0))
        features.append({"type": "Feature", "geometry": mapping(geom),
                         "properties": {"id": area.geometry_id, "kind": "country", "area": code,
                                        "name": area.name_en, "lx": round(lx, 3), "ly": round(ly, 3)}})

    wanted = set(geo_cfg.get("disputed_overlay", []))
    disputed = []
    for feat in disputed_geojson["features"]:
        p = feat["properties"]
        name = p.get("BRK_NAME")
        if name in wanted:
            disputed.append({"type": "Feature", "geometry": feat["geometry"],
                             "properties": {"id": f"disputed-{p.get('BRK_A3') or name}", "kind": "disputed",
                                            "name": name, "note": p.get("NOTE_BRK")}})
    missing_disputed = sorted(wanted - {f["properties"]["name"] for f in disputed})

    countries_without_geometry = sorted(
        (a.code, a.name_en) for a in areas.values() if a.kind == "country" and a.geometry_id is None
    )
    report = {
        "matched_areas": len(grouped),
        "nodata_features": len(nodata_features),
        "disputed_features": len(disputed),
        "unmatched_natural_earth_features": unmatched,
        "missing_disputed_names": missing_disputed,
        "faostat_countries_without_geometry": [{"code": c, "name": n} for c, n in countries_without_geometry],
    }
    return {"type": "FeatureCollection", "features": features + nodata_features + disputed}, report


def load_geojson(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))
