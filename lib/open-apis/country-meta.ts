import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * Country metadata from github.com/mledoze/countries (ODbL) via jsDelivr CDN.
 * REST Countries cloud API is deprecated; this open dataset is the durable path.
 */
export type CountryMeta = {
  iso3: string;
  iso2: string;
  nameEn: string;
  nameOfficial: string;
  nameZh: string | null;
  capital: string | null;
  region: string | null;
  subregion: string | null;
  latlng: [number, number] | null;
  currencies: { code: string; name: string; symbol: string | null }[];
  languages: string[];
  areaKm2: number | null;
  tld: string[];
  independent: boolean | null;
  unMember: boolean | null;
  source: string;
};

type MledozeCountry = {
  cca2?: string;
  cca3?: string;
  name?: {
    common?: string;
    official?: string;
  };
  translations?: Record<string, { official?: string; common?: string }>;
  capital?: string[];
  region?: string;
  subregion?: string;
  latlng?: number[];
  currencies?: Record<string, { name?: string; symbol?: string }>;
  languages?: Record<string, string>;
  area?: number;
  tld?: string[];
  independent?: boolean;
  unMember?: boolean;
};

let indexPromise: Promise<Map<string, CountryMeta>> | null = null;

function mapRow(c: MledozeCountry): CountryMeta | null {
  const iso3 = c.cca3?.toUpperCase();
  const iso2 = c.cca2?.toUpperCase();
  if (!iso3 || !iso2) return null;
  const latlng =
    Array.isArray(c.latlng) && c.latlng.length >= 2
      ? ([c.latlng[0], c.latlng[1]] as [number, number])
      : null;
  const currencies = Object.entries(c.currencies ?? {}).map(([code, meta]) => ({
    code,
    name: meta.name ?? code,
    symbol: meta.symbol ?? null,
  }));
  const languages = Object.values(c.languages ?? {});
  const nameZh =
    c.translations?.zho?.common ??
    c.translations?.zh?.common ??
    c.translations?.["zh-Hans"]?.common ??
    null;
  return {
    iso3,
    iso2,
    nameEn: c.name?.common ?? iso3,
    nameOfficial: c.name?.official ?? c.name?.common ?? iso3,
    nameZh,
    capital: c.capital?.[0] ?? null,
    region: c.region ?? null,
    subregion: c.subregion ?? null,
    latlng,
    currencies,
    languages,
    areaKm2: typeof c.area === "number" ? c.area : null,
    tld: c.tld ?? [],
    independent: c.independent ?? null,
    unMember: c.unMember ?? null,
    source: "mledoze/countries@jsDelivr",
  };
}

async function loadIndex(): Promise<Map<string, CountryMeta>> {
  const url =
    "https://cdn.jsdelivr.net/gh/mledoze/countries@master/countries.json";
  const res = await fetchWithTimeout(url, { timeoutMs: 20_000 });
  if (!res.ok) throw new Error(`countries ${res.status}`);
  const rows = (await res.json()) as MledozeCountry[];
  const map = new Map<string, CountryMeta>();
  for (const row of rows) {
    const meta = mapRow(row);
    if (meta) map.set(meta.iso3, meta);
  }
  return map;
}

export async function getCountryMeta(
  iso3: string,
): Promise<CountryMeta | null> {
  const key = iso3.toUpperCase();
  if (!indexPromise) {
    indexPromise = loadIndex().catch((err) => {
      indexPromise = null;
      throw err;
    });
  }
  try {
    const index = await indexPromise;
    return index.get(key) ?? null;
  } catch {
    return null;
  }
}
