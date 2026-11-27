# AgriWorld — Comprehensive Development and Implementation Mandate

## 1. Role and mission

Act as a multidisciplinary team comprising:

- A senior full-stack software engineer and solution architect.
- A geospatial application developer.
- A data engineer specialising in large-scale statistical databases.
- A senior agricultural statistician familiar with FAOSTAT, agricultural censuses and official statistics.
- A data visualisation and information design expert.
- A UI/UX designer specialising in immersive, interactive web applications.
- A DevSecOps and software quality assurance engineer.

Your mission is to design, develop, test, document and prepare for deployment **AgriWorld**, an innovative, immersive, open-source platform for exploring global food and agricultural statistics.

Work directly within the existing GitHub repository named `AgriWorld`.

Do not limit your work to proposing an architecture, generating mock-ups or producing an implementation plan. Implement a functional, tested application using real statistical data.

## 2. Project vision

AgriWorld should transform the way people discover, explore, understand and communicate food and agricultural statistics.

The primary inspiration is Andrej Karpathy's interactive application:

https://karpathy.ai/usaciv/

Study this application carefully, including its available source code where accessible and appropriately licensed.

Pay particular attention to:

- Civilization-inspired cartographic design.
- Immersive geographical exploration.
- Integration of multiple statistical and geospatial datasets.
- Interactive thematic layers.
- Visual representation of resources.
- Contextual information panels.
- Geographical search and navigation.
- Historical and analytical exploration.
- Shareable map views.
- Responsiveness and performance.
- Overall aesthetic quality and user engagement.

AgriWorld should adopt the most relevant design principles while establishing its own distinctive visual identity.

Do not simply reproduce the original application or build a conventional administrative dashboard.

The ambition is to create an experience combining the best aspects of:

- A strategy-game world map.
- A modern interactive statistical atlas.
- A geospatial information system.
- A global agricultural knowledge platform.
- A professional statistical dissemination tool.
- An educational and data storytelling application.

The resulting product should be impressive enough to demonstrate to senior FAO management, national statistical offices, ministries of agriculture, development partners, researchers and the general public.

## 3. Strategic objectives

AgriWorld must:

1. Make global food and agricultural statistics accessible and understandable.
2. Demonstrate the richness and relevance of FAOSTAT data.
3. Facilitate geographical and historical comparisons.
4. Increase engagement with official agricultural statistics.
5. Support statistical literacy and evidence-based policymaking.
6. Enable users to discover meaningful patterns in agricultural development.
7. Provide a foundation for future national agricultural census and survey dissemination applications.
8. Demonstrate how open-source technologies can reduce the cost of statistical dissemination in developing countries.
9. Complement existing FAO platforms rather than duplicate their functions.
10. Establish a maintainable, extensible and statistically trustworthy digital public good.

AgriWorld is initially an independent proof of concept. Do not imply that it is an officially endorsed FAO product.

## 4. Target audiences

Design the application for multiple categories of users:

- Agricultural policymakers.
- National statistical offices.
- Ministries of agriculture.
- International organisations.
- Agricultural economists and statisticians.
- Researchers and university students.
- Development practitioners.
- Journalists and communication specialists.
- Teachers and secondary-school students.
- Members of the general public.

Provide an intuitive default experience for non-specialists while retaining sufficiently advanced analytical capabilities for professional users.

## 5. Initial repository assessment

Before implementing changes:

1. Inspect the complete repository structure.
2. Read the README, AGENTS.md and all existing development instructions.
3. Identify existing code, configuration, dependencies and unfinished work.
4. Inspect Git status, branches and recent commits.
5. Identify the available execution environment and its network restrictions.
6. Determine whether FAOSTAT credentials are already configured.
7. Assess whether the repository is empty or contains an existing application.
8. Identify security, licensing and architectural constraints.

Preserve useful existing work.

Create a dedicated implementation branch, for example:

`feat/agriworld-mvp`

Do not modify or merge directly into the main branch.

Create and maintain:

- `docs/IMPLEMENTATION_PLAN.md`
- `docs/PROJECT_STATUS.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`

Record major architectural decisions and their rationale.

Update the project status after every significant implementation milestone.

## 6. Data acquisition strategy

### 6.1 Primary source: FAOSTAT

FAOSTAT must constitute the statistical backbone of AgriWorld.

Official resources:

- https://www.fao.org/faostat/en/
- https://www.fao.org/faostat/en/#developer-portal
- https://www.fao.org/faostat/en/docs/redoc-static.html
- https://faostatservices.fao.org/api/v1/
- https://bulks-faostat.fao.org/production/datasets_E.json

Use the official FAOSTAT production environment, not internal development endpoints.

Implement two complementary acquisition mechanisms:

**Method A — Official bulk downloads**

Use the official bulk download catalogue to discover available datasets and their corresponding download URLs.

Prefer normalised datasets containing observations, geographical identifiers, items, elements, years, units, flags and associated metadata.

Use this method for initial database construction and large historical data updates.

**Method B — Authenticated FAOSTAT API**

Use the available FAOSTAT API credentials for:

- Domain discovery.
- Code-list retrieval.
- Metadata retrieval.
- Targeted statistical queries.
- Cross-validation of bulk downloads.
- Selective updates.
- Retrieval of additional indicators where appropriate.

Inspect the current official API documentation and OpenAPI specification before implementing the API client.

Do not assume that legacy FAOSTAT endpoints, domain codes, parameter names or authentication mechanisms remain valid.

### 6.2 Credential management

Discover whether credentials are available through environment variables, GitHub Actions secrets, an authorised secret manager or an existing local configuration.

