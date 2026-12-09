"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  formatMetricValue,
  type ChoroplethMetric,
} from "@/lib/choropleth";
import type { CountrySummary } from "@/lib/countries";
import { filterCountries } from "@/lib/countries";
import { getRanking, listDeepCountries } from "@/lib/deep";
import { useDeepData } from "@/lib/use-deep-ready";
import { getCountryNameByIso3 } from "@/lib/country-names";
import { cn } from "@/lib/utils";

type GlobeFallback2DProps = {
  locale: string;
  metric: ChoroplethMetric;
  year: number;
  selectedIsoA3: string | null;
  compareIsos: string[];
  onCountriesLoaded: (countries: CountrySummary[]) => void;
  onSelectCountry: (payload: { isoA3: string; name: string }) => void;
};

/**
 * Non-WebGL explore surface: ranked country list + search.
 * Satisfies REQUIREMENTS 2D fallback when WebGL is unavailable.
 */
export function GlobeFallback2D({
  locale,
  metric,
  year,
  selectedIsoA3,
  compareIsos,
  onCountriesLoaded,
  onSelectCountry,
}: GlobeFallback2DProps) {
  const t = useTranslations("globe");
  const { revision } = useDeepData();
  void revision;
  const [query, setQuery] = useState("");

  useEffect(() => {
    const deep = listDeepCountries();
    const summaries: CountrySummary[] = deep.map((c) => ({
      id: c.iso3,
      isoA3: c.iso3,
      nameEn: c.name,
      nameZh: c.name,
    }));
    onCountriesLoaded(summaries);
  }, [onCountriesLoaded]);

  const ranked = useMemo(() => {
    return getRanking(metric, year, "desc").slice(0, 80);
  }, [metric, year]);

  const countries: CountrySummary[] = useMemo(
    () =>
      ranked.map((r) => ({
        id: r.iso3,
        isoA3: r.iso3,
        nameEn: r.name,
        nameZh: r.name,
      })),
    [ranked],
  );

  const filtered = useMemo(
    () => filterCountries(countries, query, locale),
    [countries, query, locale],
  );

  const valueByIso = useMemo(() => {
    const map = new Map<string, number | null>();
    for (const r of ranked) map.set(r.iso3, r.value);
    return map;
  }, [ranked]);

  return (
    <div
      className={cn(
        "absolute inset-0 flex flex-col bg-[#030712] px-3 pb-28 sm:px-6",
        // Clear TopBar; when HudStatStrip is visible, clear that strip too.
        selectedIsoA3 ? "pt-40 sm:pt-44" : "pt-24",
      )}
    >
      <div className="mx-auto w-full max-w-xl space-y-3">
        <div className="rounded-xl border border-amber-500/25 bg-amber-950/40 px-3 py-2.5">
          <p className="text-sm font-medium text-amber-100">{t("fallbackTitle")}</p>
          <p className="mt-0.5 text-[11px] leading-snug text-amber-100/70">
            {t("fallbackBody")}
          </p>
        </div>

        <label className="block">
          <span className="sr-only">{t("fallbackSearch")}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("fallbackSearch")}
            className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-sm text-zinc-100 outline-none ring-sky-500/40 placeholder:text-zinc-500 focus:ring-2"
          />
        </label>

        <ul
          className="max-h-[min(58dvh,28rem)] space-y-1 overflow-y-auto rounded-xl border border-white/8 bg-black/35 p-1.5"
          role="listbox"
          aria-label={t("fallbackListLabel")}
        >
          {filtered.map((c, i) => {
            const name = getCountryNameByIso3(c.isoA3, locale, locale.startsWith("zh") ? c.nameZh : c.nameEn);
            const value = valueByIso.get(c.isoA3) ?? null;
            const selected = c.isoA3 === selectedIsoA3;
            const compared = compareIsos.includes(c.isoA3);
            return (
              <li key={c.isoA3}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={cn(
                    "flex w-full items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition",
                    selected
                      ? "bg-sky-500/20 text-sky-50"
                      : compared
                        ? "bg-teal-500/10 text-teal-50"
                        : "text-zinc-200 hover:bg-white/5",
                  )}
                  onClick={() =>
                    onSelectCountry({ isoA3: c.isoA3, name })
                  }
                >
                  <span className="min-w-0 truncate">
                    <span className="mr-2 tabular-nums text-zinc-500">
                      {i + 1}.
                    </span>
                    {name}
                    <span className="ml-1.5 text-[10px] text-zinc-500">
                      {c.isoA3}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums text-zinc-300">
                    {value != null
                      ? formatMetricValue(metric, value, locale)
                      : "—"}
                  </span>
                </button>
              </li>
            );
          })}
          {!filtered.length ? (
            <li className="px-3 py-6 text-center text-xs text-zinc-500">
              {t("fallbackEmpty")}
            </li>
          ) : null}
        </ul>
      </div>
    </div>
  );
}
