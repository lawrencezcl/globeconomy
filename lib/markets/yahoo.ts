import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

export type QuoteKind = "yield" | "index" | "etf" | "fx";

export type QuoteSnapshot = {
  symbol: string;
  name: string;
  price: number | null;
  changePct: number | null;
  /** Absolute point change (yields: used for bps = changePts * 100) */
  changePts: number | null;
  currency: string;
  asOf: string | null;
  kind: QuoteKind;
  /** Last ~5 daily closes when Yahoo chart indicators are present (empty if unavailable) */
  spark: number[];
  /** Yahoo exchange timezone IANA name when available */
  timezone?: string | null;
  stale?: boolean;
  mock?: boolean;
};

const YIELD_SYMBOLS = new Set(["^TNX", "^FVX", "^TYX", "^IRX"]);

type YahooChartResult = {
  chart?: {
    result?: Array<{
      meta?: {
        symbol?: string;
        shortName?: string;
        longName?: string;
        currency?: string;
        instrumentType?: string;
        regularMarketPrice?: number;
        regularMarketChangePercent?: number;
        regularMarketChange?: number;
        fulldayChangePercent?: number;
        fulldayChange?: number;
        chartPreviousClose?: number;
        regularMarketTime?: number;
        exchangeTimezoneName?: string;
        timezone?: string;
      };
      indicators?: {
        quote?: Array<{
          close?: Array<number | null>;
        }>;
        adjclose?: Array<{
          adjclose?: Array<number | null>;
        }>;
      };
    }>;
    error?: { description?: string };
  };
};

function classifyKind(
  symbol: string,
  instrumentType?: string,
): QuoteKind {
  if (YIELD_SYMBOLS.has(symbol)) return "yield";
  const t = (instrumentType ?? "").toUpperCase();
  if (t.includes("ETF") || t === "MUTUALFUND") return "etf";
  return "index";
}

function roundPrice(price: number, kind: QuoteKind): number {
  if (kind === "yield") return Math.round(price * 1000) / 1000;
  if (kind === "fx") return Math.round(price * 10000) / 10000;
  return Math.round(price * 100) / 100;
}

function extractSpark(
  result: NonNullable<YahooChartResult["chart"]>["result"] extends
    | (infer R)[]
    | undefined
    ? R
    : never,
): number[] | undefined {
  const closes =
    result?.indicators?.quote?.[0]?.close ??
    result?.indicators?.adjclose?.[0]?.adjclose;
  if (!closes?.length) return undefined;
  const nums = closes.filter((c): c is number => c != null && Number.isFinite(c));
  if (nums.length < 2) return undefined;
  return nums.slice(-5).map((n) => Math.round(n * 10000) / 10000);
}

function mockQuote(symbol: string, label: string): QuoteSnapshot {
  const kind = classifyKind(symbol);
  const seed = symbol.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const raw = kind === "yield" ? 3 + (seed % 300) / 100 : 100 + (seed % 5000) / 10;
  const changePct = ((seed % 200) - 100) / 100;
  const changePts =
    kind === "yield"
      ? Math.round((((seed % 40) - 20) / 1000) * 1000) / 1000
      : null;
  const sparkBase = roundPrice(raw, kind);
  return {
    symbol,
    name: label,
    price: roundPrice(raw, kind),
    changePct: Math.round(changePct * 100) / 100,
    changePts,
    currency: "USD",
    asOf: new Date().toISOString(),
    kind,
    spark: [
      sparkBase * 0.992,
      sparkBase * 0.997,
      sparkBase * 0.995,
      sparkBase * 1.002,
      sparkBase,
    ].map((n) => roundPrice(n, kind)),
    timezone: kind === "yield" ? "America/Chicago" : "America/New_York",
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
    const result = data.chart?.result?.[0];
    const meta = result?.meta;
    if (!meta) {
      return mockQuote(symbol, displayName);
    }
    const resolvedSymbol = meta.symbol ?? symbol;
    const kind = classifyKind(resolvedSymbol, meta.instrumentType);
    const priceRaw =
      meta.regularMarketPrice ??
      (meta as { fulldayPrice?: number }).fulldayPrice ??
      null;
    let changePct = meta.regularMarketChangePercent ?? meta.fulldayChangePercent;
    if (changePct == null && priceRaw != null && meta.chartPreviousClose) {
      changePct =
        ((priceRaw - meta.chartPreviousClose) / meta.chartPreviousClose) * 100;
    }
    let changePts: number | null =
      meta.regularMarketChange ?? meta.fulldayChange ?? null;
    if (changePts == null && priceRaw != null && meta.chartPreviousClose != null) {
      changePts = priceRaw - meta.chartPreviousClose;
    }
    const asOf =
      meta.regularMarketTime != null
        ? new Date(meta.regularMarketTime * 1000).toISOString()
        : new Date().toISOString();
    const spark = extractSpark(result) ?? [];
    return {
      symbol: resolvedSymbol,
      // Prefer our short labels; Yahoo longName truncates awkwardly in the dock
      name: displayName || meta.shortName || meta.longName || symbol,
      price: priceRaw != null ? roundPrice(priceRaw, kind) : null,
      changePct:
        changePct != null ? Math.round(changePct * 100) / 100 : null,
      changePts:
        changePts != null
          ? kind === "yield"
            ? Math.round(changePts * 1000) / 1000
            : Math.round(changePts * 100) / 100
          : null,
      currency: meta.currency ?? "USD",
      asOf,
      kind,
      spark,
      timezone: meta.exchangeTimezoneName ?? meta.timezone ?? null,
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
