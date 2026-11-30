import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * Sunrise-Sunset.org public API (keyless) — day length at capital coords.
 */

export type SunriseSnapshot = {
  sunrise: string;
  sunset: string;
  dayLengthSec: number;
  solarNoon: string;
  source: string;
};

export async function fetchSunriseSunset(
  lat: number,
  lon: number,
): Promise<SunriseSnapshot | null> {
  const url =
    `https://api.sunrise-sunset.org/json?lat=${encodeURIComponent(String(lat))}` +
    `&lng=${encodeURIComponent(String(lon))}&formatted=0`;
  try {
    const res = await fetchWithTimeout(url, { timeoutMs: 8_000 });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      status?: string;
      results?: {
        sunrise?: string;
        sunset?: string;
        day_length?: number;
        solar_noon?: string;
      };
    };
    if (body.status !== "OK" || !body.results?.sunrise || !body.results?.sunset) {
      return null;
    }
    return {
      sunrise: body.results.sunrise,
      sunset: body.results.sunset,
      dayLengthSec:
        typeof body.results.day_length === "number"
          ? body.results.day_length
          : 0,
      solarNoon: body.results.solar_noon ?? "",
      source: "sunrise-sunset.org",
    };
  } catch {
    return null;
  }
}
