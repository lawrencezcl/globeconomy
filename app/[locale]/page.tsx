import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Explorer } from "@/components/globe/Explorer";
import { getRanking } from "@/lib/deep-server";
import { getCountryNameByIso3 } from "@/lib/country-names";
import { formatUsdAmount } from "@/lib/format";
import { SITE_URL, buildSeoMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return buildSeoMetadata({
    locale,
    subPath: "",
    title: t("title"),
    description: t("description"),
  });
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const tMeta = await getTranslations({ locale, namespace: "meta" });
  const tLegal = await getTranslations({ locale, namespace: "legal" });
  const topGdp = getRanking("gdpUsd", 2025, "desc", 12);

  const webSiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "GlobeConomy",
    url: `${SITE_URL}/${locale}`,
    description: tMeta("description"),
    inLanguage: locale,
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/${locale}?focus={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webSiteJsonLd) }}
      />
      {/* Server-rendered semantic directory for search engines and no-JS accessibility */}
      <section className="sr-only" aria-label="GlobeConomy Global Macroeconomic Directory">
        <h1>{tMeta("title")}</h1>
        <p>{tMeta("description")}</p>
        <nav aria-label="Top Economies">
          <ul>
            {topGdp.map((row) => (
              <li key={row.iso3}>
                <Link href={`/${locale}/c/${row.iso3}`}>
                  {getCountryNameByIso3(row.iso3, locale, row.name)} ({row.iso3}) —{" "}
                  {formatUsdAmount(row.value, locale)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Legal and Compliance">
          <Link href={`/${locale}/privacy`}>{tLegal("privacyLink")}</Link>
          <Link href={`/${locale}/terms`}>{tLegal("termsLink")}</Link>
          <Link href={`/${locale}/about`}>{tLegal("aboutLink")}</Link>
          <Link href={`/${locale}/contact`}>{tLegal("contactLink")}</Link>
        </nav>
      </section>
      <Explorer />
    </>
  );
}
