# Data Validation Report

_Generated automatically by `npm run data:validate` on 2026-11-27T23:35:05+00:00. Do not edit by hand._

- Observations validated: **1,730,311** in **180** series
- Results: **18 pass**, **1 warnings**, **0 failures**
- A failure blocks publication. A warning is a documented finding that needs no correction to the data. AgriWorld never alters source values to remove a warning.

## Datasets

| Domain | Dataset | Source update | Observations | Areas | Periods | SHA-256 (archive) |
|---|---|---|---:|---:|---|---|
| QCL | Production: Crops and livestock products | 2025-12-31 | 562,303 | 243 | 1961–2024 | `c5835418c18f9322…` |
| RL | Land, Inputs and Sustainability: Land Use | 2026-10-02 | 170,101 | 284 | 1961–2025 | `39b739fbfb694971…` |
| FS | Food Security and Nutrition: Suite of Food Security Indicators | 2026-11-23 | 39,618 | 237 | 2000–2025 | `dc5b604debef7103…` |
| OA | Population and Employment: Annual population | 2026-03-09 | 64,717 | 279 | 1950–2023 | `e2781a554d4efb36…` |
| GT | Climate Change: Agrifood systems emissions: Emissions totals | 2026-11-06 | 49,981 | 278 | 1961–2024 | `b048ba37ed06d5f7…` |
| RFN | Land, Inputs and Sustainability: Fertilizers by Nutrient | 2026-07-30 | 53,959 | 244 | 1961–2024 | `6cf684dd5366d96f…` |
| RP | Land, Inputs and Sustainability: Pesticides Use | 2026-07-30 | 16,044 | 247 | 1990–2024 | `c59b42cc28b52213…` |
| OEA | Population and Employment: Employment Indicators: Agriculture and agrifood systems | 2026-06-17 | 21,897 | 226 | 1991–2025 | `6853b41f9f965f4a…` |
| TCL | Trade: Crops and livestock products | 2026-07-24 | 383,344 | 283 | 1961–2024 | `effb07f6ee6c1f08…` |
| WCAD | World Census of Agriculture: Structural data from agricultural censuses | 2026-04-27 | 2,970 | 189 | 1927–2023 | `a266d08687d42963…` |
| CAHD | Cost and Affordability of a Healthy Diet: Cost and Affordability of a Healthy Diet (CoAHD) | 2026-07-21 | 3,501 | 202 | 2017–2025 | `299e15188c24c69a…` |

## Checks

| Check | Status | Summary |
|---|---|---|
| duplicate_observations | PASS | 0 duplicated (series, area, period) keys |
| units | PASS | 0 series with mixed units; 0 with empty units |
| geographical_codes | PASS | 0 null area codes; 0 unknown areas; 0 countries without M49 |
| area_classification | PASS | 0 areas classified as countries look like aggregates |
| unexpected_negative_values | PASS | 0 unexpected negative values |
| impossible_percentages | PASS | 0 percentages outside [0, 100] |
| invalid_years | PASS | 0 published observations with invalid reference periods (horizon 2025) |
| identifier_consistency | PASS | 0 item codes with several labels; 0 area codes with several M49 codes |
| missing_flags | PASS | 0 source observations without a flag (0.000%) |
| observation_status | PASS | 11 distinct statuses; 89025 true zeros kept as zeros; missing values never replaced by zero |
| world_aggregate_consistency | WARN | 3754 (series, year) pairs compared; 36 (1.0%) deviate by more than 2% from the official World aggregate (expected where FAOSTAT world totals include non-reporting areas or where trade aggregates differ from the sum of reporters) |
| regional_membership | PASS | Mapped subregion membership reproduces official QCL.1717.5510 2020 subregion aggregates within 0.00% (worst case) |
| official_yield_consistency | PASS | Official yields agree with production ÷ area harvested within 1% for 99.32% of 144021 observations |
| share_of_world_totals | PASS | 1088 (series, year) share totals; 0 fall outside [90%, 102%] |
| schema_changes | PASS | No previous manifest: baseline established |
| coverage_changes | PASS | No previous manifest: baseline established |
| published_assets | PASS | 0 missing assets referenced by lenses |
| source_crosscheck | PASS | 68860 published observations re-read from the original FAOSTAT CSV files; 0 mismatches |
| secret_scan | PASS | 0 potential secrets in published assets and manifests |

## Sum of countries vs official World aggregate (largest deviations)

