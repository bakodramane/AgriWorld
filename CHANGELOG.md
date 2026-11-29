# Changelog

All notable changes are documented here. The format follows Keep a Changelog; versions follow Semantic Versioning.

## [Unreleased]
### Added
- The monthly refresh uses the GitHub repository secrets `FAOSTAT_USERNAME` and `FAOSTAT_PASSWORD` for authenticated FAOSTAT API discovery. These names are accepted as aliases of `FAOSTAT_API_USERNAME`/`FAOSTAT_API_PASSWORD`.
- Discovery reports the API status in the GitHub Actions job summary, and raises a warning annotation when configured credentials fail.

### Security
- The secret scanner also flags hard-coded `FAOSTAT_PASSWORD`, `FAOSTAT_TOKEN` and `FAOSTAT_KEY` assignments.

## [0.1.0] — 2026-11-27
### Added
- FAOSTAT data pipeline:
  - catalogue discovery (EN and FR);
  - conditional, resumable, checksummed bulk downloads; safe extraction; HTTP Range reads of French code lists;
  - an authenticated API client;
  - streaming harmonisation of 11 domains, a geographical crosswalk, derived indicators, a manifest, and 19 validation checks with a generated report.
- Interactive bilingual atlas:
  - nine thematic modules on a MapLibre map, with legend and time machine;
  - country profiles, comparison, rankings, advisers and four data stories;
  - Almanac, exports and shareable URLs;
  - light and dark themes, mobile layout and low-bandwidth mode.
- National data adapter with schema, disclosure-control rules and tests.
- CI, GitHub Pages deployment and a monthly data refresh workflow with human review.
- Documentation set, including the methodology, validation report, user and developer guides, deployment, country adaptation and concept note.
