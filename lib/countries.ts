import { getCountryNameByIso3 } from "@/lib/country-names";

export type CountryFeatureProperties = {
  ADMIN?: string;
  NAME?: string;
  NAME_EN?: string;
  NAME_ZH?: string;
  NAME_ZHT?: string;
  ISO_A2?: string;
  ISO_A3?: string;
  ADM0_A3?: string;
  [key: string]: unknown;
};

export type CountrySummary = {
  id: string;
  isoA3: string;
  nameEn: string;
  nameZh: string;
};

export function resolveIsoA3(props: CountryFeatureProperties): string {
  const raw = props.ISO_A3 || props.ADM0_A3 || props.ISO_A2 || "UNK";
  if (!raw || raw === "-99" || raw === "-1") {
    return props.ADM0_A3 || "UNK";
  }
  return String(raw).toUpperCase();
}

export function getLocalizedCountryName(
  props: CountryFeatureProperties,
  locale: string,
): string {
  const iso = resolveIsoA3(props);
  const fallback = locale.startsWith("zh")
    ? props.NAME_ZH ||
      props.NAME_ZHT ||
      props.NAME_EN ||
      props.NAME ||
      props.ADMIN ||
      "—"
    : props.NAME_EN || props.NAME || props.ADMIN || "—";
  if (iso && iso !== "UNK") {
    return getCountryNameByIso3(iso, locale, fallback);
  }
  return fallback;
}

export function featureToSummary(
  props: CountryFeatureProperties,
): CountrySummary {
  const iso = resolveIsoA3(props);
  const nameEn = props.NAME_EN || props.NAME || props.ADMIN || "—";
  return {
    id: iso,
    isoA3: iso,
    nameEn,
    nameZh:
      props.NAME_ZH ||
      getCountryNameByIso3(iso, "zh", props.NAME_ZHT || nameEn),
  };
}

export function filterCountries(
  countries: CountrySummary[],
  query: string,
  locale: string,
): CountrySummary[] {
  const q = query.trim().toLowerCase();
  if (!q) return countries.slice(0, 12);
  return countries
    .filter((c) => {
      const localized = getCountryNameByIso3(c.isoA3, locale, c.nameEn);
      return (
        localized.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.nameZh.toLowerCase().includes(q) ||
        c.isoA3.toLowerCase().includes(q)
      );
    })
    .slice(0, 12);
}
