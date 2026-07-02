# Country Trade Sector Intelligence

An internal Moore Global tool that translates publicly available trade data from the Observatory of Economic Complexity (OEC) into Moore Global sector language for leadership use.

> **Phase 3 (this release): live 2024 trade for any country, mapped end-to-end** HS6 → NAICS6 (US Census, bridged to NAICS 2022) → Moore Global subsector → sector. Average mapping coverage ~94% across major exporters.

## What it does

A leadership user picks any country and immediately sees the **top five sectors** of that country's 2024 export economy expressed in Moore Global business language (Automotive, Industrials, Technology, etc.) rather than HS product codes.

Each result includes:

- Total exports for 2024
- Top five Moore Global sectors ranked by export value
- Subsector drilldown for each top sector
- A short executive narrative
- A methodology drawer showing source, year, mapping path, and coverage
- An optional advanced details view exposing underlying NAICS / HS attributions

## Quick start

```bash
npm install --legacy-peer-deps    # see Dependencies note below
npm run dev                       # http://localhost:3000
```

The default view is Germany. Pick any country from the dropdown / map / search and the page fetches its 2024 export data live from OEC and runs it through the full mapping pipeline: HS6 → NAICS6 → Moore Global subsector → sector. Total exports, top 5 sectors, leading subsectors, and per-subsector top HS codes all derived from real data.

### Useful scripts

- `npm run dev` — Next.js dev server (Turbopack).
- `npm run build` / `npm start` — production build and serve.
- `npm run lint` — ESLint.
- `npm run build:taxonomy <path-to-xlsx>` — regenerate `data/mgnl-sector-taxonomy.json` from the canonical Moore Global NAICS mapping spreadsheet (requires `xlsx` package; see script).
- `python scripts/build-concordance.py` — rebuild `data/hs-naics-concordance.csv` from US Census Bureau foreign-trade concordance files (auto-bridges NAICS 2017 → 2022). Re-run when Census publishes updates.

### Useful API routes

- `GET /api/country/[iso3]` — full result for one country (totals, top sectors, top HS codes, coverage). Disk-cached.
- `GET /api/coverage-report?format=csv&limit=100` — coverage gap report across whatever countries are already cached. Shows top unmapped HS codes by aggregate value, with reason (no HS→NAICS link vs NAICS not in MGNL taxonomy). Use this to decide whether any fallback layers earn their keep.

## Architecture

The data flow has four explicit layers, each owning a single responsibility. The intent is that any one of them can be replaced or extended without touching the others — for example, swapping OEC for OECD or OEC Pro is a matter of providing another `TradeDataSource` implementation.

```
                          ┌────────────────────────┐
   country selection ───► │      app/page.tsx      │ ◄── methodology drawer
                          └─────────┬──────────────┘
                                    │
                                    ▼
                          ┌────────────────────────┐
                          │    Trade data source   │   lib/oec/
                          │ (OEC API / fixtures)   │
                          └─────────┬──────────────┘
                                    │  HS6 trade records
                                    ▼
                          ┌────────────────────────┐
                          │    Mapping engine      │   lib/mapping/
                          │   HS6 → NAICS6 → MGNL  │
                          └─────────┬──────────────┘
                                    │  mapped records
                                    ▼
                          ┌────────────────────────┐
                          │   Aggregation + rank   │   lib/aggregation/
                          │  sector / subsector    │
                          └─────────┬──────────────┘
                                    │  CountryTradeResult
                                    ▼
                          ┌────────────────────────┐
                          │   Narrative generator  │   lib/narrative/
                          │  (deterministic, MVP)  │
                          └────────────────────────┘
```

### Folder layout

```
app/                    Next.js App Router pages
components/             UI components (CountrySelector, WorldMap, etc.)
components/ui/          Lightweight primitives (Card, Button, Sheet)
lib/oec/                OEC API client, query builder, response types, cache
lib/mapping/            HS→NAICS concordance + NAICS→Moore Global lookup + pipeline
lib/aggregation/        Roll-up to sector/subsector and top-N ranking
lib/narrative/          Template-based executive summary
lib/utils/              Shared helpers (cn, currency formatting)
types/                  Domain types — `CountryTradeResult`, `MappingCoverage`, etc.
data/                   Sample taxonomy JSON, country list, placeholder concordance, fixtures
scripts/                Build scripts (taxonomy regeneration)
```

## Data and mapping

### Mapping path

```
HS6 product code ─► NAICS 6-digit ─► Moore Global subsector ─► Moore Global sector
```

### Sources

