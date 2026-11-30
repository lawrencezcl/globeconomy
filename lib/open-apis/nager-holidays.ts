import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * Public holidays via date.nager.at — github.com/nager/Nager.Date (MIT).
 */
export type NagerHoliday = {
  date: string;
  localName: string;
  name: string;
  countryCode: string;
};

const ISO3_TO_ISO2: Record<string, string> = {
  USA: "US",
  CHN: "CN",
  JPN: "JP",
  DEU: "DE",
  GBR: "GB",
  FRA: "FR",
  IND: "IN",
  BRA: "BR",
  KOR: "KR",
  SGP: "SG",
  HKG: "HK",
  AUS: "AU",
  CAN: "CA",
  ITA: "IT",
  ESP: "ES",
  MEX: "MX",
  IDN: "ID",
  TUR: "TR",
  SAU: "SA",
  ARE: "AE",
};

const REGION_COUNTRIES: Record<string, string[]> = {
  us: ["US"],
  eu: ["DE", "FR", "IT", "ES"],
  asia: ["JP", "KR", "SG", "IN"],
  china: ["CN", "HK"],
  global: ["US", "CN", "JP", "DE", "GB"],
};

let cache:
  | { key: string; expiresAt: number; data: NagerHoliday[] }
  | null = null;

export function iso2ForIso3(iso3: string): string | null {
  return ISO3_TO_ISO2[iso3.toUpperCase()] ?? null;
}

async function fetchCountryYear(
  iso2: string,
  year: number,
): Promise<NagerHoliday[]> {
  const url = `https://date.nager.at/api/v3/PublicHolidays/${year}/${iso2}`;
  try {
    const res = await fetchWithTimeout(url, { timeoutMs: 8_000 });
    if (!res.ok) return [];
    const rows = (await res.json()) as NagerHoliday[];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export async function fetchUpcomingHolidays(opts?: {
  regions?: string[];
  daysAhead?: number;
  limit?: number;
}): Promise<NagerHoliday[]> {
  const daysAhead = opts?.daysAhead ?? 45;
  const limit = opts?.limit ?? 12;
  const regionKeys = opts?.regions ?? Object.keys(REGION_COUNTRIES);
  const codes = [
    ...new Set(
      regionKeys.flatMap((r) => REGION_COUNTRIES[r] ?? []),
    ),
  ];
  const year = new Date().getUTCFullYear();
  const cacheKey = `${year}:${codes.sort().join(",")}`;
  const now = Date.now();
  if (cache && cache.key === cacheKey && cache.expiresAt > now) {
    return cache.data.slice(0, limit);
  }

  const batches = await Promise.all(
    codes.map((c) => fetchCountryYear(c, year)),
  );
  const nextYearNeeded = new Date();
  nextYearNeeded.setUTCDate(nextYearNeeded.getUTCDate() + daysAhead);
  const needNext = nextYearNeeded.getUTCFullYear() > year;
  const nextBatches = needNext
    ? await Promise.all(codes.map((c) => fetchCountryYear(c, year + 1)))
    : [];

  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + daysAhead);

  const all = [...batches.flat(), ...nextBatches.flat()]
    .filter((h) => {
      const d = new Date(`${h.date}T00:00:00Z`);
      return d >= start && d <= end;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  const deduped: NagerHoliday[] = [];
  const seen = new Set<string>();
  for (const h of all) {
    const key = `${h.countryCode}:${h.date}:${h.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(h);
  }

  cache = { key: cacheKey, expiresAt: now + 6 * 3600_000, data: deduped };
  return deduped.slice(0, limit);
}

export async function fetchHolidaysForIso3(
  iso3: string,
  daysAhead = 60,
): Promise<NagerHoliday[]> {
  const iso2 = iso2ForIso3(iso3);
  if (!iso2) return [];
  const year = new Date().getUTCFullYear();
  const rows = [
    ...(await fetchCountryYear(iso2, year)),
    ...(await fetchCountryYear(iso2, year + 1)),
  ];
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + daysAhead);
  return rows
    .filter((h) => {
      const d = new Date(`${h.date}T00:00:00Z`);
      return d >= start && d <= end;
    })
    .slice(0, 8);
}
