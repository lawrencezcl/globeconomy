"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  formatMetricValue,
  type ChoroplethMetric,
} from "@/lib/choropleth";
import { getSeries, getValueAtYear, type MetricId } from "@/lib/deep";
import { useDeepData } from "@/lib/use-deep-ready";
import { getCountryNameByIso3 } from "@/lib/country-names";
import { cn } from "@/lib/utils";

type HudStatStripProps = {
  isoA3: string;
  countryName: string;
  year: number;
  activeMetric: ChoroplethMetric;
};

const STRIP_METRICS: MetricId[] = [
  "gdpPerCapitaUsd",
  "gdpGrowthPct",
  "cpiInflationPct",
];

function valueNearYear(iso: string, metricId: MetricId, y: number): number | null {
  const exact = getValueAtYear(iso, metricId, y);
  if (exact != null) return exact;
  const series = getSeries(iso, metricId).filter((p) => !p.isForecast);
  if (!series.length) return null;
  const earlier = [...series].reverse().find((p) => p.year <= y);
  const hit = earlier ?? series[series.length - 1];
  return hit?.value ?? null;
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

function AnimatedStat({
  label,
  value,
  metricId,
  locale,
  emphasize,
}: {
  label: string;
  value: number | null;
  metricId: MetricId;
  locale: string;
  emphasize?: boolean;
}) {
  const reduced = usePrefersReducedMotion();
  const [display, setDisplay] = useState(value ?? 0);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    if (value == null) {
      setDisplay(0);
      return;
    }
    if (reduced) {
      setDisplay(value);
      return;
    }
    const from = display;
    const to = value;
    const start = performance.now();
    const duration = 520;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      setDisplay(from + (to - from) * eased);
      if (t < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current != null) cancelAnimationFrame(raf.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- animate from last rendered display
  }, [value, reduced]);

  const formatted =
    value == null
      ? "—"
      : formatMetricValue(metricId, display, locale);

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-0.5 border-r border-white/10 px-3 last:border-r-0",
        emphasize && "bg-sky-500/10",
      )}
    >
      <span className="truncate text-[9px] font-medium uppercase tracking-wider text-zinc-500">
        {label}
      </span>
      <span
        className={cn(
          "font-mono text-sm tabular-nums tracking-tight",
          emphasize ? "text-sky-200" : "text-zinc-100",
        )}
      >
        {formatted}
      </span>
    </div>
  );
}

export function HudStatStrip({
  isoA3,
  countryName,
  year,
  activeMetric,
}: HudStatStripProps) {
  const locale = useLocale();
  const t = useTranslations("metrics");
  const tHud = useTranslations("command");
  const { revision } = useDeepData();
  void revision;
  const displayName = getCountryNameByIso3(isoA3, locale, countryName);

  return (
    <div
      className="pointer-events-none absolute inset-x-0 top-[4.25rem] z-30 flex justify-center px-3 motion-safe:animate-slide-down"
      aria-live="polite"
    >
      <div className="glass-panel pointer-events-auto flex max-w-full items-stretch gap-0 py-1.5 pl-3 pr-2 shadow-lg shadow-black/30">
        <div className="flex shrink-0 flex-col justify-center border-r border-white/10 pr-3">
          <span className="text-[9px] uppercase tracking-wider text-sky-400/90">
            {tHud("hudSelected")}
          </span>
          <span className="max-w-[8rem] truncate text-xs font-semibold text-zinc-50 sm:max-w-xs">
            {displayName}
          </span>
          <span className="font-mono text-[10px] text-zinc-500">{isoA3}</span>
        </div>
        <div className="flex min-w-0 items-center">
          {STRIP_METRICS.map((m) => (
            <AnimatedStat
              key={m}
              label={t(m as "gdpPerCapitaUsd")}
              value={valueNearYear(isoA3, m, year)}
              metricId={m}
              locale={locale}
              emphasize={m === activeMetric}
            />
          ))}
        </div>
      </div>
    </div>
  );
}