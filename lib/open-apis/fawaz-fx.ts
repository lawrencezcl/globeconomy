import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * Free currency CDN from github.com/fawazahmed0/exchange-api (CC0).
 * Used as Frankfurter failover / wider currency coverage.
 */
const FAWAZ_USD =
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json";

export async function fetchFawazUsdRates(
  currencies: string[],
): Promise<{ rates: Record<string, number>; date: string } | null> {
  const unique = [...new Set(currencies.map((c) => c.toLowerCase()))];
  if (!unique.length) return null;
  try {
    const res = await fetchWithTimeout(FAWAZ_USD, { timeoutMs: 8_000 });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      date?: string;
      usd?: Record<string, number>;
    };
    const usd = body.usd;
    if (!usd) return null;
    const rates: Record<string, number> = {};
    for (const code of unique) {
      const v = usd[code];
      if (typeof v === "number" && Number.isFinite(v)) {
        rates[code.toUpperCase()] = v;
      }
    }
    if (!Object.keys(rates).length) return null;
    return {
      rates,
      date: body.date ?? new Date().toISOString().slice(0, 10),
    };
  } catch {
    return null;
  }
}

export async function fetchFawazUsdPerUnit(
  currency: string,
): Promise<number | null> {
  if (currency.toUpperCase() === "USD") return 1;
  const snap = await fetchFawazUsdRates([currency]);
  const rate = snap?.rates[currency.toUpperCase()];
  if (rate == null || !rate) return null;
  return 1 / rate;
}
