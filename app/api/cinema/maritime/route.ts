import { NextResponse } from "next/server";
import { fetchMaritimeChokepoints } from "@/lib/open-apis/maritime";

export const dynamic = "force-dynamic";

export async function GET() {
  const snap = await fetchMaritimeChokepoints();
  return NextResponse.json(snap, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
  });
}
