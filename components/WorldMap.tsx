"use client";

import { useMemo } from "react";
import { ComposableMap, Geographies, Geography } from "react-simple-maps";
import countriesData from "@/data/countries-iso.json";

interface Country {
  iso3: string;
  iso2?: string;
  name: string;
  region?: string;
}

interface Props {
  selectedIso3: string;
  highlightIso3: string[];
  onSelect: (iso3: string) => void;
}

// World-borders TopoJSON, bundled under /public so the app needs no outbound
// CDN access at runtime. Source: world-atlas@2/countries-110m.json (jsDelivr).
// To refresh: curl -o public/countries-110m.json https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json
const TOPO_URL = "/countries-110m.json";

/**
 * Build a name -> iso3 lookup from our country list. Some TopoJSON country names
 * differ from common usage; the alias map below covers the cases we hit in practice.
 */
const NAME_ALIASES: Record<string, string> = {
  "United States of America": "usa",
  "Russian Federation": "rus",
  "Korea, Republic of": "kor",
  "Republic of Korea": "kor",
  "Iran, Islamic Republic of": "irn",
  "Viet Nam": "vnm",
  "Czechia": "cze",
  "Türkiye": "tur",
  "Turkey": "tur",
  "Taiwan, Province of China": "twn",
  "Hong Kong S.A.R.": "hkg",
};

function buildNameIndex(countries: Country[]): Record<string, string> {
  const idx: Record<string, string> = { ...NAME_ALIASES };
  for (const c of countries) idx[c.name] = c.iso3;
  return idx;
}

export function WorldMap({ selectedIso3, highlightIso3, onSelect }: Props) {
  const countries = countriesData as Country[];
  const nameToIso3 = useMemo(() => buildNameIndex(countries), [countries]);
  const highlightSet = useMemo(() => new Set(highlightIso3), [highlightIso3]);

  return (
    <div className="aspect-[2/1] w-full">
      <ComposableMap
        projectionConfig={{ scale: 130 }}
        width={800}
        height={400}
        style={{ width: "100%", height: "100%" }}
      >
        <Geographies geography={TOPO_URL}>
          {({ geographies }) =>
            geographies.map((geo) => {
              const name: string = geo.properties.name ?? geo.properties.NAME ?? "";
              const iso3 = nameToIso3[name];
              const isSelected = iso3 === selectedIso3;
              const isHighlighted = iso3 ? highlightSet.has(iso3) : false;

              // Map fills follow the brand token: selected uses it directly, highlight/hover
              // are auto-derived tints via color-mix so they track any brand-colour change.
              const fill = isSelected
                ? "var(--moore-primary)"
                : isHighlighted
                  ? "color-mix(in srgb, var(--moore-primary) 20%, white)"
                  : "#e2e8f0";
              const stroke = isSelected ? "var(--moore-primary-hover)" : "#cbd5e1";

              return (
                <Geography
                  key={geo.rsmKey}
                  geography={geo}
                  onClick={() => iso3 && onSelect(iso3)}
                  style={{
                    default: { fill, stroke, outline: "none", strokeWidth: 0.5, cursor: iso3 ? "pointer" : "default" },
                    hover: {
                      fill: iso3 ? "color-mix(in srgb, var(--moore-primary) 55%, white)" : "#e2e8f0",
                      stroke,
                      outline: "none",
                      strokeWidth: 0.5,
                    },
                    pressed: { fill: "var(--moore-primary)", stroke, outline: "none", strokeWidth: 0.5 },
                  }}
                >
                  <title>{name}</title>
                </Geography>
              );
            })
          }
        </Geographies>
      </ComposableMap>
    </div>
  );
}
