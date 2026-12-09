"use client";

import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDeepMeta, getRanking } from "@/lib/deep";
import { useDeepData } from "@/lib/use-deep-ready";
import { getCountryNameByIso3 } from "@/lib/country-names";
import { buildRankingsCsv, triggerCsvDownload } from "@/lib/csv-export";
import { LATEST_SNAPSHOT } from "@/lib/snapshots";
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
  const tAudit = useTranslations("audit");
  const locale = useLocale();
  const { revision } = useDeepData();

  const top = useMemo(
    () => getRanking(metric, year, "desc", 10),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when deep-index finishes loading
    [metric, year, revision],
  );
  const bottom = useMemo(
    () => getRanking(metric, year, "asc", 10),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when deep-index finishes loading
    [metric, year, revision],
  );

  function handleExportCsv() {
    const allRows = getRanking(metric, year, "desc", 300).map((r, i) => ({
      rank: i + 1,
      iso3: r.iso3,
      name: getCountryNameByIso3(r.iso3, locale, r.name),
      value: r.value,
    }));
    const snapshotDate = getDeepMeta().fetchedAt?.slice(0, 10) || LATEST_SNAPSHOT.date;
    const csv = buildRankingsCsv({
      metricId: metric,
      year,
      snapshotDate,
      rows: allRows,
    });
    triggerCsvDownload(`globeconomy_rankings_${metric}_${year}.csv`, csv);
  }

  if (top.length === 0) {
    return <p className="text-sm text-zinc-500">{t("noData")}</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="h-7 gap-1.5 border-white/15 bg-white/5 text-xs text-zinc-200 hover:bg-white/10"
          onClick={handleExportCsv}
        >
          <Download className="h-3.5 w-3.5" aria-hidden />
          {tAudit("exportCsv")}
        </Button>
      </div>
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
        {rows.map((r, idx) => {
          const localizedName = getCountryNameByIso3(r.iso3, locale, r.name);
          return (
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
                  <span className="truncate text-zinc-100">{localizedName}</span>
                </span>
                <span className="shrink-0 font-mono text-xs tabular-nums text-emerald-300/90">
                  {formatMetricValue(metric, r.value, locale)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
