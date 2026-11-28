import json

import polars as pl
import pytest
from agriworld_pipeline.config_loader import DerivedSpec, load_config
from agriworld_pipeline.publication.publish import competition_ranks, series_payload, sig
from agriworld_pipeline.transformation.derive import annual_growth, cagr, derive_all
from agriworld_pipeline.transformation.geography import build_areas, build_geometry, classify_area
from agriworld_pipeline.transformation.harmonise import (DomainSpec, SchemaChangeError, detect_encoding, ensure_utf8,
                                                         harmonise_domain, parse_period, parse_value, validate_schema)

WANTED = {("15", "5510"): "QCL.15.5510", ("1057", "5112"): "QCL.1057.5112", ("210041", "6121"): "FS.210041.6121"}


def _harmonise(path, **kw):
    args = dict(release_id="T:2025", source_url="https://bulks-faostat.fao.org/t.zip", last_update="2025-01-01",
                unit_conversions={"1000 An": {"to": "An", "factor": 1000}}, projections={}, max_reference_year=2025)
    args.update(kw)
    return harmonise_domain(path, DomainSpec("QCL"), WANTED, **args)


@pytest.mark.parametrize("label,expected", [("1961", (1961, 1961)), ("2014-2016", (2014, 2016)), ("2002/03", (2002, 2003)),
                                            ("1999/00", (1999, 2000)), ("1990/1991", (1990, 1991)), ("bad", (None, None))])
def test_parse_period(label, expected):
    assert parse_period(label) == expected


@pytest.mark.parametrize("raw,expected", [("12.5", (12.5, None)), ("0", (0.0, None)), ("", (None, None)), (None, (None, None)),
                                          ("<2.5", (None, "<2.5")), ("< 0.1", (None, "<0.1")), ("-3", (-3.0, None))])
def test_parse_value(raw, expected):
    assert parse_value(raw) == expected


def test_parse_value_rejects_garbage():
    with pytest.raises(ValueError):
        parse_value("n/a")


def test_harmonise_statuses_units_and_censoring(sample_csv):
    df, rep = _harmonise(sample_csv)
    rows = {(r["series_id"], r["period"]): r for r in df.iter_rows(named=True) if r["area_code"] == 233}
    assert rows[("QCL.15.5510", "2020")]["value"] == 1234.5 and rows[("QCL.15.5510", "2020")]["status"] == "official"
    zero = rows[("QCL.15.5510", "2021")]
    assert zero["value"] == 0.0 and zero["status"] == "estimated"          # true zero kept
    missing = rows[("QCL.15.5510", "2022")]
    assert missing["value"] is None and missing["status"] == "not_applicable"  # never zero
    chick = rows[("QCL.1057.5112", "2020")]
    assert chick["unit"] == "An" and chick["value"] == 40000 and chick["unit_original"] == "1000 An"
    assert "1000 An -> An" in chick["transformations"]
    pou = rows[("FS.210041.6121", "2020-2022")]
    assert pou["value"] is None and pou["censored"] == "<2.5" and pou["status"] == "censored"
    assert (pou["period_start"], pou["period_end"], pou["period_type"]) == (2020, 2022, "multi_year")
    assert rows[("QCL.15.5510", "2031")]["status"] == "projection"
    assert "999" not in df["item_code"].to_list()                         # unconfigured item filtered out
    assert rows[("QCL.15.5510", "2020")]["m49"] == "854"                  # apostrophe stripped
    assert rep["missing_series"] == []


def test_harmonise_projection_cutoff(sample_csv):
    df, _ = _harmonise(sample_csv, projections={"QCL.15.5510": {"from_year": 2021}})
    st = dict(df.filter((pl.col("series_id") == "QCL.15.5510") & (pl.col("area_code") == 233)).select("period", "status").iter_rows())
    assert st["2020"] == "official" and st["2021"] == "projection"


def test_schema_change_detected(tmp_path):
    p = tmp_path / "x.csv"
    p.write_text("Area Code,Area,Item Code,Element Code,Year,Value\n1,A,15,5510,2020,1\n")
    with pytest.raises(SchemaChangeError):
        _harmonise(p)


def test_validate_schema_reports_unexpected_columns():
    cols = ["Area Code", "Area Code (M49)", "Area", "Item Code", "Item", "Element Code", "Element", "Year", "Unit", "Value", "Flag", "NewDimension"]
    assert validate_schema(cols, DomainSpec("QCL"))["unexpected_columns"] == ["NewDimension"]


