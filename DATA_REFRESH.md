# Refreshing the trade data

The deployed app (Vercel) serves **prebaked 2024 data snapshots** because OEC's Cloudflare
blocks Vercel's server IPs. When OEC revises the data (or you want to re-pull it), regenerate the
snapshots **locally** — where OEC is reachable — and redeploy. ~15 minutes, mostly waiting.

> **Prerequisite:** do this on a machine/network where OEC works (your laptop). It will **not**
> work from Vercel or a blocked corporate network.

---

## Steps

**1. Get the latest code**
```bash
git checkout main
git pull
npm install --legacy-peer-deps
```

**2. Start the app locally in live mode** (must NOT set `USE_SNAPSHOTS` — that's what makes it
call OEC instead of reading the old snapshots). In one terminal:
```bash
npm run build
npm start
```
Leave it running. Quick check: open http://localhost:3000 and confirm a country loads.

**3. Regenerate the snapshots.** In a second terminal:
```bash
npm run build:snapshot
```
- This re-fetches every country (exports + imports) from OEC and rewrites `data/snapshots/`.
- It **skips entries that already exist**, so to force a full rebuild of the new data run:
  ```bash
  FORCE=1 npm run build:snapshot
  ```
- It prints progress (`[n/118] deu_exports — ok`). Takes ~10–15 min. It's safe to re-run if it's
  interrupted — it resumes where it left off.

**4. Review and commit**
```bash
git checkout -b chore/refresh-data
git add data/snapshots
git commit -m "chore: refresh trade data snapshots"
git push -u origin chore/refresh-data
```
Open a PR to `main` and merge it (Vercel redeploys `main` to production automatically).

**5. Verify** the production URL: pick a couple of countries, confirm sectors / product tree /
Top Destinations look right and the numbers have updated.

---

## Notes

- **Year is fixed at 2024.** These steps refresh the 2024 figures. Publishing a *different* year
  (e.g. 2025) is a deliberate change — update `MVP_YEAR` in `types/domain.ts` first (and confirm
  with the business), then regenerate.
- **Stop the local server** when done (it's only needed during generation).
- **If OEC starts returning 403 locally too** (rare — usually means you've been rate-limited):
  wait a few minutes and re-run; the script backs off and resumes.
- **If an OEC Pro token or server-side proxy becomes available**, you can drop snapshots entirely:
  unset `USE_SNAPSHOTS` on Vercel and set `OEC_API_TOKEN` / `OEC_API_BASE` instead — no code change.
- **Drawer coverage:** the per-product "destinations" drawer is prebaked for the top 20 products
  per country/flow (see `TOP_PRODUCTS` in `scripts/build-snapshot.mjs`). Raise that number there if
  you want deeper coverage, then regenerate.
