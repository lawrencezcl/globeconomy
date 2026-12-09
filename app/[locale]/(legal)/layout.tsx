import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, Globe2 } from "lucide-react";
import { Link } from "@/i18n/navigation";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function LegalLayout({ children, params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "legal" });

  return (
    <div className="min-h-[100dvh] bg-[#030712] text-slate-100 flex flex-col">
      <header className="border-b border-white/10 bg-slate-950/90">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-sky-300 transition-colors"
          >
            <Globe2 className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <span>GlobeConomy</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("backToGlobe")}</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-white/10 bg-slate-950/80">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-slate-400 sm:px-6">
          <span>© 2026 GlobeConomy · globeconomy.world</span>
          <nav aria-label="Legal navigation" className="flex flex-wrap items-center gap-4">
            <Link href="/privacy" className="hover:text-sky-300 transition-colors">
              {t("privacyLink")}
            </Link>
            <Link href="/terms" className="hover:text-sky-300 transition-colors">
              {t("termsLink")}
            </Link>
            <Link href="/about" className="hover:text-sky-300 transition-colors">
              {t("aboutLink")}
            </Link>
            <Link href="/contact" className="hover:text-sky-300 transition-colors">
              {t("contactLink")}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
