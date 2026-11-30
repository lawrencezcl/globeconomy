export type LiveChannel =
  | "fx"
  | "quakes"
  | "quakesDay"
  | "weather"
  | "airQuality"
  | "news"
  | "iss"
  | "crypto"
  | "commodities";

export type LiveSourceMeta = {
  id: LiveChannel;
  labelEn: string;
  labelZh: string;
  live: boolean;
  attribution: string;
};

export const LIVE_SOURCE_META: LiveSourceMeta[] = [
  {
    id: "fx",
    labelEn: "USD reference FX (Frankfurter + Fawaz CDN failover)",
    labelZh: "美元参考汇率（Frankfurter，Fawaz CDN 备援）",
    live: true,
    attribution: "Frankfurter / fawazahmed0/exchange-api",
  },
  {
    id: "quakes",
    labelEn: "USGS earthquake feed",
    labelZh: "USGS 地震公开源",
    live: true,
    attribution: "USGS",
  },
  {
    id: "weather",
    labelEn: "World capital weather (Open-Meteo)",
    labelZh: "世界首都天气（Open-Meteo）",
    live: true,
    attribution: "Open-Meteo",
  },
  {
    id: "news",
    labelEn: "BBC World RSS headlines",
    labelZh: "BBC 世界新闻 RSS",
    live: true,
    attribution: "BBC",
  },
  {
    id: "iss",
    labelEn: "ISS position (Open Notify)",
    labelZh: "国际空间站位置（Open Notify）",
    live: true,
    attribution: "Open Notify",
  },
  {
    id: "crypto",
    labelEn: "Crypto spots (CoinGecko + Coinbase fallback)",
    labelZh: "加密现货（CoinGecko，Coinbase 备援）",
    live: true,
    attribution: "CoinGecko / Coinbase",
  },
  {
    id: "airQuality",
    labelEn: "Capital PM2.5 (Open-Meteo air-quality)",
    labelZh: "首都 PM2.5（Open-Meteo 空气质量）",
    live: true,
    attribution: "Open-Meteo",
  },
  {
    id: "quakesDay",
    labelEn: "USGS all-day quakes (top magnitude)",
    labelZh: "USGS 当日地震（按震级排序）",
    live: true,
    attribution: "USGS",
  },
  {
    id: "commodities",
    labelEn: "USD drift proxy (Frankfurter 7d — not futures)",
    labelZh: "美元走势代理（Frankfurter 7 日，非期货）",
    live: true,
    attribution: "Frankfurter.app",
  },
];

export const CACHE_TTL_MS: Record<LiveChannel, number> = {
  fx: 60_000,
  quakes: 120_000,
  quakesDay: 120_000,
  weather: 300_000,
  airQuality: 300_000,
  news: 180_000,
  iss: 10_000,
  crypto: 30_000,
  commodities: 300_000,
};

export type FxSnapshot = {
  base: string;
  date: string;
  rates: Record<string, number>;
  provider: string;
  stale?: boolean;
};

export type QuakeFeature = {
  id: string;
  mag: number | null;
  place: string | null;
  lat: number;
  lng: number;
  time: number;
};

export type QuakesSnapshot = {
  features: QuakeFeature[];
  feed: string;
  stale?: boolean;
};

export type CapitalWeather = {
  city: string;
  lat: number;
  lng: number;
  tempC: number | null;
  windKmh: number | null;
  weatherCode: number | null;
};

export type WeatherSnapshot = {
  capitals: CapitalWeather[];
  stale?: boolean;
};

export type NewsItem = {
  title: string;
  link: string;
  pubDate: string | null;
};

export type NewsSnapshot = {
  items: NewsItem[];
  source: string;
  stale?: boolean;
};

export type IssSnapshot = {
  lat: number;
  lng: number;
  timestamp: number;
  stale?: boolean;
};

export type CryptoSpot = {
  pair: string;
  amount: number | null;
  currency: string;
  changePct24h?: number | null;
  provider?: string;
};

