import { iso2ToIso3 } from "@/lib/geo/iso-codes";
import { iso3FromTimezone } from "@/lib/geo/timezone-guess";
import type { VisitorGeo } from "@/lib/geo/types";

function header(
  request: Request,
  ...names: string[]
): string | null {
  for (const name of names) {
    const v = request.headers.get(name);
    if (v && v.trim() && v !== "XX" && v !== "T1") return v.trim();
  }
  return null;
}

function parseCoord(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

/**
 * Prefer Cloudflare edge geo (headers / request.cf). No GPS, no IP storage.
 */
export function resolveVisitorGeo(
  request: Request,
  opts?: { timezoneHint?: string | null },
): VisitorGeo {
  const cf = (
    request as Request & {
      cf?: {
        country?: string | null;
        city?: string | null;
        region?: string | null;
        latitude?: string | null;
        longitude?: string | null;
        timezone?: string | null;
      };
    }
  ).cf;

  const iso2 =
    header(request, "cf-ipcountry", "CF-IPCountry") ||
    cf?.country ||
    null;
  const city =
    header(request, "cf-ipcity", "CF-IPCity") || cf?.city || null;
  const region =
    header(request, "cf-region", "CF-Region") || cf?.region || null;
  const latitude = parseCoord(
    header(request, "cf-iplatitude", "CF-IPLatitude") ||
      cf?.latitude ||
      null,
  );
  const longitude = parseCoord(
    header(request, "cf-iplongitude", "CF-IPLongitude") ||
      cf?.longitude ||
      null,
  );
  const timezone =
    header(request, "cf-timezone", "CF-Timezone") ||
    cf?.timezone ||
    opts?.timezoneHint ||
    null;

  const iso3 = iso2ToIso3(iso2);
  if (iso3) {
    return {
      iso2: iso2!.toUpperCase(),
      iso3,
      city,
      region,
      latitude,
      longitude,
      timezone,
      source: "cloudflare",
      accuracy: city ? "city-estimate" : "country",
    };
  }

  const tzIso = iso3FromTimezone(timezone || opts?.timezoneHint);
  if (tzIso) {
    return {
      iso2: null,
      iso3: tzIso,
      city: null,
      region: null,
      latitude: null,
      longitude: null,
      timezone: timezone || opts?.timezoneHint || null,
      source: "timezone",
      accuracy: "country",
    };
  }

  return {
    iso2: null,
    iso3: null,
    city: null,
    region: null,
    latitude: null,
    longitude: null,
    timezone: timezone || opts?.timezoneHint || null,
    source: "none",
    accuracy: "unknown",
  };
}
