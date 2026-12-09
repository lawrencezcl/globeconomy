"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Globe2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import { filterCountries, type CountrySummary } from "@/lib/countries";
import { getCountryNameByIso3 } from "@/lib/country-names";
import { getLocalizedCityName, LOCALE_LABELS, type SupportedLocale } from "@/lib/civ/localization";
import type { CivCity } from "@/lib/civ/types";

type TopBarProps = {
  countries: CountrySummary[];
  cities?: CivCity[];
  onSelectCountry: (isoA3: string) => void;
  onSelectCity?: (city: CivCity) => void;
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

export function TopBar({
  countries,
  cities = [],
  onSelectCountry,
  onSelectCity,
}: TopBarProps) {
  const brand = useTranslations("brand");
  const tNav = useTranslations("nav");
  const tCiv = useTranslations("civ");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // G-3: Global '/' shortcut to focus search bar; Esc blurs & closes dropdown
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const cityResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || cities.length === 0) return [];
    const hits: CivCity[] = [];
    for (const c of cities) {
      const locName = getLocalizedCityName(c, locale).toLowerCase();
      if (
        c.name.toLowerCase().includes(q) ||
        locName.includes(q) ||
        c.admin1.toLowerCase().includes(q)
      ) {
        hits.push(c);
        if (hits.length >= 8) break;
      }
    }
    return hits;
  }, [cities, query, locale]);

  const countryResults = useMemo(
    () => filterCountries(countries, query, locale).slice(0, 6),
    [countries, query, locale],
  );

  function switchLocale(next: AppLocale) {
    router.replace(pathname, { locale: next });
  }

  const hasResults = cityResults.length > 0 || countryResults.length > 0;

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-50 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-3">
      {/* Zone 1: Brand wordmark linking cleanly to globe home */}
      <Link
        href="/"
        className="pointer-events-auto order-1 flex items-center gap-2 rounded-lg bg-slate-950/80 px-2.5 py-1.5 text-left border border-white/10 hover:border-sky-400/40 transition-colors"
      >
        <span className="text-sm font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          {brand("name")}
        </span>
      </Link>

      {/* Zone 2: Unified City + Country Search */}
      <div className="pointer-events-auto order-3 relative w-full sm:order-2 sm:w-80 md:w-96">
        <div className="relative flex items-center rounded-lg border border-white/15 bg-slate-950/88">
          <Search
            className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-400"
            aria-hidden
          />
          <Input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              window.setTimeout(() => setOpen(false), 140);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (cityResults.length > 0 && onSelectCity) {
                  e.preventDefault();
                  const hit = cityResults[0];
                  onSelectCity(hit);
                  setQuery(getLocalizedCityName(hit, locale));
                  setOpen(false);
                } else if (countryResults.length > 0) {
                  e.preventDefault();
                  const first = countryResults[0];
                  const label = getCountryNameByIso3(
                    first.isoA3,
                    locale,
                    locale.startsWith("zh") ? first.nameZh : first.nameEn,
                  );
                  onSelectCountry(first.isoA3);
                  setQuery(label);
                  setOpen(false);
                }
              } else if (e.key === "Escape") {
                setOpen(false);
                inputRef.current?.blur();
              }
            }}
            placeholder={
              cities.length > 0
                ? tCiv("searchCityCountryPlaceholder")
                : tNav("searchPlaceholder")
            }
            aria-label={tCiv("searchCityCountryPlaceholder")}
            className="h-9 border-0 bg-transparent pl-9 pr-8 text-xs text-white placeholder:text-slate-400 shadow-none focus-visible:ring-0"
            aria-autocomplete="list"
            aria-expanded={open}
          />
          <kbd className="pointer-events-none absolute right-2.5 hidden rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 sm:inline-block">
            /
          </kbd>
        </div>
        {open && query.trim() && (
          <ul className="absolute mt-1.5 max-h-72 w-full overflow-auto rounded-lg border border-sky-400/25 bg-slate-950/95 py-1 shadow-2xl">
            {!hasResults ? (
              <li className="px-3 py-2 text-xs text-slate-400">
                {tNav("noResults")}
              </li>
            ) : (
              <>
                {cityResults.map((c) => {
                  const label = getLocalizedCityName(c, locale);
                  return (
                    <li key={c.id}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs text-slate-100 hover:bg-sky-500/20"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          onSelectCity?.(c);
                          setQuery(label);
                          setOpen(false);
                        }}
                      >
                        <span className="truncate font-medium">
                          {label}
                          {c.admin1 ? (
                            <span className="text-slate-400"> · {c.admin1}</span>
                          ) : null}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-sky-300">
                          {tCiv("cityBadge")} · {c.iso3}
                        </span>
                      </button>
                    </li>
                  );
                })}
                {countryResults.map((c) => {
                  const label = getCountryNameByIso3(
                    c.isoA3,
                    locale,
                    locale.startsWith("zh") ? c.nameZh : c.nameEn,
                  );
                  return (
                    <li key={c.isoA3}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs text-slate-200 hover:bg-white/10"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          onSelectCountry(c.isoA3);
                          setQuery(label);
                          setOpen(false);
                        }}
                      >
                        <span className="truncate">{label}</span>
                        <span className="shrink-0 font-mono text-[10px] text-amber-300">
                          {tCiv("countryBadge")} · {c.isoA3}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </>
            )}
          </ul>
        )}
      </div>

      {/* Zone 3: 8-Language Selector */}
      <div className="pointer-events-auto order-2 sm:order-3 flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-950/88 px-2 py-1">
        <Globe2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
        <label htmlFor="locale-select" className="sr-only">
          Language
        </label>
        <select
          id="locale-select"
          value={locale}
          onChange={(e) => switchLocale(e.target.value as AppLocale)}
          className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none cursor-pointer"
        >
          {routing.locales.map((loc) => (
            <option key={loc} value={loc} className="bg-slate-950 text-slate-100">
              {LOCALE_LABELS[loc as SupportedLocale] ?? loc.toUpperCase()}
            </option>
          ))}
        </select>
      </div>
    </header>
  );
}
