import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CompareStudio } from "@/components/workbench/CompareStudio";
import { getDeepCountry, getDeepMeta, type DeepCountry } from "@/lib/deep-server";
import { buildSeoMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ c?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "compareStudio" });
  const tMeta = await getTranslations({ locale, namespace: "meta" });
  return buildSeoMetadata({
    locale,
    subPath: "/compare",
    title: `${t("title")} — GlobeConomy`,
    description: tMeta("description"),
  });
}

export default async function ComparePage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { c } = await searchParams;
  setRequestLocale(locale);
  const tLegal = await getTranslations({ locale, namespace: "legal" });
  const isos = (c ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const initialCountries = isos
    .map((iso) => getDeepCountry(iso))
    .filter((item): item is DeepCountry => item != null);
  const meta = getDeepMeta();

  return (
    <main className="min-h-[100dvh] bg-[#030712] px-4 py-6 sm:px-8">
      <CompareStudio
        isos={isos}
        locale={locale}
        initialCountries={initialCountries}
        initialMeta={meta}
      />
      <footer className="mx-auto mt-10 flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500">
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
