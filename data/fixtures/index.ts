/**
 * Phase 1 fixture data.
 *
 * These are illustrative pre-aggregated results so the UI can be developed and demoed
 * without an OEC API key or real concordance file. They are NOT authoritative figures.
 * Phase 2 will replace these with real 2024 OEC data, and Phase 3 will derive the
 * sector rollups via the actual mapping pipeline.
 *
 * Each fixture's `provenance.source` is set to "fixture" so the methodology drawer
 * surfaces the mocked status to the user.
 */

import type { CountryTradeResult } from "@/types/domain";
import { germany2024 } from "./germany-2024";
import { brazil2024 } from "./brazil-2024";
import { vietnam2024 } from "./vietnam-2024";

const fixtures: Record<string, CountryTradeResult> = {
  deu: germany2024,
  bra: brazil2024,
  vnm: vietnam2024,
};

export function getFixture(iso3: string): CountryTradeResult | undefined {
  return fixtures[iso3.toLowerCase()];
}

export function fixtureCountryCodes(): string[] {
  return Object.keys(fixtures);
}