Support configurable variables such as:

- `FAOSTAT_API_TOKEN`
- `FAOSTAT_API_KEY`
- `FAOSTAT_API_BASE_URL`
- `FAOSTAT_DATA_MODE`

Adapt these variables to the authentication mechanism actually required by the official API.

Provide a safe `.env.example` containing placeholders only.

Mandatory security requirements:

- Never hardcode credentials.
- Never commit credentials, tokens or passwords.
- Never expose credentials through frontend JavaScript.
- Never include credentials in generated static files.
- Never expose credentials in logs, error messages, screenshots or documentation.
- Never place credentials in URL query parameters unless explicitly required by official documentation; redact them in all cases.
- Restrict credentials to authorised data retrieval processes.
- Ensure local secret files are excluded through `.gitignore`.
- Scan the repository and generated artifacts for accidental secret exposure.

If credentials are unavailable, invalid or inaccessible, continue using official public bulk downloads.

The lack of authenticated API access must not unnecessarily block implementation.

Never fabricate successful API authentication or data retrieval.

### 6.3 Data acquisition modes

Implement three configurable modes:

- `bulk`: use official bulk downloads.
- `api`: use authenticated API retrieval.
- `auto`: select the appropriate mechanism according to credential availability, dataset size and retrieval requirements.

For initial full historical ingestion, prefer bulk downloads.

For metadata discovery and small targeted requests, prefer the API when authorised access is available.

Ensure both mechanisms feed into the same harmonised data model.

### 6.4 Data engineering requirements

Implement a reproducible data pipeline supporting:

- Dataset discovery.
- Resumable downloads where feasible.
- Local caching.
- Retry logic with exponential backoff.
- Respect for API usage limits.
- Download integrity checks.
- Safe ZIP extraction.
- CSV encoding detection.
- Schema validation.
- Incremental processing.
- Data transformation.
- Metadata extraction.
- Data quality validation.
- Versioned statistical snapshots.
- Generation of optimised frontend assets.

Do not repeatedly download unchanged large files.

Do not download the entire FAOSTAT database when selected domains are sufficient.

Support processing large datasets without loading all observations simultaneously into memory.

Record for every dataset:

- Original source URL.
- Domain name and code.
- Download date.
- Source publication or update date, where available.
- File size.
- SHA-256 checksum.
- Number of observations.
- Geographical coverage.
- Temporal coverage.
- Transformation history.
- Licensing and attribution requirements.
- Data validation results.

Produce a machine-readable data manifest.

## 7. Statistical domains and indicators

Discover and verify the current FAOSTAT domain codes, item codes, element codes and data definitions dynamically.

Use stable identifiers rather than relying exclusively on English indicator labels.

Prioritise the following thematic modules.

### 7.1 Crops and agricultural production

Include:

- Crop production quantities.
- Area harvested.
- Crop yields.
- Major crop groups.
- Leading crop producers.
- Production shares.
- Production growth.
- Historical production trends.

Initial commodities should include, where available:

- Wheat.
- Rice.
- Maize.
- Sorghum.
- Millet.
- Cassava.
- Potatoes.
- Soybeans.
- Sugar cane.
- Cotton.
- Coffee.
- Cocoa.
- Oil palm.
- Bananas.
- Groundnuts.
- Tomatoes.

Support additional commodities through dynamic data configuration.

### 7.2 Livestock

Include:

- Cattle.
- Sheep.
- Goats.
- Pigs.
- Chickens.
- Other important livestock species.
- Meat production.
- Milk production.
- Egg production.
- Livestock population trends.
- Relevant productivity indicators.

Keep livestock stocks and livestock production conceptually distinct.

### 7.3 Land use and forests

Include:

- Agricultural land.
- Cropland.
- Arable land.
- Permanent crops.
- Permanent meadows and pastures.
- Forest area.
- Land-use changes.
- Agricultural land as a share of total land area.

Avoid aggregating overlapping land-use categories.

### 7.4 Agricultural inputs and resources

Include, subject to availability:

- Fertiliser use.
- Fertiliser application intensity.
- Pesticide use.
- Irrigation indicators.
- Agricultural capital.
- Agricultural investment.
- Agricultural machinery indicators.

Use AQUASTAT and other authoritative FAO sources where appropriate.

### 7.5 Food security and nutrition

Include:

- Prevalence of undernourishment.
- Number of undernourished people.
- Moderate or severe food insecurity.
- Severe food insecurity.
- Dietary energy supply.
- Protein supply.
- Fat supply.
- Cost and affordability of a healthy diet.

Preserve the original reference periods and methodological definitions.

Do not treat undernourishment and experience-based food insecurity as interchangeable measures.

### 7.6 Agricultural trade and food balances

Include:

- Agricultural imports.
- Agricultural exports.
- Trade balances.
- Major imported and exported commodities.
- Food availability.
- Domestic supply and utilisation.
- Import dependency indicators.
- Self-sufficiency indicators, where methodologically appropriate.

Implement bilateral trade flows as an advanced module after the basic application is operational.

### 7.7 Agricultural employment and farm structure

Include, where available:

- Agricultural employment.
- Rural population.
- Agricultural holdings.
- Agricultural area operated by holdings.
- Farm-size distribution.
- Sex of agricultural holders.
- Other comparable agricultural census indicators.

Use the FAOSTAT World Census of Agriculture domain and complementary authoritative sources.

Do not artificially create annual census time series from irregular census observations.

### 7.8 Sustainability and climate

Include:

- Agricultural greenhouse gas emissions.
- Agrifood systems emissions.
- Emissions intensity.
- Forest-cover changes.
- Water-related indicators.
- Other relevant environmental statistics.

