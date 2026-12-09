"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ExternalLink, Globe2, Calculator, Download } from "lucide-react";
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
  CHOROPLETH_METRIC_IDS,
  getDeepMeta,
  getSeries,
  getValueAtYear,
  getWorldPercentile,
  type MetricId,
} from "@/lib/deep";
import { useDeepData } from "@/lib/use-deep-ready";
import { getCountryNameByIso3 } from "@/lib/country-names";
import { buildCountryTimeSeriesCsv, triggerCsvDownload } from "@/lib/csv-export";
import { LATEST_SNAPSHOT, formatSnapshotCitation } from "@/lib/snapshots";
import {
  formatMetricValue,
  type ChoroplethMetric,
} from "@/lib/choropleth";
import {
  anonymousContext,
  entitlements,
} from "@/lib/entitlements";
import { currencyForIso3 } from "@/lib/living-currency";
import { computeLivingFx } from "@/lib/living-fx";
import type { WikiCountryBrief } from "@/lib/open-apis/wikipedia";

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
  const tAudit = useTranslations("audit");
  const { revision } = useDeepData();
  const [livingOpen, setLivingOpen] = useState(false);
  const [wiki, setWiki] = useState<WikiCountryBrief | null>(null);
  const [fxRates, setFxRates] = useState<Record<string, number> | null>(null);
  const [usdInput, setUsdInput] = useState("100");
  const locale = useLocale();

  const localizedName = isoA3
    ? getCountryNameByIso3(isoA3, locale, countryName ?? isoA3)
    : countryName ?? t("title");

  const ctx = anonymousContext();
  const limit = entitlements.compare.limit(ctx);
  const inCompare = isoA3 ? compareIsos.includes(isoA3) : false;
  const canAdd =
    isoA3 != null &&
    (inCompare || entitlements.compare.canAdd(compareIsos, ctx));

  const focus = useMemo(
    () => (isoA3 ? valueNearYear(isoA3, metric, year) : { value: null, year: null }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when deep-index finishes loading
    [isoA3, metric, year, revision],
  );
  const pct = useMemo(
    () =>
      isoA3 && focus.value != null && focus.year != null
        ? getWorldPercentile(isoA3, metric, focus.year)
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute on deep revision
    [isoA3, focus.value, focus.year, metric, revision],
  );

  const snapshotDate = getDeepMeta().fetchedAt?.slice(0, 10) || LATEST_SNAPSHOT.date;

  useEffect(() => {
    if (!open || !isoA3) {
      setWiki(null);
      return;
    }
    let cancelled = false;
    const params = new URLSearchParams({
      name: localizedName || countryName || isoA3,
      locale,
    });
    fetch(`/api/wiki/${encodeURIComponent(isoA3)}?${params.toString()}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ brief?: WikiCountryBrief | null }>) : null))
      .then((d) => {
        if (!cancelled) setWiki(d?.brief ?? null);
      })
      .catch(() => {
        if (!cancelled) setWiki(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open, isoA3, localizedName, countryName, locale]);

  useEffect(() => {
    if (!open || fxRates) return;
    let cancelled = false;
    fetch("/api/fx")
      .then((r) => (r.ok ? (r.json() as Promise<{ rates?: Record<string, number> }>) : null))
      .then((d) => {
        if (!cancelled && d?.rates) setFxRates(d.rates);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, fxRates]);

  const currency = isoA3 ? currencyForIso3(isoA3) : null;
  const usdRate = useMemo(() => {
    if (!currency || !fxRates) return null;
    if (currency === "USD") return 1;
    return fxRates[currency] ?? null;
  }, [currency, fxRates]);

  const priceLevelVal = useMemo(
    () => (isoA3 ? valueNearYear(isoA3, "priceLevel", year).value : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute on deep revision
    [isoA3, year, revision],
  );

  const fxCalc = useMemo(() => {
    const num = Number.parseFloat(usdInput);
    return computeLivingFx({
      usdAmount: Number.isFinite(num) ? num : 100,
      usdToLocalRate: usdRate,
      priceLevelIndex: priceLevelVal,
    });
  }, [usdInput, usdRate, priceLevelVal]);

  function handleExportCsv() {
    if (!isoA3) return;
    const metrics = CHOROPLETH_METRIC_IDS.map((metricId) => ({
      metricId,
      series: getSeries(isoA3, metricId),
    }));
    const csv = buildCountryTimeSeriesCsv({
      iso3: isoA3,
      countryName: localizedName,
      snapshotDate,
      metrics,
    });
    triggerCsvDownload(`globeconomy_${isoA3}_${snapshotDate}.csv`, csv);
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{localizedName || t("title")}</SheetTitle>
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
            {wiki && (
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-200">
                    <Globe2 className="h-3.5 w-3.5 text-sky-400" aria-hidden />
                    {t("wikiTitle")}
                  </span>
                  <a
                    href={wiki.pageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[10px] text-sky-300 hover:underline"
                  >
                    {t("wikiReadMore")}
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                </div>
                <div className="flex gap-2.5">
                  {wiki.thumbnailUrl && (
                    <img
                      src={wiki.thumbnailUrl}
                      alt={wiki.title}
                      referrerPolicy="no-referrer"
                      className="h-12 w-16 shrink-0 rounded border border-white/10 object-cover"
                    />
                  )}
                  <p className="line-clamp-3 text-[11px] leading-relaxed text-zinc-300">
                    {wiki.extract}
                  </p>
                </div>
                <p className="mt-2 border-t border-white/5 pt-1.5 text-[10px] text-zinc-500">
                  <a
                    href={wiki.pageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-sky-300 hover:underline"
                  >
                    {tAudit("wikiAttribution", { title: wiki.title })}
                  </a>
                </p>
              </div>
            )}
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

            <p className="rounded-md border border-white/8 bg-white/[0.02] px-2.5 py-2 text-[10px] leading-relaxed text-zinc-400">
              {formatSnapshotCitation(snapshotDate, focus.year ?? year, locale)}
            </p>

            {(fxCalc.localAmount != null || fxCalc.pppEquivalentUsd != null) && (
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-sky-200">
                  <Calculator className="h-3.5 w-3.5 text-emerald-400" aria-hidden />
                  {t("fxCalcTitle")}
                </p>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="fx-calc-usd"
                    className="text-[11px] text-zinc-400"
                  >
                    {t("fxCalcUsd")}
                  </label>
                  <input
                    id="fx-calc-usd"
                    type="number"
                    min={1}
                    max={1000000}
                    value={usdInput}
                    onChange={(e) => setUsdInput(e.target.value)}
                    className="w-24 rounded border border-white/15 bg-black/50 px-2 py-1 font-mono text-xs tabular-nums text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded bg-black/35 px-2 py-1.5">
                    <span className="block text-[10px] text-zinc-400">
                      {t("fxCalcLocal")}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-white">
                      {fxCalc.localAmount != null && currency
                        ? `${fxCalc.localAmount.toLocaleString()} ${currency}`
                        : "—"}
                    </span>
                  </div>
                  <div className="rounded bg-black/35 px-2 py-1.5">
                    <span className="block text-[10px] text-zinc-400">
                      {t("fxCalcPpp")}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-emerald-300">
                      {fxCalc.pppEquivalentUsd != null
                        ? `US$${fxCalc.pppEquivalentUsd.toLocaleString()} US eq.`
                        : "—"}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-[10px] text-zinc-500">
                  {t("fxCalcNote")}
                </p>
              </div>
            )}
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
            <div className="grid grid-cols-2 gap-2">
              <Link href={`/c/${isoA3}`} className="block">
                <Button type="button" className="w-full" variant="default">
                  {t("openWorkbench")}
                </Button>
              </Link>
              <Button
                type="button"
                variant="outline"
                className="w-full gap-1.5 border-white/15 bg-white/5 text-zinc-100 hover:bg-white/10"
                onClick={handleExportCsv}
              >
                <Download className="h-3.5 w-3.5" aria-hidden />
                {tAudit("exportCsv")}
              </Button>
            </div>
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
        countryName={localizedName}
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
