import partnersSnap from "@/data/snapshots/partners.json";
import productSnap from "@/data/snapshots/product.json";
import type { TradeFlow } from "@/types/domain";

/**
 * Prebaked 2024 data snapshots.
 *
 * OEC (api-v2.oec.world) sits behind Cloudflare, which 403-blocks Vercel's server IPs, so the
 * deployed app can't call OEC at runtime. Since 2024 data is static, we fetch it locally (where
 * OEC is reachable) with `scripts/build-snapshot.mjs`, commit the results here, and serve them.
 *
 * When `USE_SNAPSHOTS=true` (set on Vercel), the API routes return these committed snapshots and
 * never call OEC. Unset (local dev, or once an OEC Pro token is available) they call OEC live.
 * Snapshots are keyed `"<iso3>_<flow>"`; the product map is additionally keyed by HS6.
 *
 * Country responses (which carry the large product tree) live as one file per country/flow under
 * data/snapshots/country/ and are loaded on demand via dynamic import, so a request only parses
 * the ~300 KB it needs (webpack still bundles them for serverless — no runtime filesystem needed).
 * Partners and per-product data are small, so they stay as single static maps.
 *
 * Regenerate whenever OEC publishes new data: run the server locally and
 * `node scripts/build-snapshot.mjs` (see README).
 */
export const USE_SNAPSHOTS = process.env.USE_SNAPSHOTS === "true";

const partnersMap = partnersSnap as Record<string, unknown>;
const productMap = productSnap as Record<string, Record<string, unknown>>;

const key = (iso3: string, flow: TradeFlow) => `${iso3.toLowerCase()}_${flow}`;

export async function countrySnapshot(iso3: string, flow: TradeFlow): Promise<unknown | null> {
  try {
    const mod = await import(`../data/snapshots/country/${key(iso3, flow)}.json`);
    return mod.default ?? mod;
  } catch {
    return null;
  }
}

export function partnersSnapshot(iso3: string, flow: TradeFlow): unknown | null {
  return partnersMap[key(iso3, flow)] ?? null;
}

export function productPartnersSnapshot(iso3: string, flow: TradeFlow, hs6: string): unknown | null {
  return productMap[key(iso3, flow)]?.[hs6] ?? null;
}
