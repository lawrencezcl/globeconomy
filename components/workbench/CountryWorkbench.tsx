"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ArrowLeft, Check, Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CHOROPLETH_METRIC_IDS,
  getDeepCountry,
  getDeepMeta,
  getIcpCategories,
  getSeries,
  getWorldPercentile,
  getValueAtYear,
  hydrateDeepCountries,
  type DeepCountry,
  type DeepMeta,
  type MetricId,
} from "@/lib/deep";
import { useDeepData } from "@/lib/use-deep-ready";
import { getCountryNameByIso3 } from "@/lib/country-names";
import { formatPerCapitaUsd, formatPct, formatUsdAmount } from "@/lib/format";
import { buildCountryTimeSeriesCsv, triggerCsvDownload } from "@/lib/csv-export";
import { LATEST_SNAPSHOT, formatSnapshotCitation } from "@/lib/snapshots";
import { SeriesChart, type SeriesLine } from "@/components/charts/SeriesChart";
import { Sparkline } from "@/components/charts/Sparkline";
import { cn } from "@/lib/utils";

type TabId =
  | "overview"
  | "series"
  | "prices"
  | "labor"
  | "external"
  | "sources";

const TAB_IDS: TabId[] = [
  "overview",
  "series",
  "prices",
  "labor",
  "external",
  "sources",
];

const SERIES_OPTIONS: MetricId[] = [
  "gdpPerCapitaUsd",
  "gdpGrowthPct",
  "cpiInflationPct",
  "priceLevel",
  "tradePctGdp",
  "unemploymentPct",
];

const LINE_COLORS = ["#38bdf8", "#34d399"];

type CountryWorkbenchProps = {
  iso: string;
  initialTab?: TabId;
  initialCountry?: DeepCountry;
  initialMeta?: DeepMeta;
};

