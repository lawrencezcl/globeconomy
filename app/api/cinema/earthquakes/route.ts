import { NextResponse } from "next/server";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

const USGS =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson";
const CACHE = "public, s-maxage=120, stale-while-revalidate=300";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const res = await fetchWithTimeout(USGS, { next: { revalidate: 120 } });
    if (!res.ok) {
      return NextResponse.json(
        { quakes: [], stale: true },
        { headers: { "Cache-Control": CACHE } },
      );
    }
    const geo = (await res.json()) as {
      features?: {
        id: string;
        properties?: { mag?: number; place?: string; time?: number };
        geometry?: { coordinates?: number[] };
      }[];
    };
    const quakes =
      geo.features?.map((f) => {
        const [lng, lat] = f.geometry?.coordinates ?? [0, 0];
        return {
          id: String(f.id),
          lat,
          lng,
          magnitude: f.properties?.mag ?? 0,
          place: f.properties?.place ?? "",
          time: f.properties?.time ?? 0,
        };
      }) ?? [];
    return NextResponse.json(
      { quakes, source: "USGS 2.5_day" },
      { headers: { "Cache-Control": CACHE } },
    );
  } catch {
    return NextResponse.json(
      { quakes: [], error: "fetch_failed" },
      { headers: { "Cache-Control": "public, s-maxage=30" } },
    );
  }
}