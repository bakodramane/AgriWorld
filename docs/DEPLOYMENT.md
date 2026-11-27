# Deployment

## Target: GitHub Pages (static)

`.github/workflows/deploy.yml` runs on every push to `main`, and on demand:

1. Installs Python and Node dependencies.
2. Fetches the reviewed data release pinned in `data/release.json` (SHA-256 verified). If none exists, it rebuilds data from FAOSTAT (`npm run data:all`).
3. Validates the data, and fails the job on any failed check.
4. Runs the secret scan.
5. Builds with `AGRIWORLD_BASE=/<repository>/`.
6. Publishes with the official Pages actions.

If any step fails, Pages keeps serving the previous successful deployment, so a failed update never replaces the last validated release.

**One-time repository settings:** *Settings → Pages → Source: GitHub Actions*. The `github-pages` environment is created automatically.

**Storage and bandwidth:** about 56 MB uncompressed and 13 MB compressed of data assets, plus 2.5 MB of application code, well within the GitHub Pages limits (1 GB site, soft limit of 100 GB/month bandwidth). For heavier use, the same `dist/` folder can be served by any static host or CDN; no server-side code is required.

## Continuous integration

`.github/workflows/ci.yml` runs on pull requests and on pushes to `main`:

- **quality:** lint, typecheck, unit tests, build, secret scan, `npm audit --omit=dev`, SBOM artefact.
- **data:** Python unit tests, full FAOSTAT pipeline and validation (archives cached between runs and re-validated by ETag), statistical tests against source files, Playwright tests. The validation report and Playwright report are uploaded as artefacts.

## Monthly data refresh

`.github/workflows/data-refresh.yml` runs on the 5th of each month and on demand:

1. Discovers source dataset updates.
2. Downloads changed files only.
3. Rebuilds the statistical assets and runs the full validation suite, which includes schema and coverage comparisons with the previous manifest.
4. Runs the statistical and browser tests.
5. Packages `public/data` as a pre-release (`data-YYYY.MM.DD`) with its manifest and validation report.
6. Opens a pull request that pins the release in `data/release.json`.

Nothing is deployed until a maintainer reviews and merges that pull request, and a failure at any step stops the run. The release date of each dataset and the preparation date are shown in the Almanac (*Data release*).

## Manual deployment

```bash
npm run data:all
AGRIWORLD_BASE=/AgriWorld/ npm run build      # PowerShell: $env:AGRIWORLD_BASE="/AgriWorld/"; npm run build
# upload dist/ to any static host
```

## Security headers

GitHub Pages cannot set HTTP headers, so the build injects a Content-Security-Policy `<meta>` element (`script-src 'self'`, `connect-src 'self'`, `object-src 'none'`, `base-uri 'self'`). Behind a configurable host, also send `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and `frame-ancestors 'none'`.
