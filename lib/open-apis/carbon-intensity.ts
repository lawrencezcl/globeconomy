import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * UK National Grid Carbon Intensity API (keyless).
 * https://carbon-intensity.github.io/api-definitions/
 */

export type CarbonIntensitySnapshot = {
  from: string;
  to: string;
  forecast: number | null;
  actual: number | null;
  index: string | null;
  region: string;
  source: string;
};

export async function fetchUkCarbonIntensity(): Promise<CarbonIntensitySnapshot | null> {
  try {
    const res = await fetchWithTimeout(
      "https://api.carbonintensity.org.uk/intensity",
      { timeoutMs: 8_000 },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as {
      data?: {
        from?: string;
        to?: string;
        intensity?: {
          forecast?: number;
          actual?: number;
          index?: string;
        };
      }[];
    };
    const row = body.data?.[0];
    if (!row) return null;
    return {
      from: row.from ?? "",
      to: row.to ?? "",
      forecast: row.intensity?.forecast ?? null,
      actual: row.intensity?.actual ?? null,
      index: row.intensity?.index ?? null,
      region: "GB",
      source: "UK Carbon Intensity API (National Grid ESO)",
    };
  } catch {
    return null;
  }
}
