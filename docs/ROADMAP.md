# Roadmap

## Near term (v0.2)
- Bilateral trade flows (FAOSTAT TM) with mirror-flow reconciliation and a flow map.
- Food balance sheets (FBS): self-sufficiency ratios, with methodological safeguards.
- Split-screen maps (two years, indicators or commodities), with both legends and periods visible.
- Region-level ranking views and regional profile pages built from official aggregates.
- Historical entity display on successor geometries (e.g. USSR before 1992), clearly labelled.
- A Spanish interface (FAOSTAT Spanish catalogue), then Arabic (RTL), Portuguese, Russian and Chinese.
- Performance: render the map after first paint, add a vector-tile or PMTiles option for boundaries, and test on real mid-range devices.

## Medium term
- Genuine gridded layers (CROPGRIDS, Gridded Livestock of the World) using H3 aggregation, shown separately from national statistics.
- AQUASTAT and WaPOR water indicators once access is confirmed.
- Cross-validation of bulk values against the authenticated FAOSTAT API, when credentials are available.
- An optional AI assistant: natural-language queries resolved to deterministic functions, with every number grounded in published observations, source citations, clearly labelled AI text, and human review for published narratives.

## National toolkit (AgriCensus Explorer)
- Admin-1 and admin-2 partitions, an SDMX adapter, NSO branding configuration, and secondary disclosure-control checks.
- Pilot with one or two countries (see `FAO_CONCEPT_NOTE.md`).
