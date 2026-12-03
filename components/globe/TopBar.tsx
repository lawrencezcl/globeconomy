"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type AppLocale } from "@/i18n/routing";
import {
  filterCountries,
  type CountrySummary,
} from "@/lib/countries";

const BRAND_CLICKS = 5;
const BRAND_WINDOW_MS = 4000;
const LONG_PRESS_MS = 650;

type TopBarProps = {
  countries: CountrySummary[];
  onSelectCountry: (isoA3: string) => void;
  onConstellationUnlock?: () => void;
};

export function TopBar({
  countries,
  onSelectCountry,
  onConstellationUnlock,
}: TopBarProps) {
  const t = useTranslations("nav");
  const brand = useTranslations("brand");
  const tSurprise = useTranslations("surprise");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const brandClicksRef = useRef(0);
  const brandWindowStartRef = useRef(0);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const unlockConstellation = useCallback(() => {
    onConstellationUnlock?.();
  }, [onConstellationUnlock]);

  const onBrandClick = useCallback(() => {
    if (!onConstellationUnlock) return;
    const now = Date.now();
    if (now - brandWindowStartRef.current > BRAND_WINDOW_MS) {
      brandClicksRef.current = 0;
      brandWindowStartRef.current = now;
    }
    brandClicksRef.current += 1;
    if (brandClicksRef.current >= BRAND_CLICKS) {
      brandClicksRef.current = 0;
      unlockConstellation();
    }
  }, [onConstellationUnlock, unlockConstellation]);

  const onBrandPointerDown = useCallback(() => {
    if (!onConstellationUnlock) return;
    longPressTimerRef.current = setTimeout(() => {
      unlockConstellation();
    }, LONG_PRESS_MS);
  }, [onConstellationUnlock, unlockConstellation]);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const results = useMemo(
    () => filterCountries(countries, query, locale),
    [countries, query, locale],
  );

  function switchLocale(next: AppLocale) {
    router.replace(pathname, { locale: next });
  }

  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-50 flex items-start justify-between gap-2 p-2.5 sm:gap-3 sm:p-4">
      <button
        type="button"
        title={tSurprise("brandHint")}
        aria-label={brand("name")}
        className="pointer-events-auto glass-panel shrink-0 px-2.5 py-2 text-left transition-colors hover:border-sky-400/30 sm:px-3.5 sm:py-2.5"
        onClick={onBrandClick}
        onPointerDown={onBrandPointerDown}
        onPointerUp={clearLongPress}
        onPointerLeave={clearLongPress}
        onPointerCancel={clearLongPress}
      >
        <p className="text-xs font-semibold tracking-wide text-zinc-50 sm:text-sm">
          {brand("name")}
        </p>
        <p className="hidden text-[10px] tracking-[0.12em] text-sky-300/85 sm:block">
          {brand("tagline")}
        </p>
      </button>

      <div className="pointer-events-auto relative min-w-0 flex-1 max-w-sm">
        <div className="relative glass-panel-subtle">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              // Allow click on result before closing
              window.setTimeout(() => setOpen(false), 120);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results.length > 0) {
                e.preventDefault();
                const first = results[0];
                const label = locale.startsWith("zh") ? first.nameZh : first.nameEn;
                onSelectCountry(first.isoA3);
                setQuery(label);
                setOpen(false);
              } else if (e.key === "Escape") {
                setOpen(false);
              }
            }}
            placeholder={t("searchPlaceholder")}
            className="border-0 bg-transparent pl-9 shadow-none focus-visible:ring-0"
            aria-autocomplete="list"
            aria-expanded={open}
          />
        </div>
        {open && query.trim() && (
          <ul className="glass-panel absolute mt-1.5 max-h-64 w-full overflow-auto py-1">
            {results.length === 0 ? (
              <li className="px-3 py-2 text-sm text-zinc-500">
                {t("noResults")}
              </li>
            ) : (
              results.map((c) => {
                const label = locale.startsWith("zh") ? c.nameZh : c.nameEn;
                return (
                  <li key={c.isoA3}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-sm text-zinc-100 hover:bg-white/10"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onSelectCountry(c.isoA3);
                        setQuery(label);
                        setOpen(false);
                      }}
                    >
                      <span>{label}</span>
                      <span className="text-xs text-zinc-500">{c.isoA3}</span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>

      <div className="pointer-events-auto glass-panel-subtle flex items-center gap-0.5 p-1">
        {routing.locales.map((loc) => (
          <Button
            key={loc}
            type="button"
            size="sm"
            variant={locale === loc ? "default" : "ghost"}
            onClick={() => switchLocale(loc)}
            aria-pressed={locale === loc}
          >
            {loc === "zh" ? t("langZh") : t("langEn")}
          </Button>
        ))}
      </div>
    </header>
  );
}
