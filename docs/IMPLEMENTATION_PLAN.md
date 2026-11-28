# AgriWorld — Implementation Plan

This plan follows the phases of the development mandate. Progress is tracked in `PROJECT_STATUS.md`, and decisions are recorded in `DECISIONS.md`.

## Guiding priorities

1. **Statistical integrity.** Real FAOSTAT observations, explicit flags and reference periods, no imputation or silent cross-year comparison.
2. **A working product.** A complete, tested MVP comes before breadth.
3. **Visual quality.** An immersive atlas with its own identity, accessible in light and dark themes.
4. **Production readiness.** Reproducible pipeline, CI, static deployment, no secrets.

## Phase 0 — Assessment and planning
- Assess the repository (it contained only a licence, an empty README and the mandate).
- Assess the environment: Node 22, Python 3.13 and Chromium/Playwright are available. Network access to FAOSTAT required a dedicated environment allowing `bulks-faostat.fao.org` and `faostatservices.fao.org`.
- Assess credentials: no FAOSTAT credentials are present, and the API answers 401 without a bearer token, so bulk mode is used.
- Record decisions, the source inventory and this plan.

## Phase 1 — Statistical data foundation
- Catalogue discovery (EN and FR), conditional, resumable and checksummed bulk downloads, safe ZIP extraction.
- An authenticated API client that follows the current OpenAPI specification.
- Configuration-driven extraction (`config/indicators/indicators.yaml`) using stable item and element codes.
- A harmonised observation model in Parquet, a geographical crosswalk (FAOSTAT ↔ M49 ↔ ISO3 ↔ geometry), and derived indicators.
- Validation checks, a validation report, a data manifest, and static frontend assets.
- Domains: QCL, RL, FS, OA, GT, RFN, RP, OEA, TCL, WCAD and CAHD.

## Phase 2 — Core interactive application
- A React/Vite shell, a MapLibre world map with choropleths and proportional symbols, and a module and lens dock.
- Commodity selector, legend, search, country profile panel, timeline, metadata (Almanac), and EN/FR.

## Phase 3 — Immersive experience
- An original atlas visual identity, commodity and livestock SVG symbols, a globe/flat projection toggle, animations, advisers and guided questions, and a mobile bottom sheet.

## Phase 4 — Analytics
- Comparison of 2–5 countries, rankings (top/bottom, growth), a commodity explorer, CAGR/YoY functions, CSV/PNG/SVG exports, shareable URLs, and at least three data stories derived from computed values.

## Phase 5 — Thematic expansion
- Inputs, trade, employment, farm structure (census rounds) and climate modules, all driven by configuration.

## Phase 6 — Production readiness
- Unit, integration, statistical and browser tests; CI; GitHub Pages deployment; monthly data refresh; audits; Lighthouse; documentation; `v0.1.0`.
