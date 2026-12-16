const COOKIE_NAME = "gc_did";
const ONE_YEAR_S = 60 * 60 * 24 * 365;

function randomId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `gc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function parseDeviceId(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const [k, ...rest] = part.trim().split("=");
    if (k === COOKIE_NAME && rest.length) {
      const v = decodeURIComponent(rest.join("=").trim());
      if (v && v.length >= 8 && v.length <= 80) return v;
    }
  }
  return null;
}

export function ensureDeviceId(request: Request): {
  deviceId: string;
  setCookie: string | null;
} {
  const existing = parseDeviceId(request.headers.get("cookie"));
  if (existing) return { deviceId: existing, setCookie: null };
  const deviceId = randomId();
  const setCookie = `${COOKIE_NAME}=${encodeURIComponent(deviceId)}; Path=/; Max-Age=${ONE_YEAR_S}; SameSite=Lax; HttpOnly`;
  return { deviceId, setCookie };
}

export { COOKIE_NAME as DEVICE_COOKIE_NAME };
