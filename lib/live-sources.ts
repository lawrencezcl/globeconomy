export type LiveChannel = "fx" | "quakes" | "weather" | "news" | "iss";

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
    labelEn: "USD reference FX (open ECB/Frankfurter feed)",
    labelZh: "美元参考汇率（Frankfurter 开放数据）",
    live: true,
    attribution: "Frankfurter.app",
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
];

export const CACHE_TTL_MS: Record<LiveChannel, number> = {
  fx: 60_000,
  quakes: 120_000,
  weather: 300_000,
  news: 180_000,
  iss: 10_000,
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

export type LiveBundle = {
  fx: FxSnapshot | null;
  quakes: QuakesSnapshot | null;
  weather: WeatherSnapshot | null;
  news: NewsSnapshot | null;
  iss: IssSnapshot | null;
  fetchedAt: string;
  sources: LiveSourceMeta[];
};

export type LiveStreamEvent = {
  channel: LiveChannel;
  payload:
    | FxSnapshot
    | QuakesSnapshot
    | WeatherSnapshot
    | NewsSnapshot
    | IssSnapshot
    | null;
  ts: number;
};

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
  const timeoutMs = init?.timeoutMs ?? 12_000;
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

function mapQuakes(geojson: {
  features?: {
    id?: string;
    properties?: {
      mag?: number | null;
      place?: string | null;
      time?: number;
    };
    geometry?: { coordinates?: [number, number, number?] };
  }[];
}): QuakeFeature[] {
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
    if (out.length >= 12) break;
  }
  return out;
}

export async function fetchQuakes(): Promise<QuakesSnapshot | null> {
  return withCache("quakes", CACHE_TTL_MS.quakes, async () => {
    const feeds = [
      "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_week.geojson",
      "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson",
    ];
    for (const feed of feeds) {
      const res = await safeFetch(feed);
      if (!res) continue;
      try {
        const body = await res.json();
        const features = mapQuakes(body);
        if (features.length) {
          return { features, feed: feed.split("/").pop() ?? "usgs" };
        }
      } catch {
        /* try next feed */
      }
    }
    return { features: [], feed: "none", stale: true };
  });
}

export async function fetchWeather(): Promise<WeatherSnapshot | null> {
  return withCache("weather", CACHE_TTL_MS.weather, async () => {
    const lats = WORLD_CAPITALS.map((c) => c.lat).join(",");
    const lngs = WORLD_CAPITALS.map((c) => c.lng).join(",");
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}` +
      `&current=temperature_2m,wind_speed_10m,weather_code&timezone=auto`;
    const res = await safeFetch(url, { timeoutMs: 15_000 });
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
  const [fx, quakes, weather, news, iss] = await Promise.all([
    fetchFx(),
    fetchQuakes(),
    fetchWeather(),
    fetchNews(),
    fetchIss(),
  ]);
  return {
    fx,
    quakes,
    weather,
    news,
    iss,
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
    case "weather":
      return fetchWeather();
    case "news":
      return fetchNews();
    case "iss":
      return fetchIss();
    default:
      return null;
  }
}

export const LIVE_STREAM_CHANNELS: LiveChannel[] = [
  "iss",
  "fx",
  "weather",
  "news",
  "quakes",
];