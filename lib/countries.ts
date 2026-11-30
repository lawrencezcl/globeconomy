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
  if (locale.startsWith("zh")) {
    return (
      props.NAME_ZH ||
      props.NAME_ZHT ||
      props.NAME_EN ||
      props.NAME ||
      props.ADMIN ||
      "—"
    );
  }
  return props.NAME_EN || props.NAME || props.ADMIN || "—";
}

export function featureToSummary(
  props: CountryFeatureProperties,
): CountrySummary {
  return {
    id: resolveIsoA3(props),
    isoA3: resolveIsoA3(props),
    nameEn: props.NAME_EN || props.NAME || props.ADMIN || "—",
    nameZh: props.NAME_ZH || props.NAME_ZHT || props.NAME_EN || props.NAME || "—",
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
      const primary = locale.startsWith("zh") ? c.nameZh : c.nameEn;
      return (
        primary.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.nameZh.toLowerCase().includes(q) ||
        c.isoA3.toLowerCase().includes(q)
      );
    })
    .slice(0, 12);
}
