# Adapting AgriWorld for National Statistics

AgriWorld's components are separated so that a national statistical office (NSO) or ministry of agriculture can reuse them for census and survey dissemination. A possible name for such a toolkit is *AgriCensus Explorer*.

## Abstraction boundaries

| Concern | Global AgriWorld | National deployment |
|---|---|---|
| Statistical source | FAOSTAT acquisition modules | A `NationalAdapter` (`pipelines/agriworld_pipeline/adapters/national.py`) |
| Geography | Natural Earth admin-0 + `geography.yaml` crosswalk | Official administrative boundaries (admin-1/2) as GeoJSON, keyed by official codes (e.g. P-codes) |
| Administrative hierarchy | Country → M49 subregion → region | `admin_level` and `parent_code` in the national schema |
| Indicators | `config/indicators/indicators.yaml` | The same file format, with national indicator codes |
| Metadata | FAOSTAT flags and definitions | National status codes mapped to AgriWorld statuses; definitions in the locale files |
| Languages | `src/locales/en.json`, `fr.json` | Add national languages (RTL supported through `dir`) |
| Branding | AgriWorld emblem and palette tokens | `src/styles/tokens.css`, `index.html`. Use institutional branding only with authorisation |
| Publication permissions | All FAOSTAT data are public | Each row carries `publication: public / restricted`; only public rows are ever published |

## The national data schema

`config/sources/national_adapter.schema.json` defines one row per **published aggregate cell**: indicator, optional breakdown (e.g. holding-size class or sex of holder), area code and level, period, value, unit, status, precision (`cv`, confidence interval), number of contributing units (`n_units`, used only for disclosure control) and publication permission. `tests/fixtures/national_sample.csv` is a synthetic example.

**Raw microdata must never be supplied.** The adapter accepts approved aggregates only.

## Supported inputs

- **CSV, Parquet and Excel** are supported through `FileAdapter`; Excel needs the optional `fastexcel` package.
- **National statistical APIs and SDMX-compatible services** need an adapter class that implements `read() -> polars.DataFrame` in the schema. For SDMX, map dimensions to `indicator_code`/`dimension_code`/`area_code`/`period` and the observation status attribute to `status`.
- **Boundaries** can be GeoJSON, or Shapefile or GeoPackage converted with `mapshaper` (already a dev dependency; see `scripts/build-geo.mjs`).

## Statistical disclosure control and precision

`DisclosureRules` applies the following before anything is published:

- **Restricted rows are dropped.** Rows marked `publication: restricted` never leave the pipeline.
- **Primary suppression:** cells with fewer than `min_units` contributing units (default 3) become `suppressed`, with a null value (never zero).
- **Precision flags:** survey estimates with a coefficient of variation above `max_cv` (default 30%) are flagged `low_reliability` and displayed with that status.

Secondary suppression (preventing recovery of a suppressed cell from totals) must be applied by the NSO before export. The adapter reports how many cells each rule affected.

## Steps for a pilot

1. Agree the indicator list and publication permissions with the NSO.
2. Export approved aggregates in the national schema, and validate them with `to_observations`.
3. Prepare official boundaries with matching codes, after institutional approval.
4. Add indicators and modules to the YAML configuration, and add translations.
5. Extend `publish.py` to write admin-1 and admin-2 partitions; the frontend loads geometry by level.
6. Run the validation suite, add country-specific checks (for example that regional totals equal national totals), then deploy as a static site.

## Census-specific guidance

- **Keep census rounds as rounds**, and do not interpolate annual series. The WCAD module shows the pattern: a round selector with the actual census year displayed.
- **Publish enumeration notes** (e.g. "enumeration unit was the livestock household") with the values. AgriWorld already carries FAOSTAT notes through to profiles and exports.
- **Show small-area estimates with their precision indicators**, and keep them distinct from direct estimates by using a separate `dimension_code` or status.
