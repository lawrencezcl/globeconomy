import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * Crypto Fear & Greed Index — api.alternative.me (keyless).
 * Community wrappers often cite this feed alongside CoinGecko.
 */

export type FearGreedSnapshot = {
  value: number;
  classification: string;
  timestamp: number;
  source: string;
};

export async function fetchFearGreed(): Promise<FearGreedSnapshot | null> {
  try {
    const res = await fetchWithTimeout(
      "https://api.alternative.me/fng/?limit=1",
      { timeoutMs: 8_000 },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as {
      data?: { value?: string; value_classification?: string; timestamp?: string }[];
    };
    const row = body.data?.[0];
    if (!row?.value) return null;
    const value = Number.parseInt(row.value, 10);
    if (!Number.isFinite(value)) return null;
    return {
      value,
      classification: row.value_classification ?? "Unknown",
      timestamp: row.timestamp
        ? Number.parseInt(row.timestamp, 10)
        : Math.floor(Date.now() / 1000),
      source: "alternative.me Fear & Greed Index",
    };
  } catch {
    return null;
  }
}
