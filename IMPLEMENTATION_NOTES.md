# Implementation notes

## What is working (Phase 3)

- **Full UI flow on live data, end-to-end mapped.** Country selector (interactive map + searchable dropdown + text search) → country header → stat cards → executive narrative → top-five sector ranking → subsector drilldown → advanced details (real HS6 codes per subsector) → methodology drawer.
- **Live 2024 OEC trade data for any ISO-3 country**, via `/api/country/[iso3]`. Server-side disk cache at `.cache/oec/` (~750 KB per major exporter). Cache hits return in ~150 ms vs ~1.3 s for fresh OEC fetches.
- **Live HS6 → NAICS6 → Moore Global mapping** runs inside the API route. Returns top-5 sectors, leading subsectors, top contributing HS codes per subsector, and full coverage breakdown.
- **Coverage report endpoint** at `/api/coverage-report` (JSON or `?format=csv`) — aggregates unmapped trade value across all cached countries, ranked by total dollar gap, with the reason (no HS→NAICS link vs NAICS not in MGNL taxonomy).
- **Graceful degradation.** If the OEC API is unreachable, the page falls back to fixture-only for Germany / Brazil / Vietnam; other countries show an error panel with a clear `OEC_DISABLED` hint.
- **Currency precision.** Compact display (`$1.55T`) for executive readability, with HTML title tooltips revealing the digit-for-digit exact value (`$1,553,266,741,115`) on hover.

## Mapping coverage observed on real OEC 2024 data

Per-country mapping coverage across the 8 cached major exporters:

| Country | Total exports | Mapping coverage |
|---|---:|---:|
| China | $3.61T | 98.51% |
| USA | $1.90T | 91.19% |
| Germany | $1.55T | 94.58% |
| Mexico | $650B | 96.39% |
| Russia | $374B | 87.05% |
| Australia | $357B | 97.79% |
| Brazil | $350B | 89.67% |
| Norway | $174B | 95.00% |

Weighted average ~94%. The single largest unmapped HS code globally is **HS 271000 (Bituminous Petroleum Distillates) — ~$236B aggregate**, which has no link in the Census concordance. Cars, scrap metal, gold scrap and a few other product groups are mapped by Census to NAICS 9xxxxx placeholders (Public Administration codes used as "uncoded/special" sentinels) and so correctly fall into the "NAICS not in MGNL" bucket. Per the user's decision, these gaps are acceptable; the `/api/coverage-report` endpoint is available if and when remediation is wanted.

## Data sources

- **HS6 → NAICS6 concordance**: `data/hs-naics-concordance.csv`, 6,606 rows covering 5,597 HS6 codes. Built by `scripts/build-concordance.py` from the US Census Bureau Foreign Trade concordance files (`impconcord22.xlsx` + `expconcord22.xlsx`) joined on HTSUSA / Schedule B truncated to HS6, and bridged via the Census NAICS 2017 → 2022 concordance to match the MGNL taxonomy vintage. Raw inputs cached at `data/sources/`.
- **NAICS6 → Moore Global subsector / sector**: `data/mgnl-sector-taxonomy.json`, generated from the canonical `MGNL Sectors - NAICS and NACE Code Mapping.xlsx` (1,012 NAICS6 rows, 17 sectors, 111 subsectors).

## Live OEC integration

- Cube: `trade_i_baci_a_22`, hierarchy `HS22 Official` (levels Section / HS2 / HS4 / HS6, all "Official"-suffixed — the unsuffixed forms return zero rows).
- Years available: 2022, 2023, 2024 (latest).
- Country codes: lowercase ISO-3.
- No API token needed for the free tier.

Example query (Germany 2024, HS6):

```
GET https://api-v2.oec.world/tesseract/data.jsonrecords
    ?cube=trade_i_baci_a_22
    &drilldowns=Year,HS6 Official,Exporter Country Official
    &measures=Trade Value
    &Year=2024
    &Exporter Country Official=deu
    &parents=false
```

## Extending to OECD or OEC Pro

The `TradeDataSource` interface in `lib/oec/client.ts` remains the single seam:

```ts
export interface TradeDataSource {
  fetchCountryTrade(params: ...): Promise<OecTradeRecord[]>;
}
```

To add OECD:
1. Implement an `OecdApiClient` returning `OecTradeRecord[]`.
2. Inject it in `app/api/country/[iso3]/route.ts` and `app/api/coverage-report/route.ts` in place of `OecApiClient`.
3. The disk cache, page, mapping engine, and UI layers are unchanged.

## Feature flags

| Env var | Default | Effect |
|---|---|---|
| `OEC_DISABLED` | `false` | When `true`, `/api/country/[iso3]` returns 503 and the page falls back to fixtures (Germany / Brazil / Vietnam only). |
| `OEC_DISABLE_CACHE` | `false` | When `true`, every request hits OEC fresh. |
| `OEC_CACHE_DIR` | `.cache/oec` | Override cache location. |
| `OEC_API_BASE` | `https://api-v2.oec.world/tesseract/data.jsonrecords` | Override the tesseract endpoint. |
| `OEC_DEFAULT_CUBE` | `trade_i_baci_a_22` | Override the default cube. |

Reserved for future: `OEC_API_TOKEN` (OEC Pro switchover).

## Known caveats

- `react-simple-maps@3` does not yet declare React 19 peer support; `npm install` requires `--legacy-peer-deps`. Runtime is unaffected.
- The world map TopoJSON is bundled at `public/countries-110m.json` — no runtime CDN dependency.
- TopoJSON country names are matched to ISO-3 via a name lookup with a small alias table (US, Korea, Russia, Türkiye, Vietnam, Czechia, Taiwan, Hong Kong). Less common countries may not respond to a map click but are always selectable from the dropdown / search.
- Empty OEC results (e.g. invalid country code) are cached as an empty array; the route returns 404. To re-attempt a fresh fetch, delete the relevant `.cache/oec/<iso3>_*.json` file.
- Source taxonomy spreadsheet has two cosmetic data-quality issues that the regen script auto-recovers: 17 Retail/Automotive-Dealerships rows had a blank `sector_id` (recovered via name lookup), and 4 Sector 16 "Other" rows had a blank `subsector_id` (coerced to a sentinel `0`). See `MAPPING_AND_REMEDIATION.md`.
- Census HS→NAICS concordance is NAICS 2017 vintage; the build script bridges it to NAICS 2022 (matching MGNL). Re-run `python scripts/build-concordance.py` when Census publishes an updated concordance (or directly publishes a 2022-vintage file).

## What's deferred to Phase 4+

- **Fallback mapping layers** to close the remaining 6-13% coverage gap if business cases require it:
  - NAICS hierarchy walk-up (NAICS6 missing → try NAICS4 → NAICS3 → NAICS2)
  - HS chapter fallback (HS2 → MGNL sector via curated chapter map)
  - Explicit exclusion list for non-interpretable HS codes (gold, scrap, special transactions)
  - See `MAPPING_AND_REMEDIATION.md` for the layered design and effort estimates.
- **Lighthouse + a11y pass** before formal demo.
- **Narrative refinement** — currently a deterministic template; an LLM-phrasing layer could be added in v1.1.

## Verification

- `npm run lint` clean.
- `npm run build` produces three routes: `/` (static), `/api/country/[iso3]` (dynamic), `/api/coverage-report` (dynamic).
- API smoke-tested on 8 countries (deu, usa, chn, mex, rus, aus, bra, nor). Total OEC data fetched + mapping pipeline run: ~$8.8T of trade value, 94% aggregate mapping coverage.
- Coverage report endpoint surfaces the top unmapped HS codes for analyst review.
