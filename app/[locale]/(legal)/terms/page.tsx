import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { buildSeoMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal" });
  return buildSeoMetadata({
    locale,
    subPath: "/terms",
    title: `${t("termsTitle")} — GlobeConomy`,
    description: t("termsIntro"),
  });
}

export default async function TermsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "legal" });

  const sections = [
    { title: t("termsS1Title"), body: t("termsS1Body") },
    { title: t("termsS2Title"), body: t("termsS2Body") },
    { title: t("termsS3Title"), body: t("termsS3Body") },
    { title: t("termsS4Title"), body: t("termsS4Body") },
    { title: t("termsS5Title"), body: t("termsS5Body") },
  ];

  return (
    <article className="space-y-8">
      <header className="space-y-3 border-b border-white/10 pb-6">
        <p className="font-mono text-xs text-sky-400">{t("effectiveDate")}</p>
        <h1 className="text-3xl font-bold tracking-tight text-white">{t("termsTitle")}</h1>
        <p className="text-sm leading-relaxed text-slate-300">{t("termsIntro")}</p>
      </header>
      <div className="space-y-6">
        {sections.map((s) => (
          <section key={s.title} className="rounded-xl border border-white/10 bg-slate-900/50 p-5 space-y-2">
            <h2 className="text-base font-semibold text-white">{s.title}</h2>
            <p className="text-sm leading-relaxed text-slate-300">{s.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
