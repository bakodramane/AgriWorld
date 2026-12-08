# AGENTS.md — guidance for automated and human contributors

## Non-negotiable rules
- **Never fabricate data.** Every number shown must come from a FAOSTAT observation or a documented derivation (`docs/METHODOLOGY.md`). If data are missing, show them as missing.
- **Never mix reference periods silently.** Every value is displayed with its period, and latest-available views must flag differing years.
- **Never commit credentials.** FAOSTAT credentials live only in the environment or in `.env` (Git-ignored). Run `npm run security:secrets` before committing.
- **Never present projections as observations.** See ADR-008.
- **Do not imply FAO endorsement.** AgriWorld is an independent prototype. Do not use the FAO logo.

## Layout
- `config/indicators/indicators.yaml` — modules, lenses, commodities and FAOSTAT codes (single source of truth).
- `pipelines/agriworld_pipeline/` — Python pipeline (acquisition → transformation → validation → publication).
- `public/data/` — generated static assets (Git-ignored; rebuilt with `npm run data:prepare` or fetched with `npm run data:fetch-release`, see ADR-012).
- `src/` — React application. `src/services/data.ts` is the only module that fetches data.
- `tests/python` (pytest), `tests/unit` (Vitest), `tests/e2e` (Playwright).

## Commands
```
npm run data:discover | data:download | data:prepare | data:validate
npm run dev | lint | typecheck | test | test:py | test:e2e | build
```

## Adding an indicator
1. Find the domain, item and element codes in the bulk file (`npm run data:discover` lists datasets).
2. Add a lens to `indicators.yaml` and add it to a module.
3. Add `lenses.<id>.title` and `lenses.<id>.def` to `src/locales/en.json` and `src/locales/fr.json` (a unit test checks key parity).
4. Run `npm run data:prepare && npm run data:validate`, then check `docs/DATA_VALIDATION_REPORT.md`.

## Style
- British English in English UI text and documents. French uses professional statistical terminology.
- Use TypeScript strict mode. Do not use `any` in data paths. Keep components small and driven by configuration.
