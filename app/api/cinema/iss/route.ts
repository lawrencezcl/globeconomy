import { NextResponse } from "next/server";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/** Where The ISS At — public, no API key. */
const ISS_URL = "https://api.wheretheiss.at/v1/satellites/25544";
const CACHE = "public, s-maxage=8, stale-while-revalidate=30";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const res = await fetchWithTimeout(ISS_URL, { cache: "no-store" });
    if (!res.ok) {
      return NextResponse.json(
        {
          iss: { lat: 0, lng: 0, timestamp: Date.now() },
          stale: true,
        },
        { headers: { "Cache-Control": CACHE } },
      );
    }
    const data = (await res.json()) as {
      latitude?: number;
      longitude?: number;
      timestamp?: number;
    };
    const lat = Number(data.latitude ?? 0);
    const lng = Number(data.longitude ?? 0);
    return NextResponse.json(
      {
        iss: {
          lat,
          lng,
          timestamp: (data.timestamp ?? Math.floor(Date.now() / 1000)) * 1000,
        },
        source: "wheretheiss.at",
      },
      { headers: { "Cache-Control": CACHE } },
    );
  } catch {
    return NextResponse.json(
      {
        iss: { lat: 51.6, lng: -0.1, timestamp: Date.now() },
        error: "fetch_failed",
        mock: true,
      },
      { headers: { "Cache-Control": "public, s-maxage=5" } },
    );
  }
}