| Series | Max deviation | Median deviation |
|---|---:|---:|
| FS.210011.6132 | 10.24% | 6.99% |
| QCL.1783.5510 | 4.35% | 0.00% |
| QCL.1057.5112 | 2.93% | 0.00% |
| QCL.656.5510 | 1.34% | 0.00% |
| QCL.656.5312 | 1.18% | 0.00% |
| OEA.21144.6199 | 1.11% | 0.00% |
| QCL.328.5510 | 1.08% | 0.00% |
| QCL.328.5312 | 0.92% | 0.00% |
| QCL.1780.5510 | 0.89% | 0.00% |
| GT.6518.723113 | 0.59% | 0.06% |
| QCL.156.5510 | 0.37% | 0.00% |
| QCL.866.5111 | 0.35% | 0.00% |
| QCL.1765.5510 | 0.34% | 0.00% |
| GT.5058.723113 | 0.32% | 0.00% |
| QCL.156.5312 | 0.28% | 0.00% |
| QCL.242.5510 | 0.25% | 0.00% |
| GT.1711.723113 | 0.21% | 0.00% |
| QCL.661.5510 | 0.19% | 0.00% |
| TCL.1944.5610 | 0.18% | 0.00% |
| QCL.661.5312 | 0.17% | 0.00% |

## Regional membership

| Region | Official | Sum of mapped members | Deviation |
|---|---:|---:|---:|
| Eastern Africa | 72,443,451 | 72,443,451 | 0.000% |
| Middle Africa | 13,576,158 | 13,576,158 | 0.000% |
| Northern Africa | 37,663,837 | 37,663,837 | 0.000% |
| Southern Africa | 19,240,365 | 19,240,365 | 0.000% |
| Western Africa | 71,406,389 | 71,406,389 | 0.000% |
| Northern America | 498,574,170 | 498,574,170 | 0.000% |
| Central America | 41,787,820 | 41,787,820 | 0.000% |
| Caribbean | 1,819,450 | 1,819,450 | 0.000% |
| South America | 242,764,247 | 242,764,247 | 0.000% |
| Central Asia | 31,926,295 | 31,926,295 | 0.000% |
| Eastern Asia | 639,023,465 | 639,023,465 | 0.000% |
| Southern Asia | 495,131,590 | 495,131,590 | 0.000% |
| South-eastern Asia | 226,215,267 | 226,215,267 | 0.000% |
| Western Asia | 58,301,286 | 58,301,286 | 0.000% |
| Eastern Europe | 294,353,032 | 294,353,032 | 0.000% |
| Northern Europe | 52,685,566 | 52,685,566 | 0.000% |
| Southern Europe | 67,607,071 | 67,607,071 | 0.000% |
| Western Europe | 111,091,745 | 111,091,745 | 0.000% |
| Australia and New Zealand | 50,353,981 | 50,353,981 | 0.000% |
| Melanesia | 43,190 | 43,190 | 0.000% |
| Micronesia | 288 | 288 | 0.000% |

## Official yield vs production ÷ area

| Commodity | Compared | Within 1% | Max relative deviation |
|---|---:|---:|---:|
| cereals (1717) | 12847 | 12809 | 26.19% |
| wheat (15) | 9087 | 9053 | 50.00% |
| rice (27) | 9294 | 9285 | 2.94% |
| maize (56) | 11741 | 11685 | 26.19% |
| sorghum (83) | 8346 | 8252 | 9.83% |
| millet (79) | 6541 | 6510 | 36.02% |
| cassava (125) | 7658 | 7522 | 39.83% |
| potatoes (116) | 11070 | 10990 | 50.00% |
| soybeans (236) | 6834 | 6810 | 11.25% |
| sugarcane (156) | 8158 | 8094 | 40.04% |
| cotton (328) | 7478 | 7447 | 15.76% |
| coffee (656) | 6472 | 6417 | 48.62% |
| cocoa (661) | 4942 | 4932 | 9.00% |
| oilpalm (254) | 3809 | 3809 | 0.08% |
| bananas (486) | 9389 | 9268 | 36.00% |
| groundnuts (242) | 8814 | 8766 | 15.60% |
| tomatoes (388) | 11541 | 11390 | 50.00% |

## Stratified cross-check against original FAOSTAT files

Each value below was re-read from the original bulk CSV with an independent parser and compared with the value, flag and censoring published to the frontend.

Observations compared by area: Afghanistan (4646), Brazil (7352), Burkina Faso (6096), China, mainland (7298), France (5890), India (7293), Italy (6240), USSR (historical) (2574), Uganda (6916), United States of America (6886), World (7669)