def test_latin1_file_is_transcoded(tmp_path, sample_csv):
    text = sample_csv.read_text(encoding="utf-8").replace("Burkina Faso", "Côte d'Ivoire")
    p = tmp_path / "latin_E_All_Data_(Normalized).csv"
    p.write_bytes(text.encode("latin-1"))
    assert detect_encoding(p) != "utf8"
    out = ensure_utf8(p)
    assert "Côte d'Ivoire" in out.read_text(encoding="utf-8")
    df, _ = _harmonise(p)
    assert "Côte d'Ivoire" in df["area_label"].to_list()


def _obs(rows):
    base = {"source_id": "FAOSTAT", "dataset_id": "QCL", "domain_code": "QCL", "m49": None, "area_label": "x",
            "item_code": "15", "item_label": "Wheat", "element_code": "5510", "element_label": "Production",
            "period_start": 2020, "period_end": 2020, "period_type": "annual", "unit": "t", "unit_original": "t",
            "value_original": None, "censored": None, "flag": "A", "status": "official", "note": None, "sex": None,
            "census_round": None, "source_detail": None, "release_id": "r", "source_url": "u", "last_update": "d",
            "transformations": "t"}
    return pl.DataFrame([{**base, **r} for r in rows])


def test_share_of_world_and_zero_denominator():
    df = _obs([
        {"series_id": "S", "area_code": 5000, "period": "2020", "value": 200.0},
        {"series_id": "S", "area_code": 1, "period": "2020", "value": 50.0},
        {"series_id": "S", "area_code": 1, "period": "2021", "value": 50.0},   # no world value that year
        {"series_id": "S", "area_code": 5000, "period": "2022", "value": 0.0},
        {"series_id": "S", "area_code": 1, "period": "2022", "value": 0.0},
    ])
    out = derive_all(df, [DerivedSpec("S@share", "share_of_world", ["S"], "%")])
    vals = {(r["area_code"], r["period"]): r["value"] for r in out.iter_rows(named=True)}
    assert vals[(1, "2020")] == pytest.approx(25.0) and vals[(5000, "2020")] == pytest.approx(100.0)
    assert (1, "2021") not in vals and (1, "2022") not in vals             # no imputation, no division by zero
    assert set(out["status"].to_list()) == {"derived"}


def test_per_capita_units_and_missing_population():
    df = _obs([
        {"series_id": "S", "area_code": 1, "period": "2020", "value": 1000.0},      # 1000 t
        {"series_id": "P", "area_code": 1, "period": "2020", "value": 500.0, "unit": "1000 No"},  # 500 000 people
        {"series_id": "S", "area_code": 2, "period": "2020", "value": 10.0},
        {"series_id": "P", "area_code": 2, "period": "2020", "value": None, "status": "missing"},
    ])
    out = derive_all(df, [DerivedSpec("S@pc", "per_capita", ["S", "P"], "kg/cap", 1000)])
    assert out.height == 1 and out["value"][0] == pytest.approx(2.0)          # 1e6 kg / 5e5 people


def test_difference_requires_both_sides():
    df = _obs([
        {"series_id": "X", "area_code": 1, "period": "2020", "value": 30.0},
        {"series_id": "M", "area_code": 1, "period": "2020", "value": 50.0},
        {"series_id": "X", "area_code": 2, "period": "2020", "value": 30.0},
    ])
    out = derive_all(df, [DerivedSpec("B", "difference", ["X", "M"], "USD")])
    assert out.height == 1 and out["value"][0] == -20.0


def test_growth_functions():
    assert annual_growth(100, 110) == pytest.approx(10.0)
    assert annual_growth(0, 5) is None and annual_growth(None, 5) is None
    assert cagr(100, 200, 10) == pytest.approx(7.177346, rel=1e-6)
    assert cagr(0, 10, 5) is None and cagr(10, 20, 0) is None


def test_competition_ranking_ties():
    assert competition_ranks([(1, 10), (2, 30), (3, 30), (4, 5)]) == {2: 1, 3: 1, 1: 3, 4: 4}


def test_sig_preserves_published_precision():
    assert sig(249862142.0) == 249862142
    assert sig(3133222693.123456) == pytest.approx(3133222693.12, rel=1e-12)
    assert sig(0.000123456) == 0.000123456 and sig(float("nan")) is None and sig(0.0) == 0


