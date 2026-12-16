"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import Globe, { type GlobeMethods } from "react-globe.gl";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { Raycaster, Vector2, Vector3, type ShaderMaterial } from "three";
import { useTranslations } from "next-intl";
import {
  featureToSummary,
  getLocalizedCountryName,
  resolveIsoA3,
  type CountryFeatureProperties,
  type CountrySummary,
} from "@/lib/countries";
import {
  colorForMetric,
  formatMetricValue,
  type ChoroplethMetric,
} from "@/lib/choropleth";
import { buildConstellationArcs } from "@/lib/constellation";
import { choroplethValueForMetric } from "@/lib/deep";
import { useDeepData } from "@/lib/use-deep-ready";
import { getCapitalCoords } from "@/lib/capitals";
import {
  heartbeatBpm,
  heartbeatEmissiveBoost,
  pulseFactor,
} from "@/lib/surprise-heartbeat";
import type {
  GlobeLivePoint,
  GlobeLiveRing,
  MaritimeGlobePoint,
} from "@/lib/cinema/types";
import { mountCloudLayer, type CloudLayerHandle } from "@/lib/globe/cloud-layer";
import {
  createDayNightMaterial,
  type DayNightController,
} from "@/lib/globe/day-night";
import {
  buildCustomObjectsData,
  createCustomThreeObject,
  setGlobeObjectsBloom,
  type CustomGlobeObjectData,
} from "@/lib/globe/three-objects";
import { clampGlobePixelRatio } from "@/lib/globe/three-bridge";
import { mountCivHexLayer, type HexLayerHandle } from "@/lib/globe/hex-layer";
import {
  CIV_LENS_MAP,
  formatLensValue,
  getHexLensRawValue,
  type ContinuousScaleStats,
} from "@/lib/civ/lenses";
import { getLocalizedCityName } from "@/lib/civ/localization";
import type { CivCity, CivHexTile, CivLensId } from "@/lib/civ/types";

type CountryFeature = Feature<Geometry, CountryFeatureProperties>;

type HoverBadge = {
  title: string;
  subtitle: string;
  valueLabel: string | null;
};

type GlobeViewProps = {
  locale: string;
  selectedIsoA3: string | null;
  pulseHighlightIso?: string | null;
  /** Confirmed / suggested home country — soft rim, not selection. */
  homeIsoA3?: string | null;
  /** Opt-in collective lights: ISO3 → 0–1 glow strength. */
  presenceGlow?: Record<string, number>;
  compareIsos: string[];
  metric: ChoroplethMetric;
  year?: number;
  heartbeatEnabled?: boolean;
  constellationEnabled?: boolean;
  tradeArcsEnabled?: boolean;
  maritimeArcsEnabled?: boolean;
  maritimePoints?: MaritimeGlobePoint[];
  livePoints?: GlobeLivePoint[];
  liveRings?: GlobeLiveRing[];
  showIssMesh?: boolean;
  dayNightEnabled?: boolean;
  bloomEnabled?: boolean;
  cinemaGlow?: boolean;
  ringFlashAt?: number;
  isSoftwareGl?: boolean;
  // Civ hex & city precision props
  civHexes?: CivHexTile[];
  civCities?: CivCity[];
  activeLens?: CivLensId;
  hexVisible?: boolean;
  citiesVisible?: boolean;
  selectedCity?: CivCity | null;
  onLensStats?: (stats: ContinuousScaleStats) => void;
  onSelectCity?: (city: CivCity) => void;
  onCountriesLoaded: (countries: CountrySummary[]) => void;
  onSelectCountry: (payload: {
    isoA3: string;
    name: string;
    lat?: number;
    lng?: number;
  }) => void;
};