export type CryptoPulseSnapshot = {
  spots: CryptoSpot[];
  disclaimer: string;
  provider?: string;
  stale?: boolean;
};

export type CapitalAirQuality = {
  city: string;
  lat: number;
  lng: number;
  pm25: number | null;
};

export type AirQualitySnapshot = {
  capitals: CapitalAirQuality[];
  stale?: boolean;
};

export type CommodityProxyPoint = {
  id: string;
  label: string;
  latest: number | null;
  changePct7d: number | null;
};

export type CommoditiesProxySnapshot = {
  points: CommodityProxyPoint[];
  base: string;
  provider: string;
  honestyNote: string;
  stale?: boolean;
};

export type LiveBundle = {
  fx: FxSnapshot | null;
  quakes: QuakesSnapshot | null;
  quakesDay: QuakesSnapshot | null;
  weather: WeatherSnapshot | null;
  airQuality: AirQualitySnapshot | null;
  news: NewsSnapshot | null;
  iss: IssSnapshot | null;
  crypto: CryptoPulseSnapshot | null;
  commodities: CommoditiesProxySnapshot | null;
  fetchedAt: string;
  sources: LiveSourceMeta[];
};

export type LiveStreamEvent = {
  channel: LiveChannel;
  payload:
    | FxSnapshot
    | QuakesSnapshot
    | WeatherSnapshot
    | AirQualitySnapshot
    | NewsSnapshot
    | IssSnapshot
    | CryptoPulseSnapshot
    | CommoditiesProxySnapshot
    | null;
  ts: number;
};

/** Live Ops weather / air-quality capitals (~24; cinema uses lib/cinema/capitals.ts). */
const WORLD_CAPITALS: { city: string; lat: number; lng: number }[] = [
  { city: "Washington", lat: 38.9072, lng: -77.0369 },
  { city: "London", lat: 51.5074, lng: -0.1278 },
  { city: "Paris", lat: 48.8566, lng: 2.3522 },
  { city: "Berlin", lat: 52.52, lng: 13.405 },
  { city: "Tokyo", lat: 35.6762, lng: 139.6503 },
  { city: "Beijing", lat: 39.9042, lng: 116.4074 },
  { city: "New Delhi", lat: 28.6139, lng: 77.209 },
  { city: "Moscow", lat: 55.7558, lng: 37.6173 },
  { city: "Brasília", lat: -15.7975, lng: -47.8919 },
  { city: "Cairo", lat: 30.0444, lng: 31.2357 },
  { city: "Canberra", lat: -35.2809, lng: 149.13 },
  { city: "Ottawa", lat: 45.4215, lng: -75.6972 },
  { city: "Pretoria", lat: -25.7479, lng: 28.2293 },
  { city: "Mexico City", lat: 19.4326, lng: -99.1332 },
  { city: "Seoul", lat: 37.5665, lng: 126.978 },
  { city: "Jakarta", lat: -6.2088, lng: 106.8456 },
  { city: "Ankara", lat: 39.9334, lng: 32.8597 },
  { city: "Riyadh", lat: 24.7136, lng: 46.6753 },
  { city: "Buenos Aires", lat: -34.6037, lng: -58.3816 },
  { city: "Abuja", lat: 9.0765, lng: 7.3986 },
  { city: "Rome", lat: 41.9028, lng: 12.4964 },
  { city: "Madrid", lat: 40.4168, lng: -3.7038 },
  { city: "Warsaw", lat: 52.2297, lng: 21.0122 },
  { city: "Bangkok", lat: 13.7563, lng: 100.5018 },
];

