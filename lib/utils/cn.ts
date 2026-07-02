import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Compact currency formatter for executive headlines.
 *
 *   $1,700,000,000,000  ->  "$1.70T"
 *   $720,000,000,000    ->  "$720.0B"
 *   $50,000,000         ->  "$50M"
 *
 * NOTE: this hides up to ~$5B of variation at trillion-scale and ~$50M at
 * billion-scale. Use {@link formatUsdExact} when an analyst needs to verify a
 * figure digit-for-digit, and prefer pairing the compact display with a
 * `title={formatUsdExact(value)}` attribute so hover always reveals the precise
 * number without changing the visual density.
 */
export function formatUsd(value: number, exact = false): string {
  if (!Number.isFinite(value)) return "—";
  if (exact) return formatUsdExact(value);
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(0)}M`;
  if (value >= 1e3) return `$${(value / 1e3).toFixed(0)}K`;
  return `$${value.toFixed(0)}`;
}

/**
 * Exact thousands-separated dollar value. No precision loss.
 *
 *   $1,700,000,000,000  ->  "$1,700,000,000,000"
 */
export function formatUsdExact(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

export function formatPercent(share: number, digits = 1): string {
  if (!Number.isFinite(share)) return "—";
  return `${(share * 100).toFixed(digits)}%`;
}

/** Trade-flow label helpers so the UI reads correctly for exports vs imports. */
export type Flow = "exports" | "imports";

/** Lowercase noun: "exports" | "imports". */
export function flowNoun(flow: Flow): string {
  return flow === "imports" ? "imports" : "exports";
}

/** Title-case noun: "Exports" | "Imports". */
export function flowLabel(flow: Flow): string {
  return flow === "imports" ? "Imports" : "Exports";
}

/**
 * How the partner countries relate to the selected country for a given flow:
 *   exports -> the country's export "destinations"
 *   imports -> the country's import "origins"
 */
export function partnerRoleLabel(flow: Flow, plural = true): string {
  if (flow === "imports") return plural ? "origins" : "origin";
  return plural ? "destinations" : "destination";
}