def test_series_payload_distinguishes_missing_from_absent():
    df = _obs([
        {"series_id": "S", "area_code": 1, "period": "2020", "value": 1.0},
        {"series_id": "S", "area_code": 1, "period": "2021", "value": None, "flag": "M", "status": "not_applicable", "period_start": 2021, "period_end": 2021},
        {"series_id": "S", "area_code": 2, "period": "2021", "value": 3.0, "period_start": 2021, "period_end": 2021},
    ]).with_columns(pkey=pl.col("period"))
    p = series_payload(df)
    assert p["periods"] == ["2020", "2021"]
    assert p["values"]["1"] == [1, None] and p["flags"]["1"] == "AM"      # missing record keeps its flag
    assert p["flags"]["2"] == "-A"                                         # '-' = no record at all


def test_classify_area():
    geo = {"composite_areas": {351: {}}, "historical_entities": {228: {}}, "regions": {5100: {"subregions": [5101]}}}
    assert classify_area(351, geo) == "composite" and classify_area(228, geo) == "historical"
    assert classify_area(5100, geo) == "region" and classify_area(5801, geo) == "group"
    assert classify_area(420, geo, "Sub-Saharan Africa", "'202") == "group"
    assert classify_area(266, geo, "European Union (15) (excluding intra-trade)") == "group"
    assert classify_area(233, geo, "Burkina Faso", "'854") == "country"


def test_build_geometry_crosswalk_and_merge():
    sq = lambda x: {"type": "Polygon", "coordinates": [[[x, 0], [x + 1, 0], [x + 1, 1], [x, 1], [x, 0]]]}
    countries = {"features": [
        {"geometry": sq(0), "properties": {"ADM0_A3": "SOM", "ISO_N3_EH": "706", "ISO_A3_EH": "SOM", "SUBREGION": "Eastern Africa", "LABEL_X": 0.5, "LABEL_Y": 0.5}},
        {"geometry": sq(1), "properties": {"ADM0_A3": "SOL", "ISO_N3_EH": "-99", "ISO_A3_EH": "-99", "SUBREGION": "Eastern Africa", "LABEL_X": 1.5, "LABEL_Y": 0.5}},
        {"geometry": sq(5), "properties": {"ADM0_A3": "KOS", "ISO_N3_EH": "-99", "ADMIN": "Kosovo", "LABEL_X": 5.5, "LABEL_Y": 0.5}},
    ]}
    disputed = {"features": [{"geometry": sq(9), "properties": {"BRK_NAME": "Abyei", "BRK_A3": "B1", "NOTE_BRK": "n"}}]}
    geo = {"m49_overrides": {"SOL": "706"}, "no_data_labels": {"KOS": "Kosovo (under UNSCR 1244)"}, "disputed_overlay": ["Abyei"],
           "ne_subregion_to_fao": {"Eastern Africa": 5101}, "regions": {5100: {"subregions": [5101]}}}
    areas = build_areas({201: {"m49": "'706", "name": "Somalia"}, 5101: {"m49": "014", "name": "Eastern Africa"}}, {201: "Somalie"}, geo)
    fc, rep = build_geometry(countries, disputed, areas, geo)
    kinds = [f["properties"]["kind"] for f in fc["features"]]
    assert kinds.count("country") == 1 and "nodata" in kinds and "disputed" in kinds
    som = next(f for f in fc["features"] if f["properties"].get("area") == 201)
    assert som["geometry"]["type"] == "Polygon"                           # Somaliland merged into Somalia
    assert areas[201].iso3 == "SOM" and areas[201].region == 5101 and areas[201].continent == 5100
    assert areas[201].name_fr == "Somalie"
    assert any(f["properties"]["name"] == "Kosovo (under UNSCR 1244)" for f in fc["features"])


def test_real_configuration_resolves():
    cfg = load_config()
    lens_ids = {lid for m in cfg.raw["modules"] for lid in m["lenses"]}
    assert lens_ids <= set(cfg.lenses)
    assert {"overview", "crops", "livestock", "land", "food_security"} <= {m["id"] for m in cfg.raw["modules"]}
    assert cfg.lenses["crop_production"]["series_by_item"]["27"] == "QCL.27.5510"
    assert cfg.lenses["crop_share_world"]["series_by_item"]["27"] == "QCL.27.5510@share_of_world"
    for sid in cfg.all_base_ids:
        d, i, e = sid.split(".")
        assert i and e and d in cfg.raw["domains"]
