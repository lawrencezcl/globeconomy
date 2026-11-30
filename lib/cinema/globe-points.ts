import type {
  GlobeLivePoint,
  GlobeLiveRing,
  IssPosition,
  QuakePoint,
  WeatherCapitalPoint,
} from "@/lib/cinema/types";

function withAlpha(rgba: string, alpha: number): string {
  const m = rgba.match(
    /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*[\d.]+)?\s*\)/,
  );
  if (!m) return rgba;
  return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${alpha})`;
}

function tempToColor(tempC: number): string {
  if (tempC < 0) return "rgba(147, 197, 253, 0.95)";
  if (tempC < 10) return "rgba(56, 189, 248, 0.9)";
  if (tempC < 22) return "rgba(52, 211, 153, 0.88)";
  if (tempC < 30) return "rgba(251, 191, 36, 0.9)";
  return "rgba(248, 113, 113, 0.92)";
}

function quakeRingOpacity(timeMs: number, now = Date.now()): number {
  const ageHours = (now - timeMs) / 3_600_000;
  const decay = Math.max(0.18, 1 - ageHours / 48);
  return Math.min(0.85, 0.35 + decay * 0.5);
}

export function buildGlobeLiveLayers(opts: {
  quakes: QuakePoint[];
  iss: IssPosition | null;
  issTrail?: IssPosition[];
  weather: WeatherCapitalPoint[];
  showQuakes: boolean;
  showWeather: boolean;
  showIss: boolean;
}): { points: GlobeLivePoint[]; rings: GlobeLiveRing[] } {
  const points: GlobeLivePoint[] = [];
  const rings: GlobeLiveRing[] = [];
  const now = Date.now();

  if (opts.showQuakes) {
    for (const q of opts.quakes) {
      const mag = Math.max(0.5, q.magnitude);
      const pointAlpha = 0.5 + Math.min(mag / 12, 0.45);
      points.push({
        id: q.id,
        lat: q.lat,
        lng: q.lng,
        kind: "quake",
        magnitude: mag,
        color: `rgba(251, 146, 60, ${pointAlpha})`,
        radius: 0.18 + mag * 0.12,
      });
      if (mag >= 4) {
        const ringOpacity = quakeRingOpacity(q.time, now);
        rings.push({
          id: `ring-${q.id}`,
          lat: q.lat,
          lng: q.lng,
          color: `rgba(251, 191, 36, ${ringOpacity})`,
          maxRadius: 2 + mag * 0.35,
          opacity: ringOpacity,
        });
      }
    }
  }

  if (opts.showIss) {
    const trail = opts.issTrail ?? [];
    const n = trail.length;
    for (let i = 0; i < n; i++) {
      const p = trail[i];
      if (
        opts.iss &&
        p.lat === opts.iss.lat &&
        p.lng === opts.iss.lng &&
        p.timestamp === opts.iss.timestamp
      ) {
        continue;
      }
      const t = (i + 1) / (n + 1);
      points.push({
        id: `iss-trail-${i}-${p.timestamp}`,
        lat: p.lat,
        lng: p.lng,
        kind: "iss",
        color: `rgba(125, 211, 252, ${0.15 + t * 0.4})`,
        radius: 0.22 + t * 0.2,
      });
    }
    if (opts.iss) {
      points.push({
        id: "iss-glow",
        lat: opts.iss.lat,
        lng: opts.iss.lng,
        kind: "iss",
        color: "rgba(56, 189, 248, 0.35)",
        radius: 1.05,
      });
      points.push({
        id: "iss",
        lat: opts.iss.lat,
        lng: opts.iss.lng,
        kind: "iss",
        color: "rgba(224, 242, 254, 0.98)",
        radius: 0.62,
      });
    }
  }

  if (opts.showWeather) {
    for (const w of opts.weather) {
      points.push({
        id: `wx-halo-${w.iso3}`,
        lat: w.lat,
        lng: w.lng,
        kind: "weather",
        tempC: w.tempC,
        color: withAlpha(tempToColor(w.tempC), 0.22),
        radius: 0.55,
      });
      points.push({
        id: `wx-${w.iso3}`,
        lat: w.lat,
        lng: w.lng,
        kind: "weather",
        tempC: w.tempC,
        color: tempToColor(w.tempC),
        radius: 0.24,
      });
    }
  }

  return { points, rings };
}