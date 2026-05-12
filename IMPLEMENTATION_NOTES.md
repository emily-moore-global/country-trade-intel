# Implementation notes

## What is working (Phase 2)

- **Full UI flow on live data.** Country selector (interactive map + searchable dropdown + text search) → country header → stat cards → executive narrative → top-five sector ranking → subsector drilldown → advanced details (real HS6 codes from OEC) → methodology drawer.
- **Live 2024 OEC trade values.** `app/api/country/[iso3]/route.ts` calls the OEC tesseract API for any ISO-3 country, returns total exports + top 20 HS6 codes. Verified against cube `trade_i_baci_a_22` (BACI HS22 vintage) — Germany $1.55T, USA $1.90T, China $3.61T, Vietnam $370B.
- **Server-side disk cache** at `.cache/oec/<iso3>_2024_exports_HS6.json` (~750 KB per major exporter). Cache hits return in ~50 ms vs ~1.3 s for fresh OEC fetches.
- **Hybrid fixture/live experience.** Three Phase 1 sample countries (Germany, Brazil, Vietnam) get real OEC totals + their illustrative sector breakdowns, marked "Live total · sample sectors". All other countries get real OEC totals + a "Sectors pending" panel, marked "Live total · sectors pending".
- **Graceful degradation.** If the OEC API is unreachable, the page falls back to fixture-only for the three sample countries; other countries show an error panel with a clear `OEC_DISABLED` hint.
- **Currency precision.** Compact display (`$1.55T`) for executive readability, with HTML title tooltips revealing the digit-for-digit exact value (`$1,553,266,741,115`) on hover.

## Live OEC integration: what was verified

- Cube metadata: `trade_i_baci_a_22`, with hierarchy `HS22 Official` (levels Section / HS2 / HS4 / HS6, all "Official"-suffixed).
- Available years: 2022, 2023, 2024 (latest).
- Country codes: lowercase ISO-3 (e.g. `deu`, `bra`, `vnm`).
- Drilldown level names that work: `HS6 Official`, `Exporter Country Official` (the unsuffixed variants return zero rows — a footgun worth flagging).
- The free tier does not require an API token for these public historical endpoints.

Example query that produced the Germany 2024 result:

```
GET https://api-v2.oec.world/tesseract/data.jsonrecords
    ?cube=trade_i_baci_a_22
    &drilldowns=Year,HS6 Official,Exporter Country Official
    &measures=Trade Value
    &Year=2024
    &Exporter Country Official=deu
    &parents=false
```

## What is still mocked / placeholder

- **HS6 → NAICS6 concordance**: still the ~10-row Phase 1 placeholder in `lib/mapping/hsToNaics.ts` (and `data/hs-naics-concordance.csv`). The full ~5,000-row USITC concordance is the headline Phase 3 deliverable.
- **Sector breakdowns**: still come from the Phase 1 fixtures for Germany / Brazil / Vietnam. Phase 3 will derive these directly from the live HS6 records via the mapping pipeline.
- **Country list**: still the curated ~60-country list in `data/countries-iso.json`. Phase 3 can replace it with the full OEC country catalogue (the API will also accept any valid ISO-3, so this is mostly a UI affordance issue).

## What needs real data before Phase 3 can ship

1. **HS6 → NAICS6 concordance**, **NAICS 2022 vintage**.
   - Recommended source: US Census HS-to-NAICS concordance (USITC-maintained).
   - Drop the file at `data/hs-naics-concordance.csv` in the format `hs6,naics6,weight`.
   - Important: pre-2022 concordances reference NAICS codes (e.g. 336111) that have been merged in 2022 (336110); using the wrong vintage silently dumps trade value into the unmapped bucket. See `MAPPING_AND_REMEDIATION.md`.
2. The mapping engine (`lib/mapping/mappingEngine.ts`) is already wired against the cached HS6 records — Phase 3 needs to point it at the disk cache and compute coverage.

## Extending to OECD or OEC Pro

The `TradeDataSource` interface in `lib/oec/client.ts` remains the single seam:

```ts
export interface TradeDataSource {
  fetchCountryTrade(params: ...): Promise<OecTradeRecord[]>;
}
```

To add OECD:
1. Implement an `OecdApiClient` returning `OecTradeRecord[]`.
2. Inject it in `app/api/country/[iso3]/route.ts` in place of `OecApiClient`.
3. The disk cache, page, mapping engine, and UI layers are unchanged.

## Feature flags

| Env var | Default | Effect |
|---|---|---|
| `OEC_DISABLED` | `false` | When `true`, `/api/country/[iso3]` returns 503 and the page falls back to fixture-only mode. |
| `OEC_DISABLE_CACHE` | `false` | When `true`, every request hits OEC fresh. |
| `OEC_CACHE_DIR` | `.cache/oec` | Override cache location. |
| `OEC_API_BASE` | `https://api-v2.oec.world/tesseract/data.jsonrecords` | Override the tesseract endpoint (e.g. for an internal proxy). |
| `OEC_DEFAULT_CUBE` | `trade_i_baci_a_22` | Override the default cube. |

Reserved for future: `OEC_API_TOKEN` (OEC Pro switchover).

## Known caveats

- `react-simple-maps@3` does not yet declare React 19 peer support; `npm install` requires `--legacy-peer-deps`. Runtime is unaffected.
- The world map uses the public `world-atlas@2/countries-110m.json` from jsDelivr. For fully offline operation, copy the file into `public/` and switch the URL in `components/WorldMap.tsx`.
- TopoJSON country names are matched to ISO-3 via a name lookup with a small alias table for common discrepancies (US, Korea, Russia, Türkiye, Vietnam, Czechia). Less common countries may not resolve from a map click but are always selectable from the dropdown / search.
- Empty OEC results (e.g. invalid country code) are cached as an empty array; the route returns 404. To re-attempt a fresh fetch, delete the relevant `.cache/oec/<iso3>_*.json` file.
- Source spreadsheet has two cosmetic data-quality issues that the regen script auto-recovers: 17 Retail/Automotive-Dealerships rows have a blank sector_id (recovered via name lookup), and 4 Sector 16 "Other" rows have a blank subsector_id (coerced to a sentinel `0`). See `MAPPING_AND_REMEDIATION.md` for context.

## Verification

- All Phase 1 UI components render against the new live + hybrid result shape.
- API smoke test: Germany (cached, instant), USA (fresh, 1.3 s), China (fresh, 0.65 s), Vietnam (fixture+live), invalid code returns 404 with clear error, malformed code returns 400.
- `npm run lint` passes clean.
- `npm run dev` returns 200 on `/`, `/api/country/deu`, `/api/country/usa`, `/api/country/chn`.