const FX_TARGETS = ["EUR", "CNY", "JPY", "GBP"] as const;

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
  const timeoutMs = init?.timeoutMs ?? 8_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json, text/xml, application/xml, */*",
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

const FX_FALLBACK: FxSnapshot = {
  base: "USD",
  date: "demo",
  rates: { EUR: 0.92, CNY: 7.24, JPY: 149.5, GBP: 0.79 },
  provider: "fallback",
  stale: true,
};

export async function fetchFx(): Promise<FxSnapshot | null> {
  return withCache("fx", CACHE_TTL_MS.fx, async () => {
    const to = FX_TARGETS.join(",");
    const res = await safeFetch(
      `https://api.frankfurter.app/latest?from=USD&to=${to}`,
    );
    if (!res) return FX_FALLBACK;
    try {
      const body = (await res.json()) as {
        base?: string;
        date?: string;
        rates?: Record<string, number>;
      };
      if (!body.rates) return FX_FALLBACK;
      const rates: Record<string, number> = {};
      for (const q of FX_TARGETS) {
        if (typeof body.rates[q] === "number") rates[q] = body.rates[q];
      }
      if (!Object.keys(rates).length) return FX_FALLBACK;
      return {
        base: body.base ?? "USD",
        date: body.date ?? new Date().toISOString().slice(0, 10),
        rates,
        provider: "Frankfurter.app",
      };
    } catch {
      return FX_FALLBACK;
    }
  });
}

function mapQuakes(
  geojson: {
    features?: {
      id?: string;
      properties?: {
        mag?: number | null;
        place?: string | null;
        time?: number;
      };
      geometry?: { coordinates?: [number, number, number?] };
    }[];
  },
  opts?: { limit?: number; sortByMag?: boolean },
): QuakeFeature[] {
  const out: QuakeFeature[] = [];
  for (const f of geojson.features ?? []) {
    const coords = f.geometry?.coordinates;
    if (!coords || coords.length < 2) continue;
    const [lng, lat] = coords;
    out.push({
      id: String(f.id ?? `${lat}-${lng}-${f.properties?.time ?? 0}`),
      mag: f.properties?.mag ?? null,
      place: f.properties?.place ?? null,
      lat,
      lng,
      time: f.properties?.time ?? 0,
    });
  }
  if (opts?.sortByMag) {
    out.sort((a, b) => (b.mag ?? 0) - (a.mag ?? 0));
  }
  const limit = opts?.limit ?? 12;
  return out.slice(0, limit);
}

const USGS_SIGNIFICANT =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_week.geojson";
const USGS_ALL_DAY =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson";

export async function fetchQuakes(): Promise<QuakesSnapshot | null> {
  return withCache("quakes", CACHE_TTL_MS.quakes, async () => {
    const res = await safeFetch(USGS_SIGNIFICANT);
    if (!res) {
      return { features: [], feed: "significant_week.geojson", stale: true };
    }
    try {
      const body = await res.json();
      const features = mapQuakes(body, { limit: 12 });
      return {
        features,
        feed: "significant_week.geojson",
        stale: features.length === 0,
      };
    } catch {
      return { features: [], feed: "significant_week.geojson", stale: true };
    }
  });
}

export async function fetchQuakesDay(): Promise<QuakesSnapshot | null> {
  return withCache("quakesDay", CACHE_TTL_MS.quakesDay, async () => {
    const res = await safeFetch(USGS_ALL_DAY);
    if (!res) {
      return { features: [], feed: "all_day.geojson", stale: true };
    }
    try {
      const body = await res.json();
      const features = mapQuakes(body, { limit: 8, sortByMag: true });
      return {
        features,
        feed: "all_day.geojson",
        stale: features.length === 0,
      };
    } catch {
      return { features: [], feed: "all_day.geojson", stale: true };
    }
  });
}

export async function fetchWeather(): Promise<WeatherSnapshot | null> {
  return withCache("weather", CACHE_TTL_MS.weather, async () => {
    const lats = WORLD_CAPITALS.map((c) => c.lat).join(",");
    const lngs = WORLD_CAPITALS.map((c) => c.lng).join(",");
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}` +
      `&current=temperature_2m,wind_speed_10m,weather_code&timezone=auto`;
    const res = await safeFetch(url, { timeoutMs: 8_000 });
    if (!res) {
      return {
        capitals: WORLD_CAPITALS.map((c) => ({
          ...c,
          tempC: null,
          windKmh: null,
          weatherCode: null,
        })),
        stale: true,
      };
    }
    try {
      const body = (await res.json()) as
        | { current?: { temperature_2m?: number; wind_speed_10m?: number; weather_code?: number } }[]
        | { current?: { temperature_2m?: number; wind_speed_10m?: number; weather_code?: number } };
      const rows = Array.isArray(body) ? body : [body];
      const capitals: CapitalWeather[] = WORLD_CAPITALS.map((c, i) => {
        const current = rows[i]?.current;
        return {
          city: c.city,
          lat: c.lat,
          lng: c.lng,
          tempC: current?.temperature_2m ?? null,
          windKmh: current?.wind_speed_10m ?? null,
          weatherCode: current?.weather_code ?? null,
        };
      });
      if (capitals.every((c) => c.tempC == null)) {
        return { capitals, stale: true };
      }
      return { capitals };
    } catch {
      return {
        capitals: WORLD_CAPITALS.map((c) => ({
          ...c,
          tempC: null,
          windKmh: null,
          weatherCode: null,
        })),
        stale: true,
      };
    }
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

function parseRssItems(xml: string, limit = 12): NewsItem[] {
  const items: NewsItem[] = [];
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  for (const block of blocks) {
    if (items.length >= limit) break;
    const titleM = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkM = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const dateM = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
    const title = titleM ? decodeXmlText(titleM[1]) : "";
    const rawLink = linkM ? decodeXmlText(linkM[1]) : "";
    let link = "";
    try {
      const u = new URL(rawLink.trim());
      if (u.protocol === "http:" || u.protocol === "https:") link = u.toString();
    } catch {
      link = "";
    }
    if (!title || !link) continue;
    items.push({
      title,
      link,
      pubDate: dateM ? decodeXmlText(dateM[1]) : null,
    });
  }
  return items;
}

export async function fetchNews(): Promise<NewsSnapshot | null> {
  return withCache("news", CACHE_TTL_MS.news, async () => {
    const sources = [
      "https://feeds.bbci.co.uk/news/world/rss.xml",
      "https://www.reutersagency.com/feed/?best-topics=business-finance&post_type=best",
    ];
    for (const source of sources) {
      const res = await safeFetch(source, {
        headers: { Accept: "application/rss+xml, application/xml, text/xml" },
      });
      if (!res) continue;
      try {
        const xml = await res.text();
        const items = parseRssItems(xml);
        if (items.length) {
          return {
            items,
            source: source.includes("bbci") ? "BBC World" : "Reuters",
          };
        }
      } catch {
        /* next */
      }
    }
    return { items: [], source: "none", stale: true };
  });
}

