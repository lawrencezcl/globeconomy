import { getCountryMeta } from "@/lib/open-apis/country-meta";
import { fetchHolidaysForIso3 } from "@/lib/open-apis/nager-holidays";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  ctx: { params: Promise<{ iso: string }> },
) {
  const { iso: raw } = await ctx.params;
  const iso = raw.toUpperCase();
  if (!/^[A-Z]{3}$/.test(iso)) {
    return Response.json({ error: "iso3 required" }, { status: 400 });
  }

  const [meta, holidays] = await Promise.all([
    getCountryMeta(iso),
    fetchHolidaysForIso3(iso, 60),
  ]);

  if (!meta) {
    return Response.json(
      { error: "country not found", iso },
      {
        status: 404,
        headers: { "Cache-Control": "public, max-age=300" },
      },
    );
  }

  return Response.json(
    {
      ...meta,
      holidays: holidays.map((h) => ({
        date: h.date,
        name: h.name,
        localName: h.localName,
        countryCode: h.countryCode,
      })),
      holidaySource: "date.nager.at (Nager.Date)",
      fetchedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    },
  );
}