function blendPresenceGlow(base: string, strength: number): string {
  if (strength <= 0.02) return base;
  const m = base.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)/i,
  );
  if (!m) return base;
  const t = Math.min(1, strength);
  const r = Math.round(Number(m[1]) * (1 - t * 0.35) + 251 * t * 0.55);
  const g = Math.round(Number(m[2]) * (1 - t * 0.35) + 191 * t * 0.55);
  const b = Math.round(Number(m[3]) * (1 - t * 0.35) + 36 * t * 0.45);
  const a = Math.min(
    0.78,
    (m[4] != null ? Number(m[4]) : 0.55) + t * 0.22,
  );
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export function GlobeView({
  locale,
  selectedIsoA3,
  pulseHighlightIso = null,
  homeIsoA3 = null,
  presenceGlow = {},
  compareIsos,
  metric,
  year,
  heartbeatEnabled = false,
  constellationEnabled = false,
  tradeArcsEnabled = false,
  maritimeArcsEnabled = false,
  maritimePoints = [],
  livePoints = [],
  liveRings = [],
  showIssMesh = true,
  dayNightEnabled = true,
  bloomEnabled = true,
  cinemaGlow = false,
  ringFlashAt = 0,
  isSoftwareGl = false,
  civHexes = [],
  civCities = [],
  activeLens = "gdpBn",
  hexVisible = true,
  citiesVisible = true,
  selectedCity = null,
  onLensStats,
  onSelectCity,
  onCountriesLoaded,
  onSelectCountry,
}: GlobeViewProps) {
  const tCiv = useTranslations("civ");
  const { revision: deepRevision } = useDeepData();
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef<CountryFeature[]>([]);
  const cloudsRef = useRef<CloudLayerHandle | null>(null);
  const dayNightRef = useRef<DayNightController | null>(null);
  const hexLayerRef = useRef<HexLayerHandle | null>(null);
  const civHexesRef = useRef<CivHexTile[]>(civHexes);
  const civCitiesRef = useRef<CivCity[]>(civCities);
  const activeLensRef = useRef<CivLensId>(activeLens);
  const onSelectCityRef = useRef(onSelectCity);
  const onSelectCountryRef = useRef(onSelectCountry);
  const onLensStatsRef = useRef(onLensStats);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const lastHoverRaycastRef = useRef(0);
  const raycasterRef = useRef(new Raycaster());
  const mouseNdcRef = useRef(new Vector2());

  useEffect(() => {
    civHexesRef.current = civHexes;
    civCitiesRef.current = civCities;
    activeLensRef.current = activeLens;
    onSelectCityRef.current = onSelectCity;
    onSelectCountryRef.current = onSelectCountry;
    onLensStatsRef.current = onLensStats;
  }, [civHexes, civCities, activeLens, onSelectCity, onSelectCountry, onLensStats]);

  const size = useElementSize(containerRef);
  const features = useCountryFeatures(onCountriesLoaded);
  const [pulsePhase, setPulsePhase] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [ringFlashBoost, setRingFlashBoost] = useState(false);
  const [globeReady, setGlobeReady] = useState(false);
  const [dayNightMat, setDayNightMat] = useState<ShaderMaterial | null>(null);
  const [hovered, setHovered] = useState<HoverBadge | null>(null);
  const [hoveredPolygonIso, setHoveredPolygonIso] = useState<string | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [contextLost, setContextLost] = useState(false);
  const flyTokenRef = useRef(0);
  useEffect(() => {
    featuresRef.current = features;
  }, [features]);

  const cityById = useMemo(() => {
    const m = new Map<string, CivCity>();
    for (const c of civCities) m.set(c.id, c);
    return m;
  }, [civCities]);

  const hexById = useMemo(() => {
    const m = new Map<number, CivHexTile>();
    for (const h of civHexes) m.set(h.id, h);
    return m;
  }, [civHexes]);

  const centroidByIso = useMemo(() => {
    const map: Record<string, { lat: number; lng: number }> = {};
    for (const f of features) {
      const iso = resolveIsoA3(f.properties || {});
      if (!iso) continue;
      const [lng, lat] = roughCentroid(f);
      map[iso] = { lat, lng };
    }
    return map;
  }, [features]);

  const arcsData = useMemo(() => {
    const out: {
      startLat: number;
      startLng: number;
      endLat: number;
      endLng: number;
      color: [string, string];
    }[] = [];
    if (constellationEnabled || tradeArcsEnabled) {
      const trade = buildConstellationArcs(centroidByIso, year, 24, 8);
      for (const a of trade) out.push(a);
    }
    if (maritimeArcsEnabled && maritimePoints.length > 0) {
      for (const m of maritimePoints) {
        const [fromIso, toIso] = m.corridorHubIso;
        const a = getCapitalCoords(fromIso);
        const b = getCapitalCoords(toIso);
        const c =
          m.severity === "rough"
            ? ["rgba(248, 113, 113, 0.85)", "rgba(251, 191, 36, 0.2)"]
            : m.severity === "moderate"
              ? ["rgba(251, 191, 36, 0.78)", "rgba(56, 189, 248, 0.16)"]
              : ["rgba(34, 211, 238, 0.72)", "rgba(56, 189, 248, 0.12)"];
        out.push({
          startLat: a.lat,
          startLng: a.lon,
          endLat: m.lat,
          endLng: m.lng,
          color: c as [string, string],
        });
        out.push({
          startLat: m.lat,
          startLng: m.lng,
          endLat: b.lat,
          endLng: b.lon,
          color: c as [string, string],
        });
      }
    }
    return out;
  }, [constellationEnabled, tradeArcsEnabled, maritimeArcsEnabled, maritimePoints, centroidByIso, year]);

  const issLive = useMemo(() => {
    const pt = livePoints.find((p) => p.id === "iss");
    return pt ? { lat: pt.lat, lng: pt.lng, label: pt.label } : null;
  }, [livePoints]);

  const customObjects = useMemo(() => {
    const capital =
      selectedIsoA3 == null || selectedCity != null
        ? null
        : (() => {
            const cap = getCapitalCoords(selectedIsoA3);
            const cent = centroidByIso[selectedIsoA3];
            return cap.match === "exact" || !cent
              ? { lat: cap.lat, lng: cap.lon, label: cap.capital }
              : { lat: cent.lat, lng: cent.lng, label: cap.capital };
          })();
    return buildCustomObjectsData({
      iss: issLive,
      capital,
      showIss: showIssMesh && !reducedMotion,
    });
  }, [issLive, selectedIsoA3, selectedCity, showIssMesh, reducedMotion, centroidByIso]);

  const filteredPoints = useMemo(() => {
    if (!showIssMesh || reducedMotion) return livePoints;
    return livePoints.filter((p) => p.id !== "iss");
  }, [livePoints, showIssMesh, reducedMotion]);

  useEffect(() => {
    if (!ringFlashAt || reducedMotion) return;
    setRingFlashBoost(true);
    const id = window.setTimeout(() => setRingFlashBoost(false), 900);
    return () => window.clearTimeout(id);
  }, [ringFlashAt, reducedMotion]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!heartbeatEnabled || reducedMotion || isSoftwareGl) return;
    const periodMs = (60_000 / heartbeatBpm(year)) * 2;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      setPulsePhase(((now - t0) / periodMs) * Math.PI * 2);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [heartbeatEnabled, reducedMotion, isSoftwareGl, year]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || features.length === 0) return;
    globe.pointOfView({ lat: 24, lng: 112, altitude: 2.05 }, 0);
  }, [features.length]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    const controls = globe.controls();
    if (isSoftwareGl) {
      controls.enableDamping = false;
      controls.autoRotate = false;
      return;
    }
    controls.autoRotate =
      !selectedIsoA3 && !selectedCity && !constellationEnabled && !hovered;
    controls.autoRotateSpeed = constellationEnabled ? 0.15 : 0.3;
  }, [selectedIsoA3, selectedCity, constellationEnabled, globeReady, hovered, isSoftwareGl]);

  useEffect(() => {
    if (!globeReady || !globeRef.current) return;
    cloudsRef.current?.dispose();
    cloudsRef.current = mountCloudLayer(globeRef.current, {
      reducedMotion,
      softwareGl: isSoftwareGl,
    });
    return () => {
      cloudsRef.current?.dispose();
      cloudsRef.current = null;
    };
  }, [globeReady, reducedMotion, isSoftwareGl]);

  // Mount Geodesic Hex Grid & 3,113 City Spires InstancedMeshes once loaded
  useEffect(() => {
    if (!globeReady || !globeRef.current || civHexes.length === 0) return;
    hexLayerRef.current?.dispose();
    const handle = mountCivHexLayer(
      globeRef.current,
      civHexes,
      civCities,
      activeLensRef.current,
    );
    hexLayerRef.current = handle;
    handle.setVisible(hexVisible, citiesVisible);
    const stats = handle.updateLens(activeLensRef.current, civHexes);
    onLensStatsRef.current?.(stats);
    return () => {
      handle.dispose();
      hexLayerRef.current = null;
    };
    // Mount only when globeReady or dataset sizes initialize
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [globeReady, civHexes.length, civCities.length]);

  // Update Hex colors & extrusion heights on Lens change or live Hazards update
  useEffect(() => {
    const handle = hexLayerRef.current;
    if (!handle || civHexes.length === 0) return;
    const stats = handle.updateLens(activeLens, civHexes);
    onLensStatsRef.current?.(stats);
  }, [activeLens, civHexes]);

  useEffect(() => {
    hexLayerRef.current?.setVisible(hexVisible, citiesVisible);
  }, [hexVisible, citiesVisible]);

  useEffect(() => {
    if (!hexLayerRef.current) return;
    if (selectedCity?.hexId != null) {
      hexLayerRef.current.setSelectedHex(hexById.get(selectedCity.hexId) ?? null);
    } else {
      hexLayerRef.current.setSelectedHex(null);
    }
  }, [selectedCity, hexById]);

  useEffect(() => {
    const ctrl = createDayNightMaterial();
    dayNightRef.current = ctrl;
    let cancelled = false;
    let timer = 0;
    ctrl.ready.then((ok) => {
      if (cancelled || !ok) return;
      setDayNightMat(ctrl.material);
      ctrl.tickSun();
      if (!reducedMotion && !isSoftwareGl) {
        timer = window.setInterval(() => ctrl.tickSun(), 15_000);
      }
    });
    return () => {
      cancelled = true;
      if (timer) window.clearInterval(timer);
      setDayNightMat(null);
      dayNightRef.current = null;
      ctrl.dispose();
    };
  }, [reducedMotion, isSoftwareGl]);

  useEffect(() => {
    setGlobeObjectsBloom(bloomEnabled && !reducedMotion);
    return () => setGlobeObjectsBloom(false);
  }, [bloomEnabled, reducedMotion]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !globeReady) return;
    const canvas = el.querySelector("canvas");
    if (!canvas) return;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    return () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
    };
  }, [globeReady]);

  // Fly to selected city smoothly
  useEffect(() => {
    if (!selectedCity || !globeRef.current) return;
    const globe = globeRef.current;
    const token = ++flyTokenRef.current;
    if (!isSoftwareGl) globe.controls().autoRotate = false;
    if (reducedMotion || isSoftwareGl) {
      globe.pointOfView({ lat: selectedCity.lat, lng: selectedCity.lng, altitude: 1.05 }, 450);
      return;
    }
    globe.pointOfView({ lat: selectedCity.lat, lng: selectedCity.lng, altitude: 1.7 }, 320);
    const settle = window.setTimeout(() => {
      if (flyTokenRef.current !== token) return;
      globe.pointOfView({ lat: selectedCity.lat, lng: selectedCity.lng, altitude: 0.95 }, 850);
    }, 340);
    return () => window.clearTimeout(settle);
  }, [selectedCity, reducedMotion, isSoftwareGl]);

  // Fly to selected country when no city is selected
  useEffect(() => {
    if (!selectedIsoA3 || selectedCity || !globeRef.current) return;
    const match = featuresRef.current.find(
      (f) => resolveIsoA3(f.properties || {}) === selectedIsoA3,
    );
    if (!match) return;
    const cap = getCapitalCoords(selectedIsoA3);
    const [centLng, centLat] = roughCentroid(match);
    const lat = cap.match === "exact" ? cap.lat : centLat;
    const lng = cap.match === "exact" ? cap.lon : centLng;
    const globe = globeRef.current;
    const token = ++flyTokenRef.current;
    if (!isSoftwareGl) globe.controls().autoRotate = false;
    if (reducedMotion || isSoftwareGl) {
      globe.pointOfView({ lat, lng, altitude: 1.55 }, 500);
      return;
    }
    globe.pointOfView({ lat, lng, altitude: 2.15 }, 350);
    const settle = window.setTimeout(() => {
      if (flyTokenRef.current !== token) return;
      globe.pointOfView({ lat, lng, altitude: 1.48 }, 900);
    }, 380);
    return () => window.clearTimeout(settle);
  }, [selectedIsoA3, selectedCity, reducedMotion, isSoftwareGl]);

  function raycastCiv(clientX: number, clientY: number): { city: CivCity | null; hex: CivHexTile | null } {
    const globe = globeRef.current;
    const layer = hexLayerRef.current;
    const el = containerRef.current;
    if (!globe || !layer || !el) return { city: null, hex: null };
    const rect = el.getBoundingClientRect();
    mouseNdcRef.current.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouseNdcRef.current.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycasterRef.current.setFromCamera(mouseNdcRef.current, globe.camera());

    if (citiesVisible && layer.cityMesh.visible) {
      const cityHits = raycasterRef.current.intersectObject(layer.cityMesh, false);
      if (cityHits.length > 0 && cityHits[0].instanceId != null) {
        const city = civCitiesRef.current[cityHits[0].instanceId] ?? null;
        if (city) {
          const hex = city.hexId != null ? hexById.get(city.hexId) ?? null : null;
          return { city, hex };
        }
      }
    }
    if (hexVisible && layer.hexMesh.visible) {
      const hexHits = raycasterRef.current.intersectObject(layer.hexMesh, false);
      if (hexHits.length > 0 && hexHits[0].instanceId != null) {
        const hex = civHexesRef.current[hexHits[0].instanceId] ?? null;
        if (hex) {
          const city = hex.cityId ? cityById.get(hex.cityId) ?? null : null;
          return { city, hex };
        }
      }
    }
    return { city: null, hex: null };
  }

  const polygonsData = useMemo(() => (deepRevision >= 0 ? [...features] : features), [features, deepRevision]);
  const showDayNight = dayNightEnabled && dayNightMat != null;

  return (
    <div
      ref={containerRef}
      data-testid="globe-canvas-shell"
      className="absolute inset-0 bg-[#030712]"
      onPointerDown={(e) => {
        pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={(e) => {
        const start = pointerDownPosRef.current;
        pointerDownPosRef.current = null;
        if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
        const { city, hex } = raycastCiv(e.clientX, e.clientY);
        if (city && onSelectCityRef.current) {
          onSelectCityRef.current(city);
        } else if (hex && hex.iso3 && hex.iso3 !== "UNK") {
          onSelectCountryRef.current({
            isoA3: hex.iso3,
            name: hex.admin1 ? `${hex.admin1} (${hex.iso3})` : hex.iso3,
            lat: hex.lat,
            lng: hex.lng,
          });
        }
      }}
      onMouseMove={(e) => {
        setCursorPos({ x: e.clientX, y: e.clientY });
        if (!hexVisible && !citiesVisible) return;
        const now = performance.now();
        if (now - lastHoverRaycastRef.current < 55) return;
        lastHoverRaycastRef.current = now;

        const { city, hex } = raycastCiv(e.clientX, e.clientY);
        if (city || hex) {
          document.body.style.cursor = "pointer";
          const lensDef = CIV_LENS_MAP[activeLensRef.current];
          const rawVal = hex ? getHexLensRawValue(hex, lensDef.id) : null;
          const formatted = hex
            ? formatLensValue(rawVal, lensDef, tCiv("noDataLabel"))
            : null;
          if (city) {
            setHovered({
              title: getLocalizedCityName(city, locale),
              subtitle: `${city.iso3}${city.admin1 ? ` · ${city.admin1}` : ""} · ${tCiv(`district_${city.primaryDistrict}`)}`,
              valueLabel:
                formatted ??
                (city.gdpBn != null ? `$${city.gdpBn.toFixed(1)}B` : tCiv("noDataLabel")),
            });
          } else if (hex) {
            setHovered({
              title: hex.cityName || hex.admin1 || hex.iso3,
              subtitle: `${hex.iso3} · ${tCiv(`terrain_${hex.terrain}`)} · ${hex.elevM}m`,
              valueLabel: formatted,
            });
          }
        }
      }}
    >
      {contextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/90 text-sm text-sky-200">
          WebGL context paused — restoring 3D globe…
        </div>
      )}
      {size.w > 0 && size.h > 0 && (
        <Globe
          ref={globeRef}
          width={size.w}
          height={size.h}
          backgroundColor="rgba(3,7,18,0)"
          globeImageUrl={showDayNight ? undefined : "/globe/earth-dark.jpg"}
          bumpImageUrl={showDayNight ? undefined : "/globe/earth-topology.png"}
          globeMaterial={showDayNight ? dayNightMat : undefined}
          atmosphereColor={
            constellationEnabled
              ? "#a5b4fc"
              : ringFlashBoost
                ? "#fcd34d"
                : cinemaGlow || bloomEnabled
                  ? "#5eead4"
                  : "#7dd3fc"
          }
          atmosphereAltitude={
            constellationEnabled
              ? 0.22
              : ringFlashBoost
                ? 0.34
                : cinemaGlow
                  ? 0.26
                  : bloomEnabled
                    ? 0.22
                    : 0.17
          }
          pointsData={filteredPoints}
          pointLat="lat"
          pointLng="lng"
          pointColor="color"
          pointLabel={(d: object) => {
            const pt = d as GlobeLivePoint;
            if (!pt.label) return "";
            return `<div style="background:rgba(3,7,18,0.92);border:1px solid rgba(56,189,248,0.35);padding:4px 8px;border-radius:6px;font-size:11px;color:#f1f5f9;white-space:nowrap;">${pt.label}</div>`;
          }}
          pointAltitude={(d: object) => {
            const k = (d as GlobeLivePoint).kind;
            if (k === "iss") return 0.032;
            if (k === "eonet") return 0.028;
            if (k === "maritime") return 0.026;
            if (k === "feargreed") return 0.024;
            return 0.022;
          }}
          pointRadius="radius"
          ringsData={liveRings}
          ringLat="lat"
          ringLng="lng"
          ringColor={(d: object) => (d as GlobeLiveRing).color}
          ringMaxRadius="maxRadius"
          ringPropagationSpeed={(d: object) => {
            const op = (d as GlobeLiveRing).opacity ?? 0.6;
            return 1.6 + op * 1.4;
          }}
          ringRepeatPeriod={(d: object) => {
            const op = (d as GlobeLiveRing).opacity ?? 0.6;
            return 1100 + Math.round((1 - op) * 600);
          }}
          polygonsData={polygonsData}
          polygonCapColor={(d) => {
            const iso = resolveIsoA3((d as CountryFeature).properties || {});
            if (constellationEnabled) return "rgba(8, 15, 32, 0.72)";
            if (hexVisible) {
              return iso === selectedIsoA3
                ? "rgba(56, 189, 248, 0.28)"
                : "rgba(15, 23, 42, 0.22)";
            }
            if (hoveredPolygonIso && iso === hoveredPolygonIso && iso !== selectedIsoA3) {
              return "rgba(56, 189, 248, 0.68)";
            }
            let base = colorForMetric(
              iso,
              metric,
              selectedIsoA3,
              compareIsos,
              year,
              pulseHighlightIso,
            );
            if (homeIsoA3 && iso === homeIsoA3 && iso !== selectedIsoA3) {
              base = "rgba(125, 211, 252, 0.58)";
            }
            const glow = presenceGlow[iso] ?? 0;
            if (glow > 0.02 && iso !== selectedIsoA3) {
              base = blendPresenceGlow(base, glow);
            }
            if (heartbeatEnabled) {
              const pf = pulseFactor(iso, pulsePhase, year, reducedMotion);
              const boost = heartbeatEmissiveBoost(iso, year);
              base = modulateRgba(base, pf, boost);
            }
            return base;
          }}
          polygonSideColor={() =>
            hexVisible || constellationEnabled
              ? "rgba(30, 41, 59, 0.12)"
              : "rgba(15, 23, 42, 0.28)"
          }
          polygonStrokeColor={(d) => {
            const iso = resolveIsoA3((d as CountryFeature).properties || {});
            if (homeIsoA3 && iso === homeIsoA3) {
              return "rgba(186, 230, 253, 0.85)";
            }
            if (hoveredPolygonIso && iso === hoveredPolygonIso) {
              return "rgba(125, 211, 252, 0.9)";
            }
            return hexVisible
              ? "rgba(148, 163, 184, 0.25)"
              : "rgba(226, 232, 240, 0.35)";
          }}
          polygonAltitude={(d) => {
            const iso = resolveIsoA3((d as CountryFeature).properties || {});
            if (hexVisible || constellationEnabled) return 0.002;
            let alt = 0.004;
            if (iso === selectedIsoA3) alt = 0.015;
            else if (hoveredPolygonIso && iso === hoveredPolygonIso) alt = 0.011;
            else if (pulseHighlightIso && iso === pulseHighlightIso) alt = 0.012;
            else if (homeIsoA3 && iso === homeIsoA3) alt = 0.011;
            else if (compareIsos.includes(iso)) alt = 0.01;
            const glow = presenceGlow[iso] ?? 0;
            if (glow > 0) alt += glow * 0.008;
            if (heartbeatEnabled) {
              const pf = pulseFactor(iso, pulsePhase, year, reducedMotion);
              alt *= 0.85 + pf * 0.35;
            }
            return alt;
          }}
          polygonsTransitionDuration={heartbeatEnabled ? 120 : 240}
          arcsData={arcsData}
          arcStartLat="startLat"
          arcStartLng="startLng"
          arcEndLat="endLat"
          arcEndLng="endLng"
          arcColor="color"
          arcAltitude={0.22}
          arcStroke={0.42}
          arcDashLength={0.48}
          arcDashGap={0.24}
          arcDashAnimateTime={arcsData.length > 0 && !reducedMotion && !isSoftwareGl ? 2600 : 0}
          arcsTransitionDuration={500}
          customLayerData={customObjects}
          customLayerLabel={(d: object) => {
            const o = d as CustomGlobeObjectData;
            return o.label ?? o.kind;
          }}
          customThreeObject={(d: object) =>
            createCustomThreeObject(d as CustomGlobeObjectData)
          }
          customThreeObjectUpdate={(obj: object, d: object) => {
            const globe = globeRef.current;
            if (!globe) return;
            const item = d as CustomGlobeObjectData;
            const mesh = obj as {
              position: Vector3;
              quaternion: { setFromUnitVectors: (a: Vector3, b: Vector3) => void };
              lookAt: (v: Vector3) => void;
            };
            const coords = globe.getCoords(item.lat, item.lng, item.alt);
            mesh.position.copy(coords as Vector3);
            if (item.kind === "capital-pillar") {
              const normal = mesh.position.clone().normalize();
              mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), normal);
            } else {
              mesh.lookAt(globe.camera().position);
            }
          }}
          onGlobeReady={() => {
            clampGlobePixelRatio(globeRef.current, isSoftwareGl ? 1.0 : 1.5);
            setGlobeReady(true);
          }}
          onZoom={(pov) => {
            dayNightRef.current?.setGlobeRotation(pov.lng, pov.lat);
          }}
          onPolygonClick={(polygon) => {
            if (hexVisible) return;
            const feature = polygon as CountryFeature;
            const props = feature.properties || {};
            const isoA3 = resolveIsoA3(props);
            const name = getLocalizedCountryName(props, locale);
            const [lng, lat] = roughCentroid(feature);
            onSelectCountry({ isoA3, name, lat, lng });
          }}
          onPolygonHover={(polygon) => {
            if (hexVisible) {
              setHoveredPolygonIso(
                polygon ? resolveIsoA3((polygon as CountryFeature).properties || {}) : null,
              );
              return;
            }
            if (typeof document !== "undefined") {
              document.body.style.cursor = polygon ? "pointer" : "default";
            }
            if (!polygon) {
              setHoveredPolygonIso(null);
              setHovered(null);
              return;
            }
            const props = (polygon as CountryFeature).properties || {};
            const isoA3 = resolveIsoA3(props);
            setHoveredPolygonIso(isoA3);
            const name = getLocalizedCountryName(props, locale);
            const rawVal = choroplethValueForMetric(isoA3, metric, year);
            const display =
              rawVal == null
                ? null
                : metric === "gdpUsd"
                  ? rawVal / 1e9
                  : rawVal;
            const valueLabel =
              display != null ? formatMetricValue(metric, display, locale) : null;
            setHovered({ title: name, subtitle: isoA3, valueLabel });
          }}
        />
      )}
      {hovered && cursorPos.x > 0 && (
        <div
          className="pointer-events-none fixed z-[75] rounded-lg border border-sky-400/30 bg-slate-950/92 px-3 py-2 text-xs shadow-xl"
          style={{
            left: Math.min(cursorPos.x + 16, (typeof window !== "undefined" ? window.innerWidth : 1440) - 240),
            top: Math.max(cursorPos.y - 18, 68),
          }}
        >
          <div className="font-semibold text-white">{hovered.title}</div>
          <div className="text-[11px] text-slate-400">{hovered.subtitle}</div>
          {hovered.valueLabel && (
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-amber-300">
              {hovered.valueLabel}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function modulateRgba(color: string, pulse: number, emissive: number): string {
  const m = color.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/,
  );
  if (!m) return color;
  let r = Number(m[1]);
  let g = Number(m[2]);
  let b = Number(m[3]);
  const a = m[4] != null ? Number(m[4]) : 1;
  const lift = 1 + emissive * 0.35;
  r = Math.min(255, Math.round(r * lift));
  g = Math.min(255, Math.round(g * lift));
  b = Math.min(255, Math.round(b * lift));
  const alpha = Math.min(0.92, a * (0.72 + pulse * 0.4));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function useElementSize(ref: RefObject<HTMLDivElement | null>) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setSize({ w: el.clientWidth, h: el.clientHeight });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

function useCountryFeatures(
  onCountriesLoaded: (countries: CountrySummary[]) => void,
) {
  const [features, setFeatures] = useState<CountryFeature[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetch("/data/ne_110m_admin_0_countries.geojson")
      .then((r) => r.json() as Promise<FeatureCollection<Geometry, CountryFeatureProperties>>)
      .then((fc) => {
        if (cancelled) return;
        const feats = (fc.features || []) as CountryFeature[];
        setFeatures(feats);
        const summaries = feats.map((f) => featureToSummary(f.properties || {}));
        const seen = new Set<string>();
        const unique = summaries.filter((s) => {
          if (seen.has(s.isoA3)) return false;
          seen.add(s.isoA3);
          return true;
        });
        onCountriesLoaded(unique);
      })
      .catch((err) => {
        console.error("Failed to load country polygons", err);
      });
    return () => {
      cancelled = true;
    };
  }, [onCountriesLoaded]);
  return features;
}

function roughCentroid(feature: CountryFeature): [number, number] {
  const geometry = feature.geometry;
  if (!geometry) return [0, 20];
  let coords: number[][] = [];
  if (geometry.type === "Polygon") {
    coords = geometry.coordinates[0] as number[][];
  } else if (geometry.type === "MultiPolygon") {
    coords = (geometry.coordinates[0]?.[0] || []) as number[][];
  }
  if (!coords.length) return [0, 20];
  let sx = 0;
  let sy = 0;
  for (const c of coords) {
    sx += c[0];
    sy += c[1];
  }
  return [sx / coords.length, sy / coords.length];
}
