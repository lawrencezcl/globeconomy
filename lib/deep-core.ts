import type {
  DeepCountry,
  DeepFile,
  IcpCategory,
  MetricId,
  RankingRow,
  SeriesPoint,
} from "@/lib/deep-types";

const DEFAULT_YEARS = Array.from({ length: 26 }, (_, i) => 2000 + i);

export function createDeepAccessors(getData: () => DeepFile) {
  function getDeepMeta() {
    return getData().meta;
  }

  function listDeepCountries(): DeepCountry[] {
    return Object.values(getData().countries).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }

  function getDeepCountry(isoA3: string): DeepCountry | null {
    const key = isoA3.toUpperCase();
    return getData().countries[key] ?? null;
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

  function getSeries(isoA3: string, metricId: MetricId): SeriesPoint[] {
    return seriesFor(isoA3, metricId);
  }

  function getValueAtYear(
    isoA3: string,
    metricId: MetricId,
    year: number,
  ): number | null {
    const hit = seriesFor(isoA3, metricId).find((p) => p.year === year);
    return hit?.value ?? null;
  }

  function availableYears(metricId: MetricId): number[] {
    const countries = Object.values(getData().countries);
    if (countries.length === 0) return DEFAULT_YEARS;
    const years = new Set<number>();
    for (const c of countries) {
      const s = c.series?.[metricId];
      if (s) for (const p of s) years.add(p.year);
      if (c.forecasts) {
        for (const f of c.forecasts) {
          if (f.metricId === metricId) years.add(f.year);
        }
      }
    }
    return years.size ? [...years].sort((a, b) => a - b) : DEFAULT_YEARS;
  }

  function resolveYear(metricId: MetricId, year?: number): number | null {
    if (year != null) return year;
    const years = availableYears(metricId);
    return years.length ? years[years.length - 1] : null;
  }

  function getWorldPercentile(
    isoA3: string,
    metricId: MetricId,
    year?: number,
  ): number | null {
    const y = resolveYear(metricId, year);
    if (y == null) return null;
    const data = getData();
    const values: { iso: string; value: number }[] = [];
    for (const iso of Object.keys(data.countries)) {
      const v = getValueAtYear(iso, metricId, y);
      if (v != null && Number.isFinite(v)) values.push({ iso, value: v });
    }
    if (!values.length) return null;
    const self = isoA3.toUpperCase();
    const mine = getValueAtYear(self, metricId, y);
    if (mine == null) return null;
    values.sort((a, b) => a.value - b.value);
    const rank = values.findIndex((x) => x.iso === self);
    if (rank < 0) return null;
    return Math.round((rank / (values.length - 1 || 1)) * 1000) / 10;
  }

  function getRanking(
    metricId: MetricId,
    year?: number,
    order: "desc" | "asc" = "desc",
    limit?: number,
  ): RankingRow[] {
    const y = resolveYear(metricId, year);
    if (y == null) return [];
    const rows: RankingRow[] = [];
    for (const c of Object.values(getData().countries)) {
      const v = getValueAtYear(c.iso3, metricId, y);
      if (v == null) continue;
      rows.push({ iso3: c.iso3, name: c.name, year: y, value: v });
    }
    rows.sort((a, b) => (order === "desc" ? b.value - a.value : a.value - b.value));
    return limit != null ? rows.slice(0, limit) : rows;
  }

  function getIcpCategories(isoA3: string): IcpCategory[] {
    return getDeepCountry(isoA3)?.icpCategories ?? [];
  }

  function choroplethValueForMetric(
    isoA3: string,
    metricId: MetricId,
    year?: number,
  ): number | null {
    const y = resolveYear(metricId, year);
    if (y == null) return null;
    return getValueAtYear(isoA3.toUpperCase(), metricId, y);
  }

  return {
    getDeepMeta,
    listDeepCountries,
    getDeepCountry,
    getSeries,
    getValueAtYear,
    availableYears,
    getWorldPercentile,
    getRanking,
    getIcpCategories,
    choroplethValueForMetric,
  };
}