const ISS_FALLBACK: IssSnapshot = {
  lat: 0,
  lng: 0,
  timestamp: 0,
  stale: true,
};

const CRYPTO_DISCLAIMER =
  "Spot references from CoinGecko (primary) / Coinbase (fallback) — not trading advice.";

async function fetchCoinbaseSpot(pair: string): Promise<CryptoSpot> {
  const res = await safeFetch(`https://api.coinbase.com/v2/prices/${pair}/spot`);
  if (!res) return { pair, amount: null, currency: "USD", provider: "coinbase" };
  try {
    const body = (await res.json()) as {
      data?: { amount?: string; base?: string; currency?: string };
    };
    const amount = body.data?.amount
      ? Number.parseFloat(body.data.amount)
      : null;
    return {
      pair,
      amount: amount != null && Number.isFinite(amount) ? amount : null,
      currency: body.data?.currency ?? "USD",
      changePct24h: null,
      provider: "coinbase",
    };
  } catch {
    return {
      pair,
      amount: null,
      currency: "USD",
      changePct24h: null,
      provider: "coinbase",
    };
  }
}

export async function fetchCrypto(): Promise<CryptoPulseSnapshot | null> {
  return withCache("crypto", CACHE_TTL_MS.crypto, async () => {
    const { fetchCoinGeckoMarkets } = await import("@/lib/open-apis/coingecko");
    const gecko = await fetchCoinGeckoMarkets();
    if (gecko?.some((s) => s.amount != null)) {
      return {
        spots: gecko.map((s) => ({
          pair: s.pair,
          amount: s.amount,
          currency: s.currency,
          changePct24h: s.changePct24h,
          provider: "coingecko",
        })),
        disclaimer: CRYPTO_DISCLAIMER,
        provider: "CoinGecko",
        stale: gecko.every((s) => s.amount == null) || undefined,
      };
    }
    const spots = await Promise.all([
      fetchCoinbaseSpot("BTC-USD"),
      fetchCoinbaseSpot("ETH-USD"),
    ]);
    const stale = spots.every((s) => s.amount == null);
    return {
      spots,
      disclaimer: CRYPTO_DISCLAIMER,
      provider: "Coinbase",
      stale: stale || undefined,
    };
  });
}

