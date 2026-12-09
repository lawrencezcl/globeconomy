import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getDeepCountry, getDeepMeta } from "@/lib/deep-server";
import { getCountryNameByIso3 } from "@/lib/country-names";
import { formatPct, formatPerCapitaUsd, formatUsdAmount } from "@/lib/format";
import { formatSnapshotCitation } from "@/lib/snapshots";
import { SITE_URL, buildSeoMetadata } from "@/lib/seo";
import { CountryWorkbench } from "@/components/workbench/CountryWorkbench";

type Props = {
  params: Promise<{ locale: string; iso: string }>;
};

function buildCountryTitle(name: string, locale: string): string {
  const short = locale.split("-")[0];
  if (short === "zh") return `${name} GDP、通胀与价格水平 — GlobeConomy`;
  if (short === "ja") return `${name}のGDP・インフレ・物価水準 — GlobeConomy`;
  if (short === "ko") return `${name} GDP, 인플레이션 및 물가 수준 — GlobeConomy`;
  if (short === "es") return `${name}: PIB, Inflación y Nivel de Precios — GlobeConomy`;
  if (short === "fr") return `${name} : PIB, Inflation et Niveau des Prix — GlobeConomy`;
  if (short === "de") return `${name}: BIP, Inflation & Preisniveau — GlobeConomy`;
  if (short === "ar") return `${name}: الناتج المحلي والتضخم ومستوى الأسعار — GlobeConomy`;
  return `${name} GDP, Inflation & Price Level — GlobeConomy`;
}

function buildCountryDesc(opts: {
  name: string;
  locale: string;
  gdp: number | null;
  gdpPpp: number | null;
  cpi: number | null;
  pli: number | null;
  year: number;
}): string {
  const { name, locale, gdp, gdpPpp, cpi, pli, year } = opts;
  const g = gdp != null ? formatUsdAmount(gdp, locale) : "—";
  const p = gdpPpp != null ? formatPerCapitaUsd(gdpPpp, locale) : "—";
  const c = cpi != null ? formatPct(cpi, locale) : "—";
  const l = pli != null ? pli.toFixed(1) : "—";
  if (locale.startsWith("zh")) {
    return `${name}宏观经济数据（${year}，World Bank WDI）：GDP ${g}、人均 GDP（PPP）${p}、CPI 通胀 ${c}、价格水平指数 ${l}。`;
  }
  return `${name} macroeconomic indicators (${year}, World Bank WDI): GDP ${g}, GDP per capita (PPP) ${p}, CPI inflation ${c}, price level index ${l}.`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, iso } = await params;
  const country = getDeepCountry(iso);
  if (!country) {
    return buildSeoMetadata({
      locale,
      subPath: `/c/${iso.toUpperCase()}`,
      title: "Country Not Found — GlobeConomy",
      description: "Requested economy was not found on GlobeConomy.",
    });
  }
  const iso3 = country.iso3.toUpperCase();
  const localizedName = getCountryNameByIso3(iso3, locale, country.name);
  const year = country.year ?? country.gdpYear ?? country.gdpPerCapitaYear ?? 2025;
  return buildSeoMetadata({
    locale,
    subPath: `/c/${iso3}`,
    title: buildCountryTitle(localizedName, locale),
    description: buildCountryDesc({
      name: localizedName,
      locale,
      gdp: country.gdpUsd,
      gdpPpp: country.gdpPerCapitaPppUsd,
      cpi: country.cpiInflationPct,
      pli: country.priceLevel,
      year,
    }),
    ogType: "article",
  });
}