Maintain consistent greenhouse gas accounting boundaries and measurement units.

## 8. Complementary open data sources

Use complementary datasets selectively to enrich the geographical and analytical experience.

Potential sources include:

| Source | Potential use |
|---|---|
| FAO Hand-in-Hand Geospatial Platform | Geospatial agricultural layers |
| FAO CROPGRIDS | Spatial crop distribution |
| FAO AQUASTAT | Water and irrigation |
| FAO WaPOR | Water productivity |
| FAO Gridded Livestock of the World | Spatial livestock distribution |
| UN World Population Prospects | Population and per-capita indicators |
| World Bank Open Data | Socioeconomic indicators |
| UN Comtrade | Bilateral trade |
| Copernicus | Land cover and environmental data |
| NASA | Earth observation |
| CHIRPS | Rainfall |
| Natural Earth | Prototype geographical basemap |
| UN Geospatial resources | Authoritative geographical references |
| OpenStreetMap | Optional geographical context |

Verify the actual accessibility, coverage, licensing, resolution and update frequency of each dataset before integration.

Do not indiscriminately add datasets.

Prioritise sources that contribute directly to the statistical objectives and visual experience.

Maintain `docs/DATA_SOURCES.md` documenting every external source.

## 9. Statistical data architecture

Design a harmonised and extensible statistical data model.

The core observation table should support at least:

- Source identifier.
- Dataset identifier.
- Domain code.
- Geographical identifier.
- FAOSTAT area code.
- UN M49 code, where available.
- ISO alpha-3 code, where available.
- Item code.
- Item label.
- Element code.
- Element label.
- Reference year or period.
- Reference period start and end.
- Unit.
- Value.
- Original observation flag.
- Observation status.
- Note.
- Data release identifier.
- Source reference.
- Last update date.

Allow domain-specific dimensions, including:

- Sex.
- Age group.
- Holding-size class.
- Trade partner.
- Food security classification.
- Agricultural census reference period.

Implement separate dimension tables and metadata catalogues.

Create a reliable geographical crosswalk between FAOSTAT area codes, UN M49 codes, ISO codes and map geometry identifiers.

Do not assume that all FAOSTAT geographical entities have an ISO code.

Distinguish individual countries and territories from regional and global aggregates.

Explicitly handle historical entities, changes in boundaries, disputed territories and geographical coverage limitations.

## 10. Statistical integrity and quality assurance

Statistical correctness is a non-negotiable requirement.

Apply the following principles throughout the application.

### 10.1 Missing data

Clearly distinguish:

- True zero.
- Missing observation.
- Not applicable.
- Confidential or suppressed observation.
- Unavailable data.
- Estimated observation.
- Imputed observation.

Do not replace missing values with zero.

### 10.2 Temporal comparability

Support:

- A common reference year for cross-country comparisons.
- The latest available observation for individual country profiles.
- Explicit display of actual observation years.
- Multi-year reference periods.
- Historical data availability.

Never silently compare observations from different reference years.

If using latest-available mode, clearly indicate when countries have different observation years.

### 10.3 Derived indicators

Define and document every derived indicator.

Examples:

- Production share = country production divided by the corresponding world production.
- Yield = production divided by harvested area, using consistent units.
- Per-capita production = production divided by the relevant population.
- Annual growth rate = percentage change between comparable consecutive observations.
- Compound annual growth rate = annualised growth over a specified period.
- Fertiliser intensity = applicable fertiliser quantity divided by the documented land-area denominator.

Handle missing values, zero denominators and invalid growth calculations explicitly.

Prefer officially published indicators where they exist.

Do not average country-level yields to calculate regional yields. Use appropriate aggregate numerators and denominators.

### 10.4 Aggregation

Prevent double counting of:

- Countries and regional aggregates.
- Commodity groups and their constituent commodities.
- Overlapping land-use categories.
- Overlapping emissions categories.
- Trade flows recorded from different reporting perspectives.

Use official FAOSTAT aggregates where available and appropriate.

### 10.5 Data validation

Create automated tests for:

- Duplicate observations.
- Invalid units.
- Missing geographical codes.
- Unexpected negative values.
- Impossible percentages.
- Invalid years.
- Inconsistent identifiers.
- Missing observation flags.
- Unexplained schema changes.
- Inconsistent aggregate values.
- Unexpected changes in geographical or temporal coverage.

Validate a stratified selection of observations against the original FAOSTAT data.

Test multiple countries, commodities, indicators and historical periods.

Produce a documented validation report.

Do not invent observations to make the interface appear complete.

## 11. Core user experience and visual identity

Create a premium, distinctive agricultural exploration experience.

The application should feel like an interactive digital world rather than a collection of conventional business intelligence charts.

### 11.1 Design direction

Use an elegant, agriculture-inspired visual language.

Suggested palette:

- Forest green.
- Olive green.
- Harvest gold.
- Earth brown.
- Warm cream.
- Water blue.
- Neutral charcoal.

Use appropriate accessible, perceptually ordered colour scales for quantitative data.

Provide both light and dark themes.

Use original or appropriately licensed illustrations and icons representing:

- Agricultural commodities.
- Livestock.
- Forests.
- Water resources.
- Irrigation.
- Agricultural machinery.
- Agricultural holdings.
- Markets.
- Food security.

Avoid copyrighted Civilization game assets, branding or proprietary visual materials.

### 11.2 Main layout

The principal interface should comprise:

