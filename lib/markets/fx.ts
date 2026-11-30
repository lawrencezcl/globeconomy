import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import type { QuoteSnapshot } from "@/lib/markets/yahoo";

const FRANKFURTER = "https://api.frankfurter.app/latest?from=USD";

const MOCK_RATES: Record<string, number> = {
  EUR: 0.92,
  GBP: 0.79,
  JPY: 150.2,
  CNY: 7.24,
  CHF: 0.88,
  AUD: 1.55,
  HKD: 7.78,
  INR: 83.5,
  MXN: 17.2,
  BRL: 5.8,
  PLN: 3.95,
};

export async function fetchFrankfurterRates(
  currencies: string[],
): Promise<{ rates: Record<string, number>; date: string; stale: boolean }> {
  const unique = [...new Set(currencies)];
  if (!unique.length) {
    return { rates: {}, date: new Date().toISOString().slice(0, 10), stale: true };
  }
  const to = unique.join(",");
  const url = `${FRANKFURTER}&to=${to}`;
  try {
    const res = await fetchWithTimeout(url, { timeoutMs: 8_000 });
    if (!res.ok) throw new Error("frankfurter");
    const data = (await res.json()) as {
      base: string;
      date: string;
      rates: Record<string, number>;
    };
    return { rates: data.rates, date: data.date, stale: false };
  } catch {
    const rates: Record<string, number> = {};
    for (const c of unique) {
      rates[c] = MOCK_RATES[c] ?? 1;
    }
    return {
      rates,
      date: new Date().toISOString().slice(0, 10),
      stale: true,
    };
  }
}

export function fxToQuotes(
  pairs: { symbol: string; name: string }[],
  rates: Record<string, number>,
  asOf: string,
  stale: boolean,
): QuoteSnapshot[] {
  return pairs.map((p) => {
    const rate = rates[p.symbol];
    return {
      symbol: p.symbol,
      name: p.name,
      price: rate != null ? Math.round(rate * 10000) / 10000 : null,
      changePct: null,
      changePts: null,
      currency: p.symbol,
      asOf,
      kind: "fx" as const,
      spark: [],
      stale,
      mock: stale && rate == null,
    };
  });
}