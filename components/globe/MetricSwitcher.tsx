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
    <div className="pointer-events-auto absolute bottom-4 left-3 z-[60] w-[min(100%-1.5rem,20rem)] rounded-md border border-white/10 bg-black/50 p-3 backdrop-blur-md sm:left-4">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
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