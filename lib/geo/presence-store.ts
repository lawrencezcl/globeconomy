import type {
  PresenceCounts,
  PresenceEvent,
  PresenceSnapshot,
} from "@/lib/geo/types";

type KvLike = {
  get(key: string): Promise<string | null>;
  put(
    key: string,
    value: string,
    options?: { expirationTtl?: number },
  ): Promise<void>;
};

const MEMORY_DAY = new Map<string, PresenceCounts>();
const MEMORY_ONLINE = new Map<string, number>(); // iso3 -> expiresAt
const MEMORY_DEVICE = new Set<string>();
const MEMORY_EVENTS: PresenceEvent[] = [];
const ONLINE_TTL_MS = 5 * 60 * 1000;
const EVENTS_MAX = 40;
const DAY_KV_TTL = 60 * 60 * 48; // 48h
const ONLINE_KV_TTL = 60 * 6; // 6 min
const DEVICE_KV_TTL = 60 * 60 * 36;

function utcDay(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function dayKey(day: string) {
  return `presence:day:${day}`;
}

function onlineKey() {
  return `presence:online`;
}

function deviceKey(deviceId: string, day: string, iso3: string) {
  return `presence:device:${deviceId}:${day}:${iso3}`;
}

function eventsKey() {
  return `presence:events`;
}

async function loadKv(): Promise<KvLike | null> {
  try {
    // Dynamic specifier keeps `next build` from resolving workerd-only module.
    const specifier = "cloudflare" + ":workers";
    const mod = (await import(/* webpackIgnore: true */ specifier)) as {
      env?: { VINEXT_KV_CACHE?: KvLike };
    };
    const kv = mod.env?.VINEXT_KV_CACHE;
    return kv ?? null;
  } catch {
    return null;
  }
}

async function readJson<T>(kv: KvLike | null, key: string): Promise<T | null> {
  if (!kv) return null;
  try {
    const raw = await kv.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function pruneOnlineMemory(now = Date.now()) {
  for (const [iso, exp] of MEMORY_ONLINE) {
    if (exp <= now) MEMORY_ONLINE.delete(iso);
  }
}

function onlineFromMemory(): PresenceCounts {
  pruneOnlineMemory();
  const out: PresenceCounts = {};
  for (const iso of MEMORY_ONLINE.keys()) {
    out[iso] = (out[iso] ?? 0) + 1;
  }
  return out;
}

function pushMemoryEvent(event: PresenceEvent) {
  MEMORY_EVENTS.push(event);
  while (MEMORY_EVENTS.length > EVENTS_MAX) MEMORY_EVENTS.shift();
}

function countryLabel(iso3: string): string {
  return iso3;
}

export async function getPresenceSnapshot(): Promise<PresenceSnapshot> {
  const day = utcDay();
  const kv = await loadKv();

  let dayCounts: PresenceCounts =
    (await readJson<PresenceCounts>(kv, dayKey(day))) ??
    MEMORY_DAY.get(day) ??
    {};

  if (Object.keys(dayCounts).length) {
    MEMORY_DAY.set(day, dayCounts);
  }

  let online: PresenceCounts =
    (await readJson<PresenceCounts>(kv, onlineKey())) ?? onlineFromMemory();

  // Drop stale online entries when reading from KV blob without per-key TTL fidelity
  const now = Date.now();
  const cleaned: PresenceCounts = {};
  for (const [iso, n] of Object.entries(online)) {
    if (typeof n === "number" && n > 0) cleaned[iso] = n;
  }
  // Prefer memory for short-lived online if KV empty
  if (!Object.keys(cleaned).length) {
    online = onlineFromMemory();
  } else {
    online = cleaned;
  }

  let recent =
    (await readJson<PresenceEvent[]>(kv, eventsKey())) ?? [...MEMORY_EVENTS];
  recent = recent.filter((e) => e && e.type === "light" && e.iso3).slice(-EVENTS_MAX);

  const totalLitToday = Object.values(dayCounts).reduce((a, b) => a + b, 0);

  void now;
  return { day, dayCounts, online, recent, totalLitToday };
}

export async function deviceAlreadyLit(
  deviceId: string,
  iso3: string,
): Promise<boolean> {
  const day = utcDay();
  const memKey = `${deviceId}:${day}:${iso3}`;
  if (MEMORY_DEVICE.has(memKey)) return true;
  const kv = await loadKv();
  if (!kv) return false;
  const hit = await kv.get(deviceKey(deviceId, day, iso3));
  return Boolean(hit);
}

export async function lightCountry(opts: {
  deviceId: string;
  iso3: string;
}): Promise<{ alreadyLit: boolean; event: PresenceEvent | null; snapshot: PresenceSnapshot }> {
  const iso3 = opts.iso3.toUpperCase();
  const day = utcDay();
  const memKey = `${opts.deviceId}:${day}:${iso3}`;

  if (await deviceAlreadyLit(opts.deviceId, iso3)) {
    return {
      alreadyLit: true,
      event: null,
      snapshot: await getPresenceSnapshot(),
    };
  }

  MEMORY_DEVICE.add(memKey);
  const counts = { ...(MEMORY_DAY.get(day) ?? {}) };
  counts[iso3] = (counts[iso3] ?? 0) + 1;
  MEMORY_DAY.set(day, counts);
  MEMORY_ONLINE.set(iso3, Date.now() + ONLINE_TTL_MS);

  const event: PresenceEvent = {
    type: "light",
    iso3,
    ts: Date.now(),
    headline: `Someone just lit up ${countryLabel(iso3)}`,
  };
  pushMemoryEvent(event);

  const kv = await loadKv();
  if (kv) {
    const stored =
      (await readJson<PresenceCounts>(kv, dayKey(day))) ?? {};
    stored[iso3] = (stored[iso3] ?? 0) + 1;
    await kv.put(dayKey(day), JSON.stringify(stored), {
      expirationTtl: DAY_KV_TTL,
    });

    const online = (await readJson<PresenceCounts>(kv, onlineKey())) ?? {};
    online[iso3] = (online[iso3] ?? 0) + 1;
    await kv.put(onlineKey(), JSON.stringify(online), {
      expirationTtl: ONLINE_KV_TTL,
    });

    await kv.put(deviceKey(opts.deviceId, day, iso3), "1", {
      expirationTtl: DEVICE_KV_TTL,
    });

    const recent =
      (await readJson<PresenceEvent[]>(kv, eventsKey())) ?? [];
    recent.push(event);
    while (recent.length > EVENTS_MAX) recent.shift();
    await kv.put(eventsKey(), JSON.stringify(recent), {
      expirationTtl: DAY_KV_TTL,
    });
  }

  return {
    alreadyLit: false,
    event,
    snapshot: await getPresenceSnapshot(),
  };
}

/** Normalize day counts to 0–1 for globe glow. */
export function normalizePresenceGlow(
  counts: PresenceCounts,
): Record<string, number> {
  const values = Object.values(counts);
  if (!values.length) return {};
  const max = Math.max(...values, 1);
  const out: Record<string, number> = {};
  for (const [iso, n] of Object.entries(counts)) {
    out[iso] = Math.min(1, Math.sqrt(n / max));
  }
  return out;
}
