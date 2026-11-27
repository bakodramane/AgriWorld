from pathlib import Path

import polars as pl
import pytest
from agriworld_pipeline.adapters.national import DisclosureRules, FileAdapter, to_observations, validate_rows

FIXTURE = Path(__file__).resolve().parents[1] / "fixtures" / "national_sample.csv"


def test_disclosure_control_and_publication_rules():
    obs, rep = to_observations(FileAdapter(FIXTURE, "NSO-SAMPLE"), DisclosureRules(min_units=3, max_cv=30))
    assert rep.rows_in == 5 and rep.dropped_restricted == 1 and rep.rows_published == 4
    small = obs.filter(pl.col("area_code_text") == "BF01").filter(pl.col("item_code") == "holdings").row(0, named=True)
    assert small["value"] is None and small["status"] == "suppressed"          # primary suppression, never zero
    weak = obs.filter(pl.col("item_code") == "maize_yield").row(0, named=True)
    assert weak["status"] == "low_reliability" and weak["value"] == 1100
    nat = obs.filter(pl.col("admin_level") == 0).row(0, named=True)
    assert (nat["period_start"], nat["period_end"]) == (2020, 2021)


def test_schema_errors_are_reported(tmp_path):
    p = tmp_path / "bad.csv"
    p.write_text("indicator_code,area_code,period,value\nx,1,2020,3\n")
    with pytest.raises(ValueError, match="missing required column"):
        to_observations(FileAdapter(p, "X"))


def test_duplicates_and_unknown_status():
    df = pl.DataFrame({"indicator_code": ["a", "a"], "area_code": ["1", "1"], "admin_level": ["0", "0"], "period": ["2020", "2020"],
                       "unit": ["No", "No"], "status": ["official", "guess"], "publication": ["public", "public"]})
    errors = validate_rows(df)
    assert any("unknown status" in e for e in errors) and any("duplicated" in e for e in errors)
