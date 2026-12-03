import { NextResponse } from "next/server";
import { CAPITAL_COORDS } from "@/lib/capitals";
import { fetchImfCapitalPoints } from "@/lib/open-apis/imf-datamapper";

export const dynamic = "force-dynamic";

export async function GET() {
  const points = await fetchImfCapitalPoints("BCA_NGDPD", CAPITAL_COORDS);
  return NextResponse.json(
    { points, source: "IMF DataMapper BCA_NGDPD" },
    { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } },
  );
}
