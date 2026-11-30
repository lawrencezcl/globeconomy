/**
 * Regional markets + finance news from open public feeds.
 * Honesty: delayed/reference quotes (Yahoo chart meta) + RSS — not a licensed terminal.
 */

export type MarketRegion = "americas" | "europe" | "asiaPac" | "global";

export type EquityQuote = {
  symbol: string;
  name: string;
  region: MarketRegion;
  price: number | null;
  prevClose: number | null;
  changePct: number | null;
  currency: string | null;
};

export type BondQuote = {
  symbol: string;
  name: string;
  region: MarketRegion;
  yieldPct: number | null;
  prevClose: number | null;
  changePts: number | null;
};

export type RegionalFxPair = {
  base: string;
  quote: string;
  rate: number | null;
  region: MarketRegion;
  label: string;
};

export type FinanceHeadline = {
  title: string;
  link: string;
  pubDate: string | null;
  region: MarketRegion;
  source: string;
};

export type EconEvent = {
  id: string;
  titleEn: string;
  titleZh: string;
  region: MarketRegion;
  /** ISO date (UTC noon) for the event day */
  when: string;
  importance: "high" | "medium";
  category: "policy" | "data" | "markets";
};

export type MarketsBundle = {
  equities: EquityQuote[];
  bonds: BondQuote[];
  fx: RegionalFxPair[];
  headlines: FinanceHeadline[];
  events: EconEvent[];
  fetchedAt: string;
  honesty: string;
  stale?: boolean;
};

type CacheEntry<T> = { data: T; expiresAt: number };
const memCache = new Map<string, CacheEntry<unknown>>();

async function withCache<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
): Promise<T> {
  const now = Date.now();
  const hit = memCache.get(key) as CacheEntry<T> | undefined;
  if (hit && hit.expiresAt > now) return hit.data;
  const data = await fetcher();
  memCache.set(key, { data, expiresAt: now + ttlMs });
  return data;
}