- A large interactive world map occupying most of the viewport.
- A collapsible thematic navigation sidebar.
- A contextual country or indicator information panel.
- A prominent geographical and commodity search bar.
- A historical timeline.
- A compact toolbar for comparison, layers, settings and sharing.
- A clearly visible dynamic legend.
- Access to metadata, methodology and data downloads.

On mobile devices, transform the side panels into intuitive bottom sheets or equivalent responsive interfaces.

Do not sacrifice map usability on small screens.

### 11.3 Initial landing experience

The initial experience must be immediately engaging.

Show a real-data global agricultural overview with:

- An informative default map layer.
- Clearly identified reference year.
- A small set of validated global headline statistics.
- Major agricultural commodities.
- An invitation to explore countries or themes.
- Suggested guided explorations.

Avoid loading the application into an empty map or a generic welcome screen.

## 12. Interactive map requirements

Implement a high-performance global map supporting:

- Smooth zooming and panning.
- Country selection.
- Country highlighting.
- Search-driven navigation.
- Hover tooltips.
- Thematic choropleth maps.
- Proportional symbols.
- Commodity and livestock icons.
- Layer switching.
- Legend interaction.
- Optional geographic overlays.
- Map reset.
- Full-screen mode.
- Shareable map state.

Support a conventional analytical map mode and an optional immersive illustrated mode.

### 12.1 Hexagonal and Civilization-inspired visualisation

Explore the use of H3 or another suitable spatial indexing mechanism for datasets with genuine gridded spatial information.

Use hexagonal tiles only when they offer meaningful geographical or visual value.

Strictly prohibit the representation of national FAOSTAT observations as if they were independently measured local hexagon-level statistics.

When displaying a national indicator, use country-level geography by default.

If national statistics are represented using decorative hexagons or symbols, clearly identify this representation as illustrative.

Use actual spatial datasets such as CROPGRIDS or gridded livestock data for subnational or grid-level analytical layers.

Do not generate fabricated agricultural geography.

### 12.2 Geographic representation

Use appropriately licensed global boundaries.

Provide a geographic disclaimer.

Respect relevant UN geographical naming conventions and politically sensitive territorial representations.

Before any official FAO deployment, require institutional review and approval of the geographical boundary dataset.

The prototype must not imply that its boundaries have been approved by FAO.

## 13. Thematic exploration modes

Implement a modular thematic navigation system.

Initial modules:

1. Global Overview.
2. Crops and Production.
3. Livestock.
4. Land and Forests.
5. Agricultural Inputs and Resources.
6. Food Security and Nutrition.
7. Trade and Food Balances.
8. Farm Structure and Employment.
9. Climate and Sustainability.

Each module should provide:

- Relevant indicators.
- Indicator definitions.
- Commodity selection where applicable.
- Interactive geographical visualisation.
- Historical trends.
- Country rankings.
- Key statistical summaries.
- Data source information.
- Downloads.
- Relevant guided questions.

Implement modules through a common configuration-driven architecture rather than duplicating application logic.

Adding a new statistical indicator should require minimal frontend changes.

## 14. Interactive country profiles

Clicking on a country should display a rich statistical profile.

Include:

- Country name and geographical context.
- Agricultural land and cropland.
- Major agricultural commodities.
- Main livestock species.
- Agricultural production trends.
- Agricultural employment.
- Food security indicators.
- Agricultural trade.
- Relevant environmental indicators.
- Available agricultural census information.

Provide:

- Historical charts.
- National and global rankings.
- Regional comparisons.
- Global production shares.
- Data reference years.
- Observation flags.
- Indicator definitions.
- Source links.

Provide a dedicated, shareable country profile page or equivalent deep-linked view.

Make profiles dynamically responsive to actual data availability.

Do not display fabricated values or unsupported rankings.

## 15. Historical time machine

Implement a prominent historical exploration component.

Users should be able to explore available statistical observations from 1961 onwards.

Capabilities:

- Year selection.
- Play and pause.
- Adjustable animation speed.
- Historical map animation.
- Previous and next observation.
- Comparison between two years.
- Highlighting major changes.
- Historical country ranking changes.
- Synchronised charts and maps.

Determine the available year range dynamically for each indicator.

For indicators based on irregular census years or multi-year periods, use suitable period selectors instead of misleading annual animation.

Do not interpolate missing observations unless an explicitly labelled analytical mode implements a documented estimation method.

## 16. Advanced analytical capabilities

### 16.1 Country comparison

Allow users to select two to five countries and compare:

- Agricultural production.
- Productivity.
- Land use.
- Agricultural employment.
- Food security.
- Trade.
- Other selected indicators.

Provide synchronised charts, statistical tables and geographical comparisons.

Support absolute values, per-capita indicators and appropriately normalised values.

### 16.2 Commodity explorer

Allow users to select a commodity and discover:

- Its global geographical distribution.
- Major producers.
- Production growth.
- Yield differences.
- Production concentration.
- Major exporters and importers.
- Changes in geographical distribution over time.

Where appropriate, provide links between production and consumption-related indicators.

### 16.3 Global and regional rankings

Provide interactive rankings by:

- Country.
- Region.
- Commodity.
- Indicator.
- Reference year.
- Growth rate.

Allow users to select top or bottom performers.

Explicitly document ranking eligibility, missing observations, ties and aggregation methods.

### 16.4 Change and anomaly exploration

Provide optional analytical views for:

- Year-on-year changes.
- Long-term growth.
- Changes in agricultural productivity.
- Changes in agricultural land.
- Changes in food security indicators.
- Unusually large statistical movements.

Do not describe statistical anomalies as confirmed data errors.

Avoid causal interpretations unless supported by appropriate evidence.

### 16.5 Split-screen maps