- **HS6 → NAICS6**: `data/hs-naics-concordance.csv` (6,606 rows covering 5,597 HS6 codes), built by `scripts/build-concordance.py` from the US Census Bureau Foreign Trade concordance files (`impconcord22.xlsx` + `expconcord22.xlsx`), bridged via the Census NAICS 2017 → 2022 concordance to match the MGNL taxonomy vintage.
- **NAICS6 → Moore Global subsector / sector**: `data/mgnl-sector-taxonomy.json`, generated from the canonical `MGNL Sectors - NAICS and NACE Code Mapping.xlsx` (1,012 NAICS6 rows across 17 sectors and 111 subsectors).

### Coverage handling

The mapping engine tracks every dollar through the pipeline. Trade value can land in one of three buckets:

- **mappedUsd** — full HS6 → NAICS6 → sector path succeeded.
- **unmappedHsUsd** — no HS6 → NAICS6 link was available.
- **unmappedNaicsUsd** — linked to a NAICS6 not present in the Moore Global taxonomy.

No value is silently discarded. The methodology drawer displays the breakdown.

### Many-to-many handling

When an HS6 maps to multiple NAICS6 rows, trade value is split by the supplied `weight`; if no weight is provided, an equal split is applied. The policy is surfaced in the methodology drawer.

## Example OEC query (verified)

The OEC v2 tesseract endpoint is the data source. The query that produced the Germany 2024 result currently visible in the app:

```
GET https://api-v2.oec.world/tesseract/data.jsonrecords
    ?cube=trade_i_baci_a_22
    &drilldowns=Year,HS6 Official,Exporter Country Official
    &measures=Trade Value
    &Year=2024
    &Exporter Country Official=deu
    &parents=false
```

Returns 5,576 HS6 rows totalling $1,553,266,741,115. The "Official" suffix on `HS6 Official` and `Exporter Country Official` is required — the unsuffixed forms return zero rows. See `lib/oec/queries.ts`.

### Disk cache

OEC responses are cached to `.cache/oec/<iso3>_2024_exports_HS6.json` (gitignored, ~750 KB per major exporter). Cache hits return in ~50 ms; fresh OEC fetches take ~1–2 s. To force a refresh, delete the relevant file.

## Dependencies note

`react-simple-maps@3` declares peer support for React 16/17/18 only. The package works at runtime against React 19 — the install requires `--legacy-peer-deps` to get past the peer check. The `package.json` `overrides` field forces `d3-color@^3.1.0` to clear the high-severity advisory in the older transitive d3 chain.

The two remaining moderate `npm audit` warnings concern `postcss` nested under Next.js's dev dependencies and do not affect production output.

## Roadmap

| Phase | Scope |
|-------|-------|
| 1 (done) | Scaffold, types, modular library skeleton, mock fixtures, full UI flow, methodology drawer, deterministic narrative. |
| 2 (done) | OEC client + disk cache; live 2024 BACI exports for any country via `/api/country/[iso3]`. |
| 3 (done) | Real HS→NAICS concordance (Census, bridged to NAICS 2022); sector breakdowns derived from the live HS data; mapping coverage tracking; `/api/coverage-report` endpoint for gap analysis; advanced details show top HS codes per subsector. |
| 4 | Loading/empty/error state polish, narrative refinement, Lighthouse + accessibility pass, internal demo prep. |

## Deployment (Vercel) and data snapshots

OEC (`api-v2.oec.world`) sits behind Cloudflare, which returns a `403 "Just a moment…"` bot
challenge to Vercel's server IPs — so the deployed app **cannot call OEC at runtime**. Because
2024 data is static, we prebake it:

- **Generate (locally, where OEC is reachable):** run the app (`npm run build && npm start`, with
  `USE_SNAPSHOTS` unset so it fetches live) and in another terminal `npm run build:snapshot`. This
  writes `data/snapshots/` — one file per country/flow under `country/`, plus `partners.json` and
  `product.json` (top-20 products' destinations per country/flow). Idempotent + resumable; commit the result.
- **Serve (Vercel):** set env `USE_SNAPSHOTS=true`. The API routes then serve the committed
  snapshots and never call OEC. Also set `OEC_CACHE_DIR=/tmp/oec-cache` (only `/tmp` is writable).
- **Local dev** leaves `USE_SNAPSHOTS` unset and keeps calling OEC live. If an OEC Pro token or a
  proxy later makes OEC reachable from the server, unset `USE_SNAPSHOTS` (and add `OEC_API_TOKEN` /
  `OEC_API_BASE`) to go fully live again — no code change.

Regenerate the snapshots whenever OEC publishes a new data year.

## Internal references

- Requirements doc: `Market Sector Insights/_resources/country_trade_sector_tool_requirements.docx`
- Source taxonomy: `Market Sector Insights/_resources/MGNL Sectors - NAICS and NACE Code Mapping.xlsx`
- Brand: `Templates/_resources/brand/Moore_Logo.png`

## License

Internal Moore Global use.
