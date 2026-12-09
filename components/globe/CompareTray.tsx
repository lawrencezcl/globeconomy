"use client";

import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { choroplethValueForMetric } from "@/lib/deep";
import { useDeepData } from "@/lib/use-deep-ready";
import { getCountryNameByIso3 } from "@/lib/country-names";
import { entitlements, anonymousContext } from "@/lib/entitlements";
import type { CountrySummary } from "@/lib/countries";
import type { ChoroplethMetric } from "@/lib/choropleth";
import { formatMetricValue, defaultMapYear } from "@/lib/choropleth";

type CompareTrayProps = {
  compareIsos: string[];
  countries: CountrySummary[];
  metric: ChoroplethMetric;
  year?: number;
  onSelect: (isoA3: string) => void;
  onRemove: (isoA3: string) => void;
  onClear: () => void;
};

export function CompareTray({
  compareIsos,
  countries,
  metric,
  year,
  onSelect,
  onRemove,
  onClear,
}: CompareTrayProps) {
  const t = useTranslations("compare");
  const tMetrics = useTranslations("metrics");
  const locale = useLocale();
  const { revision } = useDeepData();
  void revision;
  const limit = entitlements.compare.limit(anonymousContext());
  const mapYear = year ?? defaultMapYear(metric);

  if (compareIsos.length === 0) return null;

  return (
    <aside className="pointer-events-auto absolute bottom-4 right-3 z-[60] w-[min(100%-1.5rem,22rem)] rounded-md border border-white/10 bg-black/55 p-3 backdrop-blur-md sm:right-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-zinc-50">{t("title")}</p>
          <p className="text-[11px] text-zinc-500">
            {t("slots", { count: compareIsos.length, limit })} ·{" "}
            {tMetrics(metric as "gdpPerCapitaUsd")}
          </p>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={onClear}>
          {t("clear")}
        </Button>
      </div>
      <ul className="space-y-2">
        {compareIsos.map((iso) => {
          const summary = countries.find((c) => c.isoA3 === iso);
          const fallbackName = summary
            ? locale.startsWith("zh")
              ? summary.nameZh
              : summary.nameEn
            : iso;
          const name = getCountryNameByIso3(iso, locale, fallbackName);
          const value = choroplethValueForMetric(iso, metric, mapYear);
          return (
            <li
              key={iso}
              className="flex items-center justify-between gap-2 rounded border border-white/5 bg-white/5 px-2 py-1.5"
            >
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => onSelect(iso)}
              >
                <span className="block truncate text-sm text-zinc-100">
                  {name}
                </span>
                <span className="font-mono text-xs tabular-nums text-emerald-300/90">
                  {value != null ? formatMetricValue(metric, value, locale) : "—"}
                </span>
              </button>
              <button
                type="button"
                className="rounded p-1 text-zinc-500 hover:bg-white/10 hover:text-zinc-200"
                aria-label={name}
                onClick={() => onRemove(iso)}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          );
        })}
      </ul>
      {compareIsos.length >= 2 && (
        <Link
          href={`/compare?c=${compareIsos.join(",")}`}
          className="mt-3 block w-full rounded-md bg-sky-600/80 py-2 text-center text-sm font-medium text-white hover:bg-sky-500"
        >
          {t("openStudio")}
        </Link>
      )}
      <p className="mt-2 text-[10px] text-zinc-600">
        {t("limitHint", { limit })}
      </p>
    </aside>
  );
}
