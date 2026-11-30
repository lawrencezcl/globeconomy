"use client";

import { useCallback, useEffect, useState } from "react";
import type { MarketsBundle } from "@/lib/markets-sources";

const MARKETS_PATH = "/api/markets";
const REFRESH_MS = 60_000;

export function useMarketsBundle(enabled = true) {
  const [bundle, setBundle] = useState<MarketsBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(MARKETS_PATH, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as MarketsBundle;
      setBundle(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "fetch failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void load();
    const id = window.setInterval(() => void load(), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [enabled, load]);

  return { bundle, loading, error, refresh: load };
}
