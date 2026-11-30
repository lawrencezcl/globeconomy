"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { LivingBoard } from "@/components/live/LivingBoard";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  getSeries,
  getValueAtYear,
  getWorldPercentile,
  type MetricId,
} from "@/lib/deep";
import {
  formatMetricValue,
  type ChoroplethMetric,
} from "@/lib/choropleth";
import {
  anonymousContext,
  entitlements,
} from "@/lib/entitlements";

type CountryPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  countryName: string | null;
  isoA3: string | null;
  side?: "right" | "bottom";
  compareIsos: string[];
  onToggleCompare: (isoA3: string) => void;
  year: number;
  metric: ChoroplethMetric;
  onFocusLive?: () => void;
};

const PREVIEW_METRICS: { id: MetricId; labelKey: string }[] = [
  { id: "gdpUsd", labelKey: "gdp" },
  { id: "gdpPerCapitaUsd", labelKey: "gdpPerCapita" },
  { id: "cpiInflationPct", labelKey: "cpi" },
  { id: "priceLevel", labelKey: "priceLevel" },
];

/** Prefer exact year; else nearest earlier observation in series. */
function valueNearYear(iso: string, metricId: MetricId, year: number): {
  value: number | null;
  year: number | null;
} {
  const exact = getValueAtYear(iso, metricId, year);
  if (exact != null) return { value: exact, year };
  const series = getSeries(iso, metricId).filter((p) => !p.isForecast);
  if (!series.length) return { value: null, year: null };
  const earlier = [...series].reverse().find((p) => p.year <= year);
  const hit = earlier ?? series[series.length - 1];
  return { value: hit.value, year: hit.year };
}

export function CountryPanel({
  open,
  onOpenChange,
  countryName,
  isoA3,
  side = "right",
  compareIsos,
  onToggleCompare,
  year,
  metric,
  onFocusLive,
}: CountryPanelProps) {
  const t = useTranslations("panel");
  const tLiving = useTranslations("living");
  const tCc = useTranslations("commandCenter");
  const [livingOpen, setLivingOpen] = useState(false);
  const locale = useLocale();
  const ctx = anonymousContext();
  const limit = entitlements.compare.limit(ctx);
  const inCompare = isoA3 ? compareIsos.includes(isoA3) : false;
  const canAdd =
    isoA3 != null &&
    (inCompare || entitlements.compare.canAdd(compareIsos, ctx));

  const focus = isoA3
    ? valueNearYear(isoA3, metric, year)
    : { value: null, year: null };
  const pct =
    isoA3 && focus.value != null && focus.year != null
      ? getWorldPercentile(isoA3, metric, focus.year)
      : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{countryName || t("title")}</SheetTitle>
          <SheetDescription>
            {isoA3 ? `${t("iso")}: ${isoA3}` : t("title")}
            {pct != null && (
              <span className="mt-1 block text-sky-300/90">
                {t("percentile", { value: pct })}
              </span>
            )}
          </SheetDescription>
        </SheetHeader>

        {isoA3 && (
          <div className="space-y-4 px-6 pb-6">
            {PREVIEW_METRICS.map(({ id, labelKey }) => {
              const { value, year: y } = valueNearYear(isoA3, id, year);
              return (
                <MetricRow
                  key={id}
                  label={t(labelKey as "gdp")}
                  value={
                    value != null
                      ? formatMetricValue(id, value, locale)
                      : "—"
                  }
                  yearHint={y != null && y !== year ? String(y) : undefined}
                  highlight={id === metric}
                />
              );
            })}
            <MetricRow label={t("year")} value={String(year)} />

            <Button
              type="button"
              className="w-full border-sky-500/30 bg-sky-950/40 text-sky-100 shadow-[0_0_20px_-8px_rgba(56,189,248,0.5)] hover:bg-sky-900/50"
              variant="outline"
              onClick={() => setLivingOpen(true)}
            >
              {tLiving("openLivingNow")}
            </Button>

            {onFocusLive ? (
              <Button
                type="button"
                className="w-full border-teal-500/25 bg-teal-950/30 text-teal-100 hover:bg-teal-900/40"
                variant="outline"
                onClick={onFocusLive}
              >
                {tCc("focusLive")}
              </Button>
            ) : null}

            <Link href={`/c/${isoA3}`} className="block">
              <Button type="button" className="w-full" variant="default">
                {t("openWorkbench")}
              </Button>
            </Link>

            <div className="pt-1">
              {inCompare ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => onToggleCompare(isoA3)}
                >
                  {t("removeCompare")}
                </Button>
              ) : (
                <Button
                  type="button"
                  className="w-full"
                  variant="outline"
                  disabled={!canAdd}
                  onClick={() => onToggleCompare(isoA3)}
                >
                  {canAdd
                    ? t("addCompare")
                    : t("compareFull", { limit })}
                </Button>
              )}
            </div>

            <p className="text-xs leading-relaxed text-zinc-500">
              {t("mockNote")}
            </p>
            <p className="text-xs leading-relaxed text-zinc-600">
              {t("membershipNote")}
            </p>
          </div>
        )}
      </SheetContent>
      <LivingBoard
        open={livingOpen}
        onOpenChange={setLivingOpen}
        isoA3={isoA3}
        countryName={countryName}
        side={side === "bottom" ? "bottom" : "right"}
      />
    </Sheet>
  );
}

function MetricRow({
  label,
  value,
  yearHint,
  highlight,
}: {
  label: string;
  value: string;
  yearHint?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 border-b border-white/5 pb-3 ${
        highlight ? "rounded bg-sky-500/10 px-2 -mx-2" : ""
      }`}
    >
      <span className="text-sm text-zinc-400">
        {label}
        {yearHint ? (
          <span className="ml-1 text-[10px] text-zinc-600">({yearHint})</span>
        ) : null}
      </span>
      <span className="font-mono text-base text-zinc-50 tabular-nums">
        {value}
      </span>
    </div>
  );
}
