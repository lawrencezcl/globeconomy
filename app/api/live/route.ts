import { fetchLiveBundle } from "@/lib/live-sources";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const bundle = await fetchLiveBundle();
  return Response.json(bundle, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}