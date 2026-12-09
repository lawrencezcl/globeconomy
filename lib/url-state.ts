/**
 * Bi-directional URL search param serialization for shareable financial views (H-1).
 * Schema: ?m=cpiInflationPct&y=2024&focus=DEU&lens=gdpBn&hex=1&layer=quakes,eonet&compare=USA,JPN
 * Also parses legacy ?metric=...&year=... parameters seamlessly.
 */

import type { ChoroplethMetric } from "@/lib/choropleth";
import type { CivLensId } from "@/lib/civ/types";
import type { LiveLayerKey } from "@/lib/cinema/types";

export type GlobeUrlState = {
  metric?: ChoroplethMetric;
  year?: number;
  focus?: string | null;
  city?: string | null;
  lens?: CivLensId;
  hex?: boolean;
  layers?: LiveLayerKey[];
  compare?: string[];
};

const VALID_LENSES = new Set<string>([
  "gdpBn", "sciCited", "powerMw", "pop", "wonders", "cleanPct", "topFuel",
  "logistics", "district", "terrain", "elevM", "gdpPc", "priceLevel", "hazards",
]);

const VALID_LAYERS = new Set<string>([
  "quakes", "weather", "iss", "commodities", "feargreed", "capitals", "tradearcs",
  "imfgrowth", "imfca", "imfcpi", "air", "eonet", "maritime", "aurora", "daynight",
  "bloom", "cinema",
]);

export function parseGlobeUrlState(
  search: string,
  validMetrics: readonly string[],
): GlobeUrlState {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const out: GlobeUrlState = {};

  const rawMetric = params.get("m") ?? params.get("metric");
  if (rawMetric && validMetrics.includes(rawMetric)) {
    out.metric = rawMetric as ChoroplethMetric;
  }

  const rawYear = params.get("y") ?? params.get("year");
  if (rawYear) {
    const n = Number(rawYear);
    if (Number.isInteger(n) && n >= 1960 && n <= 2035) {
      out.year = n;
    }
  }

  const rawFocus = params.get("focus");
  if (rawFocus && /^[A-Za-z]{3}$/.test(rawFocus.trim())) {
    out.focus = rawFocus.trim().toUpperCase();
  }

  const rawCity = params.get("city");
  if (rawCity && rawCity.trim().length > 0 && rawCity.trim().length <= 32) {
    out.city = rawCity.trim();
  }

  const rawLens = params.get("lens");
  if (rawLens && VALID_LENSES.has(rawLens)) {
    out.lens = rawLens as CivLensId;
  }

  const rawHex = params.get("hex");
  if (rawHex === "0" || rawHex === "false") out.hex = false;
  else if (rawHex === "1" || rawHex === "true") out.hex = true;

  const rawLayer = params.get("layer");
  if (rawLayer != null) {
    out.layers = rawLayer
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter((s) => VALID_LAYERS.has(s)) as LiveLayerKey[];
  }

  const rawCompare = params.get("compare");
  if (rawCompare) {
    out.compare = rawCompare
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[A-Z]{3}$/.test(s));
  }

  return out;
}

export function serializeGlobeUrlState(state: GlobeUrlState): string {
  const params = new URLSearchParams();
  if (state.metric && state.metric !== "gdpPerCapitaUsd") {
    params.set("m", state.metric);
  }
  if (state.year != null) {
    params.set("y", String(state.year));
  }
  if (state.focus) {
    params.set("focus", state.focus.toUpperCase());
  }
  if (state.city) {
    params.set("city", state.city);
  }
  if (state.lens && state.lens !== "gdpBn") {
    params.set("lens", state.lens);
  }
  if (state.hex === false) {
    params.set("hex", "0");
  }
  if (state.layers && state.layers.length > 0) {
    params.set("layer", state.layers.join(","));
  }
  if (state.compare && state.compare.length > 0) {
    params.set("compare", state.compare.join(","));
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}