Implement, after core mapping is stable, an analytical comparison mode allowing users to display:

- Two different years.
- Two indicators.
- Two commodities.
- Different normalisation approaches.

Ensure legends, units and reference periods remain visible.

## 17. Guided exploration and thematic advisers

Create a set of thematic advisers inspired by strategy-game interfaces.

Suggested advisers:

- Crop Production Adviser.
- Livestock Adviser.
- Food Security Adviser.
- Agricultural Trade Adviser.
- Sustainability Adviser.
- Agricultural Statistics Adviser.

Initially implement these as deterministic guided exploration modules based on validated statistical calculations.

Provide suggested questions such as:

- Where is most of the world's rice produced?
- Which countries have experienced the largest increases in maize yields?
- How has agricultural land changed over the past 40 years?
- Which countries account for the largest shares of cocoa production?
- How has undernourishment changed across regions?
- Which countries have the highest dependence on imported cereals?
- How have agricultural emissions evolved?
- What are the main agricultural characteristics of a selected country?

Clicking a question should automatically configure the relevant map, indicator, period, chart or ranking.

Ensure all narratives are derived from actual statistical values.

## 18. Optional AI-powered statistical assistant

Design an extensible interface for future AI integration.

An optional AI assistant could support:

- Natural-language statistical queries.
- Indicator discovery.
- Automated country profiles.
- Plain-language explanations.
- Statistical storytelling.
- Multilingual accessibility.

However, AI integration must not be required for the application to function.

For any implemented AI functionality:

- Ground every numerical claim in validated statistical observations.
- Use deterministic functions for calculations.
- Provide source references and reference periods.
- Prohibit fabricated statistics.
- Clearly distinguish description from causal interpretation.
- Prevent unauthorised access to credentials.
- Avoid transmitting confidential information to external services.
- Make AI-generated narratives clearly identifiable.
- Require human review before publishing official analytical narratives.

Prioritise deterministic analytical features before integrating a commercial language model.

## 19. Data storytelling

Implement curated interactive stories demonstrating the value of agricultural statistics.

Potential stories:

1. How the geography of global food production has changed since 1961.
2. The rise of global maize production.
3. The evolution of agricultural productivity in Africa.
4. Where the world's coffee and cocoa originate.
5. Agricultural land expansion and forest loss.
6. The global distribution of livestock.
7. Progress and remaining challenges in eliminating hunger.
8. The changing geography of global food imports.
9. The evolution of agricultural greenhouse gas emissions.
10. Population growth and agricultural production.

Select at least three stories for the initial release based on verified data availability.

Each story should contain:

- A clear analytical question.
- A sequence of interactive map views.
- Relevant charts.
- Concise explanatory text.
- Verified statistical findings.
- Source references.
- Methodological qualifications.

Do not prewrite statistical conclusions before analysing the actual data.

## 20. Data dissemination and export

Enable users to:

- Download selected observations as CSV.
- Export statistical tables.
- Download charts as PNG or SVG.
- Export map images.
- Copy shareable URLs.
- Share a specific country profile.
- Share a selected indicator and reference year.
- Export a concise statistical profile, preferably in a printable format.

Where feasible, support accessible print and PDF layouts.

Exported products must include:

- Indicator name.
- Unit.
- Reference year or period.
- Data source.
- Relevant observation flags.
- Necessary methodological notes.
- Data release or retrieval date.

Ensure map exports respect the attribution and licensing requirements of all included layers.

## 21. Multilingual support

Implement internationalisation from the beginning.

Initial languages:

- English using British English conventions.
- French using professional statistical terminology.

Prepare the architecture for:

- Spanish.
- Arabic, including right-to-left support.
- Portuguese.
- Russian.
- Chinese.
- Additional national languages.

Use translation files rather than hardcoded interface text.

Preserve the original statistical identifiers independently of translated labels.

Use locale-appropriate number formatting, decimal separators and dates.

Where official indicator translations are available, prefer them.

Ensure missing translations fall back gracefully without displaying internal keys.

## 22. Recommended technical architecture

Use an open-source, maintainable and cost-effective architecture.

Recommended stack:

| Component | Preferred technology |
|---|---|
| Frontend | React and TypeScript |
| Build system | Vite |
| Styling | CSS variables and a lightweight component system or Tailwind CSS |
| Mapping | MapLibre GL JS |
| Advanced visualisation | deck.gl |
| Charts | Apache ECharts |
| Spatial indexing | H3, where appropriate |
| Geospatial assets | GeoJSON, TopoJSON, vector tiles or PMTiles |
| Data processing | Python |
| High-performance transformations | Polars |
| Analytical storage | DuckDB |
| Columnar storage | Apache Parquet |
| Frontend data delivery | Partitioned JSON or optimised columnar assets |
| State management | Zustand or an equivalent lightweight solution |
| Internationalisation | i18next or equivalent |
| Unit testing | Vitest and pytest |
| Browser testing | Playwright |
| CI/CD | GitHub Actions |
| Initial hosting | GitHub Pages |

These technologies are recommendations, not rigid requirements.

If a different technology is demonstrably more appropriate, document the rationale in `docs/DECISIONS.md`.

Avoid unnecessary infrastructure, dependency proliferation and architectural complexity.

### 22.1 Static-first deployment

The initial production version should operate as a static web application.

Perform heavy statistical processing before deployment.

Publish only the processed statistical assets required for frontend exploration.

Use lazy loading, indicator-level partitioning and efficient compression.

Do not require all global historical statistics to be downloaded when the homepage opens.

The production website must not require user authentication or FAOSTAT API credentials.

