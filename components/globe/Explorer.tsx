"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CommandPalette,
  useCommandPaletteShortcut,
} from "@/components/ui/CommandPalette";
import { HudStatStrip } from "@/components/globe/HudStatStrip";
import { GlobeLoading } from "@/components/globe/GlobeLoading";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { BarChart2, Lightbulb } from "lucide-react";
import { LiveOpsToggle } from "@/components/live/LiveOpsPanel";
import {
  CommandCenterDock,
  useCommandCenterShortcut,
  type CommandCenterTab,
} from "@/components/live/CommandCenterDock";
import { MarketsToggle } from "@/components/live/RegionalMarketsBoard";
import { TopBar } from "@/components/globe/TopBar";
import { CountryPanel } from "@/components/globe/CountryPanel";
import { MetricSwitcher } from "@/components/globe/MetricSwitcher";
import { HeartbeatMode } from "@/components/globe/HeartbeatMode";
import { CompareTray } from "@/components/globe/CompareTray";
import { YearScrubber } from "@/components/globe/YearScrubber";
import { RankingsPanel } from "@/components/globe/RankingsPanel";
import { InsightsPanel } from "@/components/globe/InsightsPanel";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useRouter } from "@/i18n/navigation";
import type { CountrySummary } from "@/lib/countries";
import {
  CHOROPLETH_METRICS,
  defaultMapYear,
  type ChoroplethMetric,
} from "@/lib/choropleth";
import { availableYears } from "@/lib/deep";
import type { InsightPreset } from "@/lib/insights";
import {
  anonymousContext,
  entitlements,
} from "@/lib/entitlements";
import { cn } from "@/lib/utils";
import {
  LivePulseProvider,
  useLivePulse,
} from "@/components/live/LivePulseContext";
import { LiveTicker } from "@/components/live/LiveTicker";
import { PulseToasts } from "@/components/live/PulseToasts";
import { LiveLayersBar } from "@/components/live/LiveLayersBar";
import { CinemaAtmosphere } from "@/components/live/CinemaAtmosphere";
import { DimensionPulseStrip } from "@/components/live/DimensionPulseStrip";
import { marketRegionForIso } from "@/lib/markets/iso-region";
import { ImpactFlash } from "@/components/live/ImpactFlash";
import { useGlobeLiveData } from "@/components/live/useGlobeLiveData";
import {
  DEFAULT_LIVE_LAYERS,
  type LiveLayerKey,
  type LiveLayerToggles,
} from "@/lib/cinema/types";
import { buildGlobeLiveLayers } from "@/lib/cinema/globe-points";
import { useWebGlCapability } from "@/lib/globe/use-webgl-capability";
import { CivLensLegendDock } from "@/components/civ/CivLensLegendDock";
import { CityInspectorDrawer } from "@/components/civ/CityInspectorDrawer";
import { CityExplorerModal } from "@/components/civ/CityExplorerModal";
import type { ContinuousScaleStats } from "@/lib/civ/lenses";
import type { CivCity, CivHexTile, CivLensId } from "@/lib/civ/types";

const GlobeView = dynamic(
  () =>
    import("@/components/globe/GlobeView").then((m) => m.GlobeView),
  { ssr: false, loading: () => <GlobeLoading /> },
);

const GlobeFallback2D = dynamic(
  () =>
    import("@/components/globe/GlobeFallback2D").then(
      (m) => m.GlobeFallback2D,
    ),
  { ssr: false, loading: () => <GlobeLoading /> },
);

type ExploreMode = "explore" | "analyze";

function parseMetric(raw: string | null): ChoroplethMetric {
  if (raw && CHOROPLETH_METRICS.includes(raw as ChoroplethMetric)) {
    return raw as ChoroplethMetric;
  }
  return "gdpPerCapitaUsd";
}

export function Explorer() {
  return (
    <LivePulseProvider>
      <ExplorerView />
    </LivePulseProvider>
  );
}

