"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { getRanking } from "@/lib/deep";
import type { ChoroplethMetric } from "@/lib/choropleth";
import { formatMetricValue } from "@/lib/choropleth";

type RankingsPanelProps = {
  metric: ChoroplethMetric;
  year: number;
  onSelectCountry: (iso3: string) => void;
};

export function RankingsPanel({
  metric,
  year,
  onSelectCountry,
}: RankingsPanelProps) {
  const t = useTranslations("rankings");

  const top = useMemo(
    () => getRanking(metric, year, "desc", 10),
    [metric, year],
  );
  const bottom = useMemo(
    () => getRanking(metric, year, "asc", 10),
    [metric, year],
  );

  if (top.length === 0) {
    return <p className="text-sm text-zinc-500">{t("noData")}</p>;
  }

  return (
    <div className="space-y-4">
      <Section
        title={t("top")}
        rows={top}
        metric={metric}
        onSelect={onSelectCountry}
      />
      <Section
        title={t("bottom")}
        rows={bottom}
        metric={metric}
        onSelect={onSelectCountry}
      />
    </div>
  );
}

function Section({
  title,
  rows,
  metric,
  onSelect,
}: {
  title: string;
  rows: { iso3: string; name: string; value: number }[];
  metric: ChoroplethMetric;
  onSelect: (iso: string) => void;
}) {
  const locale = useLocale();
  return (
    <div>
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
        {title}
      </p>
      <ul className="space-y-1">
        {rows.map((r, idx) => (
          <li key={`${title}-${r.iso3}`}>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-white/10"
              onClick={() => onSelect(r.iso3)}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="w-5 font-mono text-xs text-zinc-500">
                  {idx + 1}
                </span>
                <span className="truncate text-zinc-100">{r.name}</span>
              </span>
              <span className="shrink-0 font-mono text-xs tabular-nums text-emerald-300/90">
                {formatMetricValue(metric, r.value, locale)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}