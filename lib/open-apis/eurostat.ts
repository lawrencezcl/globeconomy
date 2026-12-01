import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * Eurostat JSON-stat Dissemination API (keyless).
 * HICP monthly annual rate of change — EU / euro-area geos.
 */

export type EurostatHicpPoint = {
  geo: string;
  period: string;
  value: number;
};

const EU_ISO2 = new Set([
  "AT",
  "BE",
  "BG",
  "HR",
  "CY",
  "CZ",
  "DK",
  "EE",
  "FI",
  "FR",
  "DE",
  "GR",
  "EL",
  "HU",
  "IE",
  "IT",
  "LV",
  "LT",
  "LU",
  "MT",
  "NL",
  "PL",
  "PT",
  "RO",
  "SK",
  "SI",
  "ES",
  "SE",
]);

/** Map ISO2 → Eurostat geo (Greece uses EL). */
function toEurostatGeo(iso2: string): string | null {
  const g = iso2.toUpperCase();
  if (g === "GR") return "EL";
  if (EU_ISO2.has(g)) return g;
  return null;
}

export function isEurostatGeo(iso2: string): boolean {
  return toEurostatGeo(iso2) != null;
}

export async function fetchEurostatHicp(
  iso2: string,
): Promise<{
  points: EurostatHicpPoint[];
  source: string;
  stale: boolean;
} | null> {
  const geo = toEurostatGeo(iso2);
  if (!geo) return null;

  const url =
    "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hicp_manr" +
    `?format=JSON&lang=EN&geo=${encodeURIComponent(geo)}` +
    "&coicop=CP00&freq=M&lastTimePeriod=4";

  try {
    const res = await fetchWithTimeout(url, { timeoutMs: 15_000 });
    if (!res.ok) {
      return { points: [], source: "Eurostat HICP", stale: true };
    }
    const body = (await res.json()) as {
      value?: Record<string, number>;
      dimension?: {
        time?: { category?: { index?: Record<string, number> } };
        geo?: { category?: { index?: Record<string, number> } };
      };
      size?: number[];
      id?: string[];
    };

    const timeIndex = body.dimension?.time?.category?.index ?? {};
    const periods = Object.entries(timeIndex).sort((a, b) => a[1] - b[1]);
    const values = body.value ?? {};
    const id = body.id ?? [];
    const size = body.size ?? [];
    const timeDim = id.indexOf("time");
    const geoDim = id.indexOf("geo");

    const points: EurostatHicpPoint[] = [];
    for (const [period, tIdx] of periods) {
      // Build flat index: other dims are singletons (0).
      let flat = 0;
      let stride = 1;
      for (let d = id.length - 1; d >= 0; d--) {
        const idx = d === timeDim ? tIdx : d === geoDim ? 0 : 0;
        flat += idx * stride;
        stride *= size[d] ?? 1;
      }
      const v = values[String(flat)];
      if (typeof v === "number" && Number.isFinite(v)) {
        points.push({ geo, period, value: v });
      }
    }

    return {
      points,
      source: "Eurostat Dissemination API · prc_hicp_manr",
      stale: points.length === 0,
    };
  } catch {
    return { points: [], source: "Eurostat HICP", stale: true };
  }
}

export type EurostatUnempPoint = {
  geo: string;
  period: string;
  value: number;
};

/**
 * Harmonised unemployment rate (monthly, seasonally adjusted, % active).
 */
export async function fetchEurostatUnemployment(
  iso2: string,
): Promise<{
  points: EurostatUnempPoint[];
  source: string;
  stale: boolean;
} | null> {
  const geo = toEurostatGeo(iso2);
  if (!geo) return null;

  const url =
    "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/une_rt_m" +
    `?format=JSON&lang=EN&geo=${encodeURIComponent(geo)}` +
    "&s_adj=SA&age=TOTAL&unit=PC_ACT&sex=T&lastTimePeriod=4";

  try {
    const res = await fetchWithTimeout(url, { timeoutMs: 15_000 });
    if (!res.ok) {
      return { points: [], source: "Eurostat unemployment", stale: true };
    }
    const body = (await res.json()) as {
      value?: Record<string, number>;
      dimension?: {
        time?: { category?: { index?: Record<string, number> } };
      };
      size?: number[];
      id?: string[];
    };

    const timeIndex = body.dimension?.time?.category?.index ?? {};
    const periods = Object.entries(timeIndex).sort((a, b) => a[1] - b[1]);
    const values = body.value ?? {};
    const id = body.id ?? [];
    const size = body.size ?? [];
    const timeDim = id.indexOf("time");
    const geoDim = id.indexOf("geo");

    const points: EurostatUnempPoint[] = [];
    for (const [period, tIdx] of periods) {
      let flat = 0;
      let stride = 1;
      for (let d = id.length - 1; d >= 0; d--) {
        const idx = d === timeDim ? tIdx : d === geoDim ? 0 : 0;
        flat += idx * stride;
        stride *= size[d] ?? 1;
      }
      const v = values[String(flat)];
      if (typeof v === "number" && Number.isFinite(v)) {
        points.push({ geo, period, value: v });
      }
    }

    return {
      points,
      source: "Eurostat Dissemination API · une_rt_m",
      stale: points.length === 0,
    };
  } catch {
    return { points: [], source: "Eurostat unemployment", stale: true };
  }
}