function ExplorerView() {
  const locale = useLocale();
  const { latestPulseIso3 } = useLivePulse();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tGlobe = useTranslations("globe");
  const tModes = useTranslations("modes");
  const tSurprise = useTranslations("surprise");
  const { ready: webglReady, useGlobe, isSoftwareGl } = useWebGlCapability();

  const [countries, setCountries] = useState<CountrySummary[]>([]);
  const [selectedIsoA3, setSelectedIsoA3] = useState<string | null>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelSide, setPanelSide] = useState<"right" | "bottom">("right");
  const [mode, setMode] = useState<ExploreMode>("explore");
  const [rankingsOpen, setRankingsOpen] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [heartbeatEnabled, setHeartbeatEnabled] = useState(false);
  const [constellationEnabled, setConstellationEnabled] = useState(false);
  const [constellationToast, setConstellationToast] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandCenterOpen, setCommandCenterOpen] = useState(false);
  const [commandCenterTab, setCommandCenterTab] =
    useState<CommandCenterTab>("ops");
  const [globeRingFlashAt, setGlobeRingFlashAt] = useState(0);
  const [rawCivHexes, setRawCivHexes] = useState<CivHexTile[]>([]);
  const [civCities, setCivCities] = useState<CivCity[]>([]);
  const [activeLens, setActiveLens] = useState<CivLensId>("gdpBn");
  const [hexVisible, setHexVisible] = useState(true);
  const [citiesVisible, setCitiesVisible] = useState(true);
  const [selectedCity, setSelectedCity] = useState<CivCity | null>(null);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [lensStats, setLensStats] = useState<ContinuousScaleStats | null>(null);
  // ImpactFlash still keys off "ops open" — mirror command center Ops tab
  const liveOpsOpen =
    commandCenterOpen && commandCenterTab === "ops";
  const [liveLayers, setLiveLayers] =
    useState<LiveLayerToggles>(DEFAULT_LIVE_LAYERS);

  const toggleLiveLayer = useCallback((key: LiveLayerKey) => {
    setLiveLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const {
    quakes,
    iss,
    issTrail,
    weather,
    commodities,
    fearGreed,
    imfGrowth,
    imfCa,
    imfCpi,
    airQuality,
    eonet,
    maritime,
    spaceKp,
  } = useGlobeLiveData(liveLayers);
  const { points: livePoints, rings: liveRings } = useMemo(
    () =>
      buildGlobeLiveLayers({
        quakes,
        iss,
        issTrail,
        weather,
        commodities,
        fearGreed,
        imfGrowth,
        imfCa,
        imfCpi,
        airQuality,
        eonet,
        maritime,
        spaceKp,
        showQuakes: liveLayers.quakes,
        showWeather: liveLayers.weather,
        showIss: liveLayers.iss,
        showCommodities: liveLayers.commodities,
        showFearGreed: liveLayers.feargreed,
        showCapitals: liveLayers.capitals,
        showImfGrowth: liveLayers.imfgrowth,
        showImfCa: liveLayers.imfca,
        showImfCpi: liveLayers.imfcpi,
        showAir: liveLayers.air,
        showEonet: liveLayers.eonet,
        showMaritime: liveLayers.maritime,
        showAurora: liveLayers.aurora,
      }),
    [
      quakes,
      iss,
      issTrail,
      weather,
      commodities,
      fearGreed,
      imfGrowth,
      imfCa,
      imfCpi,
      airQuality,
      eonet,
      maritime,
      spaceKp,
      liveLayers,
    ],
  );
  const latestQuakeSignal = useMemo(() => {
    if (!quakes.length) return null;
    const newest = quakes.reduce((a, b) => (b.time > a.time ? b : a));
    return newest.id;
  }, [quakes]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch("/data/civ-hexes.json").then((r) =>
        r.ok ? (r.json() as Promise<CivHexTile[]>) : [],
      ),
      fetch("/data/civ-cities.json").then((r) =>
        r.ok ? (r.json() as Promise<CivCity[]>) : [],
      ),
    ])
      .then(([hexes, cities]) => {
        if (cancelled) return;
        setRawCivHexes(hexes);
        setCivCities(cities);
      })
      .catch((err) => {
        console.error("Failed to load civ spatial datasets", err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const civHexes = useMemo(() => {
    if (rawCivHexes.length === 0) return rawCivHexes;
    if (activeLens !== "hazards") return rawCivHexes;
    if (quakes.length === 0 && eonet.length === 0) return rawCivHexes;
    const DEG2RAD = Math.PI / 180;
    const hazardVecs: { x: number; y: number; z: number; weight: number }[] = [];
    for (const q of quakes) {
      const phi = (90 - q.lat) * DEG2RAD;
      const theta = (90 - q.lng) * DEG2RAD;
      hazardVecs.push({
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.cos(phi),
        z: Math.sin(phi) * Math.sin(theta),
        weight: Math.min(100, Math.max(12, (q.magnitude - 3.5) * 24)),
      });
    }
    for (const ev of eonet) {
      const phi = (90 - ev.lat) * DEG2RAD;
      const theta = (90 - ev.lng) * DEG2RAD;
      hazardVecs.push({
        x: Math.sin(phi) * Math.cos(theta),
        y: Math.cos(phi),
        z: Math.sin(phi) * Math.sin(theta),
        weight: 45,
      });
    }
    return rawCivHexes.map((hex) => {
      let score = 0;
      for (const hv of hazardVecs) {
        const dot = Math.max(-1, Math.min(1, hex.nx * hv.x + hex.ny * hv.y + hex.nz * hv.z));
        if (dot < 0.992) continue; // > ~720 km
        const distKm = Math.acos(dot) * 6371;
        if (distKm < 650) {
          score += hv.weight * (1 - distKm / 650);
        }
      }
      return {
        ...hex,
        hazards: Math.min(100, Math.round(score)),
      };
    });
  }, [rawCivHexes, activeLens, quakes, eonet]);

  const toggleCommand = useCallback(
    () => setCommandOpen((v) => !v),
    [],
  );
  useCommandPaletteShortcut(toggleCommand);

  const openCommandCenter = useCallback(
    (tab: CommandCenterTab = "ops") => {
      setSelectedCity(null);
      setPanelOpen(false);
      setCommandCenterTab(tab);
      setCommandCenterOpen(true);
    },
    [],
  );

  const toggleCommandCenterTab = useCallback(
    (tab: CommandCenterTab) => {
      setSelectedCity(null);
      setPanelOpen(false);
      if (commandCenterOpen && commandCenterTab === tab) {
        setCommandCenterOpen(false);
      } else {
        setCommandCenterTab(tab);
        setCommandCenterOpen(true);
      }
    },
    [commandCenterOpen, commandCenterTab],
  );

  const toggleCommandCenterOps = useCallback(() => {
    toggleCommandCenterTab("ops");
  }, [toggleCommandCenterTab]);

  useCommandCenterShortcut(() => openCommandCenter("ops"));

  const metric = useMemo(
    () => parseMetric(searchParams.get("metric")),
    [searchParams],
  );

  const yearParam = searchParams.get("year");
  const compareParam = searchParams.get("compare");

  const years = useMemo(() => availableYears(metric), [metric]);
  const defaultYear = defaultMapYear(metric);
  const year = yearParam ? Number(yearParam) : defaultYear;

  const compareIsos = useMemo(() => {
    if (!compareParam) return [];
    return compareParam
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean)
      .slice(0, entitlements.compare.limit(anonymousContext()));
  }, [compareParam]);

  const syncUrl = useCallback(
    (patch: {
      metric?: ChoroplethMetric;
      year?: number;
      compare?: string[];
    }) => {
      const params = new URLSearchParams(searchParams.toString());
      const m = patch.metric ?? metric;
      const y = patch.year ?? year;
      params.set("metric", m);
      params.set("year", String(y));
      const cmp = patch.compare ?? compareIsos;
      if (cmp.length) params.set("compare", cmp.join(","));
      else params.delete("compare");
      router.replace(`/?${params.toString()}`);
    },
    [searchParams, metric, year, compareIsos, router],
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const apply = () => setPanelSide(mq.matches ? "bottom" : "right");
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) setPlaying(false);
  }, []);

  const unlockConstellation = useCallback(() => {
    setConstellationEnabled(true);
    setConstellationToast(true);
  }, []);

  useEffect(() => {
    if (!constellationToast) return;
    const id = window.setTimeout(() => setConstellationToast(false), 5200);
    return () => window.clearTimeout(id);
  }, [constellationToast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && constellationEnabled) {
        setConstellationEnabled(false);
        return;
      }
      // Backup unlock: Ctrl/Cmd + Shift + G
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        (e.key === "g" || e.key === "G")
      ) {
        e.preventDefault();
        unlockConstellation();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [constellationEnabled, unlockConstellation]);

  useEffect(() => {
    if (!playing || years.length < 2) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) {
      setPlaying(false);
      return;
    }
    const id = window.setInterval(() => {
      const current = years.includes(year) ? year : years[0];
      const idx = years.indexOf(current);
      const nextYear = years[(idx + 1) % years.length];
      syncUrl({ year: nextYear });
    }, 1200);
    return () => window.clearInterval(id);
  }, [playing, years, year, syncUrl]);

  const onCountriesLoaded = useCallback((list: CountrySummary[]) => {
    setCountries(list);
  }, []);

  const selectCity = useCallback((city: CivCity) => {
    setSelectedCity(city);
    setSelectedIsoA3(city.iso3);
    setSelectedName(null);
    setPanelOpen(false);
    setCommandCenterOpen(false);
    setExplorerOpen(false);
  }, []);

  const selectByIso = useCallback(
    (isoA3: string, name?: string) => {
      setSelectedCity(null);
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
      setCommandCenterOpen(false);
      setPanelOpen(true);
    },
    [countries, locale],
  );

  const toggleCompare = useCallback(
    (isoA3: string) => {
      const next = compareIsos.includes(isoA3)
        ? compareIsos.filter((x) => x !== isoA3)
        : entitlements.compare.canAdd(compareIsos, anonymousContext())
          ? [...compareIsos, isoA3]
          : compareIsos;
      syncUrl({ compare: next });
    },
    [compareIsos, syncUrl],
  );

  const removeCompare = useCallback(
    (isoA3: string) => {
      syncUrl({ compare: compareIsos.filter((x) => x !== isoA3) });
    },
    [compareIsos, syncUrl],
  );

  const enterAnalyze = useCallback(() => {
    if (selectedIsoA3) {
      router.push(`/c/${selectedIsoA3}`);
      return;
    }
    setMode("analyze");
    setPanelOpen(true);
  }, [selectedIsoA3, router]);

  const applyInsight = useCallback(
    (preset: InsightPreset) => {
      const { metric: m, year: y, compareIsos: cmp } = preset.apply;
      syncUrl({
        metric: m,
        year: y ?? year,
        compare: cmp,
      });
      if (cmp?.length) {
        setSelectedIsoA3(cmp[0]);
      }
      setInsightsOpen(false);
    },
    [syncUrl, year],
  );

  return (
    <div
      className={cn(
        "relative h-[100dvh] w-full overflow-hidden bg-[#030712]",
        liveLayers.cinema && "explorer-cinema-mode",
      )}
    >
      <CinemaAtmosphere
        mode={liveLayers.cinema ? "cinema" : "ambient"}
        scanlines={liveLayers.cinema}
      />
      <ImpactFlash
        quakeSignal={liveLayers.quakes ? latestQuakeSignal : null}
        liveOpsOpen={liveOpsOpen}
        onGlobeRingFlash={() => setGlobeRingFlashAt(Date.now())}
      />
      {!webglReady ? (
        <GlobeLoading />
      ) : useGlobe ? (
        <GlobeView
          locale={locale}
          selectedIsoA3={selectedIsoA3}
          pulseHighlightIso={latestPulseIso3}
          compareIsos={compareIsos}
          metric={metric}
          year={year}
          heartbeatEnabled={heartbeatEnabled}
          constellationEnabled={constellationEnabled}
          tradeArcsEnabled={liveLayers.tradearcs}
          maritimeArcsEnabled={liveLayers.maritime}
          maritimePoints={maritime}
          livePoints={livePoints}
          liveRings={liveRings}
          showIssMesh={liveLayers.iss}
          dayNightEnabled={liveLayers.daynight}
          bloomEnabled={liveLayers.bloom}
          cinemaGlow={liveLayers.cinema}
          ringFlashAt={globeRingFlashAt}
          isSoftwareGl={isSoftwareGl}
          civHexes={civHexes}
          civCities={civCities}
          activeLens={activeLens}
          hexVisible={hexVisible}
          citiesVisible={citiesVisible}
          selectedCity={selectedCity}
          onLensStats={setLensStats}
          onSelectCity={selectCity}
          onCountriesLoaded={onCountriesLoaded}
          onSelectCountry={({ isoA3, name }) => selectByIso(isoA3, name)}
        />
      ) : (
        <GlobeFallback2D
          locale={locale}
          metric={metric}
          year={year}
          selectedIsoA3={selectedIsoA3}
          compareIsos={compareIsos}
          onCountriesLoaded={onCountriesLoaded}
          onSelectCountry={({ isoA3, name }) => selectByIso(isoA3, name)}
        />
      )}

      <LiveTicker />
      <PulseToasts />

      <TopBar
        countries={countries}
        cities={civCities}
        onSelectCountry={(iso) => selectByIso(iso)}
        onSelectCity={selectCity}
        onConstellationUnlock={unlockConstellation}
      />

      {constellationToast && (
        <div
          role="status"
          className="pointer-events-none absolute left-1/2 top-20 z-50 -translate-x-1/2 rounded-lg border border-indigo-400/40 bg-indigo-950/85 px-4 py-2.5 text-sm text-indigo-100 shadow-lg backdrop-blur-md"
        >
          {tSurprise("constellationFound")}
        </div>
      )}

      {constellationEnabled && (
        <div className="pointer-events-auto absolute right-3 top-[4.5rem] z-40 sm:right-4">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="border border-indigo-400/30 bg-black/55 text-xs backdrop-blur-md"
            onClick={() => setConstellationEnabled(false)}
          >
            {tSurprise("exitConstellation")}
          </Button>
        </div>
      )}

      {selectedIsoA3 && selectedName && !selectedCity && (
        <HudStatStrip
          isoA3={selectedIsoA3}
          countryName={selectedName}
          year={year}
          activeMetric={metric}
        />
      )}

      <CommandPalette
        open={commandOpen}
        onOpenChange={setCommandOpen}
        countries={countries}
        metric={metric}
        selectedIsoA3={selectedIsoA3}
        onSelectCountry={(iso, name) => selectByIso(iso, name)}
        onMetricChange={(m) => syncUrl({ metric: m, year: defaultMapYear(m) })}
        onApplyInsight={applyInsight}
        onOpenRankings={() => setRankingsOpen(true)}
        onOpenInsights={() => setInsightsOpen(true)}
        onOpenLiveOps={() => openCommandCenter("ops")}
        onOpenMarkets={() => openCommandCenter("markets")}
        onOpenEarthCamera={() => {
          setLiveLayers((prev) => ({ ...prev, cinema: true }));
          openCommandCenter("cinema");
        }}
        onToggleQuakesLayer={() => toggleLiveLayer("quakes")}
        quakesLayerOn={liveLayers.quakes}
      />

      <div
        className={cn(
          // Keep a stable top so Markets / year controls do not jump when a country is selected
          "pointer-events-none absolute left-3 top-[7.25rem] z-40 flex w-[min(calc(100vw-1.5rem),22rem)] flex-col gap-2 sm:left-4",
        )}
      >
        <div className="pointer-events-auto glass-panel-subtle flex p-1">
          {(["explore", "analyze"] as ExploreMode[]).map((m) => (
            <button
              key={m}
              type="button"
              className={cn(
                "rounded px-3 py-1.5 text-xs font-medium",
                mode === m
                  ? "bg-sky-500/25 text-sky-200"
                  : "text-zinc-400 hover:text-zinc-200",
              )}
              onClick={() => {
                setMode(m);
                if (m === "analyze") enterAnalyze();
              }}
            >
              {tModes(m)}
            </button>
          ))}
        </div>
        <div className="pointer-events-auto">
          <YearScrubber
            years={years.length ? years : [year]}
            year={year}
            playing={playing}
            onYearChange={(y) => syncUrl({ year: y })}
            onPlayingChange={setPlaying}
          />
        </div>
        <div className="pointer-events-auto flex flex-wrap gap-1.5">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="gap-1 border-0 bg-transparent shadow-none hover:bg-white/10"
            onClick={() => setRankingsOpen(true)}
          >
            <BarChart2 className="h-4 w-4" />
            {tGlobe("rankings")}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="gap-1 border-0 bg-transparent shadow-none hover:bg-white/10"
            onClick={() => setInsightsOpen(true)}
          >
            <Lightbulb className="h-4 w-4" />
            {tGlobe("insights")}
          </Button>
          <MarketsToggle
            active={commandCenterOpen && commandCenterTab === "markets"}
            onClick={() => toggleCommandCenterTab("markets")}
          />
          <LiveOpsToggle
            active={commandCenterOpen && commandCenterTab === "ops"}
            onClick={toggleCommandCenterOps}
          />
        </div>
        <div className="pointer-events-auto">
          <LiveLayersBar layers={liveLayers} onToggle={toggleLiveLayer} />
        </div>
      </div>

      <CommandCenterDock
        open={commandCenterOpen}
        onOpenChange={setCommandCenterOpen}
        tab={commandCenterTab}
        onTabChange={setCommandCenterTab}
        isoA3={selectedIsoA3}
        countryName={selectedName}
        marketsRegion={marketRegionForIso(selectedIsoA3)}
      />

      <DimensionPulseStrip enabled={!commandCenterOpen && !panelOpen && !selectedCity} />

      {mode === "analyze" && !selectedIsoA3 && (
        <p className="pointer-events-none absolute left-1/2 top-24 z-20 -translate-x-1/2 rounded-md border border-amber-500/30 bg-amber-950/60 px-3 py-2 text-xs text-amber-100">
          {tGlobe("analyzePrompt")}
        </p>
      )}

      {hexVisible ? (
        <CivLensLegendDock
          activeLens={activeLens}
          onSelectLens={setActiveLens}
          stats={lensStats}
          hexVisible={hexVisible}
          onToggleHex={() => setHexVisible((v) => !v)}
          citiesVisible={citiesVisible}
          onToggleCities={() => setCitiesVisible((v) => !v)}
          cityCount={civCities.length}
          hexCount={civHexes.length}
          onOpenExplorer={() => setExplorerOpen(true)}
        />
      ) : (
        <MetricSwitcher
          metric={metric}
          year={year}
          onChange={(m) => syncUrl({ metric: m, year: defaultMapYear(m) })}
          onEnableHex={() => setHexVisible(true)}
          onOpenExplorer={() => setExplorerOpen(true)}
        />
      )}

      {!commandCenterOpen && !panelOpen && !selectedCity && compareIsos.length === 0 && (
        <div className="pointer-events-auto hidden sm:block sm:absolute sm:right-4 sm:bottom-11 z-[55]">
          <HeartbeatMode
            active={heartbeatEnabled}
            onToggle={() => setHeartbeatEnabled((v) => !v)}
          />
        </div>
      )}

      <CompareTray
        compareIsos={compareIsos}
        countries={countries}
        metric={metric}
        year={year}
        onSelect={(iso) => selectByIso(iso)}
        onRemove={removeCompare}
        onClear={() => syncUrl({ compare: [] })}
      />



      <CountryPanel
        open={panelOpen}
        onOpenChange={setPanelOpen}
        countryName={selectedName}
        isoA3={selectedIsoA3}
        side={panelSide}
        compareIsos={compareIsos}
        onToggleCompare={toggleCompare}
        year={year}
        metric={metric}
        onFocusLive={() => openCommandCenter("living")}
      />

      <Sheet open={rankingsOpen} onOpenChange={setRankingsOpen}>
        <SheetContent side="right" className="w-[min(100%,22rem)]">
          <SheetHeader>
            <SheetTitle>{tGlobe("rankings")}</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto px-4 pb-6">
            <RankingsPanel
              metric={metric}
              year={year}
              onSelectCountry={(iso) => {
                selectByIso(iso);
                setRankingsOpen(false);
              }}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={insightsOpen} onOpenChange={setInsightsOpen}>
        <SheetContent side="right" className="w-[min(100%,24rem)]">
          <SheetHeader>
            <SheetTitle>{tGlobe("insights")}</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-6">
            <InsightsPanel onApply={applyInsight} />
          </div>
        </SheetContent>
      </Sheet>

      <CityInspectorDrawer
        city={selectedCity}
        allCities={civCities}
        onClose={() => {
          setSelectedCity(null);
          setSelectedIsoA3(null);
        }}
        onSelectCountry={(iso) => selectByIso(iso)}
      />

      <CityExplorerModal
        open={explorerOpen}
        onClose={() => setExplorerOpen(false)}
        cities={civCities}
        selectedCityId={selectedCity?.id ?? null}
        onSelectCity={selectCity}
      />
    </div>
  );
}