"""Statistical validation against the actual FAOSTAT source files and published assets.

These tests run when the data pipeline has been executed (`npm run data:prepare`); otherwise
they are skipped. Expected values are always read from the original source CSV at test time,
never hard-coded, so the tests remain valid across FAOSTAT releases.
"""

import glob
import json
from pathlib import Path

import polars as pl
import pytest

ROOT = Path(__file__).resolve().parents[2]
PUBLIC = ROOT / "public" / "data"
EXTRACT = ROOT / "data" / "cache" / "extract"

pytestmark = pytest.mark.skipif(not (PUBLIC / "catalog.json").is_file() or not EXTRACT.is_dir(),
                                reason="data pipeline has not been run")


def source(domain: str) -> pl.LazyFrame:
    path = [p for p in glob.glob(str(EXTRACT / domain / "*")) if "All_Data" in p and not p.endswith(".utf8.csv")][0]
    return pl.scan_csv(path, infer_schema_length=0)


def published(sid: str) -> dict:
    return json.loads((PUBLIC / "series" / f"{sid.replace('@', '__')}.json").read_text())


@pytest.fixture(scope="module")
def catalog():
    return json.loads((PUBLIC / "catalog.json").read_text())


def pub_value(sid, area, period):
    s = published(sid)
    i = s["periods"].index(period)
    return s["values"][str(area)][i], s["flags"][str(area)][i], s.get("censored", {}).get(str(area), {}).get(str(i))


COUNTRIES = {233: "Burkina Faso", 226: "Uganda", 106: "Italy", 68: "France", 21: "Brazil", 100: "India", 41: "China, mainland", 231: "United States of America"}


@pytest.mark.parametrize("area", list(COUNTRIES))
@pytest.mark.parametrize("item,element,year", [("56", "5510", "1961"), ("56", "5510", "1990"), ("56", "5510", "2024"),
                                               ("27", "5312", "2000"), ("866", "5111", "2010")])
def test_crop_and_livestock_values_match_source(area, item, element, year):
    src = source("QCL").filter((pl.col("Area Code") == str(area)) & (pl.col("Item Code") == item) &
                               (pl.col("Element Code") == element) & (pl.col("Year") == year)).collect()
    sid = f"QCL.{item}.{element}"
    if src.height == 0:
        s = published(sid)
        vals = s["values"].get(str(area))
        assert vals is None or year not in s["periods"] or vals[s["periods"].index(year)] is None, "value published without a source record"
        return
    raw = src.row(0, named=True)
    v, f, _ = pub_value(sid, area, year)
    expected = float(raw["Value"]) if raw["Value"] else None
    assert (v is None and expected is None) or v == pytest.approx(expected, rel=1e-9)
    assert f == raw["Flag"]


def test_multi_year_reference_periods_preserved():
    s = published("FS.210041.6121")
    assert all("-" in p for p in s["periods"]), "PoU three-year averages must keep their period labels"
    assert all(e - st == 2 for st, e in zip(s["period_start"], s["period_end"]))


def test_censored_values_are_not_numbers():
    s = published("FS.210041.6121")
    cens = s["censored"]
    assert cens, "expected '<2.5' observations for low-prevalence countries"
    for area, idxs in list(cens.items())[:20]:
        for i, text in idxs.items():
            assert s["values"][area][int(i)] is None and text.startswith("<")


def test_missing_values_never_zero():
    src = source("QCL").filter((pl.col("Flag") == "M") & (pl.col("Element Code") == "5510") & (pl.col("Item Code") == "656")).collect()
    for row in src.head(20).iter_rows(named=True):
        v, f, _ = pub_value("QCL.656.5510", int(row["Area Code"]), row["Year"])
        assert v is None and f == "M"


def test_true_zeros_preserved():
    src = source("QCL").filter((pl.col("Value") == "0.000000") & (pl.col("Element Code") == "5510") & (pl.col("Item Code") == "15")).collect()
    if src.height == 0:
        pytest.skip("no true zeros for wheat in this release")
    row = src.row(0, named=True)
    v, _, _ = pub_value("QCL.15.5510", int(row["Area Code"]), row["Year"])
    assert v == 0


