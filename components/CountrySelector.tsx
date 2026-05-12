"use client";

import { useMemo, useState } from "react";
import countriesData from "@/data/countries-iso.json";
import { fixtureCountryCodes } from "@/data/fixtures";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/Card";
import { cn } from "@/lib/utils/cn";
import { WorldMap } from "@/components/WorldMap";

interface Country {
  iso3: string;
  iso2?: string;
  name: string;
  region?: string;
}

interface Props {
  selectedIso3: string;
  onSelect: (iso3: string) => void;
}

export function CountrySelector({ selectedIso3, onSelect }: Props) {
  const countries = countriesData as Country[];
  const [query, setQuery] = useState("");

  const fixtureSet = useMemo(() => new Set(fixtureCountryCodes()), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.iso3.toLowerCase().includes(q) ||
        c.iso2?.toLowerCase().includes(q),
    );
  }, [countries, query]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Select a country</CardTitle>
      </CardHeader>
      <CardBody className="space-y-4">
        <div>
          <label htmlFor="country-search" className="sr-only">
            Search countries
          </label>
          <input
            id="country-search"
            type="search"
            placeholder="Search countries…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-[#00aeef] focus:outline-none focus:ring-1 focus:ring-[#00aeef]"
          />
        </div>

        <div>
          <label htmlFor="country-select" className="mb-1 block text-xs font-medium uppercase tracking-wider text-slate-500">
            Or pick from list
          </label>
          <select
            id="country-select"
            value={selectedIso3}
            onChange={(e) => onSelect(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#00aeef] focus:outline-none focus:ring-1 focus:ring-[#00aeef]"
          >
            {filtered.map((c) => (
              <option key={c.iso3} value={c.iso3}>
                {c.name}
                {fixtureSet.has(c.iso3) ? "  ●" : ""}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-slate-500">
            All countries show live 2024 OEC totals. ● marks the three with illustrative sector
            breakdowns (Germany, Brazil, Vietnam) until the Phase 3 mapping pipeline ships.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-2">
          <WorldMap
            selectedIso3={selectedIso3}
            highlightIso3={fixtureCountryCodes()}
            onSelect={onSelect}
          />
        </div>

        {query && (
          <ul
            className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white text-sm"
            role="listbox"
          >
            {filtered.slice(0, 12).map((c) => (
              <li key={c.iso3}>
                <button
                  type="button"
                  onClick={() => onSelect(c.iso3)}
                  className={cn(
                    "flex w-full items-center justify-between px-3 py-2 hover:bg-slate-50",
                    selectedIso3 === c.iso3 && "bg-[#00aeef]/10",
                  )}
                >
                  <span>{c.name}</span>
                  <span className="text-xs uppercase text-slate-500">
                    {fixtureSet.has(c.iso3) ? "sample" : c.region}
                  </span>
                </button>
              </li>
            ))}
            {filtered.length === 0 && (
              <li className="px-3 py-2 text-slate-500">No matches</li>
            )}
          </ul>
        )}
      </CardBody>
    </Card>
  );
}