async function safeFetch(
  url: string,
  init?: RequestInit & { timeoutMs?: number },
): Promise<Response | null> {
  const timeoutMs = init?.timeoutMs ?? 10_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json, application/rss+xml, application/xml, text/xml, */*",
        "User-Agent":
          "GlobeConomy/0.1 (+https://globeconomy.world; open-data research bot)",
        ...(init?.headers ?? {}),
      },
      next: { revalidate: 0 },
    });
    if (!res.ok) return null;
    return res;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const EQUITY_UNIVERSE: {
  symbol: string;
  name: string;
  region: MarketRegion;
}[] = [
  { symbol: "^GSPC", name: "S&P 500", region: "americas" },
  { symbol: "^IXIC", name: "Nasdaq", region: "americas" },
  { symbol: "^DJI", name: "Dow Jones", region: "americas" },
  { symbol: "^BVSP", name: "Bovespa", region: "americas" },
  { symbol: "^FTSE", name: "FTSE 100", region: "europe" },
  { symbol: "^GDAXI", name: "DAX", region: "europe" },
  { symbol: "^FCHI", name: "CAC 40", region: "europe" },
  { symbol: "^STOXX50E", name: "Euro Stoxx 50", region: "europe" },
  { symbol: "^N225", name: "Nikkei 225", region: "asiaPac" },
  { symbol: "^HSI", name: "Hang Seng", region: "asiaPac" },
  { symbol: "000001.SS", name: "SSE Composite", region: "asiaPac" },
  { symbol: "^KS11", name: "KOSPI", region: "asiaPac" },
  { symbol: "^AXJO", name: "ASX 200", region: "asiaPac" },
];

const BOND_UNIVERSE: {
  symbol: string;
  name: string;
  region: MarketRegion;
}[] = [
  { symbol: "^IRX", name: "US 13W T-bill", region: "americas" },
  { symbol: "^TNX", name: "US 10Y yield", region: "americas" },
  { symbol: "^TYX", name: "US 30Y yield", region: "americas" },
  { symbol: "^FVX", name: "US 5Y yield", region: "americas" },
];

const FX_PAIRS: {
  base: string;
  quote: string;
  region: MarketRegion;
  label: string;
}[] = [
  { base: "USD", quote: "EUR", region: "europe", label: "USD→EUR" },
  { base: "USD", quote: "GBP", region: "europe", label: "USD→GBP" },
  { base: "USD", quote: "CHF", region: "europe", label: "USD→CHF" },
  { base: "USD", quote: "CNY", region: "asiaPac", label: "USD→CNY" },
  { base: "USD", quote: "JPY", region: "asiaPac", label: "USD→JPY" },
  { base: "USD", quote: "KRW", region: "asiaPac", label: "USD→KRW" },
  { base: "USD", quote: "AUD", region: "asiaPac", label: "USD→AUD" },
  { base: "USD", quote: "CAD", region: "americas", label: "USD→CAD" },
  { base: "USD", quote: "BRL", region: "americas", label: "USD→BRL" },
  { base: "USD", quote: "MXN", region: "americas", label: "USD→MXN" },
];

type YahooMeta = {
  symbol?: string;
  regularMarketPrice?: number;
  chartPreviousClose?: number;
  previousClose?: number;
  currency?: string;
};

async function fetchYahooQuote(
  symbol: string,
): Promise<{
  price: number | null;
  prevClose: number | null;
  currency: string | null;
} | null> {
  const encoded = encodeURIComponent(symbol);
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encoded}?interval=1d&range=5d`;
  const res = await safeFetch(url, { timeoutMs: 12_000 });
  if (!res) return null;
  try {
    const body = (await res.json()) as {
      chart?: { result?: { meta?: YahooMeta }[] };
    };
    const meta = body.chart?.result?.[0]?.meta;
    if (!meta) return null;
    const price =
      typeof meta.regularMarketPrice === "number"
        ? meta.regularMarketPrice
        : null;
    const prev =
      typeof meta.chartPreviousClose === "number"
        ? meta.chartPreviousClose
        : typeof meta.previousClose === "number"
          ? meta.previousClose
          : null;
    return {
      price,
      prevClose: prev,
      currency: meta.currency ?? null,
    };
  } catch {
    return null;
  }
}

function changePct(price: number | null, prev: number | null): number | null {
  if (price == null || prev == null || !prev) return null;
  return ((price - prev) / prev) * 100;
}

function changePts(price: number | null, prev: number | null): number | null {
  if (price == null || prev == null) return null;
  return price - prev;
}

export async function fetchEquities(): Promise<EquityQuote[]> {
  return withCache("markets:equities", 60_000, async () => {
    const rows = await Promise.all(
      EQUITY_UNIVERSE.map(async (row) => {
        const q = await fetchYahooQuote(row.symbol);
        return {
          symbol: row.symbol,
          name: row.name,
          region: row.region,
          price: q?.price ?? null,
          prevClose: q?.prevClose ?? null,
          changePct: changePct(q?.price ?? null, q?.prevClose ?? null),
          currency: q?.currency ?? null,
        } satisfies EquityQuote;
      }),
    );
    return rows;
  });
}

export async function fetchBonds(): Promise<BondQuote[]> {
  return withCache("markets:bonds", 60_000, async () => {
    const rows = await Promise.all(
      BOND_UNIVERSE.map(async (row) => {
        const q = await fetchYahooQuote(row.symbol);
        return {
          symbol: row.symbol,
          name: row.name,
          region: row.region,
          yieldPct: q?.price ?? null,
          prevClose: q?.prevClose ?? null,
          changePts: changePts(q?.price ?? null, q?.prevClose ?? null),
        } satisfies BondQuote;
      }),
    );
    return rows;
  });
}

export async function fetchRegionalFx(): Promise<RegionalFxPair[]> {
  return withCache("markets:fx", 60_000, async () => {
    const quotes = [...new Set(FX_PAIRS.map((p) => p.quote))];
    const res = await safeFetch(
      `https://api.frankfurter.app/latest?from=USD&to=${quotes.join(",")}`,
    );
    let rates: Record<string, number> = {};
    if (res) {
      try {
        const body = (await res.json()) as { rates?: Record<string, number> };
        rates = body.rates ?? {};
      } catch {
        rates = {};
      }
    }
    return FX_PAIRS.map((p) => ({
      base: p.base,
      quote: p.quote,
      rate: typeof rates[p.quote] === "number" ? rates[p.quote] : null,
      region: p.region,
      label: p.label,
    }));
  });
}

function decodeXmlText(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function parseRssItems(
  xml: string,
  limit: number,
): { title: string; link: string; pubDate: string | null }[] {
  const items: { title: string; link: string; pubDate: string | null }[] = [];
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  for (const block of blocks) {
    if (items.length >= limit) break;
    const titleM = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkM = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const dateM = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
    const title = titleM ? decodeXmlText(titleM[1]) : "";
    const link = linkM ? decodeXmlText(linkM[1]) : "";
    if (!title || !link) continue;
    items.push({
      title,
      link,
      pubDate: dateM ? decodeXmlText(dateM[1]) : null,
    });
  }
  return items;
}

const NEWS_FEEDS: {
  url: string;
  source: string;
  region: MarketRegion;
  limit: number;
}[] = [
  {
    url: "https://feeds.bbci.co.uk/news/business/rss.xml",
    source: "BBC Business",
    region: "global",
    limit: 8,
  },
  {
    url: "https://feeds.a.dj.com/rss/RSSMarketsMain.xml",
    source: "WSJ Markets",
    region: "americas",
    limit: 6,
  },
  {
    url: "https://www.scmp.com/rss/91/feed",
    source: "SCMP Business",
    region: "asiaPac",
    limit: 6,
  },
  {
    url: "https://asia.nikkei.com/rss/feed/nar",
    source: "Nikkei Asia",
    region: "asiaPac",
    limit: 6,
  },
  {
    url: "https://www.ecb.europa.eu/rss/press.html",
    source: "ECB Press",
    region: "europe",
    limit: 4,
  },
];

export async function fetchFinanceHeadlines(): Promise<FinanceHeadline[]> {
  return withCache("markets:headlines", 180_000, async () => {
    const batches = await Promise.all(
      NEWS_FEEDS.map(async (feed) => {
        const res = await safeFetch(feed.url, {
          timeoutMs: 12_000,
          headers: {
            Accept: "application/rss+xml, application/xml, text/xml, */*",
          },
        });
        if (!res) return [] as FinanceHeadline[];
        try {
          const xml = await res.text();
          return parseRssItems(xml, feed.limit).map((item) => ({
            ...item,
            region: feed.region,
            source: feed.source,
          }));
        } catch {
          return [] as FinanceHeadline[];
        }
      }),
    );
    const merged = batches.flat();
    // Stable de-dupe by title
    const seen = new Set<string>();
    const unique: FinanceHeadline[] = [];
    for (const h of merged) {
      const key = h.title.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(h);
    }
    return unique.slice(0, 28);
  });
}

