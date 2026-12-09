import type { Metadata } from "next";
import { routing } from "@/i18n/routing";

export const SITE_URL = "https://globeconomy.world";
export const SITE_NAME = "GlobeConomy";
export const OG_DEFAULT_IMAGE = "/og-default.png";

const OG_LOCALE_MAP: Record<string, string> = {
  en: "en_US",
  zh: "zh_CN",
  ja: "ja_JP",
  ko: "ko_KR",
  es: "es_ES",
  fr: "fr_FR",
  de: "de_DE",
  ar: "ar_AR",
};

/**
 * Builds canonical + full 9-way hreflang alternates matrix (8 locales + x-default).
 * subPath should be "" for homepage or "/c/JPN", "/compare", "/privacy", etc.
 */
export function buildAlternates(locale: string, subPath = ""): Metadata["alternates"] {
  const cleanSub = subPath ? (subPath.startsWith("/") ? subPath : `/${subPath}`) : "";
  const languages: Record<string, string> = {};
  for (const loc of routing.locales) {
    languages[loc] = `/${loc}${cleanSub}`;
  }
  languages["x-default"] = `/en${cleanSub}`;
  return {
    canonical: `/${locale}${cleanSub}`,
    languages,
  };
}

export function buildSeoMetadata(opts: {
  locale: string;
  subPath?: string;
  title: string;
  description: string;
  ogType?: "website" | "article";
}): Metadata {
  const { locale, subPath = "", title, description, ogType = "website" } = opts;
  const cleanSub = subPath ? (subPath.startsWith("/") ? subPath : `/${subPath}`) : "";
  const url = `${SITE_URL}/${locale}${cleanSub}`;
  const ogLocale = OG_LOCALE_MAP[locale] ?? "en_US";

  return {
    title,
    description,
    alternates: buildAlternates(locale, cleanSub),
    openGraph: {
      type: ogType,
      siteName: SITE_NAME,
      title,
      description,
      url,
      locale: ogLocale,
      images: [
        {
          url: OG_DEFAULT_IMAGE,
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} — ${title}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [OG_DEFAULT_IMAGE],
    },
  };
}