export async function fetchAirQuality(): Promise<AirQualitySnapshot | null> {
  return withCache("airQuality", CACHE_TTL_MS.airQuality, async () => {
    const empty = (): AirQualitySnapshot => ({
      capitals: WORLD_CAPITALS.map((c) => ({ ...c, pm25: null })),
      stale: true,
    });
    const lats = WORLD_CAPITALS.map((c) => c.lat).join(",");
    const lngs = WORLD_CAPITALS.map((c) => c.lng).join(",");
    const url =
      `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}` +
      `&longitude=${lngs}&current=pm2_5&timezone=auto`;
    const res = await safeFetch(url, { timeoutMs: 20_000 });
    if (!res) return empty();
    try {
      const body = (await res.json()) as
        | { current?: { pm2_5?: number } }[]
        | { current?: { pm2_5?: number } };
      const rows = Array.isArray(body) ? body : [body];
      const capitals: CapitalAirQuality[] = WORLD_CAPITALS.map((c, i) => ({
        city: c.city,
        lat: c.lat,
        lng: c.lng,
        pm25: rows[i]?.current?.pm2_5 ?? null,
      }));
      if (capitals.every((c) => c.pm25 == null)) return { capitals, stale: true };
      return { capitals };
    } catch {
      return empty();
    }
  });
}

const COMMODITY_FX_TARGETS = [
  { id: "EUR", label: "USD→EUR (G7 proxy)" },
  { id: "CHF", label: "USD→CHF (safe-haven proxy)" },
  { id: "GBP", label: "USD→GBP" },
] as const;

function pctChange(from: number, to: number): number | null {
  if (!from || !Number.isFinite(from) || !Number.isFinite(to)) return null;
  return ((to - from) / from) * 100;
}

