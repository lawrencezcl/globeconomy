"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { BarChart2, Lightbulb, LineChart, Radio } from "lucide-react";
import { HudStatStrip } from "@/components/globe/HudStatStrip";
import { GlobeLoading } from "@/components/globe/GlobeLoading";
import { TopBar } from "@/components/globe/TopBar";
import { MetricSwitcher } from "@/components/globe/MetricSwitcher";
import { HeartbeatMode } from "@/components/globe/HeartbeatMode";
import { CompareTray } from "@/components/globe/CompareTray";
import { YearScrubber } from "@/components/globe/YearScrubber";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Link, useRouter } from "@/i18n/navigation";
import type { CountrySummary } from "@/lib/countries";
import { getCountryNameByIso3 } from "@/lib/country-names";
import {
  CHOROPLETH_METRICS,
  defaultMapYear,
  type ChoroplethMetric,
} from "@/lib/choropleth";
import { availableYears } from "@/lib/deep";
import { useDeepData } from "@/lib/use-deep-ready";
import { parseGlobeUrlState, serializeGlobeUrlState } from "@/lib/url-state";
import type { InsightPreset } from "@/lib/insights";
import { anonymousContext, entitlements } from "@/lib/entitlements";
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
import type { CommandCenterTab } from "@/components/live/CommandCenterDock";
import type { ContinuousScaleStats } from "@/lib/civ/lenses";
import type { CivCity, CivHexTile, CivLensId } from "@/lib/civ/types";
import { HomeCountryBanner } from "@/components/geo/HomeCountryBanner";
import { LocalEconomySnapshot } from "@/components/geo/LocalEconomySnapshot";
import { PresenceToasts } from "@/components/geo/PresenceToasts";
import {
  fetchVisitorGeo,
  lightMyCountry,
  persistHomeChoice,
  readHomeDecided,
  readStoredHomeIso,
  usePresenceFeed,
  type GeoMeResponse,
} from "@/lib/geo/presence-client";

// P0-6: Code-split heavy 3D, charts, markets, and modal panels out of initial client bundle
const GlobeView = dynamic(
  () => import("@/components/globe/GlobeView").then((m) => m.GlobeView),
  { ssr: false, loading: () => <GlobeLoading /> },
);
const GlobeFallback2D = dynamic(
  () =>
    import("@/components/globe/GlobeFallback2D").then(
      (m) => m.GlobeFallback2D,
    ),
  { ssr: false, loading: () => <GlobeLoading /> },
);
const CommandPalette = dynamic(
  () =>
    import("@/components/ui/CommandPalette").then((m) => m.CommandPalette),
  { ssr: false },
);
const CommandCenterDock = dynamic(
  () =>
    import("@/components/live/CommandCenterDock").then(
      (m) => m.CommandCenterDock,
    ),
  { ssr: false },
);
const CountryPanel = dynamic(
  () =>
    import("@/components/globe/CountryPanel").then((m) => m.CountryPanel),
  { ssr: false },
);
const RankingsPanel = dynamic(
  () =>
    import("@/components/globe/RankingsPanel").then((m) => m.RankingsPanel),
  { ssr: false },
);
const InsightsPanel = dynamic(
  () =>
    import("@/components/globe/InsightsPanel").then((m) => m.InsightsPanel),
  { ssr: false },
);
const CityInspectorDrawer = dynamic(
  () =>
    import("@/components/civ/CityInspectorDrawer").then(
      (m) => m.CityInspectorDrawer,
    ),
  { ssr: false },
);
const CityExplorerModal = dynamic(
  () =>
    import("@/components/civ/CityExplorerModal").then(
      (m) => m.CityExplorerModal,
    ),
  { ssr: false },
);