Do not expose raw credential-bearing data retrieval code to public clients.

Design the architecture so that a backend using FastAPI, PostGIS or another appropriate technology can be added later if necessary.

## 23. Proposed repository structure

Adapt the following structure to the existing repository where appropriate.

```text
AgriWorld/
  .github/
    workflows/
  config/
    indicators/
    themes/
    sources/
  data/
    raw/
    cache/
    processed/
    manifests/
  pipelines/
    acquisition/
    transformation/
    validation/
    publication/
  scripts/
  src/
    components/
    maps/
    charts/
    features/
    pages/
    services/
    stores/
    hooks/
    locales/
    types/
    utils/
  public/
    assets/
    data/
    maps/
  tests/
    unit/
    integration/
    e2e/
    fixtures/
  docs/
  AGENTS.md
  README.md
  LICENSE
  SECURITY.md
  CONTRIBUTING.md
  CHANGELOG.md
  .env.example
  .gitignore
```

Exclude large raw datasets, local caches, credentials and unnecessary generated files from Git.

Use an appropriate release artifact or external hosting mechanism for large processed datasets.

Assess GitHub repository, release and Pages storage and bandwidth constraints before choosing a data publication strategy.

## 24. Reproducible development commands

Provide documented commands for:

- Installing dependencies.
- Configuring the environment.
- Discovering available FAOSTAT domains.
- Downloading statistical data.
- Preparing statistical assets.
- Validating data.
- Running the application locally.
- Running tests.
- Building production artifacts.
- Refreshing data.
- Deploying the application.

Provide convenient commands equivalent to:

```bash
npm install
npm run data:discover
npm run data:download
npm run data:prepare
npm run data:validate
npm run dev
npm run lint
npm run typecheck
npm run test
npm run test:e2e
npm run build
npm run preview
```

Implement the actual scripts associated with these commands.

Document Python environment creation and dependency installation.

Ensure the workflow works on Windows, macOS and Linux where reasonably feasible.

Include PowerShell-compatible instructions for Windows users.

## 25. Performance and accessibility

Optimise for users in developing countries, including users with limited internet connectivity and older devices.

Requirements:

- Progressive loading.
- Efficient geographical assets.
- Lazy-loaded statistical datasets.
- Browser caching.
- Responsive layouts.
- Low-bandwidth mode.
- Optional simplified visual effects.
- Keyboard navigation.
- Accessible colour contrasts.
- Screen-reader-compatible controls.
- Text and table alternatives to map content.
- Reduced-motion support.
- Clear loading and error states.

Aim for WCAG 2.2 AA accessibility.

Set measurable performance targets, initially including:

- Lighthouse performance score of at least 85 on representative mobile test configurations.
- Lighthouse accessibility score of at least 95.
- Largest Contentful Paint of approximately 2.5 seconds or less under an appropriate test configuration where feasible.
- Responsive map interactions on representative mid-range devices.
- Initial compressed transfer size below approximately 2 MB, excluding explicitly requested thematic data.

These are engineering targets, not grounds for falsely claiming compliance.

Measure and report actual results, including limitations and test conditions.

## 26. Security and licensing

Implement secure development practices from the beginning.

Include:

- Dependency vulnerability auditing.
- Secret scanning.
- Safe file extraction.
- Input validation.
- Cross-site scripting protection.
- Appropriate content security controls compatible with the deployment environment.
- Safe handling of external data sources.
- Dependency lockfiles.
- Reproducible builds.
- Minimal third-party scripts.
- Automated security checks.
- A software bill of materials where practical.

Do not automatically apply breaking dependency upgrades without evaluating their impact.

Review all external data and software licences.

Maintain attribution for:

- FAOSTAT.
- Complementary statistical sources.
- Geographic boundaries.
- Basemap providers.
- Icons.
- Fonts.
- External libraries.
- Any reused source code.

Preserve an existing repository licence where appropriate.

If no licence exists, recommend a permissive open-source software licence such as MIT or Apache 2.0 and document the implications before finalising it.

Software licensing must remain distinct from data and third-party asset licensing.

Review FAO's applicable data reuse, attribution, branding and institutional identity requirements.

Do not use the official FAO logo or imply FAO endorsement without authorisation.

Include a suitable independent-prototype disclaimer.

## 27. Automated data updates

Implement an optional automated data refresh workflow using GitHub Actions.

The workflow should:

1. Discover source dataset updates.
2. Download changed datasets only.
3. Validate source files and schemas.
4. Rebuild affected statistical assets.
5. Compare previous and new dataset versions.
6. Report significant changes in coverage or structure.
7. Run statistical validation tests.
8. Run application tests.
9. Produce a candidate data release.
10. Request review before publishing potentially breaking changes.

Support manual execution and a configurable schedule, initially monthly.

Retain the previous validated release if an update fails.

Display the most recent successful data refresh date in the application.

Do not silently deploy invalid or incomplete datasets.

## 28. Testing requirements

Implement comprehensive tests.

### Data pipeline tests

- API authentication handling.
- Bulk download discovery.
- Download failures.
- Schema changes.
- Missing observations.
- Character encoding.
- Observation flags.
- Unit conversions.
- Geographical crosswalks.
- Aggregation accuracy.
- Derived indicator calculations.
- Snapshot reproducibility.

### Frontend tests

- Application loading.
- Map rendering.
- Country selection.
- Indicator switching.
- Year selection.
- Search.
- Country comparison.
- Chart updates.
- Language switching.
- Data exports.
- Error handling.
- Mobile navigation.

### Statistical validation tests

Check representative observations from different regions and periods, including countries such as Burkina Faso, Uganda, Italy, France, Brazil, India, China and the United States.

