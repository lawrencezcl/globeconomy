"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  formatMetricValue,
  type ChoroplethMetric,
} from "@/lib/choropleth";
import {
  getSeries,
  getValueAtYear,
  getWorldPercentile,
  type MetricId,
} from "@/lib/deep";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type LocalEconomySnapshotProps = {
  iso3: string;
  countryName: string;
  year: number;
  metric: ChoroplethMetric;
  onOpenLiving?: () => void;
  onOpenWorkbench?: () => void;
  className?: string;
};

const ROWS: { id: MetricId; key: "gdpPerCapita" | "growth" | "cpi" | "priceLevel" }[] = [
  { id: "gdpPerCapitaUsd", key: "gdpPerCapita" },
  { id: "gdpGrowthPct", key: "growth" },
  { id: "cpiInflationPct", key: "cpi" },
  { id: "priceLevel", key: "priceLevel" },
];

function valueNearYear(iso: string, metricId: MetricId, year: number) {
  const exact = getValueAtYear(iso, metricId, year);
  if (exact != null) return { value: exact, year };
  const series = getSeries(iso, metricId).filter((p) => !p.isForecast);
  if (!series.length) return { value: null as number | null, year: null as number | null };
  const earlier = [...series].reverse().find((p) => p.year <= year);
  const hit = earlier ?? series[series.length - 1];
  return { value: hit.value, year: hit.year };
}

export function LocalEconomySnapshot({
  iso3,
  countryName,
  year,
  metric,
  onOpenLiving,
  onOpenWorkbench,
  className,
}: LocalEconomySnapshotProps) {
  const t = useTranslations("geo");
  const tMetrics = useTranslations("metrics");
  const locale = useLocale();
  const focus = valueNearYear(iso3, metric, year);
  const pct =
    focus.value != null && focus.year != null
      ? getWorldPercentile(iso3, metric, focus.year)
      : null;

  return (
    <div
      className={cn(
        "pointer-events-auto absolute right-3 top-[7.75rem] z-40 w-[min(100%-1.5rem,16.5rem)] rounded-lg border border-white/10 bg-black/55 p-3 backdrop-blur-md sm:right-4",
        className,
      )}
    >
      <p className="text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
        {t("snapshotTitle")}
      </p>
      <p className="mt-0.5 truncate text-sm font-medium text-zinc-100">
        {countryName}
      </p>
      {pct != null && (
        <p className="mt-1 text-[11px] text-zinc-400">
          {t("snapshotPercentile", { value: pct })}
        </p>
      )}
      <dl className="mt-2 space-y-1.5">
        {ROWS.map(({ id, key }) => {
          const { value, year: y } = valueNearYear(iso3, id, year);
          return (
            <div key={id} className="flex items-baseline justify-between gap-2">
              <dt className="text-[11px] text-zinc-500">
                {tMetrics(key === "growth" ? "gdpGrowthPct" : key)}
              </dt>
              <dd className="text-[11px] tabular-nums text-zinc-200">
                {value == null
                  ? "—"
                  : formatMetricValue(id, value, locale)}
                {y != null && y !== year ? (
                  <span className="ml-1 text-zinc-500">'{String(y).slice(2)}</span>
                ) : null}
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {onOpenLiving && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-7 px-2 text-[11px]"
            onClick={onOpenLiving}
          >
            {t("openLiving")}
          </Button>
        )}
        {onOpenWorkbench && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-[11px] text-zinc-300"
            onClick={onOpenWorkbench}
          >
            {t("openWorkbench")}
          </Button>
        )}
      </div>
    </div>
  );
}
