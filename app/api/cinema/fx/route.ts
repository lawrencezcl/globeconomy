import { NextResponse } from "next/server";

const FRANKFURTER = "https://api.frankfurter.app/latest?from=USD";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const res = await fetch(FRANKFURTER, { next: { revalidate: 3600 } });
    if (!res.ok) {
      return NextResponse.json({
        base: "USD",
        date: new Date().toISOString().slice(0, 10),
        rates: { EUR: 0.92, GBP: 0.79, JPY: 150, CNY: 7.2 },
        stale: true,
      });
    }
    const data = (await res.json()) as {
      base: string;
      date: string;
      rates: Record<string, number>;
    };
    return NextResponse.json({ ...data, source: "Frankfurter ECB" });
  } catch {
    return NextResponse.json({
      base: "USD",
      date: new Date().toISOString().slice(0, 10),
      rates: { EUR: 0.92, GBP: 0.79, JPY: 150, CNY: 7.2 },
      mock: true,
    });
  }
}