import { NextResponse } from "next/server";
import { fetchNasaEonetEvents } from "@/lib/open-apis/eonet";

export const dynamic = "force-dynamic";

export async function GET() {
  const snap = await fetchNasaEonetEvents(28);
  return NextResponse.json(snap, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" },
  });
}
