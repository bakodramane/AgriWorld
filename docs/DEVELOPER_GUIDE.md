# Developer Guide

## Prerequisites

- Node.js ≥ 20 (22 recommended) and npm
- Python ≥ 3.11 (3.13 used in development)
- About 1.5 GB of free disk for FAOSTAT bulk files (the trade archive alone is 273 MB compressed and 2.4 GB uncompressed; it is streamed, never loaded into memory)

## Setup

macOS / Linux:

```bash
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
npm ci                       # .npmrc sets legacy-peer-deps (works around an npm 10 resolver crash with vitest peers)
cp .env.example .env         # optional: FAOSTAT API credentials; never commit .env
```

Windows (PowerShell):

```powershell
py -3 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
npm ci
Copy-Item .env.example .env
```

If PowerShell refuses to run `Activate.ps1` ("running scripts is disabled"), run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once. Avoid OneDrive-synced folders for the clone, because the virtual environment, `node_modules` and FAOSTAT downloads are large.

All npm scripts call Python through `scripts/py.mjs`, which finds `.venv` on every platform.

## Commands

| Command | Purpose |
|---|---|
| `npm run data:discover` | List FAOSTAT bulk datasets and the configured selection; report the effective acquisition mode |
| `npm run data:download` | Download changed archives only (ETag/Last-Modified), French labels (HTTP Range) and boundaries |
| `npm run data:prepare` | Harmonise, derive, build the crosswalk, write Parquet and `public/data/`, simplify boundaries |
| `npm run data:validate` | Run the validation suite; writes `data/manifests/validation.json` and `docs/DATA_VALIDATION_REPORT.md` |
| `npm run data:all` | All three data steps |
| `npm run dev` | Development server (http://localhost:5173) |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm test` | Vitest unit tests |
| `npm run test:py` | pytest (unit tests and statistical tests against source files) |
| `npm run test:e2e` | Playwright browser tests (builds and serves the app; also tests the `/AgriWorld/` sub-path) |
| `npm run build` / `preview` | Production build / local preview |
| `npm run security:secrets` / `security:audit` / `sbom` | Secret scan, production dependency audit, CycloneDX SBOM |
| `SCREENSHOTS=1 npx playwright test --project=screenshots` | Regenerate `docs/screenshots/` |

`npm run dev` and `build` need `public/data/`: run `npm run data:all` once, or `npm run data:fetch-release` when `data/release.json` points to a published data release.

## Acquisition modes

`FAOSTAT_DATA_MODE` = `bulk` | `api` | `auto` (default `auto`).

- **Full historical ingestion always uses bulk files.**
- **With working credentials**, `auto` and `api` additionally use the API for discovery and metadata.
- **`api` fails fast** if authentication does not work.
- **Credentials** come from `FAOSTAT_API_USERNAME`/`FAOSTAT_API_PASSWORD` (or the aliases `FAOSTAT_USERNAME`/`FAOSTAT_PASSWORD`), or `FAOSTAT_API_TOKEN`, in the environment or `.env`. In GitHub Actions, the repository secrets `FAOSTAT_USERNAME` and `FAOSTAT_PASSWORD` are passed only to the discovery step of the monthly refresh, the one step that calls the API.
- They are read only by the pipeline, never logged (`http.redact`), never written to manifests, and never placed in URLs.

## Adding an indicator

1. Find the codes: `python -c` with Polars on `data/cache/extract/<DOMAIN>/…All_Data…csv`, or the FAOSTAT definitions pages.
2. Add the lens to `config/indicators/indicators.yaml`, and list it under a module.
3. Add `lenses.<id>.title` and `.def` to `src/locales/en.json` and `fr.json`. A unit test fails if French keys are missing.
4. Run `npm run data:prepare && npm run data:validate`. The pipeline fails if a configured code is absent from the source.
5. If the indicator is a percentage that may exceed 100, add it to `unbounded_percent`. If it has projections, add a `projections` entry.

## Adding a language

1. Add `src/locales/<lang>.json` (copy `en.json`).
2. Register it in `src/i18n.ts` (`LANGUAGES`, with `dir: 'rtl'` for Arabic).
3. Add a button in `SettingsDialog`.
4. FAOSTAT publishes French, Spanish and other catalogues. Extend `FRENCH_CATALOGUE` handling to read their code lists the same way.

## Code conventions

- **TypeScript strict**, with no `any` and no `innerHTML` (both enforced by lint).
- **All network access** goes through `src/services/data.ts`.
- **Statistical functions** live in `src/utils/stats.ts` (frontend) and `transformation/derive.py` (pipeline), and both are tested.
- **Text** is British English in English strings and docs; French uses professional statistical terminology.
