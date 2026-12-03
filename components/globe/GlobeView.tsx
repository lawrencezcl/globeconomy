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
import { Vector3, type ShaderMaterial } from "three";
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

type CountryFeature = Feature<Geometry, CountryFeatureProperties>;

type HoveredCountry = {
  isoA3: string;
  name: string;
  valueLabel: string | null;
};

type GlobeViewProps = {
  locale: string;
  selectedIsoA3: string | null;
  pulseHighlightIso?: string | null;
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
  onCountriesLoaded: (countries: CountrySummary[]) => void;
  onSelectCountry: (payload: {
    isoA3: string;
    name: string;
    lat?: number;
    lng?: number;
  }) => void;
};

export function GlobeView({
  locale,
  selectedIsoA3,
  pulseHighlightIso = null,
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
  onCountriesLoaded,
  onSelectCountry,
}: GlobeViewProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef<CountryFeature[]>([]);
  const cloudsRef = useRef<CloudLayerHandle | null>(null);
  const dayNightRef = useRef<DayNightController | null>(null);

  const size = useElementSize(containerRef);
  const features = useCountryFeatures(onCountriesLoaded);
  const [pulsePhase, setPulsePhase] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [ringFlashBoost, setRingFlashBoost] = useState(false);
  const [globeReady, setGlobeReady] = useState(false);
  const [dayNightMat, setDayNightMat] = useState<ShaderMaterial | null>(null);
  const [hovered, setHovered] = useState<HoveredCountry | null>(null);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [contextLost, setContextLost] = useState(false);
  const flyTokenRef = useRef(0);
  featuresRef.current = features;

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
      selectedIsoA3 == null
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
  }, [issLive, selectedIsoA3, showIssMesh, reducedMotion, centroidByIso]);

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
    if (!heartbeatEnabled || reducedMotion) return;
    const periodMs = (60_000 / heartbeatBpm(year)) * 2;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      setPulsePhase(((now - t0) / periodMs) * Math.PI * 2);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [heartbeatEnabled, reducedMotion, year]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || features.length === 0) return;
    globe.pointOfView({ lat: 20, lng: 105, altitude: 2.15 }, 0);
  }, [features.length]);

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe) return;
    const controls = globe.controls();
    controls.autoRotate = !selectedIsoA3 && !constellationEnabled && !hovered;
    controls.autoRotateSpeed = constellationEnabled ? 0.15 : 0.32;
  }, [selectedIsoA3, constellationEnabled, globeReady, hovered]);

  useEffect(() => {
    if (!globeReady || !globeRef.current) return;
    cloudsRef.current?.dispose();
    cloudsRef.current = mountCloudLayer(globeRef.current, { reducedMotion });
    return () => {
      cloudsRef.current?.dispose();
      cloudsRef.current = null;
    };
  }, [globeReady, reducedMotion]);

  useEffect(() => {
    const ctrl = createDayNightMaterial();
    dayNightRef.current = ctrl;
    let cancelled = false;
    let timer = 0;
    ctrl.ready.then((ok) => {
      if (cancelled || !ok) return;
      setDayNightMat(ctrl.material);
      ctrl.tickSun();
      if (!reducedMotion) {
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
  }, [reducedMotion]);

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

  useEffect(() => {
    if (!selectedIsoA3 || !globeRef.current) return;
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
    globe.controls().autoRotate = false;
    if (reducedMotion) {
      globe.pointOfView({ lat, lng, altitude: 1.55 }, 1000);
      return;
    }
    globe.pointOfView({ lat, lng, altitude: 2.15 }, 350);
    const settle = window.setTimeout(() => {
      if (flyTokenRef.current !== token) return;
      globe.pointOfView({ lat, lng, altitude: 1.48 }, 900);
    }, 380);
    return () => window.clearTimeout(settle);
  }, [selectedIsoA3, reducedMotion]);

  const polygonsData = useMemo(() => features, [features]);
  const showDayNight = dayNightEnabled && dayNightMat != null;

  return (
    <div
      ref={containerRef}
      data-testid="globe-canvas-shell"
      className="absolute inset-0 bg-[#030712]"
      onMouseMove={(e) => {
        if (hovered) {
          setCursorPos({ x: e.clientX, y: e.clientY });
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
            return `<div style="background:rgba(3,7,18,0.88);border:1px solid rgba(56,189,248,0.35);padding:4px 8px;border-radius:6px;font-size:11px;color:#f1f5f9;backdrop-filter:blur(8px);white-space:nowrap;">${pt.label}</div>`;
          }}
          pointAltitude={(d: object) => {
            const k = (d as GlobeLivePoint).kind;
            if (k === "iss") return 0.028;
            if (k === "eonet") return 0.026;
            if (k === "maritime") return 0.024;
            if (k === "feargreed") return 0.024;
            if (k === "commodity") return 0.02;
            if (k === "capital") return 0.016;
            if (k === "imfgrowth" || k === "imfca" || k === "imfcpi") return 0.019;
            if (k === "air") return 0.017;
            if (k === "weather") return 0.018;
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
            const iso = resolveIsoA3(
              (d as CountryFeature).properties || {},
            );
            if (constellationEnabled) {
              return "rgba(8, 15, 32, 0.72)";
            }
            if (hovered && iso === hovered.isoA3 && iso !== selectedIsoA3) {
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
            if (heartbeatEnabled) {
              const pf = pulseFactor(iso, pulsePhase, year, reducedMotion);
              const boost = heartbeatEmissiveBoost(iso, year);
              base = modulateRgba(base, pf, boost);
            }
            return base;
          }}
          polygonSideColor={() =>
            constellationEnabled
              ? "rgba(30, 41, 59, 0.15)"
              : "rgba(15, 23, 42, 0.28)"
          }
          polygonStrokeColor={(d) => {
            const iso = resolveIsoA3(
              (d as CountryFeature).properties || {},
            );
            if (hovered && iso === hovered.isoA3) {
              return "rgba(125, 211, 252, 0.9)";
            }
            return constellationEnabled
              ? "rgba(148, 163, 184, 0.2)"
              : "rgba(226, 232, 240, 0.35)";
          }}
          polygonAltitude={(d) => {
            const iso = resolveIsoA3(
              (d as CountryFeature).properties || {},
            );
            if (constellationEnabled) return 0.002;
            let alt = 0.004;
            if (iso === selectedIsoA3) alt = 0.015;
            else if (hovered && iso === hovered.isoA3) alt = 0.011;
            else if (pulseHighlightIso && iso === pulseHighlightIso) alt = 0.012;
            else if (compareIsos.includes(iso)) alt = 0.01;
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
          arcDashAnimateTime={arcsData.length > 0 && !reducedMotion ? 2600 : 0}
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
            clampGlobePixelRatio(globeRef.current, 1.5);
            setGlobeReady(true);
          }}
          onZoom={(pov) => {
            dayNightRef.current?.setGlobeRotation(pov.lng, pov.lat);
          }}
          onPolygonClick={(polygon) => {
            const feature = polygon as CountryFeature;
            const props = feature.properties || {};
            const isoA3 = resolveIsoA3(props);
            const name = getLocalizedCountryName(props, locale);
            const [lng, lat] = roughCentroid(feature);
            onSelectCountry({ isoA3, name, lat, lng });
          }}
          onPolygonHover={(polygon) => {
            if (typeof document !== "undefined") {
              document.body.style.cursor = polygon ? "pointer" : "default";
            }
            if (!polygon) {
              setHovered(null);
              return;
            }
            const props = (polygon as CountryFeature).properties || {};
            const isoA3 = resolveIsoA3(props);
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
            setHovered({ isoA3, name, valueLabel });
          }}
        />
      )}
      {hovered && cursorPos.x > 0 && (
        <div
          className="pointer-events-none fixed z-[75] rounded-lg border border-sky-400/30 bg-slate-950/90 px-3 py-2 text-xs shadow-xl backdrop-blur-md"
          style={{
            left: Math.min(cursorPos.x + 16, (typeof window !== "undefined" ? window.innerWidth : 1440) - 210),
            top: Math.max(cursorPos.y - 18, 68),
          }}
        >
          <div className="flex items-center gap-2">
            <span className="font-semibold text-white">{hovered.name}</span>
            <span className="font-mono text-[10px] text-sky-300/80">{hovered.isoA3}</span>
          </div>
          {hovered.valueLabel && (
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-emerald-300">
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
        const summaries = feats.map((f) =>
          featureToSummary(f.properties || {}),
        );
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
