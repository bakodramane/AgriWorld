# Data Dictionary

## Harmonised observation table — `data/processed/observations.parquet`

| Column | Type | Description |
|---|---|---|
| `source_id` | text | Always `FAOSTAT` in this release. |
| `dataset_id`, `domain_code` | text | FAOSTAT domain code (e.g. `QCL`). |
| `series_id` | text | Stable identifier `<domain>.<item>.<element>`. Derived series append `@share_of_world`, `@per_capita` or use `<domain>.<item>@balance`. |
| `area_code` | int | FAOSTAT area code. |
| `m49` | text | UN M49 code as published by FAOSTAT (leading apostrophe removed). May be missing for some groups. |
| `iso3` | text | ISO 3166-1 alpha-3, only for areas matched to a boundary. **Not every FAOSTAT area has one.** |
| `area_label` | text | FAOSTAT English name (UN terminology). |
| `item_code`, `item_label` | text | FAOSTAT item code (or indicator code for OEA) and English label. |
| `element_code`, `element_label` | text | FAOSTAT element code and English label. |
| `period` | text | Reference period as published: `1961`, `2014-2016` (three-year average), or `2002/03` (census year). |
| `period_start`, `period_end` | int | First and last year of the reference period. |
| `period_type` | text | `annual`, `multi_year` or `census`. |
| `unit`, `unit_original` | text | Harmonised unit and the unit published by FAOSTAT. |
| `value` | float | Numeric value in the harmonised unit. **Null when missing or censored, never zero.** |
| `value_original` | text | Value string exactly as published (e.g. `<2.5`). |
| `censored` | text | Censoring expression when FAOSTAT publishes only a bound (e.g. `<2.5`). |
| `flag` | text | FAOSTAT observation flag. |
| `status` | text | AgriWorld status: `official`, `external`, `estimated`, `imputed`, `provisional`, `break`, `low_reliability`, `missing`, `not_applicable`, `suppressed`, `censored`, `projection`, `forecast`, `derived`, `unflagged`. |
| `note` | text | FAOSTAT note (e.g. census enumeration unit). |
| `sex` | text | Sex dimension where present (OEA; filtered to Total). |
| `census_round` | text | World Census of Agriculture round (WCAD). |
| `source_detail` | text | Source or release dimension (GT `FAO TIER 1`; CAHD release). |
| `release_id` | text | `<domain>:<catalogue update date>`. |
| `source_url` | text | Bulk archive URL. |
| `last_update` | text | Catalogue update timestamp. |
| `transformations` | text | Processing history for the row (extraction, unit conversion, derivation formula). |

Domain-specific dimensions are handled as follows: sex (`sex`), census round (`census_round`), holding-size classes (as WCAD items such as 270030–2700300), food security classifications (FS items) and source (`source_detail`). Trade partner and age group are reserved for future modules.

## Flags

| Flag | FAOSTAT description | AgriWorld status | Has value? |
|---|---|---|---|
| A | Official figure | official | yes |
| X | Figure from external organisation | external | yes |
| E | Estimated value | estimated | yes |
| I | Value imputed by a receiving agency | imputed | yes |
| P | Provisional value | provisional | yes |
| B | Time series break | break | yes |
| U | Low reliability | low_reliability | yes |
| F | Forecast value | forecast (excluded from publication) | yes |
| M | Missing value; data cannot exist | not_applicable | no |
| L | Missing value; data exist but were not collected | missing | no |
| O | Missing value | missing | no |
| Q | Missing value; suppressed | suppressed | no |

## Area classification

| Kind | Rule | Example | Ranked? | On map? |
|---|---|---|---|---|
| country | Individual reporting country or territory | 233 Burkina Faso | yes | yes |
| region | FAOSTAT M49 region/subregion aggregates | 5100 Africa | no | no |
| group | Other aggregates, including those with codes < 5000 whose M49 code is an aggregate (420 Sub-Saharan Africa) and trade aggregates "excluding intra-trade" | 5801 LDCs | no | no |
| composite | Sums of other reporting areas | 351 China (mainland + Hong Kong SAR + Macao SAR + Taiwan Province) | no | no |
| historical | Former entities, with successors listed | 228 USSR (until 1991) | no | no |

## Published assets — `public/data/`

- `catalog.json`: `release`, `modules`, `lenses`, `commodity_sets`, `series` (metadata keyed by series ID, with periods and coverage), `areas`, `flags` (EN/FR descriptions and status), `headlines`.
- `series/<id>.json` (`@` written as `__`): `periods`, `period_start`, `period_end`, `values` (area → array aligned to periods), `flags` (area → string, one character per period, `-` = no record), optional `censored`, `notes` and `period_labels` (actual census years).
- `areas/<code>.json`: `series` (series ID → `p` periods, `v` values, `f` flags, `c` censored, `l` labels) and `ranks` (series ID → world rank in the area's latest period, with the number of ranked countries).
