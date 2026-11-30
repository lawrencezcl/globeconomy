import { NextResponse } from "next/server";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

const FRANKFURTER = "https://api.frankfurter.app/latest?from=USD";
const CACHE = "public, s-maxage=60, stale-while-revalidate=300";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const res = await fetchWithTimeout(FRANKFURTER, { next: { revalidate: 3600 } });
    if (!res.ok) {
      return NextResponse.json(
        {
          base: "USD",
          date: new Date().toISOString().slice(0, 10),
          rates: { EUR: 0.92, GBP: 0.79, JPY: 150, CNY: 7.2 },
          stale: true,
        },
        { headers: { "Cache-Control": CACHE } },
      );
    }
    const data = (await res.json()) as {
      base: string;
      date: string;
      rates: Record<string, number>;
    };
    return NextResponse.json(
      { ...data, source: "Frankfurter ECB" },
      { headers: { "Cache-Control": CACHE } },
    );
  } catch {
    return NextResponse.json(
      {
        base: "USD",
        date: new Date().toISOString().slice(0, 10),
        rates: { EUR: 0.92, GBP: 0.79, JPY: 150, CNY: 7.2 },
        mock: true,
      },
      { headers: { "Cache-Control": "public, s-maxage=30" } },
    );
  }
}