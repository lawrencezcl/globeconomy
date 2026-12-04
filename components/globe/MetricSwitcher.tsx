"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Hexagon, Table2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  CHOROPLETH_METRICS,
  legendStops,
  type ChoroplethMetric,
} from "@/lib/choropleth";
import { cn } from "@/lib/utils";

const PRIMARY_METRICS: ChoroplethMetric[] = [
  "gdpPerCapitaUsd",
  "gdpPerCapitaPppUsd",
  "gdpUsd",
  "gdpGrowthPct",
  "cpiInflationPct",
  "unemploymentPct",
];

type MetricSwitcherProps = {
  metric: ChoroplethMetric;
  year?: number;
  onChange: (metric: ChoroplethMetric) => void;
  onEnableHex?: () => void;
  onOpenExplorer?: () => void;
};

export function MetricSwitcher({
  metric,
  year,
  onChange,
  onEnableHex,
  onOpenExplorer,
}: MetricSwitcherProps) {
  const t = useTranslations("metrics");
  const tCiv = useTranslations("civ");
  const [showAll, setShowAll] = useState(false);
  const legend = legendStops(metric, year);

  const visibleMetrics = showAll
    ? CHOROPLETH_METRICS
    : PRIMARY_METRICS.includes(metric)
      ? PRIMARY_METRICS
      : [...PRIMARY_METRICS.slice(0, 5), metric];

  return (
    <div className="pointer-events-auto glass-panel absolute bottom-10 left-3 z-[55] w-[min(calc(100vw-1.5rem),22.5rem)] p-3 sm:bottom-11 sm:left-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold tracking-wide text-zinc-300">
          {t("label")}
        </p>
        <div className="flex items-center gap-1.5">
          {onEnableHex && (
            <button
              type="button"
              onClick={onEnableHex}
              className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-200 hover:bg-amber-500/30"
            >
              <Hexagon className="h-3 w-3" aria-hidden />
              <span>{tCiv("toggleHexGrid")}</span>
            </button>
          )}
          {onOpenExplorer && (
            <button
              type="button"
              onClick={onOpenExplorer}
              className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-medium text-sky-200 hover:bg-sky-500/30"
            >
              <Table2 className="h-3 w-3" aria-hidden />
              <span>{tCiv("explorerBtn")}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="inline-flex items-center gap-0.5 text-[11px] text-sky-300 hover:text-sky-200"
            aria-expanded={showAll}
          >
            <span>{showAll ? "6" : `${CHOROPLETH_METRICS.length}`}</span>
            {showAll ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden />
            )}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {visibleMetrics.map((m) => (
          <Button
            key={m}
            type="button"
            size="sm"
            variant={metric === m ? "default" : "ghost"}
            className={cn(
              "h-7 justify-start truncate px-2 text-[11px]",
              metric === m
                ? "shadow-sm shadow-sky-900/40"
                : "text-zinc-300 hover:bg-white/10",
            )}
            onClick={() => onChange(m)}
            aria-pressed={metric === m}
            title={t(m as "gdpPerCapitaUsd")}
          >
            <span className="truncate">{t(m as "gdpPerCapitaUsd")}</span>
          </Button>
        ))}
      </div>
      <div className="mt-2.5 flex items-center gap-2">
        <span className="font-mono text-[10px] tabular-nums text-zinc-400">
          {legend.labelLow}
        </span>
        <div className="flex h-2 flex-1 overflow-hidden rounded-sm">
          {legend.colors.map((c, i) => (
            <div key={i} className="h-full flex-1" style={{ background: c }} />
          ))}
        </div>
        <span className="font-mono text-[10px] tabular-nums text-zinc-400">
          {legend.labelHigh}
        </span>
      </div>
    </div>
  );
}
