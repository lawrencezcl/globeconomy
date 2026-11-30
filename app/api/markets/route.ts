import {
  fetchAllMarketsRegions,
  fetchMarketsForRegion,
  parseRegionParam,
} from "@/lib/markets/aggregate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const CACHE = "public, s-maxage=30, stale-while-revalidate=120";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const region = parseRegionParam(searchParams.get("region"));

  try {
    if (region === "all") {
      const regions = await fetchAllMarketsRegions();
      return Response.json(
        {
          regions,
          asOf: new Date().toISOString(),
        },
        { headers: { "Cache-Control": CACHE } },
      );
    }
    const payload = await fetchMarketsForRegion(region);
    return Response.json(payload, {
      headers: { "Cache-Control": CACHE },
    });
  } catch {
    return Response.json(
      { error: "markets_unavailable", region },
      { status: 503, headers: { "Cache-Control": "public, s-maxage=10" } },
    );
  }
}
