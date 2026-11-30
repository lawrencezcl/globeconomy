import type { MarketRegion } from "@/lib/markets/regions";

const ASIA: ReadonlySet<string> = new Set([
  "JPN", "KOR", "AUS", "NZL", "IND", "IDN", "THA", "SGP", "MYS", "PHL", "VNM", "TWN", "HKG",
]);
const AMERICAS: ReadonlySet<string> = new Set([
  "USA", "CAN", "MEX", "BRA", "ARG", "CHL", "COL", "PER", "URY", "VEN", "ECU", "BOL", "PRY",
  "CRI", "PAN", "GTM", "CUB", "DOM", "JAM", "TTO",
]);
const EUROPE: ReadonlySet<string> = new Set([
  "GBR", "DEU", "FRA", "ITA", "ESP", "NLD", "BEL", "CHE", "SWE", "NOR", "DNK", "FIN", "POL",
  "AUT", "IRL", "PRT", "GRC", "CZE", "HUN", "ROU", "BGR", "HRV", "SVK", "SVN", "LTU", "LVA",
  "EST", "LUX", "MLT", "CYP", "ISL", "UKR",
]);

/** Map ISO-3166 alpha-3 → markets board region for cross-dim focus. */
export function marketRegionForIso(
  isoA3: string | null | undefined,
): MarketRegion {
  if (!isoA3) return "americas";
  const iso = isoA3.toUpperCase();
  if (iso === "CHN") return "china";
  if (ASIA.has(iso)) return "asia_pacific";
  if (EUROPE.has(iso)) return "europe";
  if (AMERICAS.has(iso)) return "americas";
  return "americas";
}
