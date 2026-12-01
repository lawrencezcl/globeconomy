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
import {
  featureToSummary,
  getLocalizedCountryName,
  resolveIsoA3,
  type CountryFeatureProperties,
  type CountrySummary,
} from "@/lib/countries";
import { colorForMetric, type ChoroplethMetric } from "@/lib/choropleth";
import { buildConstellationArcs } from "@/lib/constellation";
import {
  heartbeatBpm,
  heartbeatEmissiveBoost,
  pulseFactor,
} from "@/lib/surprise-heartbeat";
import type { GlobeLivePoint, GlobeLiveRing } from "@/lib/cinema/types";
import { mountCloudLayer, type CloudLayerHandle } from "@/lib/globe/cloud-layer";
import { clampGlobePixelRatio } from "@/lib/globe/three-bridge";

type CountryFeature = Feature<Geometry, CountryFeatureProperties>;

type GlobeViewProps = {
  locale: string;
  selectedIsoA3: string | null;
  /** Latest simulated pulse country — brief map highlight (demo SSE). */
  pulseHighlightIso?: string | null;
  compareIsos: string[];
  metric: ChoroplethMetric;
  year?: number;
  heartbeatEnabled?: boolean;
  constellationEnabled?: boolean;
  livePoints?: GlobeLivePoint[];
  liveRings?: GlobeLiveRing[];
  cinemaGlow?: boolean;
  /** Brief atmosphere boost when live impact flash fires. */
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
  livePoints = [],
  liveRings = [],
  cinemaGlow = false,
  ringFlashAt = 0,
  onCountriesLoaded,
  onSelectCountry,
}: GlobeViewProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef<CountryFeature[]>([]);
  const cloudsRef = useRef<CloudLayerHandle | null>(null);
  const size = useElementSize(containerRef);
  const features = useCountryFeatures(onCountriesLoaded);
  const [pulsePhase, setPulsePhase] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [ringFlashBoost, setRingFlashBoost] = useState(false);
  const [globeReady, setGlobeReady] = useState(false);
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

  const constellationArcs = useMemo(() => {
    if (!constellationEnabled) return [];
    return buildConstellationArcs(centroidByIso, year);
  }, [constellationEnabled, centroidByIso, year]);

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
    const bpm = heartbeatBpm(year);
    const periodMs = (60_000 / bpm) * 2;
    let start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      const phase = (elapsed / periodMs) * Math.PI * 2;
      setPulsePhase(phase);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [heartbeatEnabled, reducedMotion, year]);

  const polygonsData = useMemo(
    () => features,
    [features],
  );

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || features.length === 0) return;
    globe.controls().autoRotate = !constellationEnabled;
    globe.controls().autoRotateSpeed = constellationEnabled ? 0.15 : 0.35;
    globe.pointOfView({ lat: 20, lng: 105, altitude: 2.2 }, 0);
  }, [features.length, constellationEnabled]);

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
    if (!selectedIsoA3 || !globeRef.current) return;
    const match = featuresRef.current.find(
      (f) => resolveIsoA3(f.properties || {}) === selectedIsoA3,
    );
    if (!match) return;
    const [lng, lat] = roughCentroid(match);
    const globe = globeRef.current;
    const token = ++flyTokenRef.current;

    if (reducedMotion) {
      globe.pointOfView({ lat, lng, altitude: 1.6 }, 1000);
      return;
    }

    globe.pointOfView({ lat, lng, altitude: 2.35 }, 350);
    const settle = window.setTimeout(() => {
      if (flyTokenRef.current !== token) return;
      globe.pointOfView({ lat, lng, altitude: 1.6 }, 900);
    }, 380);
    return () => window.clearTimeout(settle);
  }, [selectedIsoA3, reducedMotion]);

  return (
    <div ref={containerRef} className="absolute inset-0 bg-[#030712]">
      {size.w > 0 && size.h > 0 && (
        <Globe
          ref={globeRef}
          width={size.w}
          height={size.h}
          backgroundColor="rgba(3,7,18,0)"
          globeImageUrl="/globe/earth-dark.jpg"
          bumpImageUrl="/globe/earth-topology.png"
          atmosphereColor={
            constellationEnabled
              ? "#a5b4fc"
              : ringFlashBoost
                ? "#fcd34d"
                : cinemaGlow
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
                  : 0.18
          }
          pointsData={livePoints}
          pointLat="lat"
          pointLng="lng"
          pointColor="color"
          pointAltitude={(d: object) => {
            const k = (d as GlobeLivePoint).kind;
            if (k === "iss") return 0.028;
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
              : "rgba(15, 23, 42, 0.25)"
          }
          polygonStrokeColor={() =>
            constellationEnabled
              ? "rgba(148, 163, 184, 0.2)"
              : "rgba(226, 232, 240, 0.35)"
          }
          polygonAltitude={(d) => {
            const iso = resolveIsoA3(
              (d as CountryFeature).properties || {},
            );
            if (constellationEnabled) return 0.002;
            let alt = 0.004;
            if (iso === selectedIsoA3) alt = 0.014;
            else if (pulseHighlightIso && iso === pulseHighlightIso) alt = 0.012;
            else if (compareIsos.includes(iso)) alt = 0.01;
            if (heartbeatEnabled) {
              const pf = pulseFactor(iso, pulsePhase, year, reducedMotion);
              alt *= 0.85 + pf * 0.35;
            }
            return alt;
          }}
          polygonsTransitionDuration={heartbeatEnabled ? 120 : 280}
          arcsData={constellationArcs}
          arcStartLat="startLat"
          arcStartLng="startLng"
          arcEndLat="endLat"
          arcEndLng="endLng"
          arcColor="color"
          arcAltitude={0.22}
          arcStroke={0.35}
          arcDashLength={0.45}
          arcDashGap={0.25}
          arcDashAnimateTime={constellationEnabled ? 2800 : 0}
          arcsTransitionDuration={600}
          onGlobeReady={() => {
            clampGlobePixelRatio(globeRef.current, 1.5);
            setGlobeReady(true);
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
          }}
        />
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
      .then((r) => r.json())
      .then((fc: FeatureCollection<Geometry, CountryFeatureProperties>) => {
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