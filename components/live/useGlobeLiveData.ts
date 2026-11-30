"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  fetchIss,
  fetchQuakes,
  fetchWeatherCapitals,
} from "@/lib/cinema/fetch-live";
import type {
  IssPosition,
  QuakePoint,
  WeatherCapitalPoint,
} from "@/lib/cinema/types";

const ISS_POLL_MS = 8000;
const QUAKE_INTERVAL_MS = 120_000;
const WEATHER_INTERVAL_MS = 600_000;
/** Cap React commits so ISS trail + quake layers don't jank the globe. */
const LIVE_STATE_MIN_MS = 1000;
const ISS_TRAIL_MAX = 16;

function shallowQuakesEqual(a: QuakePoint[], b: QuakePoint[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== b[i].id || a[i].time !== b[i].time) return false;
  }
  return true;
}

type ThrottledCommitter<T> = {
  schedule: (value: T, commit: (next: T) => void) => void;
  cancel: () => void;
};

function createThrottledCommitter<T>(minMs: number): ThrottledCommitter<T> {
  let pending: T | undefined;
  let hasPending = false;
  let lastCommit = 0;
  let timer: number | null = null;

  const cancel = () => {
    if (timer != null) {
      window.clearTimeout(timer);
      timer = null;
    }
    hasPending = false;
    pending = undefined;
  };

  const schedule = (value: T, commit: (next: T) => void) => {
    pending = value;
    hasPending = true;
    const now = Date.now();
    const elapsed = now - lastCommit;
    const flush = () => {
      if (!hasPending || pending === undefined) return;
      lastCommit = Date.now();
      hasPending = false;
      const next = pending;
      pending = undefined;
      timer = null;
      commit(next);
    };
    if (elapsed >= minMs) {
      flush();
      return;
    }
    if (timer == null) {
      timer = window.setTimeout(flush, minMs - elapsed);
    }
  };

  return { schedule, cancel };
}

export function useGlobeLiveData(opts: {
  quakes: boolean;
  weather: boolean;
  iss: boolean;
}) {
  const [quakes, setQuakes] = useState<QuakePoint[]>([]);
  const [iss, setIss] = useState<IssPosition | null>(null);
  const [issTrail, setIssTrail] = useState<IssPosition[]>([]);
  const [weather, setWeather] = useState<WeatherCapitalPoint[]>([]);

  const quakeCommit = useMemo(
    () => createThrottledCommitter<QuakePoint[]>(LIVE_STATE_MIN_MS),
    [],
  );
  const issCommit = useMemo(
    () =>
      createThrottledCommitter<{
        current: IssPosition;
        trail: IssPosition[];
      }>(LIVE_STATE_MIN_MS),
    [],
  );

  const issTrailRef = useRef<IssPosition[]>([]);

  useEffect(() => {
    if (!opts.quakes) return;
    let cancelled = false;
    const load = () => {
      fetchQuakes().then((q) => {
        if (cancelled) return;
        quakeCommit.schedule(q, (next) => {
          setQuakes((prev) => (shallowQuakesEqual(prev, next) ? prev : next));
        });
      });
    };
    load();
    const id = window.setInterval(load, QUAKE_INTERVAL_MS);
    return () => {
      cancelled = true;
      quakeCommit.cancel();
      window.clearInterval(id);
    };
  }, [opts.quakes, quakeCommit]);

  useEffect(() => {
    if (!opts.iss) {
      issTrailRef.current = [];
      setIssTrail([]);
      return;
    }
    let cancelled = false;
    const pushTrail = (p: IssPosition) => {
      const trail = [...issTrailRef.current, p].slice(-ISS_TRAIL_MAX);
      issTrailRef.current = trail;
      return trail;
    };
    const load = () => {
      fetchIss().then((p) => {
        if (cancelled || !p) return;
        const trail = pushTrail(p);
        issCommit.schedule({ current: p, trail }, ({ current, trail: t }) => {
          setIss((prev) =>
            prev &&
            prev.lat === current.lat &&
            prev.lng === current.lng &&
            prev.timestamp === current.timestamp
              ? prev
              : current,
          );
          setIssTrail(t);
        });
      });
    };
    load();
    const id = window.setInterval(load, ISS_POLL_MS);
    return () => {
      cancelled = true;
      issCommit.cancel();
      window.clearInterval(id);
    };
  }, [opts.iss, issCommit]);

  useEffect(() => {
    if (!opts.weather) return;
    let cancelled = false;
    const load = () => {
      fetchWeatherCapitals().then((w) => {
        if (!cancelled) setWeather(w);
      });
    };
    load();
    const id = window.setInterval(load, WEATHER_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [opts.weather]);

  return { quakes, iss, issTrail, weather };
}