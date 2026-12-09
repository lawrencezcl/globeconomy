import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Mail, Github } from "lucide-react";
import { buildSeoMetadata } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "legal" });
  return buildSeoMetadata({
    locale,
    subPath: "/contact",
    title: `${t("contactTitle")} — GlobeConomy`,
    description: t("contactIntro"),
  });
}

export default async function ContactPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "legal" });

  return (
    <article className="space-y-8">
      <header className="space-y-3 border-b border-white/10 pb-6">
        <h1 className="text-3xl font-bold tracking-tight text-white">{t("contactTitle")}</h1>
        <p className="text-sm leading-relaxed text-slate-300">{t("contactIntro")}</p>
      </header>
      <div className="grid gap-6 sm:grid-cols-2">
        <section className="rounded-xl border border-white/10 bg-slate-900/50 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Mail className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <h2>{t("contactEmailLabel")}</h2>
          </div>
          <p className="font-mono text-sm text-sky-300">
            <a href="mailto:hello@globeconomy.world" className="hover:underline">
              hello@globeconomy.world
            </a>
          </p>
        </section>
        <section className="rounded-xl border border-white/10 bg-slate-900/50 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Github className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <h2>{t("contactRepoLabel")}</h2>
          </div>
          <p className="font-mono text-sm text-sky-300">
            <a
              href="https://github.com/lawrencezcl/globeconomy/issues"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:underline"
            >
              github.com/lawrencezcl/globeconomy
            </a>
          </p>
        </section>
      </div>
      <p className="text-xs text-slate-400">{t("contactResponseNote")}</p>
    </article>
  );
}
