"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  CHOROPLETH_METRICS,
  legendStops,
  type ChoroplethMetric,
} from "@/lib/choropleth";
import { cn } from "@/lib/utils";

type MetricSwitcherProps = {
  metric: ChoroplethMetric;
  year?: number;
  onChange: (metric: ChoroplethMetric) => void;
};

export function MetricSwitcher({ metric, year, onChange }: MetricSwitcherProps) {
  const t = useTranslations("metrics");
  const legend = legendStops(metric, year);

  return (
    <div className="pointer-events-auto glass-panel absolute bottom-4 left-3 z-[60] w-[min(100%-1.5rem,20rem)] p-3.5 sm:left-4 motion-safe:animate-fade-in">
      <p className="mb-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-500">
        {t("label")}
      </p>
      <div className="max-h-24 overflow-y-auto">
        <div className="flex flex-wrap gap-1">
          {CHOROPLETH_METRICS.map((m) => (
            <Button
              key={m}
              type="button"
              size="sm"
              variant={metric === m ? "default" : "ghost"}
              className={cn(
                "h-7 px-2 text-[10px]",
                metric === m &&
                  "shadow-sm shadow-sky-900/40 motion-safe:toggle-glow-pulse",
                metric !== m && "text-zinc-300",
              )}
              onClick={() => onChange(m)}
              aria-pressed={metric === m}
            >
              {t(m as "gdpPerCapitaUsd")}
            </Button>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <span className="text-[10px] text-zinc-500">{legend.labelLow}</span>
        <div className="flex h-2 flex-1 overflow-hidden rounded-sm">
          {legend.colors.map((c, i) => (
            <div key={i} className="h-full flex-1" style={{ background: c }} />
          ))}
        </div>
        <span className="text-[10px] text-zinc-500">{legend.labelHigh}</span>
      </div>
    </div>
  );
}