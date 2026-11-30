/** Capital / reference coordinates for ~40 economies in the deep dataset. */

export type CapitalCoords = {
  iso3: string;
  capital: string;
  lat: number;
  lon: number;
};

export const CAPITAL_COORDS: CapitalCoords[] = [
  { iso3: "USA", capital: "Washington, D.C.", lat: 38.9072, lon: -77.0369 },
  { iso3: "CHN", capital: "Beijing", lat: 39.9042, lon: 116.4074 },
  { iso3: "JPN", capital: "Tokyo", lat: 35.6762, lon: 139.6503 },
  { iso3: "DEU", capital: "Berlin", lat: 52.52, lon: 13.405 },
  { iso3: "GBR", capital: "London", lat: 51.5074, lon: -0.1278 },
  { iso3: "FRA", capital: "Paris", lat: 48.8566, lon: 2.3522 },
  { iso3: "IND", capital: "New Delhi", lat: 28.6139, lon: 77.209 },
  { iso3: "ITA", capital: "Rome", lat: 41.9028, lon: 12.4964 },
  { iso3: "BRA", capital: "Brasília", lat: -15.7939, lon: -47.8828 },
  { iso3: "CAN", capital: "Ottawa", lat: 45.4215, lon: -75.6972 },
  { iso3: "RUS", capital: "Moscow", lat: 55.7558, lon: 37.6173 },
  { iso3: "KOR", capital: "Seoul", lat: 37.5665, lon: 126.978 },
  { iso3: "AUS", capital: "Canberra", lat: -35.2809, lon: 149.13 },
  { iso3: "MEX", capital: "Mexico City", lat: 19.4326, lon: -99.1332 },
  { iso3: "IDN", capital: "Jakarta", lat: -6.2088, lon: 106.8456 },
  { iso3: "SAU", capital: "Riyadh", lat: 24.7136, lon: 46.6753 },
  { iso3: "TUR", capital: "Ankara", lat: 39.9334, lon: 32.8597 },
  { iso3: "CHE", capital: "Bern", lat: 46.948, lon: 7.4474 },
  { iso3: "POL", capital: "Warsaw", lat: 52.2297, lon: 21.0122 },
  { iso3: "ARG", capital: "Buenos Aires", lat: -34.6037, lon: -58.3816 },
  { iso3: "ZAF", capital: "Pretoria", lat: -25.7479, lon: 28.2293 },
  { iso3: "NGA", capital: "Abuja", lat: 9.0579, lon: 7.4951 },
  { iso3: "EGY", capital: "Cairo", lat: 30.0444, lon: 31.2357 },
  { iso3: "THA", capital: "Bangkok", lat: 13.7563, lon: 100.5018 },
  { iso3: "VNM", capital: "Hanoi", lat: 21.0278, lon: 105.8342 },
  { iso3: "PHL", capital: "Manila", lat: 14.5995, lon: 120.9842 },
  { iso3: "MYS", capital: "Kuala Lumpur", lat: 3.139, lon: 101.6869 },
  { iso3: "SGP", capital: "Singapore", lat: 1.3521, lon: 103.8198 },
  { iso3: "NLD", capital: "Amsterdam", lat: 52.3676, lon: 4.9041 },
  { iso3: "SWE", capital: "Stockholm", lat: 59.3293, lon: 18.0686 },
  { iso3: "NOR", capital: "Oslo", lat: 59.9139, lon: 10.7522 },
  { iso3: "ISR", capital: "Jerusalem", lat: 31.7683, lon: 35.2137 },
  { iso3: "ARE", capital: "Abu Dhabi", lat: 24.4539, lon: 54.3773 },
  { iso3: "CHL", capital: "Santiago", lat: -33.4489, lon: -70.6693 },
  { iso3: "COL", capital: "Bogotá", lat: 4.711, lon: -74.0721 },
  { iso3: "PAK", capital: "Islamabad", lat: 33.6844, lon: 73.0479 },
  { iso3: "BGD", capital: "Dhaka", lat: 23.8103, lon: 90.4125 },
  { iso3: "IRN", capital: "Tehran", lat: 35.6892, lon: 51.389 },
  { iso3: "UKR", capital: "Kyiv", lat: 50.4501, lon: 30.5234 },
  { iso3: "ESP", capital: "Madrid", lat: 40.4168, lon: -3.7038 },
  { iso3: "KEN", capital: "Nairobi", lat: -1.2921, lon: 36.8219 },
  { iso3: "PER", capital: "Lima", lat: -12.0464, lon: -77.0428 },
];

const byIso = new Map(
  CAPITAL_COORDS.map((c) => [c.iso3.toUpperCase(), c] as const),
);

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function getCapitalCoords(iso3: string): CapitalCoords & {
  match: "exact" | "nearest";
} {
  const key = iso3.toUpperCase();
  const exact = byIso.get(key);
  if (exact) return { ...exact, match: "exact" };

  /** Stable pseudo-centroid when ISO is outside the capital table (not geographic). */
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash + key.charCodeAt(i) * (i + 1)) % 360;
  const pseudoLat = ((hash % 120) - 60);
  const pseudoLon = ((hash * 2.3) % 360) - 180;

  let best = CAPITAL_COORDS[0];
  let bestD = Infinity;
  for (const c of CAPITAL_COORDS) {
    const d = haversineKm(pseudoLat, pseudoLon, c.lat, c.lon);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return {
    ...best,
    iso3: key,
    capital: `${best.capital} (nearest proxy)`,
    match: "nearest",
  };
}

export const CAPITAL_ISO_LIST = CAPITAL_COORDS.map((c) => c.iso3);