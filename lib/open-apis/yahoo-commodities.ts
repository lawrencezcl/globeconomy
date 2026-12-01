import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * Yahoo Finance chart API — commodity futures (unofficial, keyless).
 * Same family as equities/bonds already used in Markets.
 */

export type CommodityFutureQuote = {
  symbol: string;
  label: string;
  price: number | null;
  changePct: number | null;
  currency: string;
  asOf: string | null;
};

const SYMBOLS: { symbol: string; label: string }[] = [
  { symbol: "GC=F", label: "Gold (COMEX)" },
  { symbol: "CL=F", label: "WTI Crude" },
  { symbol: "SI=F", label: "Silver (COMEX)" },
  { symbol: "HG=F", label: "Copper (COMEX)" },
];

async function fetchOne(
  symbol: string,
  label: string,
): Promise<CommodityFutureQuote> {
  const empty: CommodityFutureQuote = {
    symbol,
    label,
    price: null,
    changePct: null,
    currency: "USD",
    asOf: null,
  };
  const url =
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}` +
    "?interval=1d&range=5d";
  try {
    const res = await fetchWithTimeout(url, {
      timeoutMs: 10_000,
      headers: {
        Accept: "application/json",
        "User-Agent": "Mozilla/5.0 (compatible; GlobeConomy/0.1)",
      },
    });
    if (!res.ok) return empty;
    const body = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            regularMarketChangePercent?: number;
            chartPreviousClose?: number;
            currency?: string;
            regularMarketTime?: number;
          };
        }>;
      };
    };
    const meta = body.chart?.result?.[0]?.meta;
    if (!meta) return empty;
    const price =
      typeof meta.regularMarketPrice === "number"
        ? meta.regularMarketPrice
        : null;
    let changePct =
      typeof meta.regularMarketChangePercent === "number"
        ? meta.regularMarketChangePercent
        : null;
    if (
      changePct == null &&
      price != null &&
      typeof meta.chartPreviousClose === "number" &&
      meta.chartPreviousClose
    ) {
      changePct =
        ((price - meta.chartPreviousClose) / meta.chartPreviousClose) * 100;
    }
    return {
      symbol,
      label,
      price,
      changePct:
        changePct != null && Number.isFinite(changePct)
          ? Math.round(changePct * 100) / 100
          : null,
      currency: meta.currency ?? "USD",
      asOf: meta.regularMarketTime
        ? new Date(meta.regularMarketTime * 1000).toISOString()
        : null,
    };
  } catch {
    return empty;
  }
}

export async function fetchYahooCommodityFutures(): Promise<{
  quotes: CommodityFutureQuote[];
  source: string;
  stale: boolean;
}> {
  const quotes = await Promise.all(
    SYMBOLS.map((s) => fetchOne(s.symbol, s.label)),
  );
  return {
    quotes,
    source: "Yahoo Finance chart (unofficial futures)",
    stale: quotes.every((q) => q.price == null),
  };
}