Validate against actual source observations.

Include tests for:

- Countries with limited data.
- Historical geographical entities.
- Multi-year indicators.
- Missing values.
- True zeros.
- Estimated observations.
- Different measurement units.

### Browser tests

Use Playwright or equivalent tooling to verify:

- Desktop and mobile interfaces.
- Chromium and Firefox, where available.
- GitHub Pages deployment paths.
- Deep-linked views.
- Slow-network behaviour.
- Failed data requests.
- Absence of unexpected browser console errors.

Capture screenshots of major application views for the final implementation report.

## 29. Development phases

### Phase 0 — Repository assessment and planning

Deliver:

- Repository assessment.
- Architecture decisions.
- Source inventory.
- Implementation plan.
- Credential availability assessment without revealing secrets.
- Development branch.

### Phase 1 — Statistical data foundation

Implement:

- FAOSTAT bulk downloader.
- Authenticated API client.
- Domain and metadata discovery.
- Harmonised observation model.
- Data validation pipeline.
- Geographical crosswalk.
- Data manifest.
- Initial processed datasets.

Prioritise crops and livestock production, land use and food security.

Retrieve actual global data with available historical coverage.

### Phase 2 — Core interactive application

Implement:

- Responsive application shell.
- Global map.
- Indicator selection.
- Commodity selection.
- Country selection.
- Interactive legend.
- Search.
- Country profiles.
- Historical year selector.
- Metadata display.
- Initial bilingual interface.

At the end of this phase, AgriWorld must be operational with real data.

### Phase 3 — Immersive visual experience

Implement:

- Original agricultural visual identity.
- Commodity and livestock symbols.
- Improved cartography.
- Historical animations.
- Guided exploration.
- Thematic advisers.
- Visual transitions.
- Mobile optimisation.

Ensure that decorative visual elements do not compromise statistical accuracy.

### Phase 4 — Advanced analytical functionality

Implement:

- Country comparisons.
- Historical comparisons.
- Rankings.
- Commodity profiles.
- Derived indicators.
- Statistical charts.
- Data exports.
- Shareable views.
- At least three curated data stories.

### Phase 5 — Thematic expansion

Add further validated modules:

- Agricultural inputs.
- Trade.
- Employment.
- Farm structure.
- Sustainability.
- Complementary geospatial layers.

Implement these according to data availability and technical feasibility.

### Phase 6 — Production readiness

Complete:

- Accessibility improvements.
- Performance optimisation.
- Security review.
- Statistical validation.
- Automated tests.
- Documentation.
- Build and deployment workflows.
- Data refresh automation.
- Release preparation.

Prepare a versioned initial release, for example `v0.1.0`.

Prioritise a complete, reliable MVP over numerous partially implemented features.

If execution limits prevent completion of all phases, deliver the most complete functional version possible and document the remaining work accurately.

## 30. Future country-level dissemination architecture

Although AgriWorld initially focuses on global statistics, design its core components for eventual reuse by national statistical offices.

Create clear abstraction boundaries for:

- Statistical data sources.
- Geographical boundaries.
- Statistical indicator configurations.
- Administrative hierarchies.
- Metadata.
- National languages.
- Institutional branding.
- Data publication permissions.

Prepare the architecture to accommodate future country-level applications based on:

- Agricultural censuses.
- Annual agricultural surveys.
- Population and housing censuses.
- Administrative registers.
- Agricultural market information.
- Earth observation.
- Small area estimation outputs.

Provide a documented national data adapter interface and sample schema.

Future country implementations should be able to import approved aggregate statistical data from:

- CSV.
- Excel.
- Parquet.
- National statistical APIs.
- SDMX-compatible services.
- GeoJSON.
- Other standard geographical formats.

Do not require raw confidential census or survey microdata to be published.

Prepare for statistical disclosure control, survey precision indicators and publication-domain restrictions.

Document how AgriWorld's reusable components could support a future AgriCensus Explorer toolkit.

## 31. Documentation and institutional positioning

Produce professional documentation suitable for technical and non-technical audiences.

Required documents:

- `README.md` — project overview and quick-start instructions.
- `docs/ARCHITECTURE.md` — technical architecture.
- `docs/DATA_SOURCES.md` — data inventory and attribution.
- `docs/DATA_DICTIONARY.md` — statistical data model.
- `docs/METHODOLOGY.md` — statistical definitions and calculations.
- `docs/DATA_VALIDATION_REPORT.md` — statistical validation results.
- `docs/USER_GUIDE.md` — instructions for users.
- `docs/DEVELOPER_GUIDE.md` — development and extension instructions.
- `docs/DEPLOYMENT.md` — deployment procedures.
- `docs/COUNTRY_ADAPTATION.md` — guidance for adapting the platform to national statistics.
- `docs/FAO_CONCEPT_NOTE.md` — institutional positioning and potential applications.
- `docs/PROJECT_STATUS.md` — current progress and remaining tasks.
- `docs/DECISIONS.md` — architectural decisions.
- `docs/ROADMAP.md` — future development priorities.

The FAO concept note should explain:

- The problem with conventional statistical dissemination.
- The proposed innovation.
- Complementarity with FAOSTAT and the Hand-in-Hand Geospatial Platform.
- Relevance to the World Programme for the Census of Agriculture 2030.
- Potential applications under agricultural survey capacity-development programmes.
- Potential benefits for national statistical offices.
- Country ownership and sustainability.
- Requirements for statistical governance.
- Implementation and maintenance considerations.
- Potential pilot country selection criteria.
- A proposed evaluation framework.
- Risks, limitations and institutional approval requirements.

