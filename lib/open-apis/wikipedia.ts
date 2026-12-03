import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

export type WikiCountryBrief = {
  title: string;
  description: string | null;
  extract: string;
  thumbnailUrl: string | null;
  pageUrl: string;
  source: string;
};

const WIKI_OVERRIDES: Record<string, string> = {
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

export async function fetchWikipediaBrief(
  iso3: string,
  countryName: string,
  locale = "en",
): Promise<WikiCountryBrief | null> {
  const slug = WIKI_OVERRIDES[iso3.toUpperCase()] ?? countryName.trim().replace(/\s+/g, "_");
  const lang = locale.startsWith("zh") ? "zh" : "en";
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(slug)}`;
  try {
    const res = await fetchWithTimeout(url, {
      timeoutMs: 3_500,
      headers: {
        Accept: "application/json",
        "User-Agent": "GlobeConomy/1.0 (+https://globeconomy.world)",
      },
    });
    if (!res.ok) return null;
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
        `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(slug)}`,
      source: `${lang}.wikipedia.org REST v1`,
    };
  } catch {
    return null;
  }
}
