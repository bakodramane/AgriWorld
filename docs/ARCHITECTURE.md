# Architecture

AgriWorld is a **static-first** application. Heavy statistical processing happens before deployment, in a reproducible Python pipeline. The browser receives only compact, pre-validated assets and needs no backend, credentials or authentication.

```
 FAOSTAT bulk catalogue ──┐                     ┌── catalog.json (modules, lenses, series metadata, areas, flags, headlines)
 FAOSTAT bulk ZIPs (EN) ──┤   Python pipeline   ├── series/<id>.json   (one file per series, all areas × periods)
 French code lists (Range)┤  acquisition →      ├── areas/<code>.json  (one file per area, all series + world ranks)
 FAOSTAT API (optional) ──┤  harmonisation →    ├── geo/world.topo.json (simplified boundaries)
 Natural Earth 50m ───────┘  validation →       └── data/manifests/{manifest,validation}.json, docs/DATA_VALIDATION_REPORT.md
                             publication
                                    │
                                    ▼
                    React + MapLibre + ECharts static site (GitHub Pages)
```

## Components

| Layer | Location | Responsibility |
|---|---|---|
| Configuration | `config/indicators/indicators.yaml`, `config/sources/geography.yaml` | Modules, lenses, commodities, FAOSTAT codes, projection cut-offs, geographical crosswalk rules. Single source of truth for pipeline and frontend. |
| Acquisition | `pipelines/agriworld_pipeline/acquisition/` | Catalogue discovery (`catalogue.py`); conditional, resumable, checksummed downloads and safe extraction (`bulk.py`); HTTP Range reads of French code lists (`remote_zip.py`); authenticated API client (`api.py`). |
| Transformation | `…/transformation/` | Streaming harmonisation with Polars (`harmonise.py`); crosswalk and geometry (`geography.py`); derived indicators (`derive.py`). |
| Validation | `…/validation/checks.py` | 19 automated checks (including an independent source cross-check) and the generated report. Exits non-zero on failure. |
| Publication | `…/publication/publish.py` | Partitioned JSON assets, rankings and headline statistics. |
| Frontend data access | `src/services/data.ts` | The only module that fetches data; caches promises and validates identifiers. |
| State | `src/stores/appStore.ts`, `src/utils/url.ts` | Zustand store; every view is serialised to the query string (shareable, validated on input). |
| Map | `src/maps/WorldMap.tsx` | MapLibre GL 6: country geometry, feature-state colours, disputed overlays, symbols, projections. |
| Analysis | `src/hooks/useMapModel.ts`, `src/utils/stats.ts` | Period resolution, common-year or latest-available views, change view, classification, rankings, growth. |
| Features | `src/components/*`, `src/features/*` | Lens dock, legend, timeline, profiles, comparison, rankings, advisers, stories, Almanac, exports. |
| Internationalisation | `src/i18n.ts`, `src/locales/*.json` | i18next, with English (British) and French. RTL-ready (`dir` attribute set per language). |

## Data model

The harmonised observation table (`data/processed/observations.parquet`) holds one row per source observation. Its full definition is in `DATA_DICTIONARY.md`. Series are identified by `<domain>.<item>.<element>` (for example `QCL.27.5510`, rice production), and derived series append `@<operation>`. Labels are never used as identifiers.

## Frontend data delivery

- **The initial view** loads `catalog.json` (≈ 50 KB gzipped), the boundaries (≈ 50 KB gzipped) and one series (≈ 10–40 KB gzipped).
- **Further data loads lazily**: further series load when selected, and profiles when a country is opened.
- **The chart library (ECharts) is code-split** and only loads with the profile and comparison panels.
- **Missing records and missing values are encoded differently.** Each series file stores values aligned to its periods, with a parallel flag string per area. A `-` means *no record*, so that state stays distinct from a record flagged as missing (`O`, `L`, `M`, `Q`).

## Extensibility

- **New indicator:** add a lens to the YAML, add its translations, then run `npm run data:prepare`. No component changes are needed.
- **Backend:** `services/data.ts` is the single integration point. A FastAPI/PostGIS service exposing the same JSON shapes can replace the static files without UI changes.
- **National deployments:** see `COUNTRY_ADAPTATION.md` for the adapter interface (`config/sources/national_adapter.schema.json`).

## Security model

- No secrets in the browser. FAOSTAT credentials (if any) are used only by the Python pipeline and redacted from all logs.
- Production builds ship a Content-Security-Policy (`script-src 'self'`, `connect-src 'self'`, no third-party origins).
- Untrusted text (labels, notes) is rendered through React or, in chart tooltips, ECharts' HTML encoder. `innerHTML` is banned by lint rule.
- Query-string state is validated against the catalogue before use.
- CSV exports neutralise spreadsheet formula injection.
- ZIP extraction rejects path traversal, absolute paths, symlinks and archives with extreme compression ratios.
