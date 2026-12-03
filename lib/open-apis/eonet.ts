import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

export type EonetCategory =
  | "severeStorms"
  | "wildfires"
  | "volcanoes"
  | "floods"
  | "seaLakeIce"
  | "other";

export type EonetEventPoint = {
  id: string;
  title: string;
  category: EonetCategory;
  categoryLabel: string;
  lat: number;
  lng: number;
  date: string;
  link: string;
};

type RawEonetEvent = {
  id?: string;
  title?: string;
  link?: string;
  categories?: Array<{ id?: string; title?: string }>;
  geometry?: Array<{
    date?: string;
    type?: string;
    coordinates?: unknown;
  }>;
};

export function normalizeEonetCategory(id?: string): EonetCategory {
  switch (id) {
    case "severeStorms":
      return "severeStorms";
    case "wildfires":
      return "wildfires";
    case "volcanoes":
      return "volcanoes";
    case "floods":
      return "floods";
    case "seaLakeIce":
      return "seaLakeIce";
    default:
      return "other";
  }
}

export function extractEonetCoords(
  geomType: string | undefined,
  coords: unknown,
): [number, number] | null {
  if (!Array.isArray(coords) || coords.length === 0) return null;
  if (
    geomType === "Point" &&
    typeof coords[0] === "number" &&
    typeof coords[1] === "number"
  ) {
    return [coords[0], coords[1]];
  }
  if (
    geomType === "Polygon" &&
    Array.isArray(coords[0]) &&
    Array.isArray(coords[0][0]) &&
    typeof coords[0][0][0] === "number" &&
    typeof coords[0][0][1] === "number"
  ) {
    return [coords[0][0][0], coords[0][0][1]];
  }
  return null;
}

export function parseEonetEvents(rawEvents: RawEonetEvent[], limit = 28): EonetEventPoint[] {
  const out: EonetEventPoint[] = [];
  for (const ev of rawEvents) {
    if (!ev.id || !ev.title || !ev.geometry?.length) continue;
    const latest = ev.geometry[ev.geometry.length - 1];
    const pair = extractEonetCoords(latest?.type, latest?.coordinates);
    if (!pair) continue;
    const [lng, lat] = pair;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const cat = ev.categories?.[0];
    out.push({
      id: String(ev.id),
      title: ev.title.trim(),
      category: normalizeEonetCategory(cat?.id),
      categoryLabel: cat?.title?.trim() || "Natural Event",
      lat,
      lng,
      date: latest?.date ?? new Date().toISOString(),
      link: ev.link || "https://eonet.gsfc.nasa.gov/",
    });
    if (out.length >= limit) break;
  }
  return out;
}

let eonetCache: { events: EonetEventPoint[]; expiresAt: number } | null = null;

export async function fetchNasaEonetEvents(limit = 28): Promise<{
  events: EonetEventPoint[];
  source: string;
  stale: boolean;
}> {
  if (eonetCache && eonetCache.expiresAt > Date.now()) {
    return {
      events: eonetCache.events,
      source: "NASA EONET v3",
      stale: false,
    };
  }
  const url = `https://eonet.gsfc.nasa.gov/api/v3/events?limit=${limit}&days=30&status=open`;
  try {
    const res = await fetchWithTimeout(url, { timeoutMs: 5_500 });
    if (!res.ok) throw new Error(`eonet ${res.status}`);
    const body = (await res.json()) as { events?: RawEonetEvent[] };
    const events = parseEonetEvents(body.events ?? [], limit);
    eonetCache = { events, expiresAt: Date.now() + 300_000 };
    return { events, source: "NASA EONET v3", stale: events.length === 0 };
  } catch {
    return {
      events: eonetCache?.events ?? [],
      source: "NASA EONET v3",
      stale: true,
    };
  }
}
