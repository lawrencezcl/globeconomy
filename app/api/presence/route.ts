import { ensureDeviceId } from "@/lib/geo/device-id";
import { normalizeIso3 } from "@/lib/geo/iso-codes";
import {
  deviceAlreadyLit,
  getPresenceSnapshot,
  lightCountry,
  normalizePresenceGlow,
} from "@/lib/geo/presence-store";
import { getDeepCountry } from "@/lib/deep-server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const { deviceId, setCookie } = ensureDeviceId(request);
  const url = new URL(request.url);
  const homeIso = normalizeIso3(url.searchParams.get("iso"));
  const snapshot = await getPresenceSnapshot();
  const lit =
    homeIso != null
      ? await deviceAlreadyLit(deviceId, homeIso)
      : false;

  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  if (setCookie) headers.append("Set-Cookie", setCookie);

  return new Response(
    JSON.stringify({
      ...snapshot,
      glow: normalizePresenceGlow(snapshot.dayCounts),
      lit,
      homeIso,
    }),
    { status: 200, headers },
  );
}

export async function POST(request: Request) {
  const { deviceId, setCookie } = ensureDeviceId(request);

  let body: { iso3?: string } = {};
  try {
    body = (await request.json()) as { iso3?: string };
  } catch {
    return new Response(JSON.stringify({ error: "invalid_json" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const iso3 = normalizeIso3(body.iso3);
  if (!iso3 || !getDeepCountry(iso3)) {
    return new Response(JSON.stringify({ error: "unknown_country" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const result = await lightCountry({ deviceId, iso3 });
  const deep = getDeepCountry(iso3);
  if (result.event && deep) {
    result.event.headline = `Someone just lit up ${deep.name}`;
  }

  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  if (setCookie) headers.append("Set-Cookie", setCookie);

  return new Response(
    JSON.stringify({
      ok: true,
      alreadyLit: result.alreadyLit,
      iso3,
      snapshot: {
        ...result.snapshot,
        glow: normalizePresenceGlow(result.snapshot.dayCounts),
      },
      event: result.event,
    }),
    { status: 200, headers },
  );
}