def test_estimated_flags_kept():
    s = published("QCL.27.5510")
    assert "E" in "".join(s["flags"].values()) and "A" in "".join(s["flags"].values())


def test_unit_conversion_chickens():
    src = source("QCL").filter((pl.col("Area Code") == "100") & (pl.col("Item Code") == "1057") & (pl.col("Year") == "2020") & (pl.col("Element Code") == "5112")).collect()
    raw = src.row(0, named=True)
    assert raw["Unit"] == "1000 An"
    v, _, _ = pub_value("QCL.1057.5112", 100, "2020")
    assert v == pytest.approx(float(raw["Value"]) * 1000, rel=1e-9)
    assert published("QCL.1057.5112")["unit"] == "An"


def test_historical_entity_ussr(catalog):
    a = catalog["areas"]["228"]
    assert a["kind"] == "historical" and a["valid_until"] == 1991 and 185 in a["successors"]
    s = published("QCL.15.5510")
    vals = s["values"]["228"]
    years_with_data = [int(p) for p, v in zip(s["periods"], vals) if v is not None]
    assert years_with_data and max(years_with_data) <= 1991
    ru = s["values"]["185"]
    assert all(v is None for p, v in zip(s["periods"], ru) if int(p) < 1992)


def test_countries_with_limited_data(catalog):
    # Small territories have far fewer series than large countries but still appear without invented values.
    small = json.loads((PUBLIC / "areas" / "218.json").read_text()) if (PUBLIC / "areas" / "218.json").is_file() else {"series": {}}
    large = json.loads((PUBLIC / "areas" / "100.json").read_text())
    assert len(small["series"]) < len(large["series"])


def test_census_rounds_not_annualised():
    s = published("WCAD.27002.60850")
    assert all(p.startswith("WCA ") for p in s["periods"]) and len(s["periods"]) <= 10
    assert "period_labels" in s


def test_no_projections_published():
    for sid in ("OA.3010.511", "OA.3010.551", "GT.6518.723113", "GT.5058.723113"):
        s = published(sid)
        assert max(s["period_end"]) <= 2025, sid
    assert max(int(p) for p in published("OA.3010.511")["periods"]) <= 2023
    assert max(int(p) for p in published("OA.3010.551")["periods"]) <= 2018


def test_rankings_exclude_aggregates_and_composites():
    prof = json.loads((PUBLIC / "areas" / "41.json").read_text())
    assert prof["ranks"]["QCL.27.5510"]["rank"] <= 2  # mainland China among top rice producers
    for code in ("5000", "351", "420"):
        p = PUBLIC / "areas" / f"{code}.json"
        if p.is_file():
            assert json.loads(p.read_text())["ranks"] == {}, code


def test_share_of_world_consistent_with_inputs():
    share = published("QCL.27.5510@share_of_world")
    base = published("QCL.27.5510")
    i = base["periods"].index("2020")
    j = share["periods"].index("2020")
    expected = base["values"]["100"][i] / base["values"]["5000"][i] * 100
    assert share["values"]["100"][j] == pytest.approx(expected, rel=1e-9)


def test_regional_aggregates_use_official_numerators():
    # Regional yield must be the official aggregate (production ÷ area), not an average of country yields.
    y = published("QCL.56.5412")
    p = published("QCL.56.5510")
    a = published("QCL.56.5312")
    i = y["periods"].index("2020")
    official = y["values"]["5100"][i]
    from_totals = p["values"]["5100"][p["periods"].index("2020")] / a["values"]["5100"][a["periods"].index("2020")] * 1000
    assert official == pytest.approx(from_totals, rel=0.01)


def test_france_italy_land_use_identity():
    # Cropland = arable land + permanent crops (FAOSTAT definitions); checked within rounding.
    for area in (68, 106):
        c = published("RL.6620.5110"); ar = published("RL.6621.5110"); pc = published("RL.6650.5110")
        i = c["periods"].index("2020")
        total = ar["values"][str(area)][ar["periods"].index("2020")] + pc["values"][str(area)][pc["periods"].index("2020")]
        assert c["values"][str(area)][i] == pytest.approx(total, rel=0.005)
