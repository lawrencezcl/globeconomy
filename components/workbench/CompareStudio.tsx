"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getDeepCountry,
  getIcpCategories,
  getSeries,
  getValueAtYear,
  hydrateDeepCountries,
  type DeepCountry,
  type DeepMeta,
  type MetricId,
} from "@/lib/deep";
import { useDeepData } from "@/lib/use-deep-ready";
import { getCountryNameByIso3 } from "@/lib/country-names";
import { formatPerCapitaUsd, formatPct } from "@/lib/format";
import { Sparkline } from "@/components/charts/Sparkline";
import { anonymousContext, entitlements } from "@/lib/entitlements";

const COMPARE_METRICS: MetricId[] = [
  "gdpPerCapitaUsd",
  "gdpGrowthPct",
  "cpiInflationPct",
  "priceLevel",
  "unemploymentPct",
  "tradePctGdp",
];

type CompareStudioProps = {
  isos: string[];
  locale: string;
  initialCountries?: DeepCountry[];
  initialMeta?: DeepMeta;
};

export function CompareStudio({
  isos,
  locale,
  initialCountries = [],
  initialMeta,
}: CompareStudioProps) {
  const t = useTranslations("compareStudio");
  const loc = useLocale();
  const { revision } = useDeepData();
  const limit = entitlements.compare.limit(anonymousContext());
  const trimmed = isos.slice(0, limit);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (initialCountries.length > 0) {
      hydrateDeepCountries(initialCountries, initialMeta);
    }
  }, [initialCountries, initialMeta]);

  const initialByIso = useMemo(() => {
    const m = new Map<string, DeepCountry>();
    for (const c of initialCountries) m.set(c.iso3.toUpperCase(), c);
    return m;
  }, [initialCountries]);

  const countries = useMemo(
    () =>
      trimmed
        .map((iso) => getDeepCountry(iso) ?? initialByIso.get(iso.toUpperCase()) ?? null)
        .filter((c): c is DeepCountry => c != null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when deep-index loads
    [trimmed, initialByIso, revision],
  );

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return `${window.location.origin}/${locale}/compare?c=${trimmed.join(",")}`;
  }, [locale, trimmed]);

  async function copyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  if (trimmed.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-zinc-400">{t("empty")}</p>
        <Link href="/" className="text-sky-400 hover:underline">
          {t("backExplore")}
        </Link>
      </div>
    );
  }

  if (isos.length > limit) {
    return (
      <p className="text-amber-200/90">{t("limitExceeded", { limit })}</p>
    );
  }

  const year = countries[0]?.year ?? countries[0]?.gdpPerCapitaYear ?? 2026;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/"
            className="mb-2 inline-flex items-center gap-1 text-sm text-sky-400"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("backExplore")}
          </Link>
          <h1 className="text-2xl font-semibold text-zinc-50">{t("title")}</h1>
          <p className="text-sm text-zinc-500">
            {t("slots", { count: countries.length, limit })}
          </p>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={copyLink}>
          {copied ? (
            <Check className="mr-1 h-4 w-4" />
          ) : (
            <Copy className="mr-1 h-4 w-4" />
          )}
          {copied ? t("copied") : t("copyLink")}
        </Button>
      </header>

      <div className="overflow-x-auto rounded-lg border border-white/10">
        <table className="w-full min-w-[32rem] text-left text-sm">
          <thead>
            <tr className="border-b border-white/10 bg-white/5">
              <th className="px-3 py-2 font-medium text-zinc-400">
                {t("metric")}
              </th>
              {countries.map((c) => {
                const name = getCountryNameByIso3(c.iso3, loc, c.name);
                return (
                  <th key={c.iso3} className="px-3 py-2 font-medium text-zinc-100">
                    <Link href={`/c/${c.iso3}`} className="hover:text-sky-300">
                      {name}
                    </Link>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {COMPARE_METRICS.map((metricId) => (
              <tr key={metricId} className="border-b border-white/5">
                <td className="px-3 py-2 text-zinc-400">
                  {t(`metrics.${metricId}` as "metrics.gdpPerCapitaUsd")}
                </td>
                {countries.map((c) => {
                  const rawSeries = getSeries(c.iso3, metricId);
                  const series =
                    rawSeries.length > 0 ? rawSeries : c.series?.[metricId] ?? [];
                  const spark = series.filter((p) => !p.isForecast);
                  const exact =
                    getValueAtYear(c.iso3, metricId, year) ??
                    spark.find((p) => p.year === year)?.value ??
                    null;
                  const fallback = spark.length
                    ? [...spark].reverse().find((p) => p.year <= year) ??
                      spark[spark.length - 1]
                    : null;
                  const v = exact ?? fallback?.value ?? null;
                  return (
                    <td
                      key={c.iso3}
                      className="px-3 py-2 font-mono tabular-nums text-zinc-100"
                    >
                      <div className="flex flex-col gap-1">
                        <span>{v != null ? fmt(v, metricId, loc) : "—"}</span>
                        {spark.length >= 2 ? (
                          <Sparkline data={spark} width={80} height={24} />
                        ) : null}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="space-y-4">
        <h2 className="text-sm font-medium uppercase tracking-wider text-zinc-500">
          {t("priceStructure")}
        </h2>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {countries.map((c) => (
            <MiniIcp
              key={c.iso3}
              iso={c.iso3}
              name={getCountryNameByIso3(c.iso3, loc, c.name)}
              fallbackCats={c.icpCategories}
              locale={loc}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function MiniIcp({
  iso,
  name,
  fallbackCats,
  locale,
}: {
  iso: string;
  name: string;
  fallbackCats?: DeepCountry["icpCategories"];
  locale: string;
}) {
  const t = useTranslations("compareStudio");
  const fromStore = getIcpCategories(iso);
  const cats = (fromStore.length > 0 ? fromStore : fallbackCats ?? []).slice(0, 4);
  const loc = locale.startsWith("zh") ? "zh-CN" : "en-US";
  return (
    <div className="rounded-lg border border-white/10 p-3">
      <p className="mb-2 text-sm font-medium text-zinc-100">{name}</p>
      <ul className="space-y-1.5">
        {cats.map((cat) => (
          <li
            key={cat.id}
            className="flex justify-between text-xs text-zinc-400"
          >
            <span>{t(`icp.${cat.id}` as "icp.food")}</span>
            <span className="font-mono tabular-nums">
              {new Intl.NumberFormat(loc, { maximumFractionDigits: 0 }).format(
                cat.value,
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function fmt(v: number, metricId: MetricId, locale: string): string {
  if (metricId.includes("PerCapita")) {
    return formatPerCapitaUsd(v, locale);
  }
  if (metricId.includes("Pct")) {
    return formatPct(v, locale);
  }
  const loc = locale.startsWith("zh") ? "zh-CN" : "en-US";
  return new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(v);
}
