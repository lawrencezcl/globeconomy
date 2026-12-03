"use client";

import { useEffect, useRef, useState } from "react";
import {
  fetchAirQualityPoints,
  fetchCommodities,
  fetchEarthquakes,
  fetchEonetHazards,
  fetchFearGreedLive,
  fetchImfCaPoints,
  fetchImfCpiPoints,
  fetchImfGrowthPoints,
  fetchIssPosition,
  fetchMaritimePoints,
  fetchSpaceKpLive,
  fetchWeatherCapitals,
} from "@/lib/cinema/fetch-live";
import type {
  AirQualityGlobePoint,
  CommodityPoint,
  EonetGlobePoint,
  FearGreedPoint,
  ImfCapitalGlobePoint,
  IssPosition,
  LiveLayerToggles,
  MaritimeGlobePoint,
  QuakePoint,
  WeatherCapitalPoint,
} from "@/lib/cinema/types";
function throttleCallback<T extends unknown[]>(
  fn: (...args: T) => void,
  waitMs: number,
) {
  let last = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: T | null = null;
  return {
    run: (...args: T) => {
      const now = Date.now();
      const rem = waitMs - (now - last);
      if (rem <= 0) {
        if (timer) {
          clearTimeout(timer);
          timer = null;
        }
        last = now;
        fn(...args);
      } else {
        pending = args;
        if (!timer) {
          timer = setTimeout(() => {
            timer = null;
            last = Date.now();
            if (pending) {
              const p = pending;
              pending = null;
              fn(...p);
            }
          }, rem);
        }
      }
    },
    cancel: () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      pending = null;
    },
  };
}

const QUAKES_INTERVAL_MS = 120_000;
const ISS_INTERVAL_MS = 10_000;
const ISS_COMMIT_THROTTLE_MS = 1_000;
const WEATHER_INTERVAL_MS = 300_000;
const MACRO_INTERVAL_MS = 300_000;
const ISS_TRAIL_MAX = 14;

export function useGlobeLiveData(layers: LiveLayerToggles) {
  const [quakes, setQuakes] = useState<QuakePoint[]>([]);
  const [iss, setIss] = useState<IssPosition | null>(null);
  const [issTrail, setIssTrail] = useState<IssPosition[]>([]);
  const [weather, setWeather] = useState<WeatherCapitalPoint[]>([]);
  const [commodities, setCommodities] = useState<CommodityPoint[]>([]);
  const [fearGreed, setFearGreed] = useState<FearGreedPoint | null>(null);
  const [imfGrowth, setImfGrowth] = useState<ImfCapitalGlobePoint[]>([]);
  const [imfCa, setImfCa] = useState<ImfCapitalGlobePoint[]>([]);
  const [imfCpi, setImfCpi] = useState<ImfCapitalGlobePoint[]>([]);
  const [airQuality, setAirQuality] = useState<AirQualityGlobePoint[]>([]);
  const [eonet, setEonet] = useState<EonetGlobePoint[]>([]);
  const [maritime, setMaritime] = useState<MaritimeGlobePoint[]>([]);
  const [spaceKp, setSpaceKp] = useState<number | null>(null);

  const issCommit = useRef(
    throttleCallback((pos: IssPosition) => {
      setIss(pos);
      setIssTrail((prev) => [...prev, pos].slice(-ISS_TRAIL_MAX));
    }, ISS_COMMIT_THROTTLE_MS),
  );

  useEffect(() => {
    if (!layers.quakes) {
      setQuakes([]);
      return;
    }
    let cancelled = false;
    const load = () => {
      fetchEarthquakes().then((q) => {
        if (!cancelled) setQuakes(q);
      });
    };
    load();
    const id = window.setInterval(load, QUAKES_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [layers.quakes]);

  useEffect(() => {
    const commit = issCommit.current;
    if (!layers.iss) {
      commit.cancel();
      setIss(null);
      setIssTrail([]);
      return;
    }
    let cancelled = false;
    const load = () => {
      fetchIssPosition().then((pos) => {
        if (cancelled || !pos) return;
        commit.run(pos);
      });
    };
    load();
    const id = window.setInterval(load, ISS_INTERVAL_MS);
    return () => {
      cancelled = true;
      commit.cancel();
      window.clearInterval(id);
    };
  }, [layers.iss]);

  useEffect(() => {
    if (!layers.weather) {
      setWeather([]);
      return;
    }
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
  }, [layers.weather]);

  useEffect(() => {
    if (!layers.commodities) {
      setCommodities([]);
      return;
    }
    let cancelled = false;
    const load = () => {
      fetchCommodities().then((c) => {
        if (!cancelled) setCommodities(c);
      });
    };
    load();
    const id = window.setInterval(load, MACRO_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [layers.commodities]);

  useEffect(() => {
    if (!layers.feargreed) {
      setFearGreed(null);
      return;
    }
    let cancelled = false;
    const load = () => {
      fetchFearGreedLive().then((fg) => {
        if (!cancelled) setFearGreed(fg);
      });
    };
    load();
    const id = window.setInterval(load, MACRO_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [layers.feargreed]);

  useEffect(() => {
    if (!layers.imfgrowth) {
      setImfGrowth([]);
      return;
    }
    let cancelled = false;
    fetchImfGrowthPoints().then((pts) => {
      if (!cancelled) setImfGrowth(pts);
    });
    return () => {
      cancelled = true;
    };
  }, [layers.imfgrowth]);

  useEffect(() => {
    if (!layers.imfca) {
      setImfCa([]);
      return;
    }
    let cancelled = false;
    fetchImfCaPoints().then((pts) => {
      if (!cancelled) setImfCa(pts);
    });
    return () => {
      cancelled = true;
    };
  }, [layers.imfca]);

  useEffect(() => {
    if (!layers.imfcpi) {
      setImfCpi([]);
      return;
    }
    let cancelled = false;
    fetchImfCpiPoints().then((pts) => {
      if (!cancelled) setImfCpi(pts);
    });
    return () => {
      cancelled = true;
    };
  }, [layers.imfcpi]);

  useEffect(() => {
    if (!layers.air) {
      setAirQuality([]);
      return;
    }
    let cancelled = false;
    const load = () => {
      fetchAirQualityPoints().then((pts) => {
        if (!cancelled) setAirQuality(pts);
      });
    };
    load();
    const id = window.setInterval(load, MACRO_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [layers.air]);

  useEffect(() => {
    if (!layers.eonet) {
      setEonet([]);
      return;
    }
    let cancelled = false;
    const load = () => {
      fetchEonetHazards().then((evs) => {
        if (!cancelled) setEonet(evs);
      });
    };
    load();
    const id = window.setInterval(load, MACRO_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [layers.eonet]);

  useEffect(() => {
    if (!layers.maritime) {
      setMaritime([]);
      return;
    }
    let cancelled = false;
    const load = () => {
      fetchMaritimePoints().then((pts) => {
        if (!cancelled) setMaritime(pts);
      });
    };
    load();
    const id = window.setInterval(load, MACRO_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [layers.maritime]);

  useEffect(() => {
    if (!layers.aurora) {
      setSpaceKp(null);
      return;
    }
    let cancelled = false;
    fetchSpaceKpLive().then((kp) => {
      if (!cancelled) setSpaceKp(kp);
    });
    return () => {
      cancelled = true;
    };
  }, [layers.aurora]);

  return {
    quakes,
    iss,
    issTrail,
    weather,
    commodities,
    fearGreed,
    imfGrowth,
    imfCa,
    imfCpi,
    airQuality,
    eonet,
    maritime,
    spaceKp,
  };
}
