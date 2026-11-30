import {
  getDeepCountry,
  getValueAtYear,
  listDeepCountries,
  type MetricId,
} from "@/lib/deep";

export type LivingRadarAxisId =
  | "gdpPerCapitaPppUsd"
  | "priceLevel"
  | "lifeExpectancy"
  | "unemploymentPct"
  | "tradePctGdp";

export const LIVING_RADAR_AXES: {
  id: LivingRadarAxisId;
  metricId: MetricId;
  invert?: boolean;
}[] = [
  { id: "gdpPerCapitaPppUsd", metricId: "gdpPerCapitaPppUsd" },
  { id: "priceLevel", metricId: "priceLevel", invert: true },
  { id: "lifeExpectancy", metricId: "lifeExpectancy" },
  { id: "unemploymentPct", metricId: "unemploymentPct", invert: true },
  { id: "tradePctGdp", metricId: "tradePctGdp" },
];

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

function latestYearForMetric(metricId: MetricId): number | null {
  const years: number[] = [];
  for (const c of listDeepCountries()) {
    const s = c.series?.[metricId];
    if (s?.length) {
      const actual = s.filter((p) => !p.isForecast);
      const last = actual[actual.length - 1];
      if (last) years.push(last.year);
    }
  }
  if (!years.length) return null;
  return Math.max(...years);
}

function collectValues(metricId: MetricId, year: number): number[] {
  const out: number[] = [];
  for (const c of listDeepCountries()) {
    const v = getValueAtYear(c.iso3, metricId, year);
    if (v != null && Number.isFinite(v)) out.push(v);
  }
  return out;
}

export type RadarScale = {
  min: number;
  max: number;
  year: number;
};

export type RadarProfile = {
  axes: LivingRadarAxisId[];
  values: number[];
  raw: Partial<Record<LivingRadarAxisId, number>>;
  year: number;
};

function normalize(
  value: number,
  min: number,
  max: number,
  invert?: boolean,
): number {
  if (max <= min) return 0.5;
  let t = (value - min) / (max - min);
  t = Math.min(1, Math.max(0, t));
  if (invert) t = 1 - t;
  return t;
}

function buildScales(year: number): Map<LivingRadarAxisId, RadarScale> {
  const m = new Map<LivingRadarAxisId, RadarScale>();
  for (const axis of LIVING_RADAR_AXES) {
    const vals = collectValues(axis.metricId, year);
    if (!vals.length) continue;
    m.set(axis.id, {
      min: Math.min(...vals),
      max: Math.max(...vals),
      year,
    });
  }
  return m;
}

export function getWorldMedianProfile(): RadarProfile {
  const year =
    latestYearForMetric("gdpPerCapitaPppUsd") ??
    latestYearForMetric("lifeExpectancy") ??
    2022;
  const scales = buildScales(year);
  const raw: Partial<Record<LivingRadarAxisId, number>> = {};
  const values: number[] = [];
  const axes: LivingRadarAxisId[] = [];

  for (const axis of LIVING_RADAR_AXES) {
    const vals = collectValues(axis.metricId, year);
    if (!vals.length) continue;
    const med = median(vals);
    raw[axis.id] = med;
    const scale = scales.get(axis.id);
    if (!scale) continue;
    axes.push(axis.id);
    values.push(normalize(med, scale.min, scale.max, axis.invert));
  }

  return { axes, values, raw, year };
}

export function getCountryRadarProfile(iso3: string): RadarProfile | null {
  const country = getDeepCountry(iso3);
  if (!country) return null;
  const world = getWorldMedianProfile();
  const scales = buildScales(world.year);
  const raw: Partial<Record<LivingRadarAxisId, number>> = {};
  const values: number[] = [];
  const axes: LivingRadarAxisId[] = [];

  for (const axis of LIVING_RADAR_AXES) {
    let v =
      getValueAtYear(iso3, axis.metricId, world.year) ??
      country.series[axis.metricId]?.filter((p) => !p.isForecast).slice(-1)[0]
        ?.value ??
      null;
    if (v == null) continue;
    raw[axis.id] = v;
    const scale = scales.get(axis.id);
    if (!scale) continue;
    axes.push(axis.id);
    values.push(normalize(v, scale.min, scale.max, axis.invert));
  }

  if (!values.length) return null;

  const alignedValues: number[] = [];
  const alignedRaw: Partial<Record<LivingRadarAxisId, number>> = {};
  for (const axisId of world.axes) {
    const idx = axes.indexOf(axisId);
    if (idx >= 0) {
      alignedValues.push(values[idx]);
      if (raw[axisId] != null) alignedRaw[axisId] = raw[axisId];
    } else {
      alignedValues.push(0);
    }
  }

  return {
    axes: [...world.axes],
    values: alignedValues,
    raw: alignedRaw,
    year: world.year,
  };
}