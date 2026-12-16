import { ensureDeviceId } from "@/lib/geo/device-id";
import { resolveVisitorGeo } from "@/lib/geo/visitor-location";
import { getDeepCountry } from "@/lib/deep-server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const tzHint = url.searchParams.get("tz");
  const geo = resolveVisitorGeo(request, { timezoneHint: tzHint });
  const { deviceId, setCookie } = ensureDeviceId(request);

  const deep = geo.iso3 ? getDeepCountry(geo.iso3) : null;

  const body = {
    ...geo,
    countryName: deep?.name ?? null,
    deviceIdHint: deviceId.slice(0, 8),
  };

  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  if (setCookie) headers.append("Set-Cookie", setCookie);

  return new Response(JSON.stringify(body), { status: 200, headers });
}
