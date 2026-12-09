import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import { getCountryNameByIso3 } from "@/lib/country-names";

export type WikiCountryBrief = {
  title: string;
  description: string | null;
  extract: string;
  thumbnailUrl: string | null;
  pageUrl: string;
  source: string;
};

const WIKI_OVERRIDES_EN: Record<string, string> = {
  USA: "United_States",
  GBR: "United_Kingdom",
  KOR: "South_Korea",
  RUS: "Russia",
  ARE: "United_Arab_Emirates",
  TWN: "Taiwan",
  HKG: "Hong_Kong",
  VNM: "Vietnam",
  IRN: "Iran",
  TUR: "Turkey",
};

const SUPPORTED_WIKI_LANGS = new Set(["zh", "en", "ja", "ko", "es", "fr", "de", "ar"]);

function wikiLangForLocale(locale: string): string {
  const short = (locale || "en").split("-")[0].toLowerCase();
  return SUPPORTED_WIKI_LANGS.has(short) ? short : "en";
}

const WIKI_HEADERS = {
  Accept: "application/json",
  "User-Agent": "GlobeConomy/1.0 (+https://globeconomy.world)",
};

async function fetchZhCnActionSummary(title: string): Promise<WikiCountryBrief | null> {
  const url =
    `https://zh.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages|description&exintro=1&explaintext=1&exchars=360&piprop=thumbnail&pithumbsize=240&redirects=1&variant=zh-cn&format=json&formatversion=2&titles=${encodeURIComponent(title)}`;
  const res = await fetchWithTimeout(url, {
    timeoutMs: 3_500,
    headers: WIKI_HEADERS,
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    query?: {
      pages?: Array<{
        missing?: boolean;
        title?: string;
        description?: string;
        extract?: string;
        thumbnail?: { source?: string };
      }>;
    };
  };
  const page = data.query?.pages?.[0];
  if (!page || page.missing || !page.extract?.trim()) return null;
  const cleanTitle = page.title || title;
  return {
    title: cleanTitle,
    description: page.description ?? null,
    extract: page.extract.trim(),
    thumbnailUrl: page.thumbnail?.source ?? null,
    pageUrl: `https://zh.wikipedia.org/zh-cn/${encodeURIComponent(cleanTitle.replace(/\s+/g, "_"))}`,
    source: "zh.wikipedia.org (zh-cn)",
  };
}

export async function fetchWikipediaBrief(
  iso3: string,
  countryName: string,
  locale = "en",
): Promise<WikiCountryBrief | null> {
  const upperIso = iso3.toUpperCase();
  const lang = wikiLangForLocale(locale);

  try {
    // E-2: Force Simplified Chinese (variant=zh-cn) for zh locale to prevent Traditional/Simplified mixing
    if (lang === "zh") {
      const zhTitle = getCountryNameByIso3(upperIso, "zh", countryName);
      const brief = await fetchZhCnActionSummary(zhTitle);
      if (brief) return brief;
      if (zhTitle !== countryName) {
        const fallbackZh = await fetchZhCnActionSummary(countryName);
        if (fallbackZh) return fallbackZh;
      }
    }

    const localizedTitle =
      lang === "en"
        ? WIKI_OVERRIDES_EN[upperIso] ?? countryName.trim().replace(/\s+/g, "_")
        : getCountryNameByIso3(upperIso, lang, countryName).trim().replace(/\s+/g, "_");

    const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(localizedTitle)}`;
    const res = await fetchWithTimeout(url, {
      timeoutMs: 3_500,
      headers: WIKI_HEADERS,
    });
    if (!res.ok) {
      if (lang !== "en") {
        return fetchWikipediaBrief(iso3, countryName, "en");
      }
      return null;
    }
    const data = (await res.json()) as {
      title?: string;
      description?: string;
      extract?: string;
      thumbnail?: { source?: string };
      content_urls?: { desktop?: { page?: string } };
    };
    if (!data.extract) return null;
    return {
      title: data.title ?? countryName,
      description: data.description ?? null,
      extract: data.extract,
      thumbnailUrl: data.thumbnail?.source ?? null,
      pageUrl:
        data.content_urls?.desktop?.page ??
        `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(localizedTitle)}`,
      source: `${lang}.wikipedia.org REST v1`,
    };
  } catch {
    return null;
  }
}
