# Architectural Decision Record

Each decision records its context, the choice made and its rationale. Decisions are numbered and never deleted; superseded decisions are marked as such.

## ADR-001 — Implementation branch

- **Context.** The mandate suggests `feat/agriworld-mvp`. The execution environment for this work mandates the branch `claude/stoic-euler-xxw8gd`, and pushing elsewhere is not authorised.
- **Decision.** All work is developed on `claude/stoic-euler-xxw8gd`. `main` is never modified directly; integration happens through a reviewed pull request.

## ADR-002 — Data acquisition: official bulk downloads first

- **Context.** The FAOSTAT production API (`https://faostatservices.fao.org/api/v1`) requires `POST /auth/login` (username/password → short-lived Cognito JWT) and `Authorization: Bearer` on every endpoint, including metadata. No FAOSTAT credentials were available in the environment, repository, or GitHub secrets at the time of implementation. The public bulk catalogue (`https://bulks-faostat.fao.org/production/datasets_E.json`) is accessible and lists 69 normalised datasets with ETag/Last-Modified headers and HTTP Range support.
- **Decision.** Full historical ingestion always uses bulk downloads. The API client is fully implemented (login, token refresh, rate limiting, redaction) and is used in `auto`/`api` modes for metadata and targeted cross-validation only when credentials are configured. Missing credentials never block the pipeline, and API success is never simulated.

## ADR-003 — Partial reads of remote archives for French labels

- **Context.** French code lists (item, area and element labels) are only shipped inside the French bulk archives, which duplicate tens of megabytes of observations.
- **Decision.** Read only the small code-list members of the French archives through HTTP Range requests (`remote_zip.py`). This downloads a few hundred kilobytes instead of the full archives.

## ADR-004 — Static-first architecture

- **Decision.** A static React application served from GitHub Pages. All heavy processing (Polars) happens before deployment; the browser receives compact, lazily loaded JSON partitions (one file per series and one per country profile). No credentials, backend or authentication are needed at runtime. A FastAPI/PostGIS backend can be added later behind the same `services/data` interface.

## ADR-005 — Frontend stack

- **Decision.** React 19 + TypeScript + Vite 7; MapLibre GL JS 5 for the map; Apache ECharts (modular import) for charts; Zustand for state; i18next for internationalisation; Vitest and Playwright for tests.
- **Rationale.** These follow the mandate's recommendations. MapLibre 5 is pinned to the 5.24.x line because the 6.x major was released on the day of implementation, too recently to assess. **deck.gl is not used**: country-level choropleths and proportional symbols are handled natively by MapLibre, and deck.gl would add over 1 MB of JavaScript without analytical benefit at this stage. It remains an option for future gridded layers.

## ADR-006 — No basemap tile provider

- **Decision.** The map draws Natural Earth country polygons (public domain) as GeoJSON/TopoJSON over a styled ocean. No third-party tiles are loaded.
- **Rationale.** This avoids API keys, external tracking, attribution conflicts and bandwidth costs, and it works offline after first load. The illustrated "atlas" look is achieved with styling rather than raster tiles.

## ADR-007 — Hexagons are decorative only

- **Decision.** National statistics are always shown on country geometry. AgriWorld implements no H3 analytical layer in the MVP because no gridded dataset has been integrated yet. Any decorative hexagonal texture is labelled as illustrative and carries no data.

## ADR-008 — Treatment of projections and forecasts

- **Context.** Several FAOSTAT domains mix estimates with projections: emissions (flag `F`, years to 2050) and population (UN WPP/WUP projections to 2050/2100, with no distinguishing flag).
- **Decision.** Observations flagged `F`, those dated after `max_reference_year`, and those beyond configured projection cut-offs are assigned status `projection` and are excluded from map lenses. Per-capita indicators may use the current-year WPP population as a denominator; this is disclosed in the indicator note.

## ADR-009 — Emissions source

- **Decision.** Emissions use the FAO Tier 1 estimates only (`Source Code` 3050). UNFCCC-reported figures (3051) are not mixed in, which keeps accounting boundaries and methods consistent across countries.

## ADR-010 — Geographical crosswalk

- **Decision.** FAOSTAT area codes are linked to map geometries through the UN M49 code shipped with every FAOSTAT record, matched to Natural Earth's `ISO_N3_EH` field, with explicitly documented overrides. Display names always come from FAOSTAT (UN terminology), never from the geometry dataset. FAOSTAT area 351 "China" (which sums mainland China, Hong Kong SAR, Macao SAR and Taiwan Province) is classified as a composite and is excluded from rankings to prevent double counting.

## ADR-011 — Software licence

- **Decision.** Keep the repository's existing MIT licence for software. Data remain under their own licences (FAOSTAT: CC BY 4.0; Natural Earth: public domain), which are documented separately in `docs/DATA_SOURCES.md`.
