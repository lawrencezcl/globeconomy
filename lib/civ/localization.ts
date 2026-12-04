import type { CivCity } from "./types";

export const SUPPORTED_LOCALES = ["en", "zh", "ja", "ko", "es", "fr", "de", "ar"] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const LOCALE_LABELS: Record<SupportedLocale, string> = {
  en: "English",
  zh: "中文",
  ja: "日本語",
  ko: "한국어",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  ar: "العربية",
};

export function isRtlLocale(locale: string): boolean {
  return locale === "ar" || locale.startsWith("ar-");
}

export function getLocalizedCityName(city: Pick<CivCity, "name" | "names">, locale: string): string {
  const short = locale.split("-")[0] as keyof CivCity["names"];
  if (short !== ("en" as string) && city.names && city.names[short]) {
    return city.names[short]!;
  }
  return city.name;
}

const displayNamesCache = new Map<string, Intl.DisplayNames>();

export function getLocalizedRegionName(iso2: string, locale: string, fallback = ""): string {
  if (!iso2 || iso2.length !== 2) return fallback;
  try {
    let dn = displayNamesCache.get(locale);
    if (!dn) {
      dn = new Intl.DisplayNames([locale], { type: "region" });
      displayNamesCache.set(locale, dn);
    }
    return dn.of(iso2.toUpperCase()) || fallback || iso2;
  } catch {
    return fallback || iso2;
  }
}
