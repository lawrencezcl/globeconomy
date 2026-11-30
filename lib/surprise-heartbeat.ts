import { choroplethValueForMetric, getDeepCountry, listDeepCountries } from "@/lib/deep";

export type HeartbeatSample = {
  iso: string;
  growthPct: number | null;
  magnitude: number;
};

let cachedYear: number | undefined;
let cachedSamples: HeartbeatSample[] = [];

export function collectGrowthSamples(year?: number): HeartbeatSample[] {
  if (year === cachedYear && cachedSamples.length) return cachedSamples;
  cachedYear = year;
  cachedSamples = listDeepCountries().map((c) => {
    const growthPct = choroplethValueForMetric(c.iso3, "gdpGrowthPct", year);
    const gdp = choroplethValueForMetric(c.iso3, "gdpUsd", year);
    const prevGdp =
      growthPct != null && gdp != null && Number.isFinite(growthPct)
        ? gdp / (1 + growthPct / 100)
        : null;
    const magnitude =
      growthPct != null && gdp != null && prevGdp != null
        ? Math.abs(gdp - prevGdp)
        : growthPct != null
          ? Math.abs(growthPct)
          : 0;
    return { iso: c.iso3, growthPct, magnitude };
  });
  return cachedSamples;
}

function median(values: number[]): number {
  if (!values.length) return 2.5;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Map global median GDP growth (%) to a soft pulse tempo (~48–88 bpm). */
export function heartbeatBpm(year?: number): number {
  const growths = collectGrowthSamples(year)
    .map((s) => s.growthPct)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const med = median(growths);
  const clamped = Math.min(8, Math.max(-2, med));
  return 48 + ((clamped + 2) / 10) * 40;
}

export function growthWeight(iso: string, year?: number): number {
  const s = collectGrowthSamples(year).find((x) => x.iso === iso);
  if (!s) return 0.35;
  if (s.growthPct != null && Number.isFinite(s.growthPct)) {
    return Math.min(1, Math.max(0.15, (Math.abs(s.growthPct) + 0.5) / 12));
  }
  return Math.min(1, Math.max(0.15, s.magnitude / 5e11));
}

/** Pulse factor 0.55–1 for opacity / altitude; static when reduced motion. */
export function pulseFactor(
  iso: string,
  phase: number,
  year: number | undefined,
  reducedMotion: boolean,
): number {
  const weight = growthWeight(iso, year);
  if (reducedMotion) {
    return 0.55 + weight * 0.45;
  }
  const wave = 0.5 + 0.5 * Math.sin(phase + weight * Math.PI * 2);
  return 0.55 + weight * 0.45 * wave;
}

export function heartbeatEmissiveBoost(iso: string, year?: number): number {
  const c = getDeepCountry(iso);
  const g = c?.gdpGrowthPct ?? choroplethValueForMetric(iso, "gdpGrowthPct", year);
  if (g == null) return 0;
  return Math.min(1, Math.max(0, (g + 3) / 15));
}