Write in professional British English.

## 32. Git workflow and preservation of work

This requirement is mandatory.

Do not perform the entire implementation in a single uncommitted working session.

At the end of every meaningful milestone:

1. Run the relevant tests.
2. Update `docs/PROJECT_STATUS.md`.
3. Review changed files.
4. Check for credentials and inappropriate large files.
5. Create a descriptive Git commit.
6. Push the implementation branch when authorised and remote access is available.
7. Verify that the remote branch contains the expected commit.

Example commit sequence:

- `chore: initialise AgriWorld architecture`
- `feat: implement FAOSTAT bulk and API ingestion`
- `feat: harmonise and validate agricultural statistics`
- `feat: add interactive global agricultural map`
- `feat: implement country and commodity profiles`
- `feat: add historical time machine`
- `feat: implement bilingual thematic exploration`
- `feat: add statistical comparison and export tools`
- `test: strengthen statistical and browser validation`
- `docs: complete deployment and country adaptation guidance`

Use smaller commits where appropriate.

Never rewrite unrelated repository history.

Never force-push without explicit authorisation.

Never delete existing branches without authorisation.

If remote access is unavailable:

- Preserve all work through local Git commits.
- Record exact commit hashes.
- Create a Git bundle or patch where the execution environment permits.
- Produce a recoverable source archive where practical.
- Clearly report what has and has not been preserved remotely.

Do not claim that a commit has been pushed unless remote verification succeeds.

Create a pull request when implementation is sufficiently stable and repository permissions permit.

Do not merge the pull request without explicit approval.

## 33. Minimum acceptance criteria

The initial MVP will be considered successful when:

- A user can open a working interactive world map.
- The application uses real FAOSTAT data.
- Geographical coverage extends across available countries and territories.
- At least four substantive thematic modules are operational: crops, livestock, land use and food security.
- Users can select agricultural indicators and commodities.
- Users can select a common reference year.
- Users can explore historical observations.
- Users can select a country and view a statistical profile.
- Users can compare at least two countries.
- Users can view rankings and statistical charts.
- Users can download selected data.
- Users can inspect sources, definitions, units, flags and reference periods.
- English and French interfaces are functional.
- The interface works on desktop and mobile.
- Statistical safeguards are implemented.
- Core automated tests pass.
- The production build succeeds.
- No secrets are present in the repository or public assets.
- Documentation is sufficient for another developer to maintain the application.
- A reproducible data acquisition and processing workflow exists.
- A deployment workflow compatible with the selected hosting architecture exists.

Advanced thematic modules, detailed grid-level visualisation, automated AI narratives and comprehensive trade networks may follow after these criteria are met.

A visually attractive application that fails statistical validation must not be considered complete.

## 34. Final deliverables

At the conclusion of the implementation, provide:

1. The functional AgriWorld source code.
2. The validated FAOSTAT data ingestion pipeline.
3. Processed statistical assets.
4. The interactive global agricultural atlas.
5. Country and commodity profiles.
6. Historical exploration and comparison capabilities.
7. Statistical charts and export functionalities.
8. English and French interfaces.
9. Automated tests.
10. Data validation reports.
11. Security and dependency audit results.
12. Performance and accessibility test results.
13. Deployment configuration.
14. Complete technical documentation.
15. FAO institutional concept note.
16. Country adaptation guidance.
17. Screenshots of major application views.
18. A clearly documented implementation branch.
19. A pull request, if authorised and technically possible.
20. A versioned release or recoverable project artifact, where feasible.

Provide a concise final implementation report containing:

- Executive summary.
- Implemented features.
- Actual data sources and domain coverage.
- Number of processed observations.
- Number of covered geographical entities.
- Actual historical coverage by thematic module.
- Data quality findings.
- Test results.
- Security findings.
- Performance results.
- Deployment instructions.
- Branch and commit identifiers.
- Pull request URL, if created.
- Live demonstration URL, if successfully deployed.
- Unresolved issues.
- Remaining limitations.
- Recommended next steps.

Do not invent URLs, test outcomes, repository actions, data coverage statistics or deployment results.

## 35. Operating principles

Throughout the project:

- Work autonomously and systematically.
- Make reasonable, documented engineering decisions.
- Avoid unnecessary requests for clarification.
- Prefer working software over conceptual recommendations.
- Prefer real data over mock data.
- Preserve statistical accuracy over visual spectacle.
- Preserve visual engagement without sacrificing accessibility.
- Prefer maintainable open-source solutions.
- Avoid unnecessary paid services.
- Respect data and software licensing.
- Maintain reproducibility.
- Keep credentials secure.
- Commit work incrementally.
- Verify claims before reporting success.
- Clearly disclose blockers and incomplete functionality.

If a network restriction, missing credential or unavailable dataset prevents an implementation step, use a legitimate alternative where possible.

If no legitimate alternative exists, document the blocker and continue with independent tasks.

## 36. Start implementation

Begin by inspecting the AgriWorld repository and its execution environment.

Study the reference application at https://karpathy.ai/usaciv/.

Review the current official FAOSTAT API documentation and bulk download catalogue.

Determine the available data acquisition mechanisms.

Create the implementation branch and initial project documentation.

Then implement the project progressively according to the development phases.

Do not stop after presenting a plan.

Your immediate priority is to establish a reliable FAOSTAT data pipeline and build an impressive, functional, statistically accurate interactive global agricultural map using real data.

The final product should demonstrate how official food and agricultural statistics can become more accessible, engaging, understandable and useful to society, while establishing the technological foundations for future FAO-supported national statistical dissemination applications.
