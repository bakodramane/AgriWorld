# Methodology

AgriWorld publishes FAOSTAT observations without altering them. This document defines every transformation, derivation and display rule.

## 1. Observations and missing data

- **Values are reproduced to 12 significant digits**, which removes floating-point noise and keeps every published digit (ADR-013).
- **The following cases are kept distinct** in the data, the map, tables and exports:
  - **true zero:** value 0 with a valid flag;
  - **missing observation:** flags `O` and `L`;
  - **not applicable:** flag `M` ("data cannot exist");
  - **suppressed or confidential:** flag `Q`;
  - **below a published threshold:** FAOSTAT publishes `<2.5`, `<0.5` or `<0.1`. These are stored as censored and never converted to a number;
  - **estimated or imputed:** flags `E` and `I`, shown with a dashed flag badge;
  - **no record:** no row exists for that area and period.
- **Missing values are never replaced by zero**, and gaps are never interpolated. Line charts break at gaps (`connectNulls: false`).

## 2. Reference periods

- **Common reference period (default):** the map compares countries for the same period only.
- **Latest available:** each country shows its most recent observation. The legend states the range of reference periods whenever they differ, and tables show each country's period.
- **Multi-year periods:** food security indicators are three-year averages (e.g. `2023-2025`) and are labelled as such.
- **Census data:** grouped by World Census of Agriculture round (`WCA 2010`), with the actual census year shown (e.g. `2002/03`). A round selector replaces annual animation. If a country has several censuses in a round, the latest is shown. No annual series is constructed from census observations.
- **Projections:** excluded from publication. These are UN WPP total population from 2024, UN WUP rural population from 2019, observations dated after 2025, and emissions flagged `F` (ADR-008). Per-person indicators may use the WPP projection as the latest denominator; these values carry a note.

## 3. Derived indicators

All derivations require every input for the **same area and the same reference period**. Missing inputs and zero or negative denominators produce no value.

| Indicator | Formula | Notes |
|---|---|---|
| Share of world production | `production[area] / production[World 5000] × 100` | Uses FAOSTAT's World aggregate. |
| Production per person | `production (t) × 1000 / (population (1000 persons) × 1000)` → kg per person | Total population, OA element 511. |
| Agrifood emissions per person | `emissions (kt) × 1000 / (population × 1000)` → t CO₂eq per person | |
| Agricultural trade balance | `exports value − imports value` (item 1882) | Both flows must be reported. |
| Year-on-year change | `(xₜ / xₜ₋₁ − 1) × 100` | Undefined for non-positive bases. |
| Change since a base period | `(xₜ / x_b − 1) × 100` | Change view; both periods required. |
| Compound annual growth rate | `((x_end / x_start)^(1/years) − 1) × 100` | Years = difference of period end years; both values must be positive. |
| Production concentration | Share of the five largest producers in the World total | Countries only. |
| Indexed comparison | `x / x_base × 100`, with base = first period where all compared series exist | |

**Yields** are FAOSTAT's official values (element 5412). **Regional and world yields** are FAOSTAT aggregates computed from aggregate production and area, **never averages of country yields**. The validation report shows that official yields match production ÷ area within 1% for 99.3% of observations.

## 4. Aggregation and double counting

- **Regional and world values** are FAOSTAT's official aggregates. AgriWorld does not sum countries for display.
- **Commodity groups** (e.g. Cereals, item 1717) come from FAOSTAT and are never added to their constituents.
- **Land-use categories overlap** (agricultural land = cropland + permanent meadows and pastures; cropland = arable + permanent crops). They are shown as separate lines, never stacked or summed.
- **Emissions categories overlap** (agrifood systems ⊃ farm gate). Only FAO Tier 1 estimates are used (ADR-009).
- **Trade flows** come from each country's own reporting perspective. Mirror flows are not combined.
- **Area classification** excludes regional, group, composite and historical areas from rankings. One example is FAOSTAT 351 "China", which sums mainland China, Hong Kong SAR, Macao SAR and Taiwan Province of China.

## 5. Rankings

- **Eligibility:** individual countries (kind `country`) with a numeric value for the selected period.
- **Ordering:** standard competition ranking, where ties share a rank (1, 2, 2, 4).
- **Censored values** (e.g. `<2.5`) are listed but not ranked.
- **Growth rankings** use the CAGR between two chosen periods, excluding countries without both values or with a non-positive start value.
- **Adviser eligibility:** some adviser questions apply documented thresholds to avoid meaningless extremes (maize yield growth requires at least 100,000 ha harvested; cereal import dependency requires at least 1 million inhabitants).

## 6. Map classification and colour

- **Sequential indicators** use seven quantile classes computed over country values for the displayed period, rounded to two significant digits. Breaks at or below the minimum are removed.
- **Diverging indicators** (trade balance and change view) use symmetric classes around zero with a neutral midpoint.
- **Colour ramps:**
  - single-hue green for magnitudes;
  - an earth ramp where higher is worse (hunger, emissions);
  - blue ↔ terracotta for diverging data.
  - All ramps were validated for monotone lightness and contrast against the map surface, and dark mode uses separately stepped ramps.
- **Other map states:** "below threshold", "no data" and "disputed" have their own legend entries.
- **Proportional symbols** (area ∝ value) appear only for extensive quantities. Icons mark the five largest producers in the displayed period.

## 7. Geography

- **The crosswalk is code-based**, never name-based: FAOSTAT area code → FAOSTAT M49 → Natural Earth `ISO_N3_EH`, with documented overrides (`config/sources/geography.yaml`).
- **Display names** are FAOSTAT's (UN terminology).
- **Merged features:** Somaliland and Northern Cyprus are drawn as part of Somalia and Cyprus, matching the FAOSTAT reporting areas.
- **Disputed areas** listed in Natural Earth (e.g. Jammu and Kashmir, Crimea, Golan Heights, Abyei) are drawn on top with a **neutral hatched pattern and no statistical value**, implying no position.
- **Areas without separate boundaries:** some FAOSTAT reporting areas have no separate Natural Earth boundary (e.g. French Guiana, Réunion, Channel Islands). They appear in tables and search but not on the map.
- **Historical entities** (USSR, Yugoslav SFR, Czechoslovakia, Ethiopia PDR, Sudan (former), etc.) are listed with their validity and successors. They are not drawn on current boundaries.
- **Decorative hexagons:** the hexagonal texture is purely decorative, is labelled as such, and can be turned off (ADR-007). National statistics are never presented as sub-national hexagon values.

## 8. Narratives (advisers and stories)

- **Every number and direction word** ("increased", "decreased") is computed at run time from the published series. Templates contain no prewritten conclusions.
- **Statements are descriptive and do not attribute causes.** Each answer cites the FAOSTAT series it used.
- **No language model is used.** Any future AI assistant must follow the same grounding rules (see `ROADMAP.md`).