export function CountryWorkbench({
  iso,
  initialTab = "overview",
  initialCountry,
  initialMeta,
}: CountryWorkbenchProps) {
  const t = useTranslations("workbench");
  const tAudit = useTranslations("audit");
  const locale = useLocale();
  const { revision } = useDeepData();
  const [tab, setTab] = useState<TabId>(initialTab);
  const [seriesPick, setSeriesPick] = useState<MetricId[]>([
    "gdpPerCapitaUsd",
    "cpiInflationPct",
  ]);
  const [copiedCitation, setCopiedCitation] = useState(false);

  useEffect(() => {
    if (initialCountry) {
      hydrateDeepCountries([initialCountry], initialMeta);
    }
  }, [initialCountry, initialMeta]);

  const country = useMemo(
    () => getDeepCountry(iso) ?? initialCountry ?? null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute when deep-index loads
    [iso, initialCountry, revision],
  );

  const meta = useMemo(
    () => (revision > 0 ? getDeepMeta() : initialMeta ?? getDeepMeta()),
    [initialMeta, revision],
  );

  const localizedName = country
    ? getCountryNameByIso3(country.iso3, locale, country.name)
    : iso;
  const latestYear = country?.year ?? 2026;
  const snapshotDate = meta.fetchedAt?.slice(0, 10) || LATEST_SNAPSHOT.date;

  const seriesLines: SeriesLine[] = useMemo(() => {
    return seriesPick.slice(0, 2).map((metricId, i) => {
      const storeSeries = getSeries(iso, metricId);
      const fallbackSeries = initialCountry?.series?.[metricId] ?? [];
      return {
        id: metricId,
        label: t(`metrics.${metricId}` as "metrics.gdpPerCapitaUsd"),
        color: LINE_COLORS[i] ?? "#a78bfa",
        data: storeSeries.length > 0 ? storeSeries : fallbackSeries,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recompute on deep revision
  }, [seriesPick, iso, initialCountry, revision, t]);

  if (!country) {
    return <h1 className="text-lg text-zinc-300">{t("notFound")}</h1>;
  }

  const icp = getIcpCategories(iso).length > 0
    ? getIcpCategories(iso)
    : country.icpCategories ?? [];
  const proxyDisclaimer = icp.some((c) => c.kind !== "icp_official");

  function handleExportCsv() {
    const metrics = CHOROPLETH_METRIC_IDS.map((metricId) => {
      const s = getSeries(iso, metricId);
      const fallback = country?.series?.[metricId] ?? [];
      return {
        metricId,
        series: s.length > 0 ? s : fallback,
      };
    });
    const csv = buildCountryTimeSeriesCsv({
      iso3: country!.iso3,
      countryName: localizedName,
      snapshotDate,
      metrics,
    });
    triggerCsvDownload(
      `globeconomy_${country!.iso3}_${snapshotDate}.csv`,
      csv,
    );
  }

  async function handleCopyCitation() {
    const text = formatSnapshotCitation(snapshotDate, latestYear, locale);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCitation(true);
      window.setTimeout(() => setCopiedCitation(false), 2000);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <Link
            href="/"
            className="mb-2 inline-flex items-center gap-1 text-sm text-sky-400 hover:text-sky-300"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("backExplore")}
          </Link>
          <h2 className="text-2xl font-semibold text-zinc-50">{localizedName}</h2>
          <p className="font-mono text-sm text-zinc-500">
            {country.iso3} · {tAudit("snapshotCitation", { date: snapshotDate })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyCitation}
            className="gap-1.5 border-white/15 bg-white/5 text-xs text-zinc-200 hover:bg-white/10"
          >
            {copiedCitation ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedCitation ? tAudit("copied") : tAudit("copyCitation")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="gap-1.5 border-sky-500/30 bg-sky-950/40 text-xs text-sky-200 hover:bg-sky-900/50"
          >
            <Download className="h-3.5 w-3.5" />
            {tAudit("exportCsv")}
          </Button>
          <Link href={`/compare?c=${country.iso3}`}>
            <Button type="button" variant="secondary" size="sm">
              {t("openCompare")}
            </Button>
          </Link>
        </div>
      </header>

      <nav
        className="flex flex-wrap gap-1 border-b border-white/5 pb-2"
        role="tablist"
      >
        {TAB_IDS.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm transition",
              tab === id
                ? "bg-sky-500/20 text-sky-200"
                : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200",
            )}
            onClick={() => setTab(id)}
          >
            {t(`tabs.${id}`)}
          </button>
        ))}
      </nav>

      {tab === "overview" && (
        <OverviewTab
          iso={iso}
          country={country}
          localizedName={localizedName}
          latestYear={latestYear}
          locale={locale}
        />
      )}

      {tab === "series" && (
        <section className="space-y-4">
          <p className="text-sm text-zinc-400">{t("seriesHint")}</p>
          <div className="flex flex-wrap gap-2">
            {SERIES_OPTIONS.map((m) => {
              const on = seriesPick.includes(m);
              return (
                <Button
                  key={m}
                  type="button"
                  size="sm"
                  variant={on ? "default" : "ghost"}
                  disabled={!on && seriesPick.length >= 2}
                  onClick={() =>
                    setSeriesPick((prev) =>
                      on ? prev.filter((x) => x !== m) : [...prev, m].slice(-2),
                    )
                  }
                >
                  {t(`metrics.${m}` as "metrics.gdpPerCapitaUsd")}
                </Button>
              );
            })}
          </div>
          <div className="overflow-x-auto rounded-lg border border-white/10 bg-black/30 p-4">
            <SeriesChart lines={seriesLines} className="w-full max-w-full" />
          </div>
          <p className="text-xs text-zinc-500">{t("forecastNote")}</p>
        </section>
      )}

      {tab === "prices" && (
        <section className="space-y-4">
          <IcpBars categories={icp} locale={locale} />
          {proxyDisclaimer && (
            <p className="rounded border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-100/90">
              {t("priceDisclaimer")}
            </p>
          )}
        </section>
      )}

      {tab === "labor" && (
        <KpiGrid
          iso={iso}
          country={country}
          year={latestYear}
          metrics={[
            "unemploymentPct",
            "laborForceParticipationPct",
            "gniPerCapitaUsd",
            "gdpPerCapitaUsd",
          ]}
          locale={locale}
        />
      )}

      {tab === "external" && (
        <KpiGrid
          iso={iso}
          country={country}
          year={latestYear}
          metrics={["tradePctGdp", "currentAccountPctGdp", "gdpGrowthPct"]}
          locale={locale}
        />
      )}

      {tab === "sources" && (
        <section className="space-y-4 text-sm text-zinc-300">
          <p>{t("sourcesIntro")}</p>
          <p className="rounded-md border border-sky-500/20 bg-sky-950/30 px-3 py-2 text-xs text-sky-200">
            {formatSnapshotCitation(snapshotDate, latestYear, locale)}
          </p>
          <ul className="list-disc space-y-2 pl-5 text-zinc-400">
            {meta.sources.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <p className="text-xs leading-relaxed text-zinc-500">
            {meta.priceLevelNote}
          </p>
          <p className="text-xs leading-relaxed text-zinc-500">
            {meta.disclaimer}
          </p>
        </section>
      )}
    </div>
  );
}

