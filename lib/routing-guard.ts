/**
 * Pure locale routing normalization & legacy/unsupported locale guard (P0-2).
 * Prevents /ru, /pt, /hi, /id, /tr, /vi, /th from redirecting to /zh/ru -> 404.
 */

export const SUPPORTED_LOCALES = [
  "en",
  "zh",
  "ja",
  "ko",
  "es",
  "fr",
  "de",
  "ar",
] as const;

export type SupportedAppLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_APP_LOCALE: SupportedAppLocale = "en";

const SUPPORTED_SET = new Set<string>(SUPPORTED_LOCALES);

/** Reserved single/two-letter app path segments that are NOT locale prefixes. */
const RESERVED_APP_SEGMENTS = new Set<string>([
  "c",
  "api",
  "compare",
  "privacy",
  "terms",
  "about",
  "contact",
  "legal",
  "disclaimer",
  "sitemap.xml",
  "robots.txt",
]);

/** Common unsupported or regional locale prefixes users or crawlers may hit. */
const EXPLICIT_UNSUPPORTED_LOCALES = new Set<string>([
  "ru", "pt", "hi", "id", "tr", "vi", "th", "it", "nl", "pl", "sv", "uk",
  "fa", "he", "ms", "bn", "ta", "ro", "cs", "el", "hu", "da", "fi", "no",
  "nb", "sk", "bg", "hr", "sr", "sl", "lt", "lv", "et", "ca", "fil", "tl",
  "ur", "sw", "af", "pt-br", "pt-pt", "zh-cn", "zh-tw", "zh-hk", "zh-hans",
  "zh-hant", "en-us", "en-gb", "es-es", "es-mx", "fr-fr", "de-de", "ja-jp",
  "ko-kr", "ar-sa",
]);

/** Legal path aliases that map to /terms so /legal and /disclaimer resolve 200. */
const LEGAL_ALIASES: Record<string, string> = {
  legal: "terms",
  disclaimer: "terms",
};

export function isSupportedLocale(val: string | null | undefined): val is SupportedAppLocale {
  if (!val) return false;
  return SUPPORTED_SET.has(val.toLowerCase());
}

/**
 * Pick the best supported locale from cookie -> Accept-Language -> default ("en").
 */
export function pickPreferredLocale(
  cookieLocale?: string | null,
  acceptLanguage?: string | null,
): SupportedAppLocale {
  if (cookieLocale) {
    const base = cookieLocale.trim().toLowerCase().split("-")[0];
    if (isSupportedLocale(base)) return base;
  }
  if (acceptLanguage) {
    const parts = acceptLanguage
      .split(",")
      .map((entry) => {
        const [tagPart, ...params] = entry.trim().split(";");
        let q = 1;
        for (const p of params) {
          const m = p.trim().match(/^q=([0-9.]+)$/);
          if (m) q = Number.parseFloat(m[1]) || 0;
        }
        return { tag: (tagPart || "").trim().toLowerCase(), q };
      })
      .sort((a, b) => b.q - a.q);

    for (const { tag } of parts) {
      if (!tag || tag === "*") continue;
      const base = tag.split("-")[0];
      if (isSupportedLocale(base)) return base;
    }
  }
  return DEFAULT_APP_LOCALE;
}

export function looksLikeLocalePrefix(seg: string): boolean {
  const lower = seg.toLowerCase();
  if (RESERVED_APP_SEGMENTS.has(lower)) return false;
  if (EXPLICIT_UNSUPPORTED_LOCALES.has(lower)) return true;
  // Standard BCP-47 2-letter language or lang-region tag (e.g. "ru", "pt-br")
  return /^[a-z]{2}(-[a-z]{2,4})?$/.test(lower);
}

export type LocaleRedirectDecision = {
  redirectPathname: string;
  locale: SupportedAppLocale;
  status: 307;
};

