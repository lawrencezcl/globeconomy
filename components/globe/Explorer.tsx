"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { TopBar } from "@/components/globe/TopBar";
import { CountryPanel } from "@/components/globe/CountryPanel";
import { MetricSwitcher } from "@/components/globe/MetricSwitcher";
import { CompareTray } from "@/components/globe/CompareTray";
import type { CountrySummary } from "@/lib/countries";
import type { ChoroplethMetric } from "@/lib/choropleth";
import {
  anonymousContext,
  entitlements,
} from "@/lib/entitlements";

const GlobeView = dynamic(
  () =>
    import("@/components/globe/GlobeView").then((m) => m.GlobeView),
  {
    ssr: false,
    loading: () => (
      <div className="absolute inset-0 flex items-center justify-center bg-[#030712] text-sm text-zinc-400">
        …
      </div>
    ),
  },
);

export function Explorer() {
  const locale = useLocale();
  const tGlobe = useTranslations("globe");
  const [countries, setCountries] = useState<CountrySummary[]>([]);
  const [selectedIsoA3, setSelectedIsoA3] = useState<string | null>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelSide, setPanelSide] = useState<"right" | "bottom">("right");
  const [metric, setMetric] = useState<ChoroplethMetric>("gdpPerCapita");
  const [compareIsos, setCompareIsos] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("gc:explore");
      if (raw) {
        const parsed = JSON.parse(raw) as {
          metric?: ChoroplethMetric;
          compareIsos?: string[];
        };
        if (parsed.metric) setMetric(parsed.metric);
        if (Array.isArray(parsed.compareIsos)) setCompareIsos(parsed.compareIsos);
      }
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(
        "gc:explore",
        JSON.stringify({ metric, compareIsos }),
      );
    } catch {
      /* ignore */
    }
  }, [metric, compareIsos, hydrated]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const apply = () => setPanelSide(mq.matches ? "bottom" : "right");
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const onCountriesLoaded = useCallback((list: CountrySummary[]) => {
    setCountries(list);
  }, []);

  const selectByIso = useCallback(
    (isoA3: string, name?: string) => {
      setSelectedIsoA3(isoA3);
      if (name) {
        setSelectedName(name);
      } else {
        const found = countries.find((c) => c.isoA3 === isoA3);
        setSelectedName(
          found
            ? locale.startsWith("zh")
              ? found.nameZh
              : found.nameEn
            : isoA3,
        );
      }
      setPanelOpen(true);
    },
    [countries, locale],
  );

  const toggleCompare = useCallback((isoA3: string) => {
    setCompareIsos((prev) => {
      if (prev.includes(isoA3)) {
        return prev.filter((x) => x !== isoA3);
      }
      if (!entitlements.compare.canAdd(prev, anonymousContext())) {
        return prev;
      }
      return [...prev, isoA3];
    });
  }, []);

  const removeCompare = useCallback((isoA3: string) => {
    setCompareIsos((prev) => prev.filter((x) => x !== isoA3));
  }, []);

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#030712]">
      <GlobeView
        locale={locale}
        selectedIsoA3={selectedIsoA3}
        compareIsos={compareIsos}
        metric={metric}
        onCountriesLoaded={onCountriesLoaded}
        onSelectCountry={({ isoA3, name }) => selectByIso(isoA3, name)}
      />

      <TopBar countries={countries} onSelectCountry={(iso) => selectByIso(iso)} />

      <MetricSwitcher metric={metric} onChange={setMetric} />

      <CompareTray
        compareIsos={compareIsos}
        countries={countries}
        metric={metric}
        onSelect={(iso) => selectByIso(iso)}
        onRemove={removeCompare}
        onClear={() => setCompareIsos([])}
      />

      {compareIsos.length === 0 && (
        <p className="pointer-events-none absolute bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-md border border-white/10 bg-black/45 px-3 py-1.5 text-xs text-zinc-300 backdrop-blur-md max-sm:hidden">
          {tGlobe("hint")}
        </p>
      )}

      <CountryPanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        countryName={selectedName}
        isoA3={selectedIsoA3}
        side={panelSide}
        compareIsos={compareIsos}
        onToggleCompare={toggleCompare}
      />
    </div>
  );
}
