# Project Status

_Last updated: 27 November 2026 — v0.1.0 MVP ready for review (branch `claude/stoic-euler-xxw8gd`)._

| Phase | Status | Notes |
|---|---|---|
| 0 — Assessment and planning | Done | Repository, environment, credentials and decisions documented |
| 1 — Data foundation | Done | 11 FAOSTAT domains, harmonised model, crosswalk, manifest, validation |
| 2 — Core application | Done | Map, modules, indicators, commodities, legend, search, profiles, time machine, EN/FR |
| 3 — Immersive experience | Done | Atlas identity, icons, symbols, globe view, advisers, mobile bottom sheet |
| 4 — Analytics | Done | Comparison, rankings (value and growth), change view, exports, four stories |
| 5 — Thematic expansion | Mostly done | Inputs, trade (aggregate), employment, census, climate. Bilateral flows and gridded layers not started |
| 6 — Production readiness | Done for MVP | Tests, CI/CD, refresh workflow, audits, documentation. Performance target not met (see below) |

## Environment and credentials
- **Network:** the default sandbox blocked FAOSTAT, so a dedicated environment allowing the official FAOSTAT hosts was created.
- **API credentials:** **none were available** (no environment variables, repository secrets or local configuration). The production API requires `Authorization: Bearer`, so all data come from the official public bulk downloads, and API authentication was never simulated. The API client is implemented and unit-tested.

## Data coverage (release prepared 27 November 2026)
| Domain | Observations | Areas | Periods |
|---|---:|---:|---|
| QCL Crops and livestock products | 562,303 | 243 | 1961–2024 |
| RL Land use | 170,101 | 284 | 1961–2025 (forests 1990–2025) |
| FS Food security | 39,618 | 237 | 2000–2002 to 2023–2025 (three-year averages) |
| OA Population | 64,717 | 279 | 1950–2023 (projections excluded) |
| GT Emissions totals | 49,981 | 278 | 1961–2024 (FAO Tier 1; forecasts excluded) |
| RFN Fertilisers | 53,959 | 244 | 1961–2024 |
| RP Pesticides | 16,044 | 247 | 1990–2024 |
| OEA Employment | 21,897 | 226 | 1991–2025 |
| TCL Trade | 383,344 | 283 | 1961–2024 |
| WCAD Census of agriculture | 2,970 | 189 | census rounds 1930–2020 (census years 1927–2023) |
| CAHD Healthy diet | 3,501 | 202 | 2017–2025 |
| **Total** | **1,730,311** (1,700,732 published) | **335 areas**: 238 countries/territories, 28 regions, 59 groups, 9 historical, 1 composite | |

Derived series: 39 (shares of world production, per-person values, trade balance). There are 180 series in total, including 141 source series.

## Data quality findings
Validation: **18 pass, 1 warning, 0 failures** (see `DATA_VALIDATION_REPORT.md`).

- **Source cross-check:** 68,860 published values re-read from the original CSV files with an independent parser, with 0 mismatches in value, flag or censoring.
- **Regional membership** reproduces official FAOSTAT subregion aggregates exactly (0.00% deviation, cereals 2020).
- **Official yields** match production ÷ area within 1% for 99.32% of 144,021 observations.
- **Warning (documented, not an error):** for 1% of (series, year) pairs the sum of reporting countries differs by more than 2% from the World aggregate. This happens, for example, for the number of undernourished people, where World estimates include countries not published individually, and in historical-entity overlap years.
- **Issues found and fixed during development:**
  - Sub-Saharan Africa (code 420) was classified as a country, inflating land sums by 18%.
  - 8-digit rounding lost precision.
  - Census year "1999/00" was parsed as 1900.
  - Census period keys were duplicated.
  - An empty "below 0" legend class appeared.
  - Narrative wording called livestock stocks "production".

## Tests
| Suite | Result |
|---|---|
| pytest (acquisition, harmonisation, derivations, crosswalk, national adapter, statistical tests vs source files) | 108 passed |
| Vitest (statistics, formatting, CSV safety, palette, locale parity, URL validation) | 21 passed |
| Playwright, Chromium desktop and mobile (Pixel 7) and GitHub Pages sub-path | 18 passed |
| Firefox | **Not run** (no Firefox build in the environment; enable with `E2E_FIREFOX=1`) |
| ESLint and TypeScript | Clean |

## Security
- **`npm audit --omit=dev`:** 0 vulnerabilities. MapLibre was upgraded to 6.18.0 for GHSA-jrc7-96c5-q579.
- **Development tooling:** 7 moderate advisories (`typescript-eslint` → `minimatch`), not shipped to users.
- **Secret scan:** passes over 1,177 tracked and generated files. No credentials exist in the repository or the published assets.

## Performance and accessibility (Lighthouse 12.8.2, local preview, headless Chromium with **software WebGL (SwiftShader)**)
| Profile | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS | Transfer |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Mobile (simulated throttling) | 56 | 100 | 96 | 100 | 3.9 s | 6.8 s | 0 | 545 KiB |
| Desktop | 67 | 100 | 100 | 100 | 1.0 s | 1.5 s | 0.09 | 545 KiB |

- **Met:** the accessibility target (≥ 95) and the initial transfer target (< 2 MB).
- **Not met:** the performance target (≥ 85) and mobile LCP (≈ 2.5 s). Total blocking time is dominated by MapLibre running on CPU-emulated WebGL in this container (≈ 7 s of script time under 4× CPU throttling). Lazy-loading ECharts already removed about 5 s. Real devices with a GPU should do considerably better, but this has **not been measured**; see `ROADMAP.md`.

## Remaining work and limitations
- **Not yet deployed:** no live demonstration exists. Enabling GitHub Pages (Source: GitHub Actions) and merging to `main` is required.
- **Workflows untested on GitHub:** the workflows were validated syntactically but have not yet run on GitHub.
- **Boundaries need review:** Natural Earth boundaries are a prototype choice and require institutional review. Some FAOSTAT areas (e.g. French Guiana, Réunion, Channel Islands) have no separate boundary.
- **Not started:** split-screen maps, bilateral trade flows, food balance sheets, gridded layers and the AI assistant (`ROADMAP.md`).
- **Single release:** schema and coverage change detection has a baseline only (first release).
