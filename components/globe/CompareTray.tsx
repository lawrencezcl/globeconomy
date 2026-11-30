"use client";

import { useLocale, useTranslations } from "next-intl";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getCountryEconomy } from "@/lib/economy";
import { entitlements, anonymousContext } from "@/lib/entitlements";
import type { CountrySummary } from "@/lib/countries";
import type { ChoroplethMetric } from "@/lib/choropleth";
import { metricValue } from "@/lib/choropleth";

type CompareTrayProps = {
  compareIsos: string[];
  countries: CountrySummary[];
  metric: ChoroplethMetric;
  onSelect: (isoA3: string) => void;
  onRemove: (isoA3: string) => void;
  onClear: () => void;
};

function formatValue(n: number, metric: ChoroplethMetric, locale: string) {
  const loc = locale.startsWith("zh") ? "zh-CN" : "en-US";
  if (metric === "gdpPerCapita") {
    return new Intl.NumberFormat(loc, {
      style: "currency",
      currency: "USD",
      maximumFractionDigits: 0,
    }).format(n);
  }
  if (metric === "cpi") {
    return `${new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(n)}%`;
  }
  return new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(n);
}

export function CompareTray({
  compareIsos,
  countries,
  metric,
  onSelect,
  onRemove,
  onClear,
}: CompareTrayProps) {
  const t = useTranslations("compare");
  const tMetrics = useTranslations("metrics");
  const locale = useLocale();
  const limit = entitlements.compare.limit(anonymousContext());

  if (compareIsos.length === 0) return null;

  return (
    <aside className="pointer-events-auto absolute bottom-4 right-3 z-[60] w-[min(100%-1.5rem,22rem)] rounded-md border border-white/10 bg-black/55 p-3 backdrop-blur-md sm:right-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-zinc-50">{t("title")}</p>
          <p className="text-[11px] text-zinc-500">
            {t("slots", { count: compareIsos.length, limit })} · {tMetrics(metric)}
          </p>
        </div>
        <Button type="button" size="sm" variant="ghost" onClick={onClear}>
          {t("clear")}
        </Button>
      </div>

      <ul className="space-y-2">
        {compareIsos.map((iso) => {
          const summary = countries.find((c) => c.isoA3 === iso);
          const name = summary
            ? locale.startsWith("zh")
              ? summary.nameZh
              : summary.nameEn
            : iso;
          const economy = getCountryEconomy(iso);
          const value = metricValue(economy, metric);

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
                  {formatValue(value, metric, locale)}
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

      <p className="mt-2 text-[10px] text-zinc-600">
        {t("limitHint", { limit })}
      </p>
    </aside>
  );
}
