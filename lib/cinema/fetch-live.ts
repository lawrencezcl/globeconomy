import type { IssPosition, QuakePoint, WeatherCapitalPoint } from "@/lib/cinema/types";

async function tryJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, { ...init, cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

const LIVE_PREFIXES = ["/api/live", "/api/cinema"] as const;

async function fetchFromLiveOrCinema<T>(
  segment: string,
  clientDirect?: () => Promise<T | null>,
): Promise<T | null> {
  for (const prefix of LIVE_PREFIXES) {
    const data = await tryJson<T>(`${prefix}/${segment}`);
    if (data) return data;
  }
  if (clientDirect) return clientDirect();
  return null;
}

type QuakesPayload = { quakes: QuakePoint[] };
type IssPayload = { iss: IssPosition };
type WeatherPayload = { capitals: WeatherCapitalPoint[] };

export async function fetchQuakes(): Promise<QuakePoint[]> {
  const data = await fetchFromLiveOrCinema<QuakesPayload>("earthquakes");
  return data?.quakes ?? [];
}

export async function fetchIss(): Promise<IssPosition | null> {
  const data = await fetchFromLiveOrCinema<IssPayload>("iss");
  return data?.iss ?? null;
}

export async function fetchWeatherCapitals(): Promise<WeatherCapitalPoint[]> {
  const data = await fetchFromLiveOrCinema<WeatherPayload>("weather");
  return data?.capitals ?? [];
}

export type FxRatesPayload = {
  base: string;
  date: string;
  rates: Record<string, number>;
};

export async function fetchUsdFxRates(): Promise<FxRatesPayload | null> {
  return fetchFromLiveOrCinema<FxRatesPayload>("fx");
}