export default async function CountryWorkbenchPage({ params }: Props) {
  const { locale, iso } = await params;
  setRequestLocale(locale);
  const country = getDeepCountry(iso);
  if (!country) {
    notFound();
  }
  const meta = getDeepMeta();
  const tLegal = await getTranslations({ locale, namespace: "legal" });
  const tPanel = await getTranslations({ locale, namespace: "panel" });
  const tMetrics = await getTranslations({ locale, namespace: "metrics" });
  const iso3 = country.iso3.toUpperCase();
  const localizedName = getCountryNameByIso3(iso3, locale, country.name);
  const latestYear = country.year ?? country.gdpPerCapitaYear ?? 2025;
  const snapshotDate = (meta.fetchedAt || "2026-11-30").slice(0, 10);

  const datasetJsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: buildCountryTitle(localizedName, locale),
    description: buildCountryDesc({
      name: localizedName,
      locale,
      gdp: country.gdpUsd,
      gdpPpp: country.gdpPerCapitaPppUsd,
      cpi: country.cpiInflationPct,
      pli: country.priceLevel,
      year: latestYear,
    }),
    url: `${SITE_URL}/${locale}/c/${iso3}`,
    creator: { "@type": "Organization", name: "GlobeConomy", url: SITE_URL },
    temporalCoverage: meta.dateRange ? meta.dateRange.replace(":", "/") : "2000/2025",
    variableMeasured: [
      { "@type": "PropertyValue", name: "GDP (current US$)" },
      { "@type": "PropertyValue", name: "GDP per capita, PPP (current international $)" },
      { "@type": "PropertyValue", name: "Inflation, consumer prices (annual %)" },
      { "@type": "PropertyValue", name: "Derived Price Level Index (USA=100)" },
    ],
    license: "https://creativecommons.org/licenses/by/4.0/",
    isBasedOn: {
      "@type": "Dataset",
      name: "World Development Indicators (WDI)",
      creator: { "@type": "Organization", name: "World Bank" },
    },
  };

  return (
    <main className="min-h-[100dvh] bg-[#030712] px-4 py-6 sm:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datasetJsonLd) }}
      />

      {/* Server-rendered core macroeconomic snapshot table (crawlable & accessible without JS) */}
      <section className="mx-auto mb-6 max-w-5xl rounded-xl border border-white/10 bg-slate-950/80 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {localizedName}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {formatSnapshotCitation(snapshotDate, latestYear, locale)}
            </p>
          </div>
          <span className="font-mono text-xs text-sky-400">{iso3}</span>
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <caption className="sr-only">
              {localizedName} ({latestYear})
            </caption>
            <tbody className="divide-y divide-white/8">
              <tr>
                <th scope="row" className="py-2 pr-4 font-medium text-slate-400">
                  {tPanel("gdp")}
                </th>
                <td className="py-2 font-mono tabular-nums text-white">
                  {country.gdpUsd != null ? formatUsdAmount(country.gdpUsd, locale) : "—"}
                </td>
                <th scope="row" className="py-2 px-4 font-medium text-slate-400">
                  {tMetrics("gdpPerCapitaPppUsd")}
                </th>
                <td className="py-2 font-mono tabular-nums text-white">
                  {country.gdpPerCapitaPppUsd != null
                    ? formatPerCapitaUsd(country.gdpPerCapitaPppUsd, locale)
                    : "—"}
                </td>
              </tr>
              <tr>
                <th scope="row" className="py-2 pr-4 font-medium text-slate-400">
                  {tPanel("gdpPerCapita")}
                </th>
                <td className="py-2 font-mono tabular-nums text-white">
                  {country.gdpPerCapitaUsd != null
                    ? formatPerCapitaUsd(country.gdpPerCapitaUsd, locale)
                    : "—"}
                </td>
                <th scope="row" className="py-2 px-4 font-medium text-slate-400">
                  {tPanel("cpi")}
                </th>
                <td className="py-2 font-mono tabular-nums text-white">
                  {country.cpiInflationPct != null
                    ? formatPct(country.cpiInflationPct, locale)
                    : "—"}
                </td>
              </tr>
              <tr>
                <th scope="row" className="py-2 pr-4 font-medium text-slate-400">
                  {tPanel("priceLevel")}
                </th>
                <td className="py-2 font-mono tabular-nums text-white">
                  {country.priceLevel != null ? country.priceLevel.toFixed(1) : "—"}
                </td>
                <th scope="row" className="py-2 px-4 font-medium text-slate-400">
                  {tMetrics("gdpGrowthPct")}
                </th>
                <td className="py-2 font-mono tabular-nums text-white">
                  {country.gdpGrowthPct != null
                    ? formatPct(country.gdpGrowthPct, locale)
                    : "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <CountryWorkbench
        iso={iso3}
        initialCountry={country}
        initialMeta={meta}
      />

      <footer className="mx-auto mt-10 flex max-w-5xl flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500">
        <span>© 2026 GlobeConomy · World Bank WDI (CC BY-4.0)</span>
        <nav aria-label="Legal navigation" className="flex flex-wrap gap-4">
          <Link href={`/${locale}/privacy`} className="hover:text-sky-300">
            {tLegal("privacyLink")}
          </Link>
          <Link href={`/${locale}/terms`} className="hover:text-sky-300">
            {tLegal("termsLink")}
          </Link>
          <Link href={`/${locale}/about`} className="hover:text-sky-300">
            {tLegal("aboutLink")}
          </Link>
          <Link href={`/${locale}/contact`} className="hover:text-sky-300">
            {tLegal("contactLink")}
          </Link>
        </nav>
      </footer>
    </main>
  );
}
