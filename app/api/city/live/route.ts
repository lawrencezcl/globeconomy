import { NextRequest, NextResponse } from "next/server";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

export const dynamic = "force-dynamic";

const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
};

function wikiHostForLocale(locale: string): string {
  const short = locale.split("-")[0].toLowerCase();
  if (["zh", "ja", "ko", "es", "fr", "de", "ar", "en"].includes(short)) {
    return `${short}.wikipedia.org`;
  }
  return "en.wikipedia.org";
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const lat = Number(sp.get("lat"));
  const lng = Number(sp.get("lng"));
  const name = (sp.get("name") || "").trim();
  const locale = (sp.get("locale") || "en").trim();

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return NextResponse.json({ error: "Invalid coordinates" }, { status: 400 });
  }

  const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code&daily=sunrise,sunset&timezone=auto&forecast_days=1`;
  const airUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&current=pm2_5,european_aqi`;

  const host = wikiHostForLocale(locale);
  const isZh = locale.split("-")[0].toLowerCase() === "zh";
  const localName = (sp.get("localName") || "").trim();
  const wikiHeaders = {
    Accept: "application/json",
    "User-Agent": "GlobeConomy/1.0 (+https://globeconomy.world)",
  };

  const targetTitle = localName || name;
  const primarySlug = encodeURIComponent(targetTitle.replace(/\s+/g, "_"));
  // E-2: Use MediaWiki Action API with variant=zh-cn for Simplified Chinese cities
  const wikiUrl = targetTitle
    ? isZh
      ? `https://zh.wikipedia.org/w/api.php?action=query&prop=extracts&exintro=1&explaintext=1&exchars=320&redirects=1&variant=zh-cn&format=json&formatversion=2&titles=${encodeURIComponent(targetTitle)}`
      : `https://${host}/api/rest_v1/page/summary/${primarySlug}`
    : null;

  const fallbackWikiUrl =
    name && host !== "en.wikipedia.org"
      ? `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name.replace(/\s+/g, "_"))}`
      : null;

  const [weatherRes, airRes, wikiRes, wikiFallbackRes] = await Promise.allSettled([
    fetchWithTimeout(weatherUrl, { timeoutMs: 3600 }),
    fetchWithTimeout(airUrl, { timeoutMs: 3600 }),
    wikiUrl ? fetchWithTimeout(wikiUrl, { timeoutMs: 3600, headers: wikiHeaders }) : Promise.resolve(null),
    fallbackWikiUrl
      ? fetchWithTimeout(fallbackWikiUrl, { timeoutMs: 3600, headers: wikiHeaders })
      : Promise.resolve(null),
  ]);

  let weather: {
    tempC: number | null;
    humidityPct: number | null;
    windKmh: number | null;
    wmoCode: number | null;
    sunrise: string | null;
    sunset: string | null;
  } | null = null;

  if (weatherRes.status === "fulfilled" && weatherRes.value?.ok) {
    try {
      const wj = (await weatherRes.value.json()) as {
        current?: {
          temperature_2m?: number;
          relative_humidity_2m?: number;
          wind_speed_10m?: number;
          weather_code?: number;
        };
        daily?: { sunrise?: string[]; sunset?: string[] };
      };
      weather = {
        tempC: wj.current?.temperature_2m ?? null,
        humidityPct: wj.current?.relative_humidity_2m ?? null,
        windKmh: wj.current?.wind_speed_10m ?? null,
        wmoCode: wj.current?.weather_code ?? null,
        sunrise: wj.daily?.sunrise?.[0] ?? null,
        sunset: wj.daily?.sunset?.[0] ?? null,
      };
    } catch {
      weather = null;
    }
  }

  let air: { pm25: number | null; aqi: number | null } | null = null;
  if (airRes.status === "fulfilled" && airRes.value?.ok) {
    try {
      const aj = (await airRes.value.json()) as {
        current?: { pm2_5?: number; european_aqi?: number };
      };
      air = {
        pm25: aj.current?.pm2_5 ?? null,
        aqi: aj.current?.european_aqi ?? null,
      };
    } catch {
      air = null;
    }
  }

  let wiki: { title: string; extract: string; url: string | null } | null = null;
  if (wikiRes.status === "fulfilled" && wikiRes.value?.ok) {
    try {
      if (isZh) {
        const data = (await wikiRes.value.json()) as {
          query?: { pages?: Array<{ missing?: boolean; title?: string; extract?: string }> };
        };
        const page = data.query?.pages?.[0];
        if (page && !page.missing && page.extract?.trim()) {
          const cleanTitle = page.title || targetTitle;
          wiki = {
            title: cleanTitle,
            extract: page.extract.trim().slice(0, 320),
            url: `https://zh.wikipedia.org/zh-cn/${encodeURIComponent(cleanTitle.replace(/\s+/g, "_"))}`,
          };
        }
      } else {
        const wk = (await wikiRes.value.json()) as {
          title?: string;
          extract?: string;
          content_urls?: { desktop?: { page?: string } };
        };
        if (wk.extract) {
          wiki = {
            title: wk.title || name,
            extract: wk.extract.slice(0, 320),
            url: wk.content_urls?.desktop?.page ?? null,
          };
        }
      }
    } catch {
      wiki = null;
    }
  }

  if (!wiki && wikiFallbackRes.status === "fulfilled" && wikiFallbackRes.value?.ok) {
    try {
      const wk = (await wikiFallbackRes.value.json()) as {
        title?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (wk.extract) {
        wiki = {
          title: wk.title || name,
          extract: wk.extract.slice(0, 320),
          url: wk.content_urls?.desktop?.page ?? null,
        };
      }
    } catch {
      wiki = null;
    }
  }

  return NextResponse.json(
    {
      weather,
      air,
      wiki,
      source: "Open-Meteo & Wikipedia",
    },
    { headers: CACHE_HEADERS },
  );
}
