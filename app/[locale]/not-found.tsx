import { useTranslations } from "next-intl";
import { Globe2, ArrowLeft } from "lucide-react";
import { Link } from "@/i18n/navigation";

export default function LocaleNotFound() {
  const t = useTranslations("notFound");

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#030712] px-4 text-center text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-sky-400/20 bg-slate-950/90 p-8 shadow-2xl space-y-5">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-sky-400/30 bg-sky-500/15">
          <Globe2 className="h-6 w-6 text-sky-400" aria-hidden="true" />
        </div>
        <p className="font-mono text-xs font-semibold tracking-widest text-sky-400">
          {t("code")}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-white">{t("title")}</h1>
        <p className="text-sm text-slate-400">{t("description")}</p>
        <div className="flex flex-col gap-2 pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t("backGlobe")}</span>
          </Link>
          <div className="flex items-center justify-center gap-4 pt-2 text-xs text-slate-400">
            <Link href="/compare" className="hover:text-sky-300 transition-colors">
              {t("compareLink")}
            </Link>
            <Link href="/about" className="hover:text-sky-300 transition-colors">
              {t("aboutLink")}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