export async function fetchCommoditiesProxy(): Promise<CommoditiesProxySnapshot | null> {
  return withCache("commodities", CACHE_TTL_MS.commodities, async () => {
    const honestyNote =
      "No free commodity futures feed (no API key). 7-day USD cross-rate drift via Frankfurter — not oil/gold prices.";
    const end = new Date();
    const start = new Date(end);
    start.setDate(start.getDate() - 7);
    const fmt = (d: Date) => d.toISOString().slice(0, 10);
    const to = COMMODITY_FX_TARGETS.map((t) => t.id).join(",");
    const url = `https://api.frankfurter.app/${fmt(start)}..${fmt(end)}?from=USD&to=${to}`;
    const res = await safeFetch(url, { timeoutMs: 15_000 });
    if (!res) {
      return {
        points: COMMODITY_FX_TARGETS.map((t) => ({
          id: t.id,
          label: t.label,
          latest: null,
          changePct7d: null,
        })),
        base: "USD",
        provider: "Frankfurter.app",
        honestyNote,
        stale: true,
      };
    }
    try {
      const body = (await res.json()) as {
        rates?: Record<string, Record<string, number>>;
      };
      const rates = body.rates;
      if (!rates) {
        return {
          points: COMMODITY_FX_TARGETS.map((t) => ({
            id: t.id,
            label: t.label,
            latest: null,
            changePct7d: null,
          })),
          base: "USD",
          provider: "Frankfurter.app",
          honestyNote,
          stale: true,
        };
      }
      const dates = Object.keys(rates).sort();
      const firstDate = dates[0];
      const lastDate = dates[dates.length - 1];
      const points: CommodityProxyPoint[] = COMMODITY_FX_TARGETS.map((t) => {
        const first = firstDate ? rates[firstDate]?.[t.id] : undefined;
        const last = lastDate ? rates[lastDate]?.[t.id] : undefined;
        return {
          id: t.id,
          label: t.label,
          latest: typeof last === "number" ? last : null,
          changePct7d:
            typeof first === "number" && typeof last === "number"
              ? pctChange(first, last)
              : null,
        };
      });
      if (points.every((p) => p.latest == null)) {
        return {
          points,
          base: "USD",
          provider: "Frankfurter.app",
          honestyNote,
          stale: true,
        };
      }
      return {
        points,
        base: "USD",
        provider: "Frankfurter.app",
        honestyNote,
      };
    } catch {
      return {
        points: COMMODITY_FX_TARGETS.map((t) => ({
          id: t.id,
          label: t.label,
          latest: null,
          changePct7d: null,
        })),
        base: "USD",
        provider: "Frankfurter.app",
        honestyNote,
        stale: true,
      };
    }
  });
}

export async function fetchIss(): Promise<IssSnapshot | null> {
  return withCache("iss", CACHE_TTL_MS.iss, async () => {
    const urls = [
      "https://api.open-notify.org/iss-now.json",
      "http://api.open-notify.org/iss-now.json",
    ];
    for (const url of urls) {
      const res = await safeFetch(url);
      if (!res) continue;
      try {
        const body = (await res.json()) as {
          iss_position?: { latitude?: string; longitude?: string };
          timestamp?: number;
        };
        const pos = body.iss_position;
        if (!pos?.latitude || !pos?.longitude) continue;
        return {
          lat: Number.parseFloat(pos.latitude),
          lng: Number.parseFloat(pos.longitude),
          timestamp: body.timestamp ?? Math.floor(Date.now() / 1000),
        };
      } catch {
        /* try http */
      }
    }
    return ISS_FALLBACK;
  });
}

export async function fetchLiveBundle(): Promise<LiveBundle> {
  const [
    fx,
    quakes,
    quakesDay,
    weather,
    airQuality,
    news,
    iss,
    crypto,
    commodities,
  ] = await Promise.all([
    fetchFx(),
    fetchQuakes(),
    fetchQuakesDay(),
    fetchWeather(),
    fetchAirQuality(),
    fetchNews(),
    fetchIss(),
    fetchCrypto(),
    fetchCommoditiesProxy(),
  ]);
  return {
    fx,
    quakes,
    quakesDay,
    weather,
    airQuality,
    news,
    iss,
    crypto,
    commodities,
    fetchedAt: new Date().toISOString(),
    sources: LIVE_SOURCE_META,
  };
}

export async function fetchLiveChannel(
  channel: LiveChannel,
): Promise<LiveStreamEvent["payload"]> {
  switch (channel) {
    case "fx":
      return fetchFx();
    case "quakes":
      return fetchQuakes();
    case "quakesDay":
      return fetchQuakesDay();
    case "weather":
      return fetchWeather();
    case "airQuality":
      return fetchAirQuality();
    case "news":
      return fetchNews();
    case "iss":
      return fetchIss();
    case "crypto":
      return fetchCrypto();
    case "commodities":
      return fetchCommoditiesProxy();
    default:
      return null;
  }
}

export const LIVE_STREAM_CHANNELS: LiveChannel[] = [
  "iss",
  "crypto",
  "fx",
  "weather",
  "airQuality",
  "news",
  "quakes",
  "quakesDay",
  "commodities",
];