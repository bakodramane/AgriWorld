# Contributing to AgriWorld

Thank you for helping improve AgriWorld. Please read `AGENTS.md` first: its statistical-integrity rules apply to every contribution.

1. **Open an issue** describing the change, especially for new indicators or data sources (include FAOSTAT domain, item and element codes).
2. **Branch** from `main`; keep pull requests focused.
3. **Run the checks** before opening a pull request: `npm run lint && npm run typecheck && npm test && npm run test:py && npm run test:e2e && npm run data:validate && npm run security:secrets`.
4. **Write in British English** (English strings and documentation) and keep the French translation complete. A unit test checks key parity between the locale files.
5. **Document** new derivations in `docs/METHODOLOGY.md` and architectural choices in `docs/DECISIONS.md`.
6. **Never commit** credentials, `.env` files, raw FAOSTAT archives or generated `public/data/`.

By contributing you agree that your code is released under the MIT licence.
