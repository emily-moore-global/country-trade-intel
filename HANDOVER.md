# Handover — Country Trade Sector Intelligence

For the engineering team taking this to a staging environment. This is a **Phase 3** build: live 2024 OEC trade data for any country, mapped end-to-end through HS6 → NAICS6 → Moore Global sector. Average mapping coverage ~94% across major exporters.

---

## TL;DR

It's a standard Next.js 16 app. `npm install --legacy-peer-deps`, `npm run build`, `npm start`. Behind a reverse proxy on `PORT` (default 3000). Needs HTTPS egress to `api-v2.oec.world`. No auth — put it behind your identity-aware proxy. No database. Optional writable `.cache/` directory for response caching.

---

## Build & run

| Step | Command | Notes |
|---|---|---|
| Node runtime | — | Node 20+ required (`.nvmrc` pins 22; built/tested on 24.13). `engines.node` is `>=20.0.0`. |
| Install | `npm install --legacy-peer-deps` | **Not** plain `npm install`. `react-simple-maps@3` declares peer support for React 16/17/18 only; it works at runtime against React 19 but the peer check fails without the flag. |
| Lint | `npm run lint` | Passes clean. |
| Build | `npm run build` | Standard `next build`. |
| Start | `npm start` | `next start`; serves on `$PORT` (default 3000). |

Not statically exportable — it has an API route (`/api/country/[iso3]`). `next export` will not work. The deployment model is `next build` + `next start` behind a reverse proxy, or a Node container.

### Health checks

- `GET /` → 200, HTML containing "Country Trade Sector Intelligence".
- `GET /api/country/deu` → JSON with `totalExportsUsd`, `topSectors`, `coverage`, etc. First call ~1–2 s (OEC roundtrip + mapping), subsequent calls ~150 ms (disk cache + in-process mapping).
- `GET /api/coverage-report` → JSON or CSV (`?format=csv`) summarising per-country coverage + top unmapped HS codes across whatever countries are currently cached.
- `GET /api/country/zzz` → 404 with `{ "error": "..." }` (graceful invalid-code handling).

---

## Environment variables

None are required. All optional — see `.env.example`:

| Var | Default | Purpose |
|---|---|---|
| `OEC_DISABLED` | `false` | `true` ⇒ `/api/country/[iso3]` returns 503; page falls back to Phase 1 fixtures (Germany / Brazil / Vietnam only). Useful as a degraded-but-working demo if OEC is unreachable. |
| `OEC_DISABLE_CACHE` | `false` | `true` ⇒ every request hits OEC fresh (no disk cache). |
| `OEC_CACHE_DIR` | `.cache/oec` | Override cache location — point at a writable/persistent path if the app's working directory is read-only or ephemeral. |
| `OEC_API_BASE` | `https://api-v2.oec.world/tesseract/data.jsonrecords` | Override the OEC endpoint, e.g. to route through an internal proxy. |
| `OEC_DEFAULT_CUBE` | `trade_i_baci_a_22` | Override the OEC cube. |
| `OEC_API_TOKEN` | — | Not currently read; reserved for the future OEC Pro switchover. |

`PORT` is honoured by `next start` in the usual way.

---

## External dependencies at runtime

1. **`api-v2.oec.world`** (HTTPS) — the trade data source. Required. If staging can't reach it, set `OEC_DISABLED=true` for a fixtures-only demo, or whitelist the host.
2. ~~`cdn.jsdelivr.net`~~ — the world-map TopoJSON is now bundled at `public/countries-110m.json`. **No CDN access needed.**

No database. No message queue. No other services.

---

## Things you need to decide / handle for staging

1. **Authentication.** The app has none. It was scoped as an internal leadership tool and is expected to sit behind your SSO / identity-aware proxy. Treat "add auth" as a deployment task, not an app bug.
2. **Filesystem for the response cache.** `lib/oec/cache.ts` writes JSON files (~750 KB per major exporter) to `.cache/oec/` (relative to the working directory; gitignored). Behaviour by environment:
   - **Writable + persistent** (VM, volume mount): ideal — cache survives restarts.
   - **Writable + ephemeral** (typical container): works, but resets on redeploy; first hit per country is ~1–2 s again. Acceptable.
   - **Read-only**: the cache `set()` will throw. Either mount a writable volume at `.cache/`, set `OEC_CACHE_DIR` to a writable path (e.g. `/tmp/oec-cache`), or set `OEC_DISABLE_CACHE=true`.
3. **Outbound network policy** — see "External dependencies" above. Just `api-v2.oec.world`.
4. **HTTPS / reverse proxy** — standard Next.js; nothing special. `X-Forwarded-*` headers respected by `next start`.
5. **`npm audit`** — two **moderate** advisories remain, both `postcss` nested under Next.js's dev dependencies. Dev-only; no production-bundle impact. Auto-fix would downgrade Next.js, so leave them. Mention this so a security scan doesn't raise a false alarm.

