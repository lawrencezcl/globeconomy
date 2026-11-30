import type {
  GlobeLivePoint,
  GlobeLiveRing,
  IssPosition,
  QuakePoint,
  WeatherCapitalPoint,
} from "@/lib/cinema/types";

function tempToColor(tempC: number): string {
  if (tempC < 0) return "rgba(147, 197, 253, 0.95)";
  if (tempC < 10) return "rgba(56, 189, 248, 0.9)";
  if (tempC < 22) return "rgba(52, 211, 153, 0.88)";
  if (tempC < 30) return "rgba(251, 191, 36, 0.9)";
  return "rgba(248, 113, 113, 0.92)";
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

  if (opts.showQuakes) {
    for (const q of opts.quakes) {
      const mag = Math.max(0.5, q.magnitude);
      points.push({
        id: q.id,
        lat: q.lat,
        lng: q.lng,
        kind: "quake",
        magnitude: mag,
        color: `rgba(251, 146, 60, ${0.55 + Math.min(mag / 12, 0.45)})`,
        radius: 0.18 + mag * 0.12,
      });
      if (mag >= 4) {
        rings.push({
          id: `ring-${q.id}`,
          lat: q.lat,
          lng: q.lng,
          color: "rgba(251, 146, 60, 0.55)",
          maxRadius: 2 + mag * 0.35,
        });
      }
    }
  }

  if (opts.showIss) {
    const trail = opts.issTrail ?? [];
    const n = trail.length;
    for (let i = 0; i < n; i++) {
      const p = trail[i];
      if (opts.iss && p.lat === opts.iss.lat && p.lng === opts.iss.lng) continue;
      const t = (i + 1) / (n + 1);
      points.push({
        id: `iss-trail-${i}`,
        lat: p.lat,
        lng: p.lng,
        kind: "iss",
        color: `rgba(186, 230, 253, ${0.12 + t * 0.45})`,
        radius: 0.2 + t * 0.22,
      });
    }
    if (opts.iss) {
      points.push({
        id: "iss",
        lat: opts.iss.lat,
        lng: opts.iss.lng,
        kind: "iss",
        color: "rgba(255, 255, 255, 0.98)",
        radius: 0.55,
      });
    }
  }

  if (opts.showWeather) {
    for (const w of opts.weather) {
      points.push({
        id: `wx-${w.iso3}`,
        lat: w.lat,
        lng: w.lng,
        kind: "weather",
        tempC: w.tempC,
        color: tempToColor(w.tempC),
        radius: 0.22,
      });
    }
  }

  return { points, rings };
}