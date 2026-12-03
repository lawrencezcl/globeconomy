import { NextResponse } from "next/server";
import { fetchPolymarketMacroOdds } from "@/lib/open-apis/polymarket";

export const dynamic = "force-dynamic";

export async function GET() {
  const snap = await fetchPolymarketMacroOdds(8);
  return NextResponse.json(snap, {
    headers: { "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300" },
  });
}
