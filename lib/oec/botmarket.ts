import type { TradeFlow, TradingPartner } from "@/types/domain";

/**
 * BotMarket client (botmarket.oec.world) — OEC's free, token-authenticated, bot-friendly API.
 * Unlike the raw OEC tesseract API, BotMarket IS reachable from cloud/serverless IPs (verified
 * from Vercel), so it's used at runtime for the on-demand product-destinations drawer: when a
 * product isn't in the prebaked top-N snapshot, we fetch its partner breakdown live from here.
 *
 * Dataset: baci-hs17 (bilateral HS6 trade, HS 2017 classification). Query filters: year,
 * exporter_id, importer_id, hs_code. 1,000 rows/request. A single product for one country is
 * ≤ ~200 partner rows, so this is a cheap 1-request lookup. Requires the BOT_MARKET token.
 *
 * Note: baci-hs17 uses HS 2017 codes, so the ~3% of products renumbered in the 2022 revision
 * (phones, vaccines, etc.) won't resolve here and the caller falls back to "not available".
 */
const QUERY_URL = "https://botmarket.oec.world/api/datasets/baci-hs17/query";
const YEAR = 2024;

export interface ProductPartnersResult {
  totalUsd: number;
  partnerCount: number;
  partners: TradingPartner[];
}

export async function fetchProductPartnersFromBotMarket(opts: {
  iso3: string;
  flow: TradeFlow;
  hs6: string;
  token: string;
  countryName: (iso3: string) => string | undefined;
  topN?: number;
}): Promise<ProductPartnersResult | null> {
  const { iso3, flow, hs6, token, countryName, topN = 5 } = opts;
  const selfField = flow === "exports" ? "exporter_id" : "importer_id";
  const partnerField = flow === "exports" ? "importer_id" : "exporter_id";
  const partnerNameField = flow === "exports" ? "importer_name" : "exporter_name";

  const byPartner = new Map<string, { name?: string; value: number }>();
  let offset = 0;
  let total = Infinity;
  let cols: string[] = [];

  while (offset < total) {
    const url =
      `${QUERY_URL}?year=${YEAR}` +
      `&${selfField}=${encodeURIComponent(iso3.toLowerCase())}` +
      `&hs_code=${encodeURIComponent(hs6)}&limit=1000&offset=${offset}`;
    const res = await fetch(url, {
      headers: { accept: "application/json", authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (!cols.length) cols = json.columns ?? [];
    total = json.total ?? 0;
    if (total === 0) return { totalUsd: 0, partnerCount: 0, partners: [] };

    const iP = cols.indexOf(partnerField);
    const iN = cols.indexOf(partnerNameField);
    const iV = cols.indexOf("value");
    for (const row of json.rows ?? []) {
      const pid = String(row[iP] ?? "").toLowerCase();
      if (!pid) continue;
      const cur = byPartner.get(pid) ?? { name: row[iN], value: 0 };
      cur.value += Number(row[iV]) || 0;
      if (!cur.name && row[iN]) cur.name = row[iN];
      byPartner.set(pid, cur);
    }
    if (!json.rows || json.rows.length === 0) break;
    offset += 1000;
  }

  const totalUsd = [...byPartner.values()].reduce((s, p) => s + p.value, 0);
  const partners: TradingPartner[] = [...byPartner.entries()]
    .map(([code, p]) => ({
      iso3: code,
      name: countryName(code) ?? p.name ?? code.toUpperCase(),
      valueUsd: p.value,
      share: totalUsd > 0 ? p.value / totalUsd : 0,
    }))
    .sort((a, b) => b.valueUsd - a.valueUsd)
    .slice(0, topN);

  return { totalUsd, partnerCount: byPartner.size, partners };
}