/** Indicative macro calendar — not a live wire. Anchored relative to “today”. */
export function buildIndicativeEvents(now = new Date()): EconEvent[] {
  const startOfUtcDay = (d: Date) =>
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

  const isoNoon = (utcMs: number) =>
    new Date(utcMs + 12 * 3600_000).toISOString();

  const today = startOfUtcDay(now);
  const day = 86_400_000;

  // Next Friday (often NFP week) — approximate; honesty label in UI
  const dow = now.getUTCDay(); // 0 Sun
  const daysToFri = (5 - dow + 7) % 7 || 7;
  const nextFri = today + daysToFri * day;

  // Mid-month ECB-ish window
  const midMonth = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    Math.min(15, new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0),
    ).getUTCDate()),
  );
  const midMonthFuture =
    midMonth >= today ? midMonth : Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 15);

  // Late-month FOMC-ish window
  const lateMonth = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 26);
  const lateMonthFuture =
    lateMonth >= today
      ? lateMonth
      : Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 26);

  // Asia: BoJ-ish + China data window
  const asiaWindow = today + 4 * day;
  const euData = today + 2 * day;

  const events: EconEvent[] = [
    {
      id: "us-nfp-proxy",
      titleEn: "US employment report window (indicative)",
      titleZh: "美国就业数据窗口（示意）",
      region: "americas",
      when: isoNoon(nextFri),
      importance: "high",
      category: "data",
    },
    {
      id: "us-fomc-proxy",
      titleEn: "Fed policy decision window (indicative)",
      titleZh: "美联储决议窗口（示意）",
      region: "americas",
      when: isoNoon(lateMonthFuture),
      importance: "high",
      category: "policy",
    },
    {
      id: "ecb-proxy",
      titleEn: "ECB policy / press window (indicative)",
      titleZh: "欧央行决议/发布窗口（示意）",
      region: "europe",
      when: isoNoon(midMonthFuture),
      importance: "high",
      category: "policy",
    },
    {
      id: "eu-flash-cpi",
      titleEn: "Euro area inflation print window",
      titleZh: "欧元区通胀数据窗口",
      region: "europe",
      when: isoNoon(euData),
      importance: "medium",
      category: "data",
    },
    {
      id: "asia-boj-proxy",
      titleEn: "BoJ / Asia rates watch window",
      titleZh: "日本央行/亚洲利率观察窗口",
      region: "asiaPac",
      when: isoNoon(asiaWindow),
      importance: "high",
      category: "policy",
    },
    {
      id: "cn-activity",
      titleEn: "China activity / trade data window",
      titleZh: "中国景气与贸易数据窗口",
      region: "asiaPac",
      when: isoNoon(today + 6 * day),
      importance: "medium",
      category: "data",
    },
    {
      id: "global-settlement",
      titleEn: "Major equity index futures roll / settlement watch",
      titleZh: "主要股指期货换月/交割观察",
      region: "global",
      when: isoNoon(today + 3 * day),
      importance: "medium",
      category: "markets",
    },
  ];
  return events.sort((a, b) => a.when.localeCompare(b.when));
}

const HONESTY =
  "Equities/bonds: Yahoo public chart meta (delayed reference). FX: Frankfurter ECB reference. Headlines: public RSS. Events: indicative calendar — not a licensed terminal or live wire.";

export async function fetchMarketsBundle(): Promise<MarketsBundle> {
  const [equities, bonds, fx, headlines] = await Promise.all([
    fetchEquities(),
    fetchBonds(),
    fetchRegionalFx(),
    fetchFinanceHeadlines(),
  ]);
  const events = buildIndicativeEvents();
  const stale =
    equities.every((e) => e.price == null) &&
    bonds.every((b) => b.yieldPct == null) &&
    fx.every((f) => f.rate == null);

  return {
    equities,
    bonds,
    fx,
    headlines,
    events,
    fetchedAt: new Date().toISOString(),
    honesty: HONESTY,
    stale: stale || undefined,
  };
}
