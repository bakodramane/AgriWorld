# Data Sources and Attribution

## Primary source: FAOSTAT

- **Provider:** Food and Agriculture Organization of the United Nations (FAO), Statistics Division.
- **Access:** official bulk download catalogue `https://bulks-faostat.fao.org/production/datasets_E.json` (normalised CSV in ZIP archives), and the French catalogue `datasets_F.json` for French labels.
- **API:** `https://faostatservices.fao.org/api/v1` (OpenAPI: `https://www.fao.org/faostat/en/docs/redoc-static.html`). It requires authentication (`POST /auth/login` → bearer token). No credentials were available during implementation, so all data in release 0.1.0 come from the public bulk files (see ADR-002). Since 29 November 2026, credentials are stored as the GitHub repository secrets `FAOSTAT_USERNAME` and `FAOSTAT_PASSWORD` and used by the discovery step of the monthly refresh for API metadata. Observations still come from the bulk files.
- **Licence:** CC BY 4.0, complemented by the FAO Database Terms of Use (`https://www.fao.org/contact-us/terms/db-terms-of-use/en/`), checked on 27 November 2026. Terms include attribution in a prescribed format and **no implication of FAO endorsement**.
- **Citation format** (applied in every export): `FAO. [year of last update]. FAOSTAT: [dataset]. Accessed on [date]. [URL] Licence: CC-BY-4.0.`

### Domains used in this release

| Code | Dataset | Source update | Used for |
|---|---|---|---|
| QCL | Production: Crops and livestock products | 2025-12-31 | Crop production, area, yield; livestock stocks; meat, milk and egg production |
| RL | Land Use | 2026-10-02 | Agricultural land, cropland, arable land, permanent crops, pastures, forests, irrigation |
| FS | Suite of Food Security Indicators | 2026-11-23 | Undernourishment, FIES, dietary energy, protein and fat supply, cereal import dependency |
| OA | Annual population | 2026-03-09 | Population denominators, rural population |
| GT | Agrifood systems emissions: totals | 2026-11-06 | Agrifood systems, farm-gate, IPCC agriculture and enteric fermentation emissions (FAO Tier 1) |
| RFN | Fertilizers by Nutrient | 2026-07-30 | N, P₂O₅ and K₂O use per hectare of cropland |
| RP | Pesticides Use | 2026-07-30 | Pesticide use per hectare of cropland |
| OEA | Employment Indicators: Agriculture | 2026-06-17 | Agricultural employment and its share of total employment (ILO modelled estimates) |
| TCL | Trade: Crops and livestock products | 2026-07-24 | Agricultural import and export values, cereal and commodity trade quantities |
| WCAD | World Census of Agriculture | 2026-04-27 | Number and average size of holdings, women among holders, by census round |
| CAHD | Cost and Affordability of a Healthy Diet | 2026-07-21 | Cost of a healthy diet and share of people unable to afford it |

The SHA-256 checksum, ETag, file size, download date and observation counts for each archive are recorded in `data/manifests/manifest.json`.

## Geographic boundaries: Natural Earth

- **Dataset:** Admin 0 Countries and Admin 0 Breakaway/Disputed Areas, 1:50 million, release **v5.1.2**, from the official GitHub repository.
- **Licence:** public domain. Attribution appears in the map and in exports.
- **Representation choices:** see `METHODOLOGY.md` §Geography. **The boundaries have not been reviewed or approved by FAO or the United Nations**, and require institutional review before any official deployment.

## Software, icons and fonts

- **Software dependencies:** licences are listed in the SBOM (`npm run sbom`). MapLibre GL JS (BSD-3-Clause), Apache ECharts (Apache-2.0), React (MIT), i18next (MIT), Zustand (MIT), topojson-client (ISC), Polars (MIT), DuckDB (MIT), Shapely (BSD-3-Clause).
- **Icons and emblem:** original line drawings created for AgriWorld (MIT, as part of the software).
- **Fonts:** system font stacks only. No font files are downloaded.
- **Reference application:** the design study of `https://karpathy.ai/usaciv/`, whose code has no stated licence, informed design *principles* only (headline yields, lens dock, Almanac, keyboard search). No code or assets were reused.

## Complementary sources assessed but not integrated in this release

| Source | Status | Reason |
|---|---|---|
| FAO CROPGRIDS, Gridded Livestock of the World | Not integrated | Would enable genuine grid-level layers (ADR-007), but needs raster processing and hosting; planned in `ROADMAP.md`. |
| AQUASTAT, WaPOR | Not integrated | Hosts not reachable from the build environment; FAOSTAT RL irrigation indicators are used instead. |
| UN Comtrade (bilateral flows) | Not integrated | Bilateral trade is an advanced module. FAOSTAT TM (410 MB) is the preferred first source. |
| World Bank, Copernicus, NASA, CHIRPS, OpenStreetMap | Not integrated | Not required for the MVP's statistical objectives. |
