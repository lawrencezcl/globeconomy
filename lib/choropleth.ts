import { getCountryEconomy } from "@/lib/economy";
import {
  CHOROPLETH_METRIC_IDS,
  choroplethValueForMetric,
  availableYears,
  type MetricId,
} from "@/lib/deep";
import type { CountryEconomy } from "@/lib/mock-economy";

/** Choropleth metrics — same ids as deep MAP_METRICS. */
export type ChoroplethMetric = MetricId;

export const CHOROPLETH_METRICS: ChoroplethMetric[] = CHOROPLETH_METRIC_IDS;
export const MAP_METRICS = CHOROPLETH_METRIC_IDS;

const LEGACY_METRIC_MAP: Record<
  "gdpPerCapita" | "priceLevel" | "gdp" | "cpi",
  MetricId
> = {
  gdpPerCapita: "gdpPerCapitaUsd",
  priceLevel: "priceLevel",
  gdp: "gdpUsd",
  cpi: "cpiInflationPct",
};

/** Panel / compare tray fallback from economy snapshot. */
export function metricValue(
  economy: CountryEconomy,
  metric: ChoroplethMetric,
): number {
  switch (metric) {
    case "gdpPerCapitaUsd":
      return economy.gdpPerCapitaUsd;
    case "priceLevel":
      return economy.priceLevelIndex;
    case "gdpUsd":
      return economy.gdpUsdBn;
    case "cpiInflationPct":
      return economy.cpiInflationPct;
    default:
      return economy.gdpPerCapitaUsd;
  }
}

function displayValue(
  isoA3: string,
  metric: ChoroplethMetric,
  year?: number,
): number | null {
  let v = choroplethValueForMetric(isoA3, metric, year);
  if (v == null) {
    const eco = getCountryEconomy(isoA3);
    if (metric === "gdpUsd") return eco.gdpUsdBn;
    if (metric === "gdpPerCapitaUsd") return eco.gdpPerCapitaUsd;
    if (metric === "priceLevel") return eco.priceLevelIndex;
    if (metric === "cpiInflationPct") return eco.cpiInflationPct;
    return null;
  }
  if (metric === "gdpUsd") return v / 1e9;
  return v;
}

const DOMAIN: Partial<Record<MetricId, [number, number]>> = {
  gdpPerCapitaUsd: [1500, 90000],
  gdpPerCapitaPppUsd: [2000, 120000],
  priceLevel: [35, 150],
  gdpUsd: [20, 28000],
  gdpGrowthPct: [-5, 12],
  cpiInflationPct: [-1, 12],
  unemploymentPct: [2, 25],
  laborForceParticipationPct: [40, 80],
  tradePctGdp: [15, 200],
  currentAccountPctGdp: [-12, 12],
  gniPerCapitaUsd: [1500, 90000],
  lifeExpectancy: [55, 85],
};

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
  pulseHighlightIso?: string | null,
): string {
  if (isoA3 === selectedIsoA3) {
    return "rgba(255, 255, 255, 0.65)";
  }
  if (pulseHighlightIso && isoA3 === pulseHighlightIso) {
    return "rgba(125, 211, 252, 0.62)";
  }
  if (compareIsos.includes(isoA3)) {
    return "rgba(52, 211, 153, 0.55)";
  }

  const value = displayValue(isoA3, metric, year);
  if (value == null) return "rgba(30, 41, 59, 0.45)";

  const [lo, hi] = DOMAIN[metric] ?? [value * 0.5, value * 1.5];
  const t = (value - lo) / (hi - lo || 1);
  return lerpColor(t);
}

export function legendStops(metric: ChoroplethMetric, year?: number): {
  labelLow: string;
  labelHigh: string;
  colors: string[];
} {
  void year;
  const [lo, hi] = DOMAIN[metric] ?? [0, 100];
  const format = (n: number) => formatLegend(metric, n);

  return {
    labelLow: format(lo),
    labelHigh: format(hi),
    colors: [0, 0.25, 0.5, 0.75, 1].map((t) => lerpColor(t)),
  };
}

export function formatMetricValue(
  metric: ChoroplethMetric,
  value: number,
  locale: string,
): string {
  const loc = locale.startsWith("zh") ? "zh-CN" : "en-US";
  if (metric === "gdpPerCapitaUsd" || metric === "gdpPerCapitaPppUsd" || metric === "gniPerCapitaUsd") {
    return new Intl.NumberFormat(loc, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(value);
  }
  if (metric === "gdpUsd") {
    // Always raw USD (WDI / pulse deltas). Never treat small values as "bn".
    return new Intl.NumberFormat(loc, {
      style: "currency",
      currency: "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(value);
  }
  if (
    metric === "cpiInflationPct" ||
    metric === "gdpGrowthPct" ||
    metric === "unemploymentPct" ||
    metric === "laborForceParticipationPct" ||
    metric === "tradePctGdp" ||
    metric === "currentAccountPctGdp"
  ) {
    return `${new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(value)}%`;
  }
  if (metric === "lifeExpectancy") {
    return `${new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(value)} yrs`;
  }
  return new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(value);
}

function formatLegend(metric: ChoroplethMetric, n: number): string {
  if (metric === "gdpPerCapitaUsd" || metric === "gdpPerCapitaPppUsd" || metric === "gniPerCapitaUsd") {
    return `$${(n / 1000).toFixed(0)}k`;
  }
  if (metric === "gdpUsd") {
    return n >= 1000 ? `${(n / 1000).toFixed(0)}k bn` : String(Math.round(n));
  }
  if (metric.includes("Pct") || metric === "lifeExpectancy") {
    return metric === "lifeExpectancy" ? `${Math.round(n)}y` : `${n.toFixed(0)}%`;
  }
  return String(Math.round(n));
}

export function defaultMapYear(metric: ChoroplethMetric): number {
  const years = availableYears(metric);
  return years[years.length - 1] ?? 2024;
}

export { LEGACY_METRIC_MAP };