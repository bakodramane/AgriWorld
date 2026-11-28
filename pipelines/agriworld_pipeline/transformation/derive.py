"""Derived indicators. Every derivation is documented in docs/METHODOLOGY.md.

Rules applied throughout:
- Derived values are produced only where every input observation exists, is numeric and
  refers to the same area and the same reference period. Nothing is imputed or interpolated.
- Zero or missing denominators yield no value (never zero, never infinity).
- Derived observations carry status `derived`; the flag of the principal input is kept in
  `flag`, and `transformations` records the computation.
"""

from __future__ import annotations

import polars as pl

from ..config_loader import DerivedSpec

WORLD = 5000
USABLE = ("official", "external", "estimated", "imputed", "provisional", "break", "low_reliability", "unflagged")
POPULATION_ALLOWED = USABLE + ("projection",)


def _usable(df: pl.DataFrame, sid: str, statuses=USABLE) -> pl.DataFrame:
    return df.filter((pl.col("series_id") == sid) & pl.col("value").is_not_null() & pl.col("status").is_in(list(statuses)))


def _finish(base: pl.DataFrame, value: pl.Expr, spec: DerivedSpec, note: str, extra_note: pl.Expr | None = None) -> pl.DataFrame:
    out = base.with_columns(
        value=value,
        series_id=pl.lit(spec.series_id),
        unit=pl.lit(spec.unit),
        unit_original=pl.lit(spec.unit),
        value_original=pl.lit(None, pl.Utf8),
        censored=pl.lit(None, pl.Utf8),
        status=pl.lit("derived"),
        transformations=pl.lit(note),
        note=extra_note if extra_note is not None else pl.lit(None, pl.Utf8),
        element_code=pl.lit(spec.op),
        element_label=pl.lit(spec.op),
    )
    return out.filter(pl.col("value").is_not_null() & pl.col("value").is_finite())


def share_of_world(df: pl.DataFrame, spec: DerivedSpec) -> pl.DataFrame:
    base_id = spec.inputs[0]
    base = _usable(df, base_id)
    world = base.filter(pl.col("area_code") == WORLD).select("period", pl.col("value").alias("_world"))
    joined = base.join(world, on="period", how="inner")
    value = pl.when(pl.col("_world") > 0).then(pl.col("value") / pl.col("_world") * 100.0).otherwise(None)
    note = f"share_of_world = {base_id}[area] / {base_id}[World, 5000] × 100, same period"
    return _finish(joined, value, spec, note).drop("_world")


def per_capita(df: pl.DataFrame, spec: DerivedSpec) -> pl.DataFrame:
    base_id, pop_id = spec.inputs
    base = _usable(df, base_id)
    pop = _usable(df, pop_id, POPULATION_ALLOWED).select(
        "area_code", "period", pl.col("value").alias("_pop"), pl.col("status").alias("_pop_status")
    )
    joined = base.join(pop, on=["area_code", "period"], how="inner")
    # Population is published in thousands of persons.
    value = pl.when(pl.col("_pop") > 0).then(pl.col("value") * spec.factor / (pl.col("_pop") * 1000.0)).otherwise(None)
    note = f"per_capita = {base_id} × {spec.factor:g} / ({pop_id} × 1000), same area and period"
    extra = pl.when(pl.col("_pop_status") == "projection").then(
        pl.lit("Population denominator is a UN WPP projection for this year")
    ).otherwise(None)
    return _finish(joined, value, spec, note, extra).drop("_pop", "_pop_status")


def difference(df: pl.DataFrame, spec: DerivedSpec) -> pl.DataFrame:
    a_id, b_id = spec.inputs
    a = _usable(df, a_id)
    b = _usable(df, b_id).select("area_code", "period", pl.col("value").alias("_b"))
    joined = a.join(b, on=["area_code", "period"], how="inner")
    note = f"difference = {a_id} − {b_id}, same area and period (both must be reported)"
    return _finish(joined, pl.col("value") - pl.col("_b"), spec, note).drop("_b")


OPS = {"share_of_world": share_of_world, "per_capita": per_capita, "difference": difference}


def derive_all(df: pl.DataFrame, specs: list[DerivedSpec]) -> pl.DataFrame:
    frames = [OPS[s.op](df, s) for s in specs]
    frames = [f for f in frames if f.height]
    return pl.concat(frames, how="vertical_relaxed") if frames else df.head(0)


# ---- Growth functions (mirrored in src/utils/stats.ts and tested on both sides) ----

def annual_growth(prev: float | None, curr: float | None) -> float | None:
    """Percentage change between two comparable consecutive observations."""
    if prev is None or curr is None or prev <= 0:
        return None
    return (curr / prev - 1.0) * 100.0


def cagr(start: float | None, end: float | None, years: int) -> float | None:
    """Compound annual growth rate (%) over `years` years. Undefined for non-positive values."""
    if start is None or end is None or years <= 0 or start <= 0 or end <= 0:
        return None
    return ((end / start) ** (1.0 / years) - 1.0) * 100.0
