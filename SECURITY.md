# Security Policy

## Reporting a vulnerability
Please report vulnerabilities privately through GitHub Security Advisories ("Report a vulnerability" on the repository's Security tab) rather than in a public issue. Include steps to reproduce. We aim to acknowledge reports within five working days.

## Design principles
- **No secrets in the client.** The published site needs no credentials. FAOSTAT API credentials are read only by the data pipeline (from the environment, a Git-ignored `.env`, or the GitHub repository secrets `FAOSTAT_USERNAME`/`FAOSTAT_PASSWORD`, which the monthly refresh passes only to its discovery step), sent only in form bodies or `Authorization` headers, and redacted from all logs and errors.
- **Automated checks:** `npm run security:secrets` (tracked files and build output), `npm run security:audit` (production dependencies), a CycloneDX SBOM (`npm run sbom`), and a secret scan of published data in the validation suite. All of these run in CI.
- **Pinned dependencies:** exact npm versions with a lockfile, pinned Python requirements, and GitHub Actions pinned to commit SHAs. Upgrades are evaluated deliberately, never applied with `--force`.
- **Safe data handling:** download hosts are restricted to `bulks-faostat.fao.org`. Downloads are checksummed (SHA-256). ZIP extraction rejects path traversal, absolute paths, symlinks and suspicious compression ratios, and schemas are validated before use.
- **Browser hardening:**
  - a Content-Security-Policy that allows only same-origin scripts and connections;
  - no `innerHTML` (lint-enforced);
  - escaped chart tooltips;
  - validated URL state;
  - CSV formula-injection neutralisation;
  - `rel="noopener noreferrer"` on external links and `no-referrer` policy.

## Audit status at v0.1.0
- **`npm audit --omit=dev`:** 0 vulnerabilities. MapLibre GL JS was upgraded to 6.18.0 to resolve GHSA-jrc7-96c5-q579, which affects ≤ 6.4.0.
- **Development-only advisories:** moderate advisories in `typescript-eslint` → `minimatch` remain in tooling that never ships to users. They are tracked for the next upstream release.
