import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getDeepCountry } from "@/lib/deep";
import { CountryWorkbench } from "@/components/workbench/CountryWorkbench";

type Props = {
  params: Promise<{ locale: string; iso: string }>;
};

export default async function CountryWorkbenchPage({ params }: Props) {
  const { locale, iso } = await params;
  setRequestLocale(locale);

  const country = getDeepCountry(iso);
  if (!country) {
    notFound();
  }

  const latestYear = country.year ?? country.gdpPerCapitaYear ?? 2024;
  const gdpPc = country.gdpPerCapitaUsd;
  const growth = country.gdpGrowthPct;
  const inflation = country.cpiInflationPct;

  return (
    <main className="min-h-[100dvh] bg-[#030712] px-4 py-6 sm:px-8">
      <article className="mb-6 rounded-lg border border-white/10 bg-white/5 p-4 sm:hidden">
        <h1 className="text-xl font-semibold text-zinc-50">{country.name}</h1>
        <p className="font-mono text-xs text-zinc-500">{country.iso3}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          {gdpPc != null && (
            <>
              <dt className="text-zinc-500">GDP pc</dt>
              <dd className="font-mono text-zinc-100">${Math.round(gdpPc).toLocaleString(locale)}</dd>
            </>
          )}
          {growth != null && (
            <>
              <dt className="text-zinc-500">Growth</dt>
              <dd className="font-mono text-zinc-100">{growth}%</dd>
            </>
          )}
          {inflation != null && (
            <>
              <dt className="text-zinc-500">Inflation</dt>
              <dd className="font-mono text-zinc-100">{inflation}%</dd>
            </>
          )}
          <dt className="text-zinc-500">Year</dt>
          <dd className="font-mono text-zinc-100">{latestYear}</dd>
        </dl>
      </article>
      <CountryWorkbench iso={country.iso3.toUpperCase()} />
    </main>
  );
}