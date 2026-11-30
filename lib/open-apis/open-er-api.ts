import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * Open ExchangeRate-API mirror — open.er-api.com (keyless USD base).
 * Tertiary FX failover after Frankfurter / Fawaz.
 */

export async function fetchOpenErUsdRates(
  currencies: string[],
): Promise<{ rates: Record<string, number>; date: string } | null> {
  try {
    const res = await fetchWithTimeout(
      "https://open.er-api.com/v6/latest/USD",
      { timeoutMs: 10_000 },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as {
      result?: string;
      rates?: Record<string, number>;
      time_last_update_utc?: string;
    };
    if (body.result !== "success" || !body.rates) return null;
    const rates: Record<string, number> = {};
    for (const c of currencies) {
      const v = body.rates[c.toUpperCase()];
      if (typeof v === "number" && Number.isFinite(v)) rates[c.toUpperCase()] = v;
    }
    if (!Object.keys(rates).length) return null;
    const date =
      body.time_last_update_utc?.slice(0, 10) ??
      new Date().toISOString().slice(0, 10);
    return { rates, date };
  } catch {
    return null;
  }
}
