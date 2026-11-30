"use client";

import { useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useLivePulse } from "@/components/live/LivePulseContext";
import { formatMetricValue, type ChoroplethMetric } from "@/lib/choropleth";
import { cn } from "@/lib/utils";

function formatDelta(
  metric: ChoroplethMetric,
  delta: number | undefined,
  locale: string,
): string | null {
  if (delta == null || !Number.isFinite(delta) || delta === 0) return null;
  const sign = delta >= 0 ? "+" : "";
  // Compact deltas: avoid currency notation exploding tiny GDP moves into "T"
  if (metric === "gdpUsd" || metric === "population") {
    return `${sign}${formatMetricValue(metric, delta, locale)}`;
  }
  if (
    metric === "gdpPerCapitaUsd" ||
    metric === "gdpPerCapitaPppUsd" ||
    metric === "gniPerCapitaUsd"
  ) {
    const loc = locale.startsWith("zh") ? "zh-CN" : "en-US";
    return `${sign}${new Intl.NumberFormat(loc, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(delta)}`;
  }
  return `${sign}${formatMetricValue(metric, delta, locale)}`;
}

export function LiveTicker({ className }: { className?: string }) {
  const locale = useLocale();
  const t = useTranslations("live");
  const tMetrics = useTranslations("metrics");
  const { events, connected } = useLivePulse();

  const items = useMemo(() => events.slice(-12).reverse(), [events]);

  if (!items.length) return null;

  const duplicated = [...items, ...items];

  return (
    <div
      className={cn(
        "live-ticker-bar pointer-events-none absolute inset-x-0 bottom-0 z-30 flex h-9 items-center border-t border-sky-500/25 bg-black/70 backdrop-blur-md",
        className,
      )}
      aria-live="polite"
      aria-label={t("tickerLabel")}
    >
      <div className="pointer-events-auto flex w-28 shrink-0 items-center gap-1.5 border-r border-sky-500/15 px-3 text-[10px] font-semibold uppercase tracking-wide text-sky-200/90">
        <span
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            connected
              ? "bg-emerald-400 motion-safe:live-ticker-pulse"
              : "bg-amber-400",
          )}
          aria-hidden
        />
        {t("demoBadge")}
      </div>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <LiveTickerTrack className="flex whitespace-nowrap text-xs text-zinc-200">
          {duplicated.map((ev, i) => {
            const metric = ev.metricId as ChoroplethMetric;
            const metricLabel = tMetrics(metric);
            const valueLabel = formatMetricValue(metric, ev.value, locale);
            const deltaLabel = formatDelta(metric, ev.delta, locale);
            const typeLabel =
              ev.type === "release"
                ? t("releaseShort")
                : ev.type === "insight"
                  ? t("insightShort")
                  : t("tickShort");

            return (
              <span
                key={`${ev.ts}-${ev.iso3}-${i}`}
                className="inline-flex items-center gap-2 px-6"
              >
                <span className="text-sky-300/80">{typeLabel}</span>
                <span className="font-medium text-white">{ev.iso3}</span>
                <span className="text-zinc-400">{metricLabel}</span>
                <span className="tabular-nums text-zinc-100">{valueLabel}</span>
                {deltaLabel ? (
                  <span
                    className={cn(
                      "tabular-nums",
                      ev.delta! >= 0 ? "text-emerald-400" : "text-rose-400",
                    )}
                  >
                    {deltaLabel}
                  </span>
                ) : null}
                <span className="text-zinc-600">·</span>
              </span>
            );
          })}
        </LiveTickerTrack>
      </div>
    </div>
  );
}

function LiveTickerTrack({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("live-ticker-track flex w-max", className)}
      style={{
        animation: "live-ticker-scroll 42s linear infinite",
      }}
    >
      {children}
    </div>
  );
}