/**
 * Returns a redirect decision when:
 * 1. First segment is an unsupported/regional locale prefix (e.g., /ru -> /en, /ru/compare -> /en/compare, /zh-cn/c/JPN -> /zh/c/JPN)
 * 2. Path is a bare legal alias (/legal, /disclaimer) or localized legal alias (/zh/legal -> /zh/terms)
 * 3. Path is missing a locale prefix (e.g., /privacy, /compare, /c/JPN) -> /{picked}/...
 * Returns null when the pathname already has a valid locale prefix and is not a legal alias.
 */
export function resolveLocaleRedirect(
  pathname: string,
  cookieLocale?: string | null,
  acceptLanguage?: string | null,
): LocaleRedirectDecision | null {
  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const segments = cleanPath.split("/").filter(Boolean);

  // Root "/" -> negotiated locale
  if (segments.length === 0) {
    const locale = pickPreferredLocale(cookieLocale, acceptLanguage);
    return { redirectPathname: `/${locale}`, locale, status: 307 };
  }

  const first = segments[0];
  const firstLower = first.toLowerCase();

  // Case 1: Already a supported locale prefix
  if (isSupportedLocale(firstLower)) {
    const second = segments[1]?.toLowerCase();
    if (second && LEGAL_ALIASES[second] && segments.length === 2) {
      return {
        redirectPathname: `/${firstLower}/${LEGAL_ALIASES[second]}`,
        locale: firstLower,
        status: 307,
      };
    }
    if (first !== firstLower) {
      const rest = segments.slice(1).join("/");
      return {
        redirectPathname: `/${firstLower}${rest ? "/" + rest : ""}`,
        locale: firstLower,
        status: 307,
      };
    }
    return null;
  }

  // Case 2: Regional variant of a supported locale (e.g. /zh-cn/c/JPN -> /zh/c/JPN)
  const baseFromRegional = firstLower.includes("-") ? firstLower.split("-")[0] : null;
  if (baseFromRegional && isSupportedLocale(baseFromRegional) && looksLikeLocalePrefix(firstLower)) {
    const restSegs = segments.slice(1);
    if (restSegs.length === 1 && LEGAL_ALIASES[restSegs[0].toLowerCase()]) {
      restSegs[0] = LEGAL_ALIASES[restSegs[0].toLowerCase()];
    }
    const rest = restSegs.join("/");
    return {
      redirectPathname: `/${baseFromRegional}${rest ? "/" + rest : ""}`,
      locale: baseFromRegional,
      status: 307,
    };
  }

  // Case 3: Unsupported locale prefix (/ru, /pt, /hi, /id, /tr, /vi, /th, /ru/compare)
  // Strip the invalid prefix and redirect to negotiated locale + remaining path
  if (looksLikeLocalePrefix(firstLower)) {
    const locale = pickPreferredLocale(cookieLocale, acceptLanguage);
    const restSegs = segments.slice(1);
    if (restSegs.length === 1 && LEGAL_ALIASES[restSegs[0].toLowerCase()]) {
      restSegs[0] = LEGAL_ALIASES[restSegs[0].toLowerCase()];
    }
    const rest = restSegs.join("/");
    return {
      redirectPathname: `/${locale}${rest ? "/" + rest : ""}`,
      locale,
      status: 307,
    };
  }

  // Case 4: Bare legal alias (/legal, /disclaimer) -> /{locale}/terms
  if (LEGAL_ALIASES[firstLower] && segments.length === 1) {
    const locale = pickPreferredLocale(cookieLocale, acceptLanguage);
    return {
      redirectPathname: `/${locale}/${LEGAL_ALIASES[firstLower]}`,
      locale,
      status: 307,
    };
  }

  // Case 5: Missing locale prefix on real path (/privacy, /terms, /about, /contact, /compare, /c/JPN)
  const locale = pickPreferredLocale(cookieLocale, acceptLanguage);
  return {
    redirectPathname: `/${locale}/${segments.join("/")}`,
    locale,
    status: 307,
  };
}
