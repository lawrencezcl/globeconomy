import { fetchMarketsBundle } from "@/lib/markets-sources";
import { LIVE_API_CACHE } from "@/lib/fetch-with-timeout";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const bundle = await fetchMarketsBundle();
  return Response.json(bundle, {
    headers: {
      "Cache-Control": LIVE_API_CACHE,
    },
  });
}