function OverviewTab({
  iso,
  country,
  localizedName,
  latestYear,
  locale,
}: {
  iso: string;
  country: DeepCountry;
  localizedName: string;
  latestYear: number;
  locale: string;
}) {
  const t = useTranslations("workbench");
  const macroIds: MetricId[] = [
    "gdpPerCapitaUsd",
    "gdpGrowthPct",
    "cpiInflationPct",
    "gdpUsd",
  ];
  const priceIds: MetricId[] = ["priceLevel", "gdpPerCapitaPppUsd"];
  const pct = getWorldPercentile(iso, "gdpPerCapitaUsd", latestYear);

  return (
    <CardSection title={t("overviewNarrative", { name: localizedName })}>
      <p className="mb-4 text-sm leading-relaxed text-zinc-300">
        {t("overviewCta", {
          name: localizedName,
          percentile: pct != null ? pct : "—",
        })}
      </p>
      <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-zinc-500">
        {t("macroSection")}
      </h3>
      <KpiGrid iso={iso} country={country} year={latestYear} metrics={macroIds} locale={locale} />
      <h3 className="mb-2 mt-6 text-xs font-medium uppercase tracking-wider text-zinc-500">
        {t("priceSection")}
      </h3>
      <KpiGrid iso={iso} country={country} year={latestYear} metrics={priceIds} locale={locale} />
    </CardSection>
  );
}

function KpiGrid({
  iso,
  country,
  year,
  metrics,
  locale,
}: {
  iso: string;
  country: DeepCountry;
  year: number;
  metrics: MetricId[];
  locale: string;
}) {
  const t = useTranslations("workbench");
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {metrics.map((metricId) => {
        const rawSeries = getSeries(iso, metricId);
        const series = rawSeries.length > 0 ? rawSeries : country.series?.[metricId] ?? [];
        const spark = series.filter((p) => !p.isForecast);
        const exact = getValueAtYear(iso, metricId, year) ?? spark.find((p) => p.year === year)?.value ?? null;
        const fallback = spark.length
          ? [...spark].reverse().find((p) => p.year <= year) ?? spark[spark.length - 1]
          : null;
        const v = exact ?? fallback?.value ?? null;
        const displayYear = exact != null ? year : fallback?.year ?? year;
        const pct =
          v != null ? getWorldPercentile(iso, metricId, displayYear) : null;
        return (
          <div
            key={metricId}
            className="rounded-lg border border-white/10 bg-white/5 p-3"
          >
            <p className="text-xs text-zinc-500">
              {t(`metrics.${metricId}` as "metrics.gdpPerCapitaUsd")}
            </p>
            <p className="font-mono text-lg tabular-nums text-zinc-50">
              {v != null ? formatKpi(metricId, v, locale) : t("noData")}
            </p>
            {pct != null && (
              <span className="mt-1 inline-block rounded bg-sky-500/15 px-2 py-0.5 text-[10px] text-sky-300">
                {t("percentile", { value: pct })}
              </span>
            )}
            {spark.length >= 2 && (
              <div className="mt-2">
                <Sparkline data={spark} width={160} height={28} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function IcpBars({
  categories,
  locale,
}: {
  categories: ReturnType<typeof getIcpCategories>;
  locale: string;
}) {
  const t = useTranslations("workbench");
  const loc = locale.startsWith("zh") ? "zh-CN" : "en-US";
  const max = Math.max(100, ...categories.map((c) => c.value));
  return (
    <ul className="space-y-3">
      {categories.map((cat) => (
        <li key={cat.id} className="space-y-1">
          <div className="flex justify-between text-xs text-zinc-300">
            <span>{t(`icp.${cat.id}` as "icp.food")}</span>
            <span className="font-mono tabular-nums">
              {new Intl.NumberFormat(loc, { maximumFractionDigits: 0 }).format(cat.value)}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded bg-zinc-800">
            <div
              className="h-full rounded bg-sky-500/70"
              style={{ width: `${(cat.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function CardSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-white/10 bg-black/20 p-4">
      <h2 className="mb-3 text-base font-medium text-zinc-100">{title}</h2>
      {children}
    </section>
  );
}

function formatKpi(metricId: MetricId, v: number, locale: string): string {
  if (metricId === "gdpUsd") {
    return formatUsdAmount(v, locale);
  }
  if (metricId.includes("PerCapita") || metricId === "gniPerCapitaUsd") {
    return formatPerCapitaUsd(v, locale);
  }
  if (metricId.includes("Pct")) {
    return formatPct(v, locale);
  }
  const loc = locale.startsWith("zh") ? "zh-CN" : "en-US";
  return new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(v);
}
