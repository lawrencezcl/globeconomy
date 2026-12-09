import { getDeepCountry } from "@/lib/deep-server";
import { getCapitalCoords } from "@/lib/capitals";
import { currencyForIso3 } from "@/lib/living-currency";
import {
  getCountryRadarProfile,
  getWorldMedianProfile,
} from "@/lib/living-radar";
import { fetchFrankfurterRates } from "@/lib/markets/fx";
import { fetchNews, fetchQuakes } from "@/lib/live-sources";
import { fetchUkCarbonIntensity } from "@/lib/open-apis/carbon-intensity";
import { getCountryMeta } from "@/lib/open-apis/country-meta";
import { fetchImfWeoForIso3 } from "@/lib/open-apis/imf-datamapper";
import { fetchHolidaysForIso3 } from "@/lib/open-apis/nager-holidays";
import { fetchSunriseSunset } from "@/lib/open-apis/sunrise-sunset";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type LivingPayload = {
  iso: string;
  countryName: string | null;
  coords: {
    lat: number;
    lon: number;
    capital: string;
    match: "exact" | "nearest";
  };
  meta: Awaited<ReturnType<typeof getCountryMeta>>;
  holidays: { date: string; name: string; localName: string }[];
  radar: {
    world: ReturnType<typeof getWorldMedianProfile>;
    country: ReturnType<typeof getCountryRadarProfile> | null;
  };
  weather: {
    tempC: number | null;
    weatherCode: number | null;
    honesty: string;
  };
  air: {
    pm25: number | null;
    europeanAqi: number | null;
    honesty: string;
  };
  sun: {
    sunrise: string | null;
    sunset: string | null;
    dayLengthSec: number | null;
    honesty: string;
  };
  growth: {
    year: number | null;
    value: number | null;
    isForecast: boolean;
    honesty: string;
  };
  carbon: {
    actual: number | null;
    index: string | null;
    honesty: string;
  } | null;
  fx: {
    currency: string;
    usdPerUnit: number | null;
    provider: string;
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
  try {
    const res = await fetchWithTimeout(url.toString(), { timeoutMs: 8_000 });
    if (!res.ok) return { tempC: null, weatherCode: null };
    const json = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number };
    };
    return {
      tempC: json.current?.temperature_2m ?? null,
      weatherCode: json.current?.weather_code ?? null,
    };
  } catch {
    return { tempC: null, weatherCode: null };
  }
}

