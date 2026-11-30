"use client";

import { useEffect, useState } from "react";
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

const ISS_INTERVAL_MS = 8000;
const QUAKE_INTERVAL_MS = 120_000;
const WEATHER_INTERVAL_MS = 600_000;

export function useGlobeLiveData(opts: {
  quakes: boolean;
  weather: boolean;
  iss: boolean;
}) {
  const [quakes, setQuakes] = useState<QuakePoint[]>([]);
  const [iss, setIss] = useState<IssPosition | null>(null);
  const [issTrail, setIssTrail] = useState<IssPosition[]>([]);
  const [weather, setWeather] = useState<WeatherCapitalPoint[]>([]);

  useEffect(() => {
    if (!opts.quakes) return;
    let cancelled = false;
    const load = () => {
      fetchQuakes().then((q) => {
        if (!cancelled) setQuakes(q);
      });
    };
    load();
    const id = window.setInterval(load, QUAKE_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [opts.quakes]);

  useEffect(() => {
    if (!opts.iss) return;
    let cancelled = false;
    const load = () => {
      fetchIss().then((p) => {
        if (!cancelled && p) {
          setIss(p);
          setIssTrail((prev) => {
            const next = [...prev, p].slice(-3);
            return next;
          });
        }
      });
    };
    load();
    const id = window.setInterval(load, ISS_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [opts.iss]);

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