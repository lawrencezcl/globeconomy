import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

export type QuoteSnapshot = {
  symbol: string;
  name: string;
  price: number | null;
  changePct: number | null;
  currency: string;
  asOf: string | null;
  stale?: boolean;
  mock?: boolean;
};

type YahooChartResult = {
  chart?: {
    result?: Array<{
      meta?: {
        symbol?: string;
        shortName?: string;
        longName?: string;
        currency?: string;
        regularMarketPrice?: number;
        regularMarketChangePercent?: number;
        fulldayChangePercent?: number;
        chartPreviousClose?: number;
        regularMarketTime?: number;
      };
    }>;
    error?: { description?: string };
  };
};

function mockQuote(symbol: string, label: string): QuoteSnapshot {
  const seed = symbol.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const price = 100 + (seed % 5000) / 10;
  const changePct = ((seed % 200) - 100) / 100;
  return {
    symbol,
    name: label,
    price: Math.round(price * 100) / 100,
    changePct: Math.round(changePct * 100) / 100,
    currency: "USD",
    asOf: new Date().toISOString(),
    mock: true,
    stale: true,
  };
}

export async function fetchYahooQuote(
  symbol: string,
  displayName: string,
): Promise<QuoteSnapshot> {
  const encoded = encodeURIComponent(symbol);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encoded}?interval=1d&range=5d`;
  try {
    const res = await fetchWithTimeout(url, {
      timeoutMs: 10_000,
      headers: { "User-Agent": "GlobeConomyMarkets/1.0 (public dashboard)" },
    });
    if (!res.ok) {
      return mockQuote(symbol, displayName);
    }
    const data = (await res.json()) as YahooChartResult;
    const meta = data.chart?.result?.[0]?.meta;
    if (!meta) {
      return mockQuote(symbol, displayName);
    }
    const price =
      meta.regularMarketPrice ??
      (meta as { fulldayPrice?: number }).fulldayPrice ??
      null;
    let changePct = meta.regularMarketChangePercent ?? meta.fulldayChangePercent;
    if (changePct == null && price != null && meta.chartPreviousClose) {
      changePct =
        ((price - meta.chartPreviousClose) / meta.chartPreviousClose) * 100;
    }
    const asOf =
      meta.regularMarketTime != null
        ? new Date(meta.regularMarketTime * 1000).toISOString()
        : new Date().toISOString();
    return {
      symbol: meta.symbol ?? symbol,
      // Prefer our short labels; Yahoo longName truncates awkwardly in the dock
      name: displayName || meta.shortName || meta.longName || symbol,
      price: price != null ? Math.round(price * 100) / 100 : null,
      changePct:
        changePct != null ? Math.round(changePct * 100) / 100 : null,
      currency: meta.currency ?? "USD",
      asOf,
      stale: false,
    };
  } catch {
    return mockQuote(symbol, displayName);
  }
}

export async function fetchYahooQuotes(
  items: { symbol: string; name: string }[],
): Promise<QuoteSnapshot[]> {
  return Promise.all(items.map((i) => fetchYahooQuote(i.symbol, i.name)));
}