type ExploreMode = "explore" | "analyze";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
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
  const tGlobe = useTranslations("globe");
  const tModes = useTranslations("modes");
  const tMarkets = useTranslations("markets");
  const tLiveOps = useTranslations("liveOps");
  const tLegal = useTranslations("legal");
  const tAudit = useTranslations("audit");
  const tGeo = useTranslations("geo");
  const { revision: deepRevision } = useDeepData();
  const { ready: webglReady, useGlobe, isSoftwareGl } = useWebGlCapability();

  const [countries, setCountries] = useState<CountrySummary[]>([]);
  const [selectedIsoA3, setSelectedIsoA3] = useState<string | null>(null);
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [visitorGeo, setVisitorGeo] = useState<GeoMeResponse | null>(null);
  const [homeIsoA3, setHomeIsoA3] = useState<string | null>(null);
  const [showHomeBanner, setShowHomeBanner] = useState(false);
  const [showSnapshot, setShowSnapshot] = useState(false);
  const [lighting, setLighting] = useState(false);
  const [litThanks, setLitThanks] = useState(false);
  const {
    glow: presenceGlow,
    totalLitToday,
    latestLight,
    lit,
    markLit,
    refresh: refreshPresence,
    setGlow,
    setDayCounts,
    setTotalLitToday,
  } = usePresenceFeed(true);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelSide, setPanelSide] = useState<"right" | "bottom">("right");
  const [mode, setMode] = useState<ExploreMode>("explore");
  const [rankingsOpen, setRankingsOpen] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [heartbeatEnabled, setHeartbeatEnabled] = useState(false);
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

  // H-1: Client-side URL state (zero Next useSearchParams() SSR bailout!)
  const [metric, setMetric] = useState<ChoroplethMetric>("gdpPerCapitaUsd");
  const [year, setYear] = useState<number>(2026);
  const [displayYear, setDisplayYear] = useState<number>(2026);
  const [yearSwitching, setYearSwitching] = useState(false);
  const [compareIsos, setCompareIsos] = useState<string[]>([]);
  const [urlHydrated, setUrlHydrated] = useState(false);
  const pendingFocusIsoRef = useRef<string | null>(null);
  const pendingCityIdRef = useRef<string | null>(null);
  const yearDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const liveOpsOpen = commandCenterOpen && commandCenterTab === "ops";
  const [liveLayers, setLiveLayers] =
    useState<LiveLayerToggles>(DEFAULT_LIVE_LAYERS);

  const toggleLiveLayer = useCallback((key: LiveLayerKey) => {
    setLiveLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  // Hydrate deep-linked URL state once on mount (H-1)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const parsed = parseGlobeUrlState(window.location.search, CHOROPLETH_METRICS);
    if (parsed.metric) setMetric(parsed.metric);
    if (parsed.year != null) {
      setYear(parsed.year);
      setDisplayYear(parsed.year);
    }
    if (parsed.lens) setActiveLens(parsed.lens);
    if (parsed.hex != null) setHexVisible(parsed.hex);
    if (parsed.compare && parsed.compare.length > 0) {
      setCompareIsos(
        parsed.compare.slice(0, entitlements.compare.limit(anonymousContext())),
      );
    }
    if (parsed.layers && parsed.layers.length > 0) {
      setLiveLayers((prev) => {
        const next = { ...prev };
        for (const k of parsed.layers!) next[k] = true;
        return next;
      });
    }
    if (parsed.focus) pendingFocusIsoRef.current = parsed.focus;
    if (parsed.city) pendingCityIdRef.current = parsed.city;
    setUrlHydrated(true);
  }, []);

  // Sync compact shareable state back to URL via history.replaceState (H-1)
  useEffect(() => {
    if (!urlHydrated || typeof window === "undefined") return;
    const activeLayerKeys = (Object.keys(liveLayers) as LiveLayerKey[]).filter(
      (k) => liveLayers[k] && !DEFAULT_LIVE_LAYERS[k],
    );
    const qs = serializeGlobeUrlState({
      metric,
      year,
      focus: selectedCity ? null : selectedIsoA3,
      city: selectedCity?.id ?? null,
      lens: activeLens,
      hex: hexVisible,
      layers: activeLayerKeys,
      compare: compareIsos,
    });
    const nextUrl = `${window.location.pathname}${qs}`;
    if (nextUrl !== `${window.location.pathname}${window.location.search}`) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [
    urlHydrated,
    metric,
    year,
    selectedIsoA3,
    selectedCity,
    activeLens,
    hexVisible,
    liveLayers,
    compareIsos,
  ]);

  // G-3: 150ms debounced year change with visual loading veil
  const scheduleYearChange = useCallback((nextYear: number) => {
    setDisplayYear(nextYear);
    setYearSwitching(true);
    if (yearDebounceRef.current) clearTimeout(yearDebounceRef.current);
    yearDebounceRef.current = setTimeout(() => {
      setYear(nextYear);
      setYearSwitching(false);
    }, 150);
  }, []);

  useEffect(() => {
    return () => {
      if (yearDebounceRef.current) clearTimeout(yearDebounceRef.current);
    };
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
        if (dot < 0.992) continue;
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

  const openCommandCenter = useCallback((tab: CommandCenterTab = "ops") => {
    setSelectedCity(null);
    setPanelOpen(false);
    setCommandCenterTab(tab);
    setCommandCenterOpen(true);
  }, []);

  const toggleCommandCenterTab = useCallback(
    (tab: CommandCenterTab) => {
      if (commandCenterOpen && commandCenterTab === tab) {
        setCommandCenterOpen(false);
        return;
      }
      openCommandCenter(tab);
    },
    [commandCenterOpen, commandCenterTab, openCommandCenter],
  );

  // Global keyboard shortcuts: Cmd/Ctrl+K (Command Palette) & L (Live Ops)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((v) => !v);
        return;
      }
      if (!e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "l" || e.key === "L")) {
        if (isTypingTarget(e.target)) return;
        e.preventDefault();
        openCommandCenter("ops");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [openCommandCenter]);

  const years = useMemo(() => {
    const ys = availableYears(metric);
    return ys.length > 0 ? ys : [2000, 2005, 2010, 2015, 2020, 2025, 2026];
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh when deep-index loads
  }, [metric, deepRevision]);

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
      setYear(nextYear);
      setDisplayYear(nextYear);
    }, 1200);
    return () => window.clearInterval(id);
  }, [playing, years, year]);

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
        setSelectedName(getCountryNameByIso3(isoA3, locale, name));
      } else {
        const found = countries.find((c) => c.isoA3 === isoA3);
        const fallback = found
          ? locale.startsWith("zh")
            ? found.nameZh
            : found.nameEn
          : isoA3;
        setSelectedName(getCountryNameByIso3(isoA3, locale, fallback));
      }
      setCommandCenterOpen(false);
      setPanelOpen(true);
    },
    [countries, locale],
  );

  const resolveCountryName = useCallback(
    (isoA3: string, fallback?: string | null) => {
      return getCountryNameByIso3(
        isoA3,
        locale,
        fallback ||
          (() => {
            const found = countries.find((c) => c.isoA3 === isoA3);
            if (!found) return isoA3;
            return locale.startsWith("zh") ? found.nameZh : found.nameEn;
          })(),
      );
    },
    [countries, locale],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const geo = await fetchVisitorGeo();
        if (cancelled) return;
        setVisitorGeo(geo);
        const stored = readStoredHomeIso();
        const decided = readHomeDecided();
        if (stored) {
          setHomeIsoA3(stored);
          setShowSnapshot(true);
          void refreshPresence(stored);
          if (!decided && geo.iso3) setShowHomeBanner(true);
          return;
        }
        if (geo.iso3 && !pendingFocusIsoRef.current) {
          setHomeIsoA3(geo.iso3);
          setShowHomeBanner(true);
          setSelectedIsoA3(geo.iso3);
          setSelectedName(
            getCountryNameByIso3(geo.iso3, locale, geo.countryName || geo.iso3),
          );
          void refreshPresence(geo.iso3);
        }
      } catch {
        /* geo optional */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!litThanks) return;
    const id = window.setTimeout(() => setLitThanks(false), 4200);
    return () => window.clearTimeout(id);
  }, [litThanks]);

  const confirmHome = useCallback(() => {
    const iso = homeIsoA3 || visitorGeo?.iso3;
    if (!iso) return;
    const name = resolveCountryName(iso, visitorGeo?.countryName);
    persistHomeChoice(iso, true);
    setHomeIsoA3(iso);
    setShowHomeBanner(false);
    setShowSnapshot(true);
    selectByIso(iso, name);
    void refreshPresence(iso);
  }, [
    homeIsoA3,
    visitorGeo,
    resolveCountryName,
    selectByIso,
    refreshPresence,
  ]);

  const dismissHomeBanner = useCallback(() => {
    persistHomeChoice(homeIsoA3, true);
    setShowHomeBanner(false);
  }, [homeIsoA3]);

  const changeHomeCountry = useCallback(() => {
    setShowHomeBanner(false);
    setShowSnapshot(false);
    setCommandOpen(true);
  }, []);

  const onLightHome = useCallback(async () => {
    const iso = homeIsoA3 || visitorGeo?.iso3;
    if (!iso || lit || lighting) return;
    setLighting(true);
    try {
      const result = await lightMyCountry(iso);
      markLit();
      if (result.snapshot?.glow) setGlow(result.snapshot.glow);
      if (result.snapshot?.dayCounts) setDayCounts(result.snapshot.dayCounts);
      if (result.snapshot?.totalLitToday != null) {
        setTotalLitToday(result.snapshot.totalLitToday);
      }
      if (!result.alreadyLit) setLitThanks(true);
      if (!homeIsoA3) {
        persistHomeChoice(iso, true);
        setHomeIsoA3(iso);
      }
      setShowSnapshot(true);
      setShowHomeBanner(false);
    } catch {
      /* ignore */
    } finally {
      setLighting(false);
    }
  }, [
    homeIsoA3,
    visitorGeo,
    lit,
    lighting,
    markLit,
    setGlow,
    setDayCounts,
    setTotalLitToday,
  ]);

  // Apply deep-linked ?focus=ISO once countries arrive
  useEffect(() => {
    if (!pendingFocusIsoRef.current || countries.length === 0) return;
    const targetIso = pendingFocusIsoRef.current;
    pendingFocusIsoRef.current = null;
    selectByIso(targetIso);
  }, [countries, selectByIso]);

  // Apply deep-linked ?city=ID once cities arrive
  useEffect(() => {
    if (!pendingCityIdRef.current || civCities.length === 0) return;
    const targetId = pendingCityIdRef.current;
    pendingCityIdRef.current = null;
    const match = civCities.find(
      (c) => c.id === targetId || c.name.toLowerCase() === targetId.toLowerCase(),
    );
    if (match) selectCity(match);
  }, [civCities, selectCity]);

  const toggleCompare = useCallback(
    (isoA3: string) => {
      setCompareIsos((prev) =>
        prev.includes(isoA3)
          ? prev.filter((x) => x !== isoA3)
          : entitlements.compare.canAdd(prev, anonymousContext())
            ? [...prev, isoA3]
            : prev,
      );
    },
    [],
  );

  const removeCompare = useCallback((isoA3: string) => {
    setCompareIsos((prev) => prev.filter((x) => x !== isoA3));
  }, []);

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
      setMetric(m);
      const nextY = y ?? defaultMapYear(m);
      setYear(nextY);
      setDisplayYear(nextY);
      if (cmp) setCompareIsos(cmp);
      if (cmp?.length) setSelectedIsoA3(cmp[0]);
      setInsightsOpen(false);
    },
    [],
  );

  const handleMetricChange = useCallback((m: ChoroplethMetric) => {
    setMetric(m);
    const nextY = defaultMapYear(m);
    setYear(nextY);
    setDisplayYear(nextY);
  }, []);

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
          homeIsoA3={homeIsoA3}
          presenceGlow={presenceGlow}
          compareIsos={compareIsos}
          metric={metric}
          year={year}
          heartbeatEnabled={heartbeatEnabled}
          constellationEnabled={false}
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

      {yearSwitching && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute left-1/2 top-20 z-50 -translate-x-1/2 rounded-md border border-sky-400/30 bg-slate-950/90 px-3 py-1.5 text-xs text-sky-200 shadow-lg backdrop-blur-md"
        >
          {tAudit("updatingYear")} ({displayYear})
        </div>
      )}

      <LiveTicker className="absolute inset-x-0 bottom-0 z-50" />
      <PulseToasts />
      <PresenceToasts latest={latestLight} suppressIso={lit ? homeIsoA3 : null} />

      <TopBar
        countries={countries}
        cities={civCities}
        onSelectCountry={(iso) => {
          selectByIso(iso);
          if (!readHomeDecided()) {
            persistHomeChoice(iso, true);
            setHomeIsoA3(iso);
            setShowHomeBanner(false);
            setShowSnapshot(true);
            void refreshPresence(iso);
          }
        }}
        onSelectCity={selectCity}
      />

      {showHomeBanner && (homeIsoA3 || visitorGeo?.iso3) && (
        <HomeCountryBanner
          countryName={resolveCountryName(
            homeIsoA3 || visitorGeo!.iso3!,
            visitorGeo?.countryName,
          )}
          iso3={(homeIsoA3 || visitorGeo?.iso3)!}
          city={visitorGeo?.city}
          source={visitorGeo?.source ?? "none"}
          lit={lit}
          lighting={lighting}
          onConfirm={confirmHome}
          onLight={() => void onLightHome()}
          onChange={changeHomeCountry}
          onDismiss={dismissHomeBanner}
        />
      )}

      {showSnapshot && homeIsoA3 && !showHomeBanner && !panelOpen && (
        <LocalEconomySnapshot
          iso3={homeIsoA3}
          countryName={resolveCountryName(
            homeIsoA3,
            visitorGeo?.countryName,
          )}
          year={year}
          metric={metric}
          onOpenLiving={() => openCommandCenter("living")}
          onOpenWorkbench={() => router.push(`/c/${homeIsoA3}`)}
        />
      )}

      {litThanks && (
        <div
          role="status"
          className="pointer-events-none absolute left-1/2 top-20 z-50 -translate-x-1/2 rounded-lg border border-amber-400/35 bg-amber-950/85 px-4 py-2 text-xs text-amber-50 shadow-lg backdrop-blur-md"
        >
          {tGeo("litThanks")}
        </div>
      )}

      {totalLitToday > 0 && !showHomeBanner && (
        <p className="pointer-events-none absolute bottom-[5.5rem] left-1/2 z-20 hidden -translate-x-1/2 text-[10px] text-zinc-500 sm:block">
          {tGeo("presenceHint", { count: totalLitToday })}
        </p>
      )}

      {selectedIsoA3 && selectedName && !selectedCity && (
        <HudStatStrip
          isoA3={selectedIsoA3}
          countryName={selectedName}
          year={year}
          activeMetric={metric}
        />
      )}

      {commandOpen && (
        <CommandPalette
          open={commandOpen}
          onOpenChange={setCommandOpen}
          countries={countries}
          metric={metric}
          selectedIsoA3={selectedIsoA3}
          onSelectCountry={(iso, name) => {
            selectByIso(iso, name);
            if (!readHomeDecided() || showHomeBanner) {
              persistHomeChoice(iso, true);
              setHomeIsoA3(iso);
              setShowHomeBanner(false);
              setShowSnapshot(true);
              void refreshPresence(iso);
            }
          }}
          onMetricChange={handleMetricChange}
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
      )}

      <div className="pointer-events-none absolute left-3 top-[7.25rem] z-40 flex w-[min(calc(100vw-1.5rem),22rem)] flex-col gap-2 sm:left-4">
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
            years={years}
            year={displayYear}
            playing={playing}
            onYearChange={scheduleYearChange}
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
          <Button
            type="button"
            size="sm"
            variant="secondary"
            aria-pressed={commandCenterOpen && commandCenterTab === "markets"}
            className={cn(
              "gap-1.5 border border-white/15 bg-black/50 text-xs shadow-none hover:bg-white/10",
              commandCenterOpen &&
                commandCenterTab === "markets" &&
                "border-sky-400/50 bg-sky-500/20 text-sky-100",
            )}
            onClick={() => toggleCommandCenterTab("markets")}
          >
            <LineChart className="h-3.5 w-3.5 text-emerald-400" aria-hidden />
            <span>{tMarkets("toggle")}</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            aria-pressed={commandCenterOpen && commandCenterTab === "ops"}
            className={cn(
              "gap-1.5 border border-white/15 bg-black/50 text-xs shadow-none hover:bg-white/10",
              commandCenterOpen &&
                commandCenterTab === "ops" &&
                "border-sky-400/50 bg-sky-500/20 text-sky-100",
            )}
            onClick={() => toggleCommandCenterTab("ops")}
          >
            <Radio className="h-3.5 w-3.5 text-sky-400" aria-hidden />
            <span>{tLiveOps("toggle")}</span>
          </Button>
        </div>
        <div className="pointer-events-auto">
          <LiveLayersBar layers={liveLayers} onToggle={toggleLiveLayer} />
        </div>
      </div>

      {commandCenterOpen && (
        <CommandCenterDock
          open={commandCenterOpen}
          onOpenChange={setCommandCenterOpen}
          tab={commandCenterTab}
          onTabChange={setCommandCenterTab}
          isoA3={selectedIsoA3}
          countryName={selectedName}
          marketsRegion={marketRegionForIso(selectedIsoA3)}
        />
      )}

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
          onChange={handleMetricChange}
          onEnableHex={() => setHexVisible(true)}
          onOpenExplorer={() => setExplorerOpen(true)}
        />
      )}

      {!commandCenterOpen && !panelOpen && !selectedCity && compareIsos.length === 0 && (
        <div className="pointer-events-auto hidden sm:flex sm:flex-col sm:items-end sm:gap-1.5 sm:absolute sm:right-4 sm:bottom-11 z-[55]">
          <HeartbeatMode
            active={heartbeatEnabled}
            onToggle={() => setHeartbeatEnabled((v) => !v)}
          />
          <nav
            aria-label="Legal navigation"
            className="flex items-center gap-2 rounded-md border border-white/10 bg-slate-950/75 px-2.5 py-1 text-[10px] text-slate-400 backdrop-blur-md"
          >
            <Link href="/privacy" className="hover:text-sky-300">
              {tLegal("privacyLink")}
            </Link>
            <span aria-hidden>·</span>
            <Link href="/terms" className="hover:text-sky-300">
              {tLegal("termsLink")}
            </Link>
            <span aria-hidden>·</span>
            <Link href="/about" className="hover:text-sky-300">
              {tLegal("aboutLink")}
            </Link>
            <span aria-hidden>·</span>
            <Link href="/contact" className="hover:text-sky-300">
              {tLegal("contactLink")}
            </Link>
          </nav>
        </div>
      )}

      <CompareTray
        compareIsos={compareIsos}
        countries={countries}
        metric={metric}
        year={year}
        onSelect={(iso) => selectByIso(iso)}
        onRemove={removeCompare}
        onClear={() => setCompareIsos([])}
      />

      {panelOpen && (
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
      )}

      <Sheet open={rankingsOpen} onOpenChange={setRankingsOpen}>
        <SheetContent side="right" className="w-[min(100%,22rem)]">
          <SheetHeader>
            <SheetTitle>{tGlobe("rankings")}</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto px-4 pb-6">
            {rankingsOpen && (
              <RankingsPanel
                metric={metric}
                year={year}
                onSelectCountry={(iso) => {
                  selectByIso(iso);
                  setRankingsOpen(false);
                }}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={insightsOpen} onOpenChange={setInsightsOpen}>
        <SheetContent side="right" className="w-[min(100%,24rem)]">
          <SheetHeader>
            <SheetTitle>{tGlobe("insights")}</SheetTitle>
          </SheetHeader>
          <div className="px-4 pb-6">
            {insightsOpen && <InsightsPanel onApply={applyInsight} />}
          </div>
        </SheetContent>
      </Sheet>

      {selectedCity && (
        <CityInspectorDrawer
          city={selectedCity}
          allCities={civCities}
          onClose={() => {
            setSelectedCity(null);
            setSelectedIsoA3(null);
          }}
          onSelectCountry={(iso) => selectByIso(iso)}
        />
      )}

      {explorerOpen && (
        <CityExplorerModal
          open={explorerOpen}
          onClose={() => setExplorerOpen(false)}
          cities={civCities}
          selectedCityId={selectedCity?.id ?? null}
          onSelectCity={selectCity}
        />
      )}
    </div>
  );
}
