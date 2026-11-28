# AgriWorld — Concept Note

*An independent proof of concept. It has not been reviewed or endorsed by FAO, and it does not use FAO branding.*

## 1. The problem

Official agricultural statistics are rich but under-used. Conventional dissemination relies on query tables and downloads, which suit specialists but rarely reach policymakers, journalists, teachers or the public. Users struggle to:

- find comparable indicators;
- understand flags, units and reference periods;
- see geographic and historical patterns at a glance.

Many national statistical offices lack the budget to build engaging dissemination tools for their own census and survey results.

## 2. The proposed innovation

AgriWorld presents FAOSTAT data as an explorable world, drawing on the design vocabulary of strategy-game maps (thematic lenses, an almanac, advisers and a time machine) while keeping the rigour of an official statistical product:

- **Faithful data:** every value comes from FAOSTAT, with its flag, unit and reference period visible.
- **No unflagged mixing of periods:** comparisons use a common reference period by default, and "latest available" views state when periods differ.
- **No invented observations:** missing data are never filled or shown as zero.
- **Data-driven narratives:** guided questions and stories are computed from the data at run time and make no causal claims.
- **Low running cost:** it runs as a free, static website with no credentials or servers, which suits low-bandwidth settings.

## 3. Complementarity

- **FAOSTAT** remains the authoritative source and query platform. AgriWorld links to it and cites it, and does not replicate its query or download functions.
- **The Hand-in-Hand Geospatial Platform** provides gridded and geospatial layers. AgriWorld focuses on country statistics and could later embed selected Hand-in-Hand layers (such as CROPGRIDS) where they are genuinely spatial.
- **AgriWorld adds** a public-facing, narrative and comparative entry point that leads users to both.

## 4. Relevance to the World Programme for the Census of Agriculture 2030 (WCA 2030)

- **Census rounds:** the census module treats WCA rounds correctly (round selectors, actual census years, no annualisation) and shows structural indicators such as the number of holdings, holding size and women among holders.
- **National reuse:** the national adapter, disclosure-control rules and administrative-level design (`COUNTRY_ADAPTATION.md`) give countries a reusable, low-cost way to disseminate WCA 2030 results at sub-national level.

## 5. Agricultural survey programmes

For countries conducting integrated agricultural surveys (for example under the 50x2030 Initiative or AGRISurvey approaches), the same toolkit can publish annual survey aggregates with precision indicators (coefficients of variation, confidence intervals). It flags low-reliability estimates and suppresses small cells before publication.

## 6. Benefits for national statistical offices

- **Cost:** a free, open-source (MIT), maintainable stack on static hosting.
- **Credibility:** dissemination that keeps flags, metadata and methodology visible.
- **Language:** a multilingual interface (English and French now; Spanish, Arabic, Portuguese, Russian and Chinese prepared).
- **Accessibility:** works on low-end devices and slow connections, with accessible design targeting WCAG 2.2 AA.
- **Skills:** the reproducible pipeline and validation reports build data-engineering capacity.

## 7. Country ownership and sustainability

- **Ownership:** national deployments are owned by the NSO, which retains its institutional branding, publication approval and update schedule.
- **Code:** the code base is configuration-driven, so new indicators need no software changes.
- **Maintenance:** automated monthly refreshes create release candidates that require human approval.

## 8. Statistical governance requirements

- **Clearance:** official clearance of indicators, definitions and translations.
- **Boundaries:** institutional review of boundaries and names under UN cartographic guidance. **The current Natural Earth boundaries are a placeholder.**
- **Publication:** publication permissions and disclosure-control rules defined by the NSO.
- **Releases:** a release calendar and correction policy.
- **Narratives:** human review of any analytical narrative before publication. AI-generated text must be grounded in validated data and clearly labelled.

## 9. Implementation and maintenance

| Item | Estimate |
|---|---|
| Hosting | Static site (GitHub Pages or a national web server); about 70 MB per release |
| Monthly maintenance | Under one person-day: review the automated data-refresh pull request |
| National pilot set-up | 4–8 weeks: indicators, boundaries, translations, approval workflow |
| Skills | Python and JavaScript basics; no database administration |

## 10. Pilot country selection criteria

1. A recent or upcoming agricultural census (WCA 2020 or 2030 round) or regular agricultural survey.
2. NSO willingness to publish sub-national aggregates, with approved boundaries.
3. Diversity: at least one francophone and one anglophone country, and at least one low-bandwidth context.
4. An existing data-sharing relationship and a local technical focal point.
5. Demand from ministries and users (for example journalists, researchers and extension services).

## 11. Evaluation framework

| Dimension | Indicators |
|---|---|
| Reach | Unique users, returning users, geography of use, mobile share |
| Engagement | Views per session, profiles opened, stories completed, downloads |
| Understanding | Short in-app quizzes, user testing with target groups |
| Accuracy | Validation report status, number of corrections after release |
| Uptake | Citations in policy documents and media; NSO reuse |
| Cost | Hosting and maintenance hours per release |
| Accessibility and performance | Lighthouse scores and WCAG audits on reference devices |

## 12. Risks, limitations and approvals

| Risk | Mitigation |
|---|---|
| Perceived FAO endorsement | Disclaimer on every screen and export; no FAO logo |
| Boundary sensitivity | Neutral treatment of disputed areas; institutional review required before official use |
| Misinterpretation (e.g. PoU vs FIES, mixed years) | Definitions, flags and period warnings in context; descriptive narratives only |
| Source changes (codes, schemas) | Validation fails on schema or coverage changes; human review before publication |
| API access | Bulk downloads used; API credentials optional |
| Performance on low-end devices | Low-bandwidth mode; measured Lighthouse results reported honestly (see `PROJECT_STATUS.md`) |

**Approval required before any official deployment:** FAO Statistics Division (content and methodology), Office of Communications (branding and positioning), and the relevant legal and cartographic clearance for boundaries.
