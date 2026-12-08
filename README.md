# AgriWorld

**An immersive, open-source atlas of the world's food and agriculture, built on official FAOSTAT statistics.**

> Independent prototype — **not an official FAO product**. FAO has not reviewed or endorsed it. Boundaries and names do not imply official endorsement or acceptance by the United Nations or FAO.

**[Explore the live atlas](https://bakodramane.github.io/AgriWorld/)** · [Developer portfolio](https://bakodramane.github.io/) · [Methodology](docs/METHODOLOGY.md)

Developed by Dramane Bako as an independent open-source statistical dissemination project. Designed for statisticians, researchers, educators and policymakers, it illustrates how national statistical offices can make agricultural data easier to discover, compare and reuse.

![AgriWorld landing view: world cereal production in 2024](docs/screenshots/01-landing.png)

AgriWorld draws real FAOSTAT observations on an interactive world map that borrows the language of strategy-game maps (thematic lenses, an almanac, advisers and a time machine) while keeping official statistics rigorous:

- **Visible qualifiers:** every value carries its flag, unit and reference period.
- **No silent period mixing:** comparisons use a common year by default, and the legend warns when "latest available" periods differ.
- **Honest gaps:** missing data are never shown as zero, and "<2.5" values stay below-threshold values.
- **Computed narratives:** narratives are computed from the data at run time, without causal claims.

## What's inside

| | |
|---|---|
| **Data** | 1,730,311 harmonised observations in 180 series from 11 FAOSTAT domains (crops, livestock, land use and forests, fertilisers, pesticides, food security, healthy diets, trade, employment, census of agriculture, emissions), for 238 countries and territories plus regional aggregates, 1961–2025 |
| **Themes** | Global overview · Crops and production · Livestock · Land and forests · Inputs and resources · Food security and nutrition · Trade and food balances · Farm structure and employment · Climate and sustainability |
| **Exploration** | Choropleth and proportional-symbol map, globe view, search, time machine with play and change view, country profiles, comparison of 2–5 countries, rankings by value or growth, ten adviser questions, four data stories |
| **Dissemination** | Shareable URLs, CSV exports with full metadata and citation, PNG and SVG charts, map images, printable profiles |
| **Quality** | 19 automated validation checks, including an independent re-read of 68,860 published values from the source files (0 mismatches); 108 Python, 21 unit and 18 browser tests |
| **Languages** | English and French |

## Quick start

**macOS / Linux (bash or zsh):**

```bash
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
npm ci
npm run data:all      # download (≈ 380 MB, cached), harmonise and validate FAOSTAT data
npm run dev           # http://localhost:5173
```

**Windows (PowerShell, including the VS Code terminal):**

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1   # if blocked: Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
pip install -r requirements.txt
npm ci
npm run data:all
npm run dev
```

The `npm run` commands find `.venv` automatically on every platform. Avoid cloning into a OneDrive-synced folder: `.venv`, `node_modules` and about 1.5 GB of FAOSTAT files in `data/` will otherwise be synced. See `docs/DEVELOPER_GUIDE.md`.

| Command | Purpose |
|---|---|
| `npm run data:discover` / `data:download` / `data:prepare` / `data:validate` | Data pipeline steps |
| `npm run lint` / `typecheck` / `test` / `test:py` / `test:e2e` | Quality checks |
| `npm run build` / `preview` | Production build |

FAOSTAT API credentials are **optional**. Without them, AgriWorld uses the official public bulk downloads. See `.env.example`. In GitHub Actions they are read from the repository secrets `FAOSTAT_USERNAME` and `FAOSTAT_PASSWORD`.

## Documentation

| Document | Contents |
|---|---|
| [User guide](docs/USER_GUIDE.md) | How to use the atlas |
| [Methodology](docs/METHODOLOGY.md) | Missing data, periods, derived indicators, aggregation, rankings, geography |
| [Data sources](docs/DATA_SOURCES.md) · [Data dictionary](docs/DATA_DICTIONARY.md) | Sources, licences, attribution, data model |
| [Validation report](docs/DATA_VALIDATION_REPORT.md) | Generated results of the validation suite |
| [Architecture](docs/ARCHITECTURE.md) · [Decisions](docs/DECISIONS.md) | Technical design and ADRs |
| [Developer guide](docs/DEVELOPER_GUIDE.md) · [Deployment](docs/DEPLOYMENT.md) | Building, extending and deploying |
| [Country adaptation](docs/COUNTRY_ADAPTATION.md) · [Concept note](docs/FAO_CONCEPT_NOTE.md) | National reuse and institutional positioning |
| [Project status](docs/PROJECT_STATUS.md) · [Roadmap](docs/ROADMAP.md) · [Changelog](CHANGELOG.md) | Progress, limitations and next steps |

## Licences and attribution

- **Software:** MIT (see `LICENSE`).
- **Statistics:** FAO, FAOSTAT, CC BY 4.0 under the FAO Database Terms of Use.
- **Boundaries:** Natural Earth (public domain).
- **Icons:** original to this project.

Data and software licences are separate; see [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md).