| Series | Area | Period | Source value | Flag | Published |
|---|---|---|---|---|---|
| CAHD.70040.6226 | Brazil | 2020 | 3.69 | E | 3.69 |
| CAHD.70040.6226 | Brazil | 2024 | 4.69 | E | 4.69 |
| CAHD.7005.6121 | Brazil | 2020 | 20.8 | E | 20.8 |
| CAHD.7005.6121 | Brazil | 2024 | 21.4 | E | 21.4 |
| CAHD.70040.6226 | Burkina Faso | 2020 | 2.80 | E | 2.8 |
| CAHD.70040.6226 | Burkina Faso | 2024 | 3.73 | E | 3.73 |
| CAHD.7005.6121 | Burkina Faso | 2020 | 63.2 | E | 63.2 |
| CAHD.7005.6121 | Burkina Faso | 2024 | 65.1 | E | 65.1 |
| CAHD.70040.6226 | China, mainland | 2020 | 3.16 | E | 3.16 |
| CAHD.70040.6226 | China, mainland | 2024 | 3.60 | E | 3.6 |
| CAHD.7005.6121 | China, mainland | 2020 | 24.8 | E | 24.8 |
| CAHD.7005.6121 | China, mainland | 2024 | 12.9 | E | 12.9 |
| CAHD.70040.6226 | France | 2020 | 2.94 | E | 2.94 |
| CAHD.70040.6226 | France | 2024 | 4.00 | E | 4 |
| CAHD.7005.6121 | France | 2020 | 3.2 | E | 3.2 |
| CAHD.7005.6121 | France | 2024 | 3.6 | E | 3.6 |
| CAHD.70040.6226 | India | 2020 | 3.23 | E | 3.23 |
| CAHD.70040.6226 | India | 2024 | 4.07 | E | 4.07 |
| CAHD.7005.6121 | India | 2020 | 56.2 | E | 56.2 |
| CAHD.7005.6121 | India | 2024 | 40.6 | E | 40.6 |
| CAHD.70040.6226 | Italy | 2020 | 3.09 | E | 3.09 |
| CAHD.70040.6226 | Italy | 2024 | 4.37 | E | 4.37 |
| CAHD.7005.6121 | Italy | 2020 | 9.5 | E | 9.5 |
| CAHD.7005.6121 | Italy | 2024 | 8.5 | E | 8.5 |
| CAHD.70040.6226 | Uganda | 2020 | 2.90 | E | 2.9 |
| CAHD.70040.6226 | Uganda | 2024 | 3.65 | E | 3.65 |
| CAHD.7005.6121 | Uganda | 2020 | 75.1 | E | 75.1 |
| CAHD.7005.6121 | Uganda | 2024 | 74.4 | E | 74.4 |
| CAHD.70040.6226 | United States of America | 2020 | 2.28 | E | 2.28 |
| CAHD.70040.6226 | United States of America | 2024 | 2.79 | E | 2.79 |
| CAHD.7005.6121 | United States of America | 2020 | 3.7 | E | 3.7 |
| CAHD.7005.6121 | United States of America | 2024 | 4.6 | E | 4.6 |
| CAHD.7005.6121 | World | 2020 | 39.6 | E | 39.6 |
| CAHD.7005.6121 | World | 2024 | 34.3 | E | 34.3 |
| FS.21010.6121 | Afghanistan | 2023-2025 | 108 | E | 108 |
| FS.22000.6128 | Afghanistan | 2023-2025 | 2313 | E | 2313 |
| FS.210041.6121 | Afghanistan | 2023-2025 | 27.8 | E | 27.8 |
| FS.210011.6132 | Afghanistan | 2023-2025 | 11.9 | E | 11.9 |
| FS.210401.6121 | Afghanistan | 2023-2025 | 30.2 | E | 30.2 |
| FS.210091.6121 | Afghanistan | 2023-2025 | 77.8 | E | 77.8 |

## Geographical crosswalk

- FAOSTAT areas matched to boundaries: 228
- Boundary features without FAOSTAT statistics: 10; disputed overlays: 12
- FAOSTAT reporting areas without a separate boundary: French Guiana (69), Gibraltar (82), Guadeloupe (87), Martinique (135), Réunion (182), Tokelau (218), Channel Islands (259), Svalbard and Jan Mayen Islands (260), Mayotte (270), Bonaire, Sint Eustatius and Saba (278)
- Natural Earth features with no FAOSTAT area: South Georgia and the Islands, British Indian Ocean Territory, Jersey, Guernsey, French Southern and Antarctic Lands, Aland, Heard Island and McDonald Islands, Antarctica

