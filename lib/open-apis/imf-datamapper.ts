import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * IMF DataMapper JSON API (keyless) — WEO indicators.
 * Docs: https://www.imf.org/external/datamapper/api/help
 * Note: country/period path filters are ignored server-side; we cache full payloads.
 */

export type ImfIndicatorId =
  | "NGDP_RPCH"
  | "PCPIPCH"
  | "LUR"
  | "BCA_NGDPD"
  | "GGXWDG_NGDP";

export type ImfPoint = {
  indicatorId: ImfIndicatorId;
  label: string;
  unit: string;
  year: number;
  value: number;
  isForecast: boolean;
};

const LABELS: Record<ImfIndicatorId, { label: string; unit: string }> = {
  NGDP_RPCH: {
    label: "Real GDP growth",
    unit: "Annual percent change",
  },
  PCPIPCH: {
    label: "Inflation rate, average CPI",
    unit: "Annual percent change",
  },
  LUR: { label: "Unemployment rate", unit: "Percent" },
  BCA_NGDPD: {
    label: "Current account balance",
    unit: "Percent of GDP",
  },
  GGXWDG_NGDP: {
    label: "General government gross debt",
    unit: "Percent of GDP",
  },
};

const DEFAULT_INDICATORS: ImfIndicatorId[] = [
  "NGDP_RPCH",
  "PCPIPCH",
  "LUR",
];

type CacheEntry = {
  byIso3: Map<string, Record<string, number>>;
  expiresAt: number;
};

const cache = new Map<ImfIndicatorId, CacheEntry>();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CURRENT_YEAR = new Date().getUTCFullYear();

async function loadIndicator(
  id: ImfIndicatorId,
): Promise<Map<string, Record<string, number>>> {
  const hit = cache.get(id);
  if (hit && hit.expiresAt > Date.now()) return hit.byIso3;

  const url = `https://www.imf.org/external/datamapper/api/v1/${id}`;
  // IMF edge returns 403 to default undici User-Agent; send an identifying UA.
  const res = await fetchWithTimeout(url, {
    timeoutMs: 6_500,
    headers: {
      Accept: "application/json",
      "User-Agent":
        "GlobeConomy/0.1 (open-data research; +https://globeconomy.world)",
    },
  });
  if (!res.ok) throw new Error(`imf ${id} ${res.status}`);
  const body = (await res.json()) as {
    values?: Record<string, Record<string, Record<string, number>>>;
  };
  const raw = body.values?.[id] ?? {};
  const byIso3 = new Map<string, Record<string, number>>();
  for (const [iso3, years] of Object.entries(raw)) {
    byIso3.set(iso3.toUpperCase(), years);
  }
  cache.set(id, { byIso3, expiresAt: Date.now() + CACHE_TTL_MS });
  return byIso3;
}

function pickRecentYears(
  years: Record<string, number> | undefined,
  count: number,
): { year: number; value: number }[] {
  if (!years) return [];
  // Prefer a window around the current calendar year (history + near forecasts),
  // not the far end of the WEO horizon (often +5–6y).
  const lo = CURRENT_YEAR - 2;
  const hi = CURRENT_YEAR + 2;
  const inWindow = Object.entries(years)
    .map(([y, v]) => ({ year: Number.parseInt(y, 10), value: v }))
    .filter(
      (p) =>
        Number.isFinite(p.year) &&
        typeof p.value === "number" &&
        p.year >= lo &&
        p.year <= hi,
    )
    .sort((a, b) => a.year - b.year);
  if (inWindow.length) return inWindow.slice(-count);
  return Object.entries(years)
    .map(([y, v]) => ({ year: Number.parseInt(y, 10), value: v }))
    .filter((p) => Number.isFinite(p.year) && typeof p.value === "number")
    .sort((a, b) => a.year - b.year)
    .slice(-count);
}

export async function fetchImfWeoForIso3(
  iso3: string,
  indicators: ImfIndicatorId[] = DEFAULT_INDICATORS,
): Promise<{ points: ImfPoint[]; source: string; stale: boolean }> {
  const code = iso3.toUpperCase();
  const points: ImfPoint[] = [];

  await Promise.all(
    indicators.map(async (id) => {
      try {
        const map = await loadIndicator(id);
        const series = pickRecentYears(map.get(code), 4);
        const meta = LABELS[id];
        for (const p of series) {
          points.push({
            indicatorId: id,
            label: meta.label,
            unit: meta.unit,
            year: p.year,
            value: p.value,
            isForecast: p.year >= CURRENT_YEAR,
          });
        }
      } catch {
        /* skip indicator */
      }
    }),
  );

  return {
    points,
    source: "IMF DataMapper · World Economic Outlook",
    stale: points.length === 0,
  };
}

export type ImfCapitalPoint = {
  iso3: string;
  capital: string;
  lat: number;
  lng: number;
  year: number;
  value: number;
  isForecast: boolean;
};

export async function fetchImfCapitalPoints(
  indicatorId: ImfIndicatorId,
  capitals: { iso3: string; capital: string; lat: number; lon: number }[],
): Promise<ImfCapitalPoint[]> {
  try {
    const map = await loadIndicator(indicatorId);
    const out: ImfCapitalPoint[] = [];
    for (const c of capitals) {
      const series = pickRecentYears(map.get(c.iso3.toUpperCase()), 1);
      const pt = series[series.length - 1];
      if (!pt || !Number.isFinite(pt.value)) continue;
      out.push({
        iso3: c.iso3,
        capital: c.capital,
        lat: c.lat,
        lng: c.lon,
        year: pt.year,
        value: Math.round(pt.value * 100) / 100,
        isForecast: pt.year >= CURRENT_YEAR,
      });
    }
    return out;
  } catch {
    return [];
  }
}
