"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { FlipValue } from "@/components/live/FlipValue";
import { cn } from "@/lib/utils";

type LivingApi = {
  weather: { tempC: number | null; weatherCode: number | null; honesty: string };
  air: { pm25: number | null; europeanAqi: number | null; honesty: string };
  sun: {
    sunrise: string | null;
    sunset: string | null;
    dayLengthSec: number | null;
    honesty: string;
  };
  growth: {
    year: number | null;
    value: number | null;
    isForecast: boolean;
    honesty: string;
  };
  carbon: {
    actual: number | null;
    index: string | null;
    honesty: string;
  } | null;
  fx: { currency: string; usdPerUnit: number | null; honesty: string } | null;
  quakes: { count: number; honesty: string };
  news: { matches: number; headlines: string[]; honesty: string };
  coords: { capital: string; match: string };
};

/** Short WMO weather-code buckets (Open-Meteo) — text only, no emoji. */
function weatherWmoLabel(
  code: number | null,
  t: (key: string) => string,
): string {
  if (code == null) return t("wmoUnknown");
  if (code === 0) return t("wmoClear");
  if (code <= 3) return t("wmoCloudy");
  if (code <= 67) return t("wmoRain");
  if (code <= 77) return t("wmoSnow");
  return t("wmoFog");
}

function formatDayLength(sec: number | null): string {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return "—";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return `${h}h ${m}m`;
}

function formatUtcClock(iso: string | null): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toISOString().slice(11, 16) + "Z";
  } catch {
    return "—";
  }
}

export function RealtimeDimensions({ iso }: { iso: string }) {
  const t = useTranslations("living");
  const [data, setData] = useState<LivingApi | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch(`/api/living/${encodeURIComponent(iso)}`);
      if (!res.ok) throw new Error("fetch failed");
      const json = (await res.json()) as LivingApi;
      setData(json);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [iso]);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), 120_000);
    return () => window.clearInterval(id);
  }, [load]);

  const chips: {
    key: string;
    title: string;
    value: string;
    sub?: string;
    honesty: string;
    delay: string;
  }[] = [];

  if (data) {
    chips.push({
      key: "weather",
      title: t("chipWeather"),
      value:
        data.weather.tempC != null
          ? `${data.weather.tempC.toFixed(1)}°C`
          : "—",
      sub: `${weatherWmoLabel(data.weather.weatherCode, t)} · ${data.coords.capital}`,
      honesty: data.weather.honesty,
      delay: "0ms",
    });
    chips.push({
      key: "air",
      title: t("chipAir"),
      value:
        data.air.pm25 != null ? `${data.air.pm25.toFixed(1)} µg/m³` : "—",
      sub:
        data.air.europeanAqi != null
          ? t("airAqi", { value: String(Math.round(data.air.europeanAqi)) })
          : undefined,
      honesty: data.air.honesty,
      delay: "40ms",
    });
    chips.push({
      key: "sun",
      title: t("chipSun"),
      value: formatDayLength(data.sun.dayLengthSec),
      sub: `${formatUtcClock(data.sun.sunrise)} → ${formatUtcClock(data.sun.sunset)}`,
      honesty: data.sun.honesty,
      delay: "80ms",
    });
    chips.push({
      key: "growth",
      title: t("chipGrowth"),
      value:
        data.growth.value != null
          ? `${data.growth.value >= 0 ? "+" : ""}${data.growth.value.toFixed(1)}%`
          : "—",
      sub:
        data.growth.year != null
          ? data.growth.isForecast
            ? t("growthForecast", { year: String(data.growth.year) })
            : t("growthYear", { year: String(data.growth.year) })
          : undefined,
      honesty: data.growth.honesty,
      delay: "100ms",
    });
    if (data.fx) {
      chips.push({
        key: "fx",
        title: t("chipFx", { currency: data.fx.currency }),
        value:
          data.fx.usdPerUnit != null
            ? `1 ${data.fx.currency} = $${data.fx.usdPerUnit.toFixed(4)}`
            : "—",
        honesty: data.fx.honesty,
        delay: "120ms",
      });
    } else {
      chips.push({
        key: "fx",
        title: t("chipFx", { currency: "—" }),
        value: t("fxUnavailable"),
        honesty: t("fxUnavailableHonesty"),
        delay: "120ms",
      });
    }
    if (data.carbon) {
      chips.push({
        key: "carbon",
        title: t("chipCarbon"),
        value:
          data.carbon.actual != null
            ? `${Math.round(data.carbon.actual)} gCO₂/kWh`
            : "—",
        sub: data.carbon.index ?? undefined,
        honesty: data.carbon.honesty,
        delay: "140ms",
      });
    }
    chips.push({
      key: "quakes",
      title: t("chipQuakes"),
      value: String(data.quakes.count),
      sub: t("quakesSub"),
      honesty: data.quakes.honesty,
      delay: "160ms",
    });
    chips.push({
      key: "news",
      title: t("chipNews"),
      value: String(data.news.matches),
      sub: data.news.headlines[0]?.slice(0, 56) ?? t("newsNone"),
      honesty: data.news.honesty,
      delay: "200ms",
    });
  }

  return (
    <div className="space-y-2">
      <h3 className="text-sm font-medium text-teal-100">{t("realtimeTitle")}</h3>
      {loading && !data ? (
        <p className="text-xs text-zinc-500">{t("loading")}</p>
      ) : null}
      {error ? (
        <p className="text-xs text-amber-400/90">{t("loadError")}</p>
      ) : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {chips.map((chip) => (
          <article
            key={chip.key}
            className={cn(
              "animate-in fade-in slide-in-from-bottom-2 rounded-lg border border-sky-500/20 bg-zinc-900/60 p-3 shadow-[inset_0_0_20px_-12px_rgba(45,212,191,0.4)]",
            )}
            style={{ animationDelay: chip.delay, animationFillMode: "backwards" }}
          >
            <p className="text-[10px] font-semibold uppercase tracking-wide text-sky-300/80">
              {chip.title}
            </p>
            <p className="mt-1 font-mono text-lg text-zinc-50">
              <FlipValue value={chip.value} />
            </p>
            {chip.sub ? (
              <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                {chip.sub}
              </p>
            ) : null}
            <p className="mt-2 text-[9px] leading-snug text-zinc-600">
              {chip.honesty}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
