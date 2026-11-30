import { getCountryEconomy } from "@/lib/economy";
import {
  choroplethValueForMetric,
  type MetricId,
} from "@/lib/deep";
import type { CountryEconomy } from "@/lib/mock-economy";

/** Choropleth metrics available in the MVP. */
export type ChoroplethMetric =
  | "gdpPerCapita"
  | "priceLevel"
  | "gdp"
  | "cpi";

export const CHOROPLETH_METRICS: ChoroplethMetric[] = [
  "gdpPerCapita",
  "priceLevel",
  "gdp",
  "cpi",
];

const METRIC_MAP: Record<ChoroplethMetric, MetricId> = {
  gdpPerCapita: "gdpPerCapitaUsd",
  priceLevel: "priceLevel",
  gdp: "gdpUsd",
  cpi: "cpiInflationPct",
};

export function metricValue(
  economy: CountryEconomy,
  metric: ChoroplethMetric,
): number {
  switch (metric) {
    case "gdpPerCapita":
      return economy.gdpPerCapitaUsd;
    case "priceLevel":
      return economy.priceLevelIndex;
    case "gdp":
      return economy.gdpUsdBn;
    case "cpi":
      return economy.cpiInflationPct;
  }
}

function deepValue(
  isoA3: string,
  metric: ChoroplethMetric,
  year?: number,
): number | null {
  const metricId = METRIC_MAP[metric];
  let v = choroplethValueForMetric(isoA3, metricId, year);
  if (v == null) return null;
  if (metric === "gdp") {
    v = v / 1e9;
  }
  return v;
}

/** Approximate domain for coloring (deep-aware when year omitted uses latest). */
const DOMAIN: Record<ChoroplethMetric, [number, number]> = {
  gdpPerCapita: [1500, 90000],
  priceLevel: [35, 150],
  gdp: [20, 28000],
  cpi: [-1, 8],
};

/**
 * Map a value in [0,1] to an rgba string (cool → warm teal/amber scale).
 * Avoids purple-glow defaults; uses cyan → teal → amber.
 */
function lerpColor(t: number): string {
  const clamped = Math.min(1, Math.max(0, t));
  const stops: [number, number, number][] = [
    [12, 74, 110],
    [14, 165, 233],
    [251, 191, 36],
  ];
  const seg = clamped < 0.5 ? 0 : 1;
  const local = clamped < 0.5 ? clamped * 2 : (clamped - 0.5) * 2;
  const a = stops[seg];
  const b = stops[seg + 1];
  const r = Math.round(a[0] + (b[0] - a[0]) * local);
  const g = Math.round(a[1] + (b[1] - a[1]) * local);
  const bl = Math.round(a[2] + (b[2] - a[2]) * local);
  return `rgba(${r}, ${g}, ${bl}, 0.55)`;
}

export function colorForMetric(
  isoA3: string,
  metric: ChoroplethMetric,
  selectedIsoA3: string | null,
  compareIsos: string[] = [],
  year?: number,
): string {
  if (isoA3 === selectedIsoA3) {
    return "rgba(255, 255, 255, 0.65)";
  }
  if (compareIsos.includes(isoA3)) {
    return "rgba(52, 211, 153, 0.55)";
  }

  const fromDeep = deepValue(isoA3, metric, year);
  const value =
    fromDeep ??
    metricValue(getCountryEconomy(isoA3), metric);
  const [lo, hi] = DOMAIN[metric];
  const t = (value - lo) / (hi - lo);
  return lerpColor(t);
}

export function legendStops(metric: ChoroplethMetric): {
  labelLow: string;
  labelHigh: string;
  colors: string[];
} {
  const [lo, hi] = DOMAIN[metric];
  const format =
    metric === "gdpPerCapita"
      ? (n: number) => `$${(n / 1000).toFixed(0)}k`
      : metric === "gdp"
        ? (n: number) => `${n >= 1000 ? `${(n / 1000).toFixed(0)}k` : n}`
        : (n: number) => String(Math.round(n));

  return {
    labelLow: format(lo),
    labelHigh: format(hi),
    colors: [0, 0.25, 0.5, 0.75, 1].map((t) => lerpColor(t)),
  };
}