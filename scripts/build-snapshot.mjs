// Prebake 2024 OEC data into committed snapshots so the deployed app (Vercel, where OEC's
// Cloudflare 403-blocks the server IPs) can serve data without calling OEC at runtime.
//
// Run LOCALLY, where OEC is reachable, with the app server running on :3000 and USE_SNAPSHOTS
// unset (so the server fetches live from OEC):
//
//     npm run build && npm start        # in one terminal (do NOT set USE_SNAPSHOTS)
//     node scripts/build-snapshot.mjs   # in another
//
// Writes data/snapshots/{country,partners,product}.json. Idempotent + resumable: existing
// entries are skipped, so it can be re-run after an interruption. Set FORCE=1 to rebuild all.
// Regenerate whenever OEC publishes a new data year.

import { promises as fs } from "node:fs";
import { existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, "..");
const SNAP = resolve(ROOT, "data", "snapshots");
const COUNTRY_DIR = resolve(SNAP, "country"); // one file per country/flow (large product tree)
const APP = process.env.APP_BASE || "http://localhost:3000";
const OEC = process.env.OEC_API_BASE || "https://api-v2.oec.world/tesseract/data.jsonrecords";
const CUBE = process.env.OEC_DEFAULT_CUBE || "trade_i_baci_a_22";
const FLOWS = ["exports", "imports"];
const TOP_PRODUCTS = 20; // per country+flow, for the on-demand product→partners drawer
const DELAY_MS = 500;
const FORCE = process.env.FORCE === "1";

const HEADERS = {
  accept: "application/json",
  "accept-language": "en-US,en;q=0.9",
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = async (p, fallback) => {
  try {
    return JSON.parse(await fs.readFile(p, "utf-8"));
  } catch {
    return fallback;
  }
};

async function fetchJson(url, { retries = 3 } = {}) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS });
      if (res.status === 404) return { notFound: true };
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { data: await res.json() };
    } catch (e) {
      if (attempt === retries) throw e;
      await sleep(1500 * (attempt + 1)); // back off (e.g. transient Cloudflare/rate limit)
    }
  }
}

function productBatchUrl(iso3, flow, hs6list) {
  const self = flow === "exports" ? "Exporter Country Official" : "Importer Country Official";
  const partner = flow === "exports" ? "Importer Country Official" : "Exporter Country Official";
  const p = new URLSearchParams();
  p.set("cube", CUBE);
  p.set("drilldowns", ["Year", self, partner, "HS6 Official"].join(","));
  p.set("measures", "Trade Value");
  p.set("Year", "2024");
  p.set(self, iso3);
  p.set("HS6 Official", hs6list.join(","));
  p.set("parents", "false");
  return `${OEC}?${p.toString()}`;
}

function buildProductPartners(rows, iso3, flow, names) {
  const partnerLevel = flow === "exports" ? "Importer Country Official" : "Exporter Country Official";
  const byHs6 = new Map();
  for (const r of rows) {
    const hs6 = String(r["HS6 Official ID"] ?? "");
    if (!hs6) continue;
    const pIso = String(r[`${partnerLevel} ID`] ?? "").toLowerCase();
    const val = Number(r["Trade Value"] ?? 0);
    if (!byHs6.has(hs6)) byHs6.set(hs6, new Map());
    const m = byHs6.get(hs6);
    m.set(pIso, { name: r[partnerLevel], valueUsd: (m.get(pIso)?.valueUsd ?? 0) + val });
  }
  const out = {};
  for (const [hs6, m] of byHs6) {
    const total = [...m.values()].reduce((s, p) => s + p.valueUsd, 0);
    const partners = [...m.entries()]
      .map(([pIso, p]) => ({
        iso3: pIso,
        name: names.get(pIso) ?? p.name ?? pIso.toUpperCase(),
        valueUsd: p.valueUsd,
        share: total > 0 ? p.valueUsd / total : 0,
      }))
      .sort((a, b) => b.valueUsd - a.valueUsd)
      .slice(0, 5);
    out[hs6] = {
      iso3,
      year: 2024,
      flow,
      totalUsd: total,
      partnerCount: m.size,
      partners,
      hs6,
      source: "snapshot",
      cube: CUBE,
      fetchedAt: new Date().toISOString(),
    };
  }
  return out;
}

async function main() {
  const countries = await readJson(resolve(ROOT, "data", "countries-iso.json"), []);
  const names = new Map(countries.map((c) => [c.iso3.toLowerCase(), c.name]));

  await fs.mkdir(COUNTRY_DIR, { recursive: true });
  const partners = await readJson(resolve(SNAP, "partners.json"), {});
  const product = await readJson(resolve(SNAP, "product.json"), {});
  const countryFile = (key) => resolve(COUNTRY_DIR, `${key}.json`);

  const save = async () => {
    await fs.writeFile(resolve(SNAP, "partners.json"), JSON.stringify(partners));
    await fs.writeFile(resolve(SNAP, "product.json"), JSON.stringify(product));
  };

  let done = 0;
  const total = countries.length * FLOWS.length;
  for (const c of countries) {
    const iso3 = c.iso3.toLowerCase();
    for (const flow of FLOWS) {
      const key = `${iso3}_${flow}`;
      done++;
      if (!FORCE && existsSync(countryFile(key)) && partners[key] && product[key]) {
        console.log(`[${done}/${total}] ${key} — cached, skip`);
        continue;
      }
      try {
        const mainRes = await fetchJson(`${APP}/api/country/${iso3}?flow=${flow}`);
        if (mainRes.notFound) {
          console.log(`[${done}/${total}] ${key} — no OEC data, skip`);
          continue;
        }
        await fs.writeFile(countryFile(key), JSON.stringify(mainRes.data));

        const partnersRes = await fetchJson(`${APP}/api/country/${iso3}/partners?flow=${flow}`);
        if (partnersRes.data) partners[key] = partnersRes.data;

        const topHs = (mainRes.data.topHs ?? []).map((h) => h.hsCode).filter(Boolean).slice(0, TOP_PRODUCTS);
        if (topHs.length) {
          const batch = await fetchJson(productBatchUrl(iso3, flow, topHs));
          if (batch.data) product[key] = buildProductPartners(batch.data.data ?? [], iso3, flow, names);
        }

        await save();
        console.log(`[${done}/${total}] ${key} — ok (${topHs.length} products)`);
      } catch (e) {
        console.error(`[${done}/${total}] ${key} — FAILED: ${e.message}`);
      }
      await sleep(DELAY_MS);
    }
  }
  await save();
  const countryFiles = (await fs.readdir(COUNTRY_DIR)).filter((f) => f.endsWith(".json")).length;
  console.log(`Done. countries=${countryFiles} partners=${Object.keys(partners).length} product=${Object.keys(product).length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
