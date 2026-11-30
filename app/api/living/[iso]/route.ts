import { getDeepCountry } from "@/lib/deep";
import { getCapitalCoords } from "@/lib/capitals";
import { currencyForIso3 } from "@/lib/living-currency";
import {
  getCountryRadarProfile,
  getWorldMedianProfile,
} from "@/lib/living-radar";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BBC_RSS = "https://feeds.bbci.co.uk/news/rss.xml";
const USGS_BASE =
  "https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson";

type LivingPayload = {
  iso: string;
  countryName: string | null;
  coords: {
    lat: number;
    lon: number;
    capital: string;
    match: "exact" | "nearest";
  };
  radar: {
    world: ReturnType<typeof getWorldMedianProfile>;
    country: ReturnType<typeof getCountryRadarProfile>;
  };
  weather: {
    tempC: number | null;
    weatherCode: number | null;
    honesty: string;
  };
  fx: {
    currency: string;
    usdPerUnit: number | null;
    honesty: string;
  } | null;
  quakes: {
    count: number;
    honesty: string;
  };
  news: {
    matches: number;
    headlines: string[];
    honesty: string;
  };
  fetchedAt: string;
};

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

async function fetchWeather(lat: number, lon: number) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("current", "temperature_2m,weather_code");
  url.searchParams.set("timezone", "auto");
  const res = await fetch(url, { next: { revalidate: 300 } });
  if (!res.ok) return { tempC: null, weatherCode: null };
  const json = (await res.json()) as {
    current?: { temperature_2m?: number; weather_code?: number };
  };
  return {
    tempC: json.current?.temperature_2m ?? null,
    weatherCode: json.current?.weather_code ?? null,
  };
}

async function fetchFx(currency: string) {
  if (currency === "USD") {
    return { usdPerUnit: 1, currency: "USD" };
  }
  const url = `https://api.frankfurter.app/latest?from=${currency}&to=USD`;
  const res = await fetch(url, { next: { revalidate: 3600 } });
  if (!res.ok) return { usdPerUnit: null, currency };
  const json = (await res.json()) as { rates?: { USD?: number } };
  return { usdPerUnit: json.rates?.USD ?? null, currency };
}

async function fetchQuakeCount(lat: number, lon: number) {
  const start = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const url = new URL(USGS_BASE);
  url.searchParams.set("starttime", start);
  url.searchParams.set("minmagnitude", "4");
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("maxradiuskm", "1500");
  const res = await fetch(url, { next: { revalidate: 600 } });
  if (!res.ok) return 0;
  const json = (await res.json()) as {
    features?: { geometry?: { coordinates?: [number, number] } }[];
  };
  const feats = json.features ?? [];
  return feats.filter((f) => {
    const coords = f.geometry?.coordinates;
    if (!coords) return false;
    const [qlon, qlat] = coords;
    return haversineKm(lat, lon, qlat, qlon) <= 1500;
  }).length;
}

async function fetchBbcMentions(countryEn: string) {
  const res = await fetch(BBC_RSS, { next: { revalidate: 900 } });
  if (!res.ok) return { matches: 0, headlines: [] as string[] };
  const xml = await res.text();
  const titles: string[] = [];
  const re = /<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>([^<]+)<\/title>/gi;
  let m: RegExpExecArray | null;
  const needle = countryEn.toLowerCase();
  while ((m = re.exec(xml))) {
    const t = (m[1] ?? m[2] ?? "").trim();
    if (!t || t === "BBC News") continue;
    titles.push(t);
  }
  const matched = titles.filter((t) => t.toLowerCase().includes(needle));
  return { matches: matched.length, headlines: matched.slice(0, 4) };
}

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ iso: string }> },
) {
  const { iso: rawIso } = await ctx.params;
  const iso = rawIso.toUpperCase();
  const deep = getDeepCountry(iso);
  const coords = getCapitalCoords(iso);
  const countryName = deep?.name ?? null;

  const [weatherRaw, quakeCount, news] = await Promise.all([
    fetchWeather(coords.lat, coords.lon),
    fetchQuakeCount(coords.lat, coords.lon),
    countryName
      ? fetchBbcMentions(countryName)
      : Promise.resolve({ matches: 0, headlines: [] as string[] }),
  ]);

  const currency = currencyForIso3(iso);
  const fxRaw = currency ? await fetchFx(currency) : null;

  const payload: LivingPayload = {
    iso,
    countryName,
    coords: {
      lat: coords.lat,
      lon: coords.lon,
      capital: coords.capital,
      match: coords.match,
    },
    radar: {
      world: getWorldMedianProfile(),
      country: iso === "WORLD" ? null : getCountryRadarProfile(iso),
    },
    weather: {
      ...weatherRaw,
      honesty:
        coords.match === "exact"
          ? "Open-Meteo current forecast at mapped capital—local conditions vary."
          : "Open-Meteo at nearest mapped capital proxy—not exact national capital.",
    },
    fx: fxRaw
      ? {
          currency: fxRaw.currency,
          usdPerUnit: fxRaw.usdPerUnit,
          honesty:
            fxRaw.currency === "USD"
              ? "USD anchor—no conversion."
              : "Frankfurter ECB reference rate; not a live trading quote.",
        }
      : null,
    quakes: {
      count: quakeCount,
      honesty:
        "USGS M4+ events within 1500 km of capital coords in the last 24h—best-effort radius filter.",
    },
    news: {
      matches: news.matches,
      headlines: news.headlines,
      honesty:
        "BBC RSS English headlines substring match on WDI country name—misses aliases & non-English.",
    },
    fetchedAt: new Date().toISOString(),
  };

  return Response.json(payload, {
    headers: { "Cache-Control": "private, max-age=60" },
  });
}