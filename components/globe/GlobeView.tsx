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

type CountryFeature = Feature<Geometry, CountryFeatureProperties>;

type GlobeViewProps = {
  locale: string;
  selectedIsoA3: string | null;
  /** Latest simulated pulse country — brief map highlight (demo SSE). */
  pulseHighlightIso?: string | null;
  compareIsos: string[];
  metric: ChoroplethMetric;
  year?: number;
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
  onCountriesLoaded,
  onSelectCountry,
}: GlobeViewProps) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  const featuresRef = useRef<CountryFeature[]>([]);
  const size = useElementSize(containerRef);
  const features = useCountryFeatures(onCountriesLoaded);

  featuresRef.current = features;

  // New object refs force polygon recolor when metric / selection / compare changes
  const polygonsData = useMemo(
    () =>
      features.map((f) => ({
        ...f,
        __paint: `${metric}:${year ?? ""}:${selectedIsoA3}:${pulseHighlightIso}:${compareIsos.join(",")}`,
      })),
    [features, metric, year, selectedIsoA3, pulseHighlightIso, compareIsos],
  );

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || features.length === 0) return;
    globe.controls().autoRotate = true;
    globe.controls().autoRotateSpeed = 0.35;
    globe.pointOfView({ lat: 20, lng: 105, altitude: 2.2 }, 0);
  }, [features.length]);

  useEffect(() => {
    if (!selectedIsoA3 || !globeRef.current) return;
    const match = featuresRef.current.find(
      (f) => resolveIsoA3(f.properties || {}) === selectedIsoA3,
    );
    if (!match) return;
    const [lng, lat] = roughCentroid(match);
    globeRef.current.pointOfView({ lat, lng, altitude: 1.6 }, 1000);
  }, [selectedIsoA3]);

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
          atmosphereColor="#7dd3fc"
          atmosphereAltitude={0.18}
          polygonsData={polygonsData}
          polygonCapColor={(d) => {
            const iso = resolveIsoA3(
              (d as CountryFeature).properties || {},
            );
            return colorForMetric(
              iso,
              metric,
              selectedIsoA3,
              compareIsos,
              year,
              pulseHighlightIso,
            );
          }}
          polygonSideColor={() => "rgba(15, 23, 42, 0.25)"}
          polygonStrokeColor={() => "rgba(226, 232, 240, 0.35)"}
          polygonAltitude={(d) => {
            const iso = resolveIsoA3(
              (d as CountryFeature).properties || {},
            );
            if (iso === selectedIsoA3) return 0.014;
            if (pulseHighlightIso && iso === pulseHighlightIso) return 0.012;
            if (compareIsos.includes(iso)) return 0.01;
            return 0.004;
          }}
          polygonsTransitionDuration={280}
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
