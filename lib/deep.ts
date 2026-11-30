/**
 * Deep MVP dataset API — time series, percentiles, rankings, ICP proxies.
 */

import deepData from "@/data/deep.json";

export type MetricId =
  | "gdpUsd"
  | "gdpGrowthPct"
  | "gdpPerCapitaUsd"
  | "gdpPerCapitaPppUsd"
  | "cpiInflationPct"
  | "population"
  | "unemploymentPct"
  | "laborForceParticipationPct"
  | "tradePctGdp"
  | "currentAccountPctGdp"
  | "gniPerCapitaUsd"
  | "lifeExpectancy"
  | "priceLevel";

export type IcpCategoryId =
  | "food"
  | "housing"
  | "transport"
  | "health"
  | "education";

export type SeriesPoint = {
  year: number;
  value: number;
  isForecast?: boolean;
};

export type IcpCategory = {
  id: IcpCategoryId;
  value: number;
  kind: string;
  year: number | null;
  note?: string;
};

export type DeepCountry = {
  iso3: string;
  name: string;
  year: number | null;
  gdpUsd: number | null;
  gdpYear: number | null;
  gdpGrowthPct: number | null;
  gdpGrowthYear: number | null;
  gdpPerCapitaUsd: number | null;
  gdpPerCapitaYear: number | null;
  gdpPerCapitaPppUsd: number | null;
  gdpPerCapitaPppYear: number | null;
  cpiInflationPct: number | null;
  cpiInflationYear: number | null;
  population: number | null;
  populationYear: number | null;
  unemploymentPct: number | null;
  unemploymentYear: number | null;
  laborForceParticipationPct: number | null;
  laborForceParticipationYear: number | null;
  tradePctGdp: number | null;
  tradeYear: number | null;
  currentAccountPctGdp: number | null;
  currentAccountYear: number | null;
  gniPerCapitaUsd: number | null;
  gniPerCapitaYear: number | null;
  lifeExpectancy: number | null;
  lifeExpectancyYear: number | null;
  priceLevel: number | null;
  priceLevelYear: number | null;
  priceLevelKind?: string;
  priceLevelSource?: string;
  series: Partial<Record<MetricId, SeriesPoint[]>>;
  icpCategories: IcpCategory[];
  forecasts: ForecastPoint[];
};

export type ForecastPoint = {
  metricId: MetricId;
  year: number;
  value: number;
  isForecast: true;
  note?: string;
};

type DeepFile = {
  meta: {
    fetchedAt: string;
    sources: string[];
    priceLevelNote: string;
    disclaimer: string;
    dateRange: string;
    countryCount: number;
  };
  countries: Record<string, DeepCountry>;
};

const data = deepData as DeepFile;

/** Map-capable metrics for choropleth / rankings (≥8). */
export const CHOROPLETH_METRIC_IDS: MetricId[] = [
  "gdpPerCapitaUsd",
  "gdpPerCapitaPppUsd",
  "gdpUsd",
  "gdpGrowthPct",
  "cpiInflationPct",
  "priceLevel",
  "unemploymentPct",
  "laborForceParticipationPct",
  "tradePctGdp",
  "currentAccountPctGdp",
  "gniPerCapitaUsd",
  "lifeExpectancy",
];

export function getDeepMeta() {
  return data.meta;
}

export function listDeepCountries(): DeepCountry[] {
  return Object.values(data.countries).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}

export function getDeepCountry(isoA3: string): DeepCountry | null {
  const key = isoA3.toUpperCase();
  return data.countries[key] ?? null;
}

function seriesFor(isoA3: string, metricId: MetricId): SeriesPoint[] {
  const country = getDeepCountry(isoA3);
  if (!country?.series) return [];
  const base = country.series[metricId] ?? [];
  const forecastExtra =
    country.forecasts
      ?.filter((f) => f.metricId === metricId)
      .map((f) => ({
        year: f.year,
        value: f.value,
        isForecast: true as const,
      })) ?? [];
  if (!forecastExtra.length) return base;
  const years = new Set(base.map((p) => p.year));
  return [
    ...base,
    ...forecastExtra.filter((p) => !years.has(p.year)),
  ].sort((a, b) => a.year - b.year);
}

export function getSeries(isoA3: string, metricId: MetricId): SeriesPoint[] {
  return seriesFor(isoA3, metricId);
}

export function getValueAtYear(
  isoA3: string,
  metricId: MetricId,
  year: number,
): number | null {
  const hit = seriesFor(isoA3, metricId).find((p) => p.year === year);
  return hit?.value ?? null;
}

export function availableYears(metricId: MetricId): number[] {
  const years = new Set<number>();
  for (const c of Object.values(data.countries)) {
    const s = c.series?.[metricId];
    if (s) for (const p of s) years.add(p.year);
    if (c.forecasts) {
      for (const f of c.forecasts) {
        if (f.metricId === metricId) years.add(f.year);
      }
    }
  }
  return [...years].sort((a, b) => a - b);
}

function resolveYear(metricId: MetricId, year?: number): number | null {
  if (year != null) return year;
  const years = availableYears(metricId);
  return years.length ? years[years.length - 1] : null;
}

function valueAtYearForCountry(
  iso: string,
  metricId: MetricId,
  year: number,
): number | null {
  return getValueAtYear(iso, metricId, year);
}

export function getWorldPercentile(
  isoA3: string,
  metricId: MetricId,
  year?: number,
): number | null {
  const y = resolveYear(metricId, year);
  if (y == null) return null;
  const values: { iso: string; value: number }[] = [];
  for (const iso of Object.keys(data.countries)) {
    const v = valueAtYearForCountry(iso, metricId, y);
    if (v != null && Number.isFinite(v)) values.push({ iso, value: v });
  }
  if (!values.length) return null;
  const self = isoA3.toUpperCase();
  const mine = valueAtYearForCountry(self, metricId, y);
  if (mine == null) return null;
  values.sort((a, b) => a.value - b.value);
  const rank = values.findIndex((x) => x.iso === self);
  if (rank < 0) return null;
  return Math.round((rank / (values.length - 1 || 1)) * 1000) / 10;
}

export type RankingRow = {
  iso3: string;
  name: string;
  year: number;
  value: number;
};

export function getRanking(
  metricId: MetricId,
  year?: number,
  order: "desc" | "asc" = "desc",
  limit?: number,
): RankingRow[] {
  const y = resolveYear(metricId, year);
  if (y == null) return [];
  const rows: RankingRow[] = [];
  for (const c of Object.values(data.countries)) {
    const v = valueAtYearForCountry(c.iso3, metricId, y);
    if (v == null) continue;
    rows.push({ iso3: c.iso3, name: c.name, year: y, value: v });
  }
  rows.sort((a, b) => (order === "desc" ? b.value - a.value : a.value - b.value));
  return limit != null ? rows.slice(0, limit) : rows;
}

export function getIcpCategories(isoA3: string): IcpCategory[] {
  return getDeepCountry(isoA3)?.icpCategories ?? [];
}

/** Choropleth helper: numeric value for map coloring at a given year (or latest). */
export function choroplethValueForMetric(
  isoA3: string,
  metricId: MetricId,
  year?: number,
): number | null {
  const y = resolveYear(metricId, year);
  if (y == null) return null;
  return valueAtYearForCountry(isoA3.toUpperCase(), metricId, y);
}