async function fetchCapitalAir(lat: number, lon: number) {
  const url =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}` +
    `&longitude=${lon}&current=pm2_5,european_aqi&timezone=auto`;
  try {
    const res = await fetchWithTimeout(url, { timeoutMs: 8_000 });
    if (!res.ok) return { pm25: null, europeanAqi: null };
    const json = (await res.json()) as {
      current?: { pm2_5?: number; european_aqi?: number };
    };
    return {
      pm25: json.current?.pm2_5 ?? null,
      europeanAqi: json.current?.european_aqi ?? null,
    };
  } catch {
    return { pm25: null, europeanAqi: null };
  }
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

  const [
    weatherRaw,
    airRaw,
    sunRaw,
    quakeSnap,
    newsSnap,
    meta,
    holidays,
    currency,
    imf,
    carbon,
  ] = await Promise.all([
    fetchWeather(coords.lat, coords.lon),
    fetchCapitalAir(coords.lat, coords.lon),
    fetchSunriseSunset(coords.lat, coords.lon),
    fetchQuakes(),
    fetchNews(),
    getCountryMeta(iso),
    fetchHolidaysForIso3(iso, 45),
    Promise.resolve(currencyForIso3(iso)),
    fetchImfWeoForIso3(iso, ["NGDP_RPCH"]),
    iso === "GBR" ? fetchUkCarbonIntensity() : Promise.resolve(null),
  ]);

  let fxRaw: {
    currency: string;
    usdPerUnit: number | null;
    provider: string;
  } | null = null;
  if (currency) {
    if (currency === "USD") {
      fxRaw = { currency: "USD", usdPerUnit: 1, provider: "anchor" };
    } else {
      const rates = await fetchFrankfurterRates([currency]);
      const perUsd = rates.rates[currency];
      fxRaw = {
        currency,
        usdPerUnit:
          perUsd != null && perUsd !== 0
            ? Math.round((1 / perUsd) * 1e6) / 1e6
            : null,
        provider: rates.provider,
      };
    }
  }

  const quakeCount = (quakeSnap?.features ?? []).filter((q) => {
    if ((q.mag ?? 0) < 4) return false;
    return haversineKm(coords.lat, coords.lon, q.lat, q.lng) <= 1500;
  }).length;

  const needles = [
    countryName?.toLowerCase(),
    meta?.nameEn?.toLowerCase(),
    meta?.nameZh?.toLowerCase(),
    iso.toLowerCase(),
  ].filter(Boolean) as string[];

  const matched = (newsSnap?.items ?? [])
    .map((i) => i.title)
    .filter((t) => {
      const lower = t.toLowerCase();
      return needles.some((n) => n && lower.includes(n));
    });

  const growthPts = imf.points.filter((p) => p.indicatorId === "NGDP_RPCH");
  const yearNow = new Date().getUTCFullYear();
  // Prefer current calendar year, else nearest realized, else nearest forecast.
  const growthLatest =
    growthPts.find((p) => p.year === yearNow) ??
    [...growthPts].reverse().find((p) => !p.isForecast) ??
    growthPts.find((p) => p.year === yearNow + 1) ??
    (growthPts.length ? growthPts[growthPts.length - 1] : null);

  const payload: LivingPayload = {
    iso,
    countryName: countryName ?? meta?.nameEn ?? null,
    coords: {
      lat: coords.lat,
      lon: coords.lon,
      capital: coords.capital,
      match: coords.match,
    },
    meta,
    holidays: holidays.map((h) => ({
      date: h.date,
      name: h.name,
      localName: h.localName,
    })),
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
    air: {
      ...airRaw,
      honesty:
        "Open-Meteo air-quality current PM2.5 / European AQI at capital coords.",
    },
    sun: {
      sunrise: sunRaw?.sunrise ?? null,
      sunset: sunRaw?.sunset ?? null,
      dayLengthSec: sunRaw?.dayLengthSec ?? null,
      honesty: "sunrise-sunset.org civil sunrise/sunset at capital (UTC times).",
    },
    growth: {
      year: growthLatest?.year ?? null,
      value: growthLatest?.value ?? null,
      isForecast: growthLatest?.isForecast ?? false,
      honesty:
        "IMF DataMapper WEO real GDP growth; forecast years labeled honestly.",
    },
    carbon:
      iso === "GBR"
        ? {
            actual: carbon?.actual ?? carbon?.forecast ?? null,
            index: carbon?.index ?? null,
            honesty:
              "UK National Grid Carbon Intensity API — GB grid only, not national footprint.",
          }
        : null,
    fx: fxRaw
      ? {
          currency: fxRaw.currency,
          usdPerUnit: fxRaw.usdPerUnit,
          provider: fxRaw.provider,
          honesty:
            fxRaw.currency === "USD"
              ? "USD anchor—no conversion."
              : `${fxRaw.provider} reference rate; not a live trading quote.`,
        }
      : null,
    quakes: {
      count: quakeCount,
      honesty:
        "USGS M4+ from shared live cache within 1500 km of capital (last feed window).",
    },
    news: {
      matches: matched.length,
      headlines: matched.slice(0, 4),
      honesty:
        "Headlines from shared Live news cache (BBC RSS) — substring match on country names; misses aliases.",
    },
    fetchedAt: new Date().toISOString(),
  };

  return Response.json(payload, {
    headers: {
      "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
    },
  });
}
