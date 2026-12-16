"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PresenceEvent, PresenceSnapshot } from "@/lib/geo/types";
import type { VisitorGeo } from "@/lib/geo/types";
import { browserTimezone } from "@/lib/geo/timezone-guess";

export type GeoMeResponse = VisitorGeo & {
  countryName: string | null;
  deviceIdHint?: string;
};

export type PresenceState = PresenceSnapshot & {
  glow: Record<string, number>;
  lit: boolean;
  homeIso: string | null;
};

const HOME_KEY = "gc.home.iso3";
const HOME_DECIDED_KEY = "gc.home.decided";

export function readStoredHomeIso(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const v = localStorage.getItem(HOME_KEY);
    return v && /^[A-Z]{3}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

export function readHomeDecided(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(HOME_DECIDED_KEY) === "1";
  } catch {
    return false;
  }
}

export function persistHomeChoice(iso3: string | null, decided: boolean) {
  try {
    if (decided) localStorage.setItem(HOME_DECIDED_KEY, "1");
    if (iso3) localStorage.setItem(HOME_KEY, iso3);
    else localStorage.removeItem(HOME_KEY);
  } catch {
    /* private mode */
  }
}

export async function fetchVisitorGeo(): Promise<GeoMeResponse> {
  const tz = browserTimezone();
  const qs = tz ? `?tz=${encodeURIComponent(tz)}` : "";
  const res = await fetch(`/api/geo/me${qs}`, { credentials: "include" });
  if (!res.ok) throw new Error("geo_failed");
  return (await res.json()) as GeoMeResponse;
}

export async function fetchPresence(
  homeIso?: string | null,
): Promise<PresenceState> {
  const qs = homeIso ? `?iso=${encodeURIComponent(homeIso)}` : "";
  const res = await fetch(`/api/presence${qs}`, { credentials: "include" });
  if (!res.ok) throw new Error("presence_failed");
  return (await res.json()) as PresenceState;
}

export async function lightMyCountry(iso3: string): Promise<{
  alreadyLit: boolean;
  snapshot: PresenceState;
  event: PresenceEvent | null;
}> {
  const res = await fetch("/api/presence", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ iso3 }),
  });
  if (!res.ok) throw new Error("light_failed");
  const data = (await res.json()) as {
    alreadyLit: boolean;
    snapshot: PresenceState;
    event: PresenceEvent | null;
  };
  return data;
}

export function usePresenceFeed(enabled: boolean) {
  const [glow, setGlow] = useState<Record<string, number>>({});
  const [dayCounts, setDayCounts] = useState<Record<string, number>>({});
  const [totalLitToday, setTotalLitToday] = useState(0);
  const [latestLight, setLatestLight] = useState<PresenceEvent | null>(null);
  const [lit, setLit] = useState(false);
  const sourceRef = useRef<EventSource | null>(null);

  const refresh = useCallback(async (homeIso?: string | null) => {
    try {
      const snap = await fetchPresence(homeIso);
      setGlow(snap.glow ?? {});
      setDayCounts(snap.dayCounts ?? {});
      setTotalLitToday(snap.totalLitToday ?? 0);
      setLit(Boolean(snap.lit));
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refresh();
    const id = window.setInterval(() => void refresh(), 45_000);
    return () => window.clearInterval(id);
  }, [enabled, refresh]);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;
    const es = new EventSource("/api/presence/stream");
    sourceRef.current = es;
    es.addEventListener("light", (message) => {
      try {
        const event = JSON.parse(
          (message as MessageEvent).data,
        ) as PresenceEvent;
        setLatestLight(event);
        setDayCounts((prev) => {
          const next = {
            ...prev,
            [event.iso3]: (prev[event.iso3] ?? 0) + 1,
          };
          const max = Math.max(...Object.values(next), 1);
          const g: Record<string, number> = {};
          for (const [iso, n] of Object.entries(next)) {
            g[iso] = Math.min(1, Math.sqrt(n / max));
          }
          setGlow(g);
          setTotalLitToday((t) => t + 1);
          return next;
        });
      } catch {
        /* ignore */
      }
    });
    es.onerror = () => {
      /* EventSource reconnects */
    };
    return () => {
      es.close();
      sourceRef.current = null;
    };
  }, [enabled]);

  const markLit = useCallback(() => setLit(true), []);

  return {
    glow,
    dayCounts,
    totalLitToday,
    latestLight,
    lit,
    markLit,
    refresh,
    setGlow,
    setDayCounts,
    setTotalLitToday,
  };
}
