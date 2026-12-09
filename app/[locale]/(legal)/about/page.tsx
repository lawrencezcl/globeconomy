import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buildSeoMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal" });
  return buildSeoMetadata({
    locale,
    subPath: "/about",
    title: `${t("aboutTitle")} — GlobeConomy`,
    description: t("aboutIntro"),
  });
}

export default async function AboutPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "legal" });

  return (
    <article className="space-y-8">
      <header className="space-y-3 border-b border-white/10 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-white">{t("aboutTitle")}</h1>
        <p className="text-sm leading-relaxed text-slate-300">{t("aboutIntro")}</p>
      </header>
      <div className="grid gap-6 sm:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-slate-900/50 p-5 space-y-2">
          <h2 className="text-base font-semibold text-white">{t("aboutS1Title")}</h2>
          <p className="text-sm leading-relaxed text-slate-300">{t("aboutS1Body")}</p>
        </section>
        <section className="rounded-xl border border-white/10 bg-slate-900/50 p-5 space-y-2">
          <h2 className="text-base font-semibold text-white">{t("aboutS2Title")}</h2>
          <p className="text-sm leading-relaxed text-slate-300">{t("aboutS2Body")}</p>
        </section>
      </div>
      <section className="rounded-xl border border-sky-400/20 bg-sky-950/20 p-5">
        <h2 className="text-sm font-semibold text-sky-200 mb-2">Open Data Attributions</h2>
        <ul className="list-disc pl-5 space-y-1 text-xs text-slate-300">
          <li>World Bank Open Data — World Development Indicators (CC BY-4.0)</li>
          <li>Wikimedia Foundation — Wikipedia REST &amp; Action API Summaries (CC BY-SA 4.0)</li>
          <li>GeoNames, Natural Earth, WRI Global Power Plant Database, OpenAlex, OurAirports, UNESCO WHC</li>
          <li>USGS Earthquake Hazards, NOAA SWPC, NASA EONET, Open-Meteo, Frankfurter / ECB Reference FX</li>
        </ul>
      </section>
    </article>
  );
}
