import type {
  AirQualityGlobePoint,
  CommodityPoint,
  EonetGlobePoint,
  FearGreedPoint,
  ImfCapitalGlobePoint,
  IssPosition,
  MaritimeGlobePoint,
  QuakePoint,
  WeatherCapitalPoint,
} from "./types";

const COMMODITY_COORDS: Record<string, { lat: number; lng: number }> = {
  "GC=F": { lat: 40.71, lng: -74.01 },
  "SI=F": { lat: 51.51, lng: -0.09 },
  "HG=F": { lat: 31.23, lng: 121.47 },
  "CL=F": { lat: 35.985, lng: -96.77 },
};

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchEarthquakes(): Promise<QuakePoint[]> {
  const data = await fetchJson<{ quakes?: QuakePoint[] }>(
    "/api/cinema/earthquakes",
  );
  return data?.quakes ?? [];
}

export async function fetchIssPosition(): Promise<IssPosition | null> {
  const data = await fetchJson<{ iss?: IssPosition | null }>("/api/cinema/iss");
  return data?.iss ?? null;
}

export async function fetchWeatherCapitals(): Promise<WeatherCapitalPoint[]> {
  const data = await fetchJson<{ capitals?: WeatherCapitalPoint[] }>(
    "/api/cinema/weather",
  );
  return data?.capitals ?? [];
}

export async function fetchCommodities(): Promise<CommodityPoint[]> {
  const data = await fetchJson<{
    commodities?: {
      points?: Array<{
        id: string;
        label: string;
        latest: number | null;
        changePct7d: number | null;
      }>;
    };
  }>("/api/live");
  return (data?.commodities?.points ?? [])
    .map((p) => {
      const coords = COMMODITY_COORDS[p.id];
      if (!coords) return null;
      return {
        id: p.id,
        label: p.label,
        lat: coords.lat,
        lng: coords.lng,
        latest: p.latest,
        changePct7d: p.changePct7d,
      };
    })
    .filter((p): p is CommodityPoint => p != null);
}

export async function fetchFearGreedLive(): Promise<FearGreedPoint | null> {
  const data = await fetchJson<{
    sentiment?: { fearGreed?: FearGreedPoint | null };
  }>("/api/live");
  return data?.sentiment?.fearGreed ?? null;
}

export async function fetchSpaceKpLive(): Promise<number | null> {
  const data = await fetchJson<{
    spaceWeather?: { kp?: number | null };
  }>("/api/live");
  return typeof data?.spaceWeather?.kp === "number"
    ? data.spaceWeather.kp
    : null;
}

export async function fetchImfGrowthPoints(): Promise<ImfCapitalGlobePoint[]> {
  const data = await fetchJson<{ points?: ImfCapitalGlobePoint[] }>(
    "/api/cinema/imf-growth",
  );
  return data?.points ?? [];
}

export async function fetchImfCaPoints(): Promise<ImfCapitalGlobePoint[]> {
  const data = await fetchJson<{ points?: ImfCapitalGlobePoint[] }>(
    "/api/cinema/imf-ca",
  );
  return data?.points ?? [];
}

export async function fetchImfCpiPoints(): Promise<ImfCapitalGlobePoint[]> {
  const data = await fetchJson<{ points?: ImfCapitalGlobePoint[] }>(
    "/api/cinema/imf-cpi",
  );
  return data?.points ?? [];
}

export async function fetchAirQualityPoints(): Promise<AirQualityGlobePoint[]> {
  const data = await fetchJson<{
    airQuality?: {
      capitals?: Array<{ city?: string; lat?: number; lng?: number; pm25?: number }>;
    };
  }>("/api/live");
  return (data?.airQuality?.capitals ?? [])
    .map((c, idx) => {
      if (
        typeof c.lat !== "number" ||
        typeof c.lng !== "number" ||
        typeof c.pm25 !== "number" ||
        !Number.isFinite(c.pm25)
      ) {
        return null;
      }
      const city = c.city?.trim() || `cap-${idx}`;
      return {
        id: `aq-${city}`,
        city,
        lat: c.lat,
        lng: c.lng,
        pm25: c.pm25,
      };
    })
    .filter((x): x is AirQualityGlobePoint => x != null);
}

export async function fetchEonetHazards(): Promise<EonetGlobePoint[]> {
  const data = await fetchJson<{ events?: EonetGlobePoint[] }>(
    "/api/cinema/eonet",
  );
  return data?.events ?? [];
}

export async function fetchMaritimePoints(): Promise<MaritimeGlobePoint[]> {
  const data = await fetchJson<{ chokepoints?: MaritimeGlobePoint[] }>(
    "/api/cinema/maritime",
  );
  return data?.chokepoints ?? [];
}

export type FxRatesPayload = {
  amount: number;
  base: string;
  date: string;
  rates: Record<string, number>;
};

export async function fetchUsdFxRates(): Promise<FxRatesPayload | null> {
  return fetchJson<FxRatesPayload>("/api/cinema/fx");
}
