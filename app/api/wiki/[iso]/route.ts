import { NextResponse } from "next/server";
import { fetchWikipediaBrief } from "@/lib/open-apis/wikipedia";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  ctx: { params: Promise<{ iso: string }> },
) {
  const { iso } = await ctx.params;
  const url = new URL(request.url);
  const name = url.searchParams.get("name") || iso;
  const locale = url.searchParams.get("locale") || "en";
  const brief = await fetchWikipediaBrief(iso, name, locale);
  if (!brief) {
    return NextResponse.json({ brief: null }, { status: 200 });
  }
  return NextResponse.json(
    { brief },
    { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
  );
}
