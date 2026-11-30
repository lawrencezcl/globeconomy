import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import { fetchFawazUsdRates } from "@/lib/open-apis/fawaz-fx";
import { fetchOpenErUsdRates } from "@/lib/open-apis/open-er-api";
import type { QuoteSnapshot } from "@/lib/markets/yahoo";

const FRANKFURTER = "https://api.frankfurter.app/latest?from=USD";
const FRANKFURTER_DEV = "https://api.frankfurter.dev/v1/latest?from=USD";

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

async function tryFrankfurter(
  baseUrl: string,
  unique: string[],
): Promise<{ rates: Record<string, number>; date: string } | null> {
  const to = unique.join(",");
  const url = `${baseUrl}&to=${to}`;
  try {
    const res = await fetchWithTimeout(url, { timeoutMs: 8_000 });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      base: string;
      date: string;
      rates: Record<string, number>;
    };
    if (!data.rates || !Object.keys(data.rates).length) return null;
    return { rates: data.rates, date: data.date };
  } catch {
    return null;
  }
}

export async function fetchFrankfurterRates(
  currencies: string[],
): Promise<{
  rates: Record<string, number>;
  date: string;
  stale: boolean;
  provider: string;
}> {
  const unique = [...new Set(currencies)];
  if (!unique.length) {
    return {
      rates: {},
      date: new Date().toISOString().slice(0, 10),
      stale: true,
      provider: "none",
    };
  }

  const primary =
    (await tryFrankfurter(FRANKFURTER, unique)) ??
    (await tryFrankfurter(FRANKFURTER_DEV, unique));
  if (primary) {
    return { ...primary, stale: false, provider: "Frankfurter (ECB)" };
  }

  const fawaz = await fetchFawazUsdRates(unique);
  if (fawaz) {
    return {
      rates: fawaz.rates,
      date: fawaz.date,
      stale: false,
      provider: "fawazahmed0/exchange-api",
    };
  }

  const openEr = await fetchOpenErUsdRates(unique);
  if (openEr) {
    return {
      rates: openEr.rates,
      date: openEr.date,
      stale: false,
      provider: "open.er-api.com",
    };
  }

  const rates: Record<string, number> = {};
  for (const c of unique) {
    rates[c] = MOCK_RATES[c] ?? 1;
  }
  return {
    rates,
    date: new Date().toISOString().slice(0, 10),
    stale: true,
    provider: "mock",
  };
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
