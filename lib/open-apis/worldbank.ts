import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * World Bank Open Data API (keyless JSON).
 * Clients on GitHub: tgherzog/wbgapi, OliverSherouse/wbdata.
 */
export type WbIndicatorPoint = {
  indicatorId: string;
  indicatorName: string;
  iso3: string;
  year: number | null;
  value: number | null;
};

const INDICATORS: { id: string; name: string }[] = [
  { id: "NY.GDP.MKTP.CD", name: "GDP (current US$)" },
  { id: "FP.CPI.TOTL.ZG", name: "Inflation, consumer prices (annual %)" },
  { id: "SL.UEM.TOTL.ZS", name: "Unemployment, total (% of labor force)" },
  { id: "NE.TRD.GNFS.ZS", name: "Trade (% of GDP)" },
];

async function fetchOneIndicator(
  iso3: string,
  indicatorId: string,
  indicatorName: string,
): Promise<WbIndicatorPoint | null> {
  const url =
    `https://api.worldbank.org/v2/country/${encodeURIComponent(iso3)}` +
    `/indicator/${encodeURIComponent(indicatorId)}?format=json&mrnev=1&per_page=1`;
  try {
    const res = await fetchWithTimeout(url, { timeoutMs: 15_000 });
    if (!res.ok) return null;
    const body = (await res.json()) as unknown;
    const rows = Array.isArray(body) && Array.isArray(body[1]) ? body[1] : [];
    const row = rows[0] as
      | {
          countryiso3code?: string;
          date?: string;
          value?: number | null;
        }
      | undefined;
    if (!row) return null;
    const year = row.date ? Number.parseInt(row.date, 10) : null;
    return {
      indicatorId,
      indicatorName,
      iso3: (row.countryiso3code ?? iso3).toUpperCase(),
      year: Number.isFinite(year) ? year : null,
      value:
        typeof row.value === "number" && Number.isFinite(row.value)
          ? row.value
          : null,
    };
  } catch {
    return null;
  }
}

export async function fetchWorldBankLatest(
  iso3: string,
): Promise<{ points: WbIndicatorPoint[]; source: string; stale: boolean }> {
  const code = iso3.toUpperCase();
  // Multi-indicator semicolon URLs return empty on WB v2 for single-country;
  // fetch each indicator in parallel instead.
  const settled = await Promise.all(
    INDICATORS.map((i) => fetchOneIndicator(code, i.id, i.name)),
  );
  const points = settled.filter((p): p is WbIndicatorPoint => p != null);
  return {
    points,
    source: "World Bank Open Data API v2",
    stale: !points.length || points.every((p) => p.value == null),
  };
}