---

## Status — what's done vs not

**Done (Phases 1 + 2 + 3):**
- Full UI: interactive world map + searchable dropdown + text search; country header; stat cards; executive narrative; top-5 sector ranking; subsector drilldown; advanced details panel; methodology drawer.
- Live 2024 OEC trade data for any ISO-3 country, mapped end-to-end **HS6 → NAICS6 → Moore Global** via `/api/country/[iso3]`. Server-side disk cache.
- Real HS6 → NAICS6 concordance: 6,606 rows covering 5,597 HS6 codes, built from US Census Bureau Foreign Trade concordance files, bridged to NAICS 2022 to match the MGNL taxonomy vintage. Script: `python scripts/build-concordance.py`.
- Mapping coverage tracking: per-country in `/api/country/[iso3]`, aggregate gap report in `/api/coverage-report`.
- Observed mapping coverage on real OEC 2024 data: 87–98% by trade value across the 8 cached major exporters (China 98.5%, USA 91.2%, Germany 94.6%, Russia 87.1%).
- Currency shown compact (`$1.55T`) with exact value (`$1,553,266,741,115`) on hover.
- NAICS6 → Moore Global taxonomy loaded from the canonical spreadsheet (1,012 NAICS6 rows, 17 sectors, 111 subsectors).

**Known coverage gaps (decided to be acceptable; see `MAPPING_AND_REMEDIATION.md`):**
- Largest single gap: HS 271000 (Bituminous Petroleum Distillates, ~$236B aggregate) has no link in the Census concordance.
- Several HS codes (cars, scrap metal, gold scrap) are mapped by Census to NAICS 9xxxxx placeholders (Public Administration codes used as "uncoded/special" sentinels); these correctly fall into the "NAICS not in MGNL" bucket.
- These can be addressed in Phase 4+ via fallback layers (NAICS hierarchy walk-up, HS-chapter fallback, explicit exclusion list). Run `GET /api/coverage-report` against your own data to see which gaps matter for your country basket.

**Not done (Phase 4+):**
- Fallback mapping layers (NAICS hierarchy walk-up, HS-chapter fallback, explicit exclusion list).
- Lighthouse + accessibility pass.
- Internal demo polish.

See `IMPLEMENTATION_NOTES.md` for the full status and `MAPPING_AND_REMEDIATION.md` for the coverage strategy options.

---

## Repo layout

```
app/                    Next.js App Router — page.tsx, layout.tsx,
                          api/country/[iso3]/route.ts, api/coverage-report/route.ts
components/              UI components; components/ui/ has the primitives (Card, Button, Sheet)
lib/oec/                 OEC client, query builder, response types (Zod), disk cache
lib/mapping/             HS→NAICS concordance loader (file-based) + NAICS→Moore Global lookup + pipeline
lib/aggregation/         Sector/subsector roll-up and top-N ranking
lib/narrative/           Deterministic, template-based executive summary
lib/api/                 Client-side fetch helper
lib/utils/               Shared helpers (cn, currency formatting)
types/domain.ts          All domain types
data/
  mgnl-sector-taxonomy.json     NAICS6 -> Moore Global (1,012 rows, generated from xlsx)
  hs-naics-concordance.csv      HS6 -> NAICS6 (6,606 rows, NAICS 2022 vintage)
  countries-iso.json            ~60-country list for the dropdown
  sources/                      raw upstream files (Census concordances, NAICS bridge)
  fixtures/                     Phase 1 illustrative results (fallback when OEC unreachable)
  exports/                      generated mapping reference CSVs
scripts/
  build-taxonomy.mjs            xlsx -> data/mgnl-sector-taxonomy.json
  build-concordance.py          Census -> data/hs-naics-concordance.csv (NAICS 2022 vintage)
  export-mapping.mjs            emit mapping reference CSVs
public/                  static assets incl. countries-110m.json (world map)
```

Gitignored and not in the repo: `node_modules/`, `.next/`, `.cache/`, `.env*`.

---

## Known caveats

- `react-simple-maps@3` — React 19 peer-dep gap; needs `--legacy-peer-deps` on install (see above). The `package.json` `overrides` field pins `d3-color@^3.1.0` to clear an older transitive high-severity advisory.
- TopoJSON country names are matched to ISO-3 via a small alias table (US, Korea, Russia, Türkiye, Vietnam, Czechia, Taiwan, Hong Kong). Less common countries may not respond to a map click but are always selectable from the dropdown / search.
- Invalid country codes are cached as an empty array and return 404 thereafter; delete the relevant `.cache/oec/<iso3>_*.json` to re-attempt.
- The source taxonomy spreadsheet had two cosmetic data-quality issues (17 Retail rows with blank `sector_id`, 4 "Other" rows with blank `subsector_id`) that the regen script auto-recovers; see `MAPPING_AND_REMEDIATION.md`.
