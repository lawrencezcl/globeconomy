import { NextResponse } from "next/server";
import { WEATHER_CAPITALS } from "@/lib/cinema/capitals";

export const dynamic = "force-dynamic";

export async function GET() {
  const lats = WEATHER_CAPITALS.map((c) => c.lat).join(",");
  const lngs = WEATHER_CAPITALS.map((c) => c.lng).join(",");
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m&timezone=auto`;

  try {
    const res = await fetch(url, { next: { revalidate: 600 } });
    if (!res.ok) {
      return NextResponse.json({ capitals: fallbackCapitals() });
    }
    const data = (await res.json()) as
      | { current?: { temperature_2m?: number } }
      | Array<{ current?: { temperature_2m?: number } }>;

    let temps: number[] = [];
    if (Array.isArray(data)) {
      temps = data.map((row) => row.current?.temperature_2m ?? 15);
    } else if (typeof data.current?.temperature_2m === "number") {
      temps = [data.current.temperature_2m];
    }

    const capitals = WEATHER_CAPITALS.map((c, i) => ({
      iso3: c.iso3,
      capital: c.capital,
      lat: c.lat,
      lng: c.lng,
      tempC: temps[i] ?? 15,
    }));

    return NextResponse.json({ capitals, source: "Open-Meteo" });
  } catch {
    return NextResponse.json({ capitals: fallbackCapitals() });
  }
}

function fallbackCapitals() {
  return WEATHER_CAPITALS.map((c) => ({
    ...c,
    tempC: 12 + (c.lat % 18),
  }));
}