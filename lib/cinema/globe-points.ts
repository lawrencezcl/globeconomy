import { CAPITAL_COORDS } from "@/lib/capitals";
import type {
  AirQualityGlobePoint,
  CommodityPoint,
  EonetGlobePoint,
  FearGreedPoint,
  GlobeLivePoint,
  GlobeLiveRing,
  ImfCapitalGlobePoint,
  IssPosition,
  MaritimeGlobePoint,
  QuakePoint,
  WeatherCapitalPoint,
} from "./types";

function withAlpha(rgba: string, alpha: number): string {
  const m = rgba.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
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

function quakeRingOpacity(timeMs: number, nowMs = Date.now()): number {
  const ageHours = (nowMs - timeMs) / 3_600_000;
  const decay = Math.max(0.18, 1 - ageHours / 48);
  return Math.min(0.85, 0.35 + decay * 0.5);
}

function commodityColor(changePct: number | null): string {
  if (changePct == null || !Number.isFinite(changePct)) return "rgba(148, 163, 184, 0.9)";
  if (changePct > 0.35) return "rgba(52, 211, 153, 0.95)";
  if (changePct < -0.35) return "rgba(248, 113, 113, 0.95)";
  return "rgba(251, 191, 36, 0.92)";
}

function fearGreedColor(value: number): string {
  if (value <= 25) return "rgba(248, 113, 113, 0.95)";
  if (value <= 45) return "rgba(251, 146, 60, 0.95)";
  if (value <= 55) return "rgba(251, 191, 36, 0.92)";
  if (value <= 75) return "rgba(52, 211, 153, 0.95)";
  return "rgba(45, 212, 191, 0.95)";
}

function pm25Color(pm25: number): string {
  if (pm25 < 12) return "rgba(52, 211, 153, 0.95)";
  if (pm25 < 35) return "rgba(251, 191, 36, 0.95)";
  if (pm25 < 55) return "rgba(251, 146, 60, 0.95)";
  return "rgba(248, 113, 113, 0.95)";
}

function imfGrowthColor(val: number): string {
  const t = Math.min(1, Math.max(0, (val + 5) / 17));
  if (t < 0.5) {
    const u = t * 2;
    return `rgba(${Math.round(56 + u * 195)}, ${Math.round(189 + u * 2)}, ${Math.round(248 - u * 212)}, 0.92)`;
  }
  const u = (t - 0.5) * 2;
  return `rgba(${Math.round(251 - u * 199)}, ${Math.round(191 + u * 20)}, ${Math.round(36 + u * 117)}, 0.95)`;
}

function imfCaColor(val: number): string {
  if (val <= -6) return "rgba(248, 113, 113, 0.95)";
  if (val <= -2) return "rgba(251, 146, 60, 0.95)";
  if (val < 2) return "rgba(148, 163, 184, 0.9)";
  if (val < 6) return "rgba(52, 211, 153, 0.95)";
  return "rgba(45, 212, 191, 0.95)";
}

function imfCpiColor(val: number): string {
  if (val < 1) return "rgba(56, 189, 248, 0.92)";
  if (val < 3) return "rgba(52, 211, 153, 0.95)";
  if (val < 6) return "rgba(251, 191, 36, 0.95)";
  if (val < 10) return "rgba(251, 146, 60, 0.95)";
  return "rgba(248, 113, 113, 0.95)";
}

function eonetColor(category: string): string {
  switch (category) {
    case "severeStorms":
      return "rgba(56, 189, 248, 0.96)";
    case "volcanoes":
      return "rgba(244, 63, 94, 0.96)";
    case "wildfires":
      return "rgba(249, 115, 22, 0.96)";
    case "floods":
      return "rgba(45, 212, 191, 0.96)";
    default:
      return "rgba(167, 139, 250, 0.94)";
  }
}

function maritimeColor(severity: MaritimeGlobePoint["severity"]): string {
  if (severity === "rough") return "rgba(248, 113, 113, 0.96)";
  if (severity === "moderate") return "rgba(251, 191, 36, 0.96)";
  return "rgba(34, 211, 238, 0.95)";
}

export function buildGlobeLiveLayers(opts: {
  quakes: QuakePoint[];
  iss: IssPosition | null;
  issTrail?: IssPosition[];
  weather: WeatherCapitalPoint[];
  commodities?: CommodityPoint[];
  fearGreed?: FearGreedPoint | null;
  imfGrowth?: ImfCapitalGlobePoint[];
  imfCa?: ImfCapitalGlobePoint[];
  imfCpi?: ImfCapitalGlobePoint[];
  airQuality?: AirQualityGlobePoint[];
  eonet?: EonetGlobePoint[];
  maritime?: MaritimeGlobePoint[];
  spaceKp?: number | null;
  showQuakes: boolean;
  showWeather: boolean;
  showIss: boolean;
  showCommodities?: boolean;
  showFearGreed?: boolean;
  showCapitals?: boolean;
  showImfGrowth?: boolean;
  showImfCa?: boolean;
  showImfCpi?: boolean;
  showAir?: boolean;
  showEonet?: boolean;
  showMaritime?: boolean;
  showAurora?: boolean;
}): { points: GlobeLivePoint[]; rings: GlobeLiveRing[] } {
  const points: GlobeLivePoint[] = [];
  const rings: GlobeLiveRing[] = [];
  const now = Date.now();

  if (opts.showQuakes) {
    for (const q of opts.quakes) {
      const mag = Math.max(0.5, q.magnitude);
      const pointAlpha = 0.52 + Math.min(mag / 12, 0.44);
      points.push({
        id: q.id,
        lat: q.lat,
        lng: q.lng,
        kind: "quake",
        magnitude: mag,
        label: `M${mag.toFixed(1)} · ${q.place || "Seismic"}`,
        color: `rgba(251, 146, 60, ${pointAlpha})`,
        radius: 0.16 + mag * 0.11,
      });
      if (mag >= 4) {
        const ringOpacity = quakeRingOpacity(q.time, now);
        rings.push({
          id: `ring-${q.id}`,
          lat: q.lat,
          lng: q.lng,
          color: `rgba(251, 191, 36, ${ringOpacity})`,
          maxRadius: 1.8 + mag * 0.34,
          opacity: ringOpacity,
        });
      }
    }
  }

  if (opts.showEonet) {
    for (const ev of opts.eonet ?? []) {
      const c = eonetColor(ev.category);
      points.push({
        id: `eonet-halo-${ev.id}`,
        lat: ev.lat,
        lng: ev.lng,
        kind: "eonet",
        label: `${ev.categoryLabel}: ${ev.title}`,
        color: withAlpha(c, 0.25),
        radius: 0.65,
      });
      points.push({
        id: `eonet-${ev.id}`,
        lat: ev.lat,
        lng: ev.lng,
        kind: "eonet",
        label: `${ev.categoryLabel}: ${ev.title}`,
        color: c,
        radius: 0.3,
      });
      rings.push({
        id: `eonet-ring-${ev.id}`,
        lat: ev.lat,
        lng: ev.lng,
        color: withAlpha(c, 0.6),
        maxRadius: 2.2,
        opacity: 0.55,
      });
    }
  }

  if (opts.showMaritime) {
    for (const m of opts.maritime ?? []) {
      const c = maritimeColor(m.severity);
      const waveText = m.waveHeightM != null ? `${m.waveHeightM.toFixed(1)}m swell` : m.severity;
      const label = `${m.name} · ${waveText} (${m.tradeShareLabel})`;
      points.push({
        id: `mar-halo-${m.id}`,
        lat: m.lat,
        lng: m.lng,
        kind: "maritime",
        label,
        color: withAlpha(c, 0.28),
        radius: 0.68,
      });
      points.push({
        id: `mar-${m.id}`,
        lat: m.lat,
        lng: m.lng,
        kind: "maritime",
        label,
        color: c,
        radius: 0.32,
      });
      rings.push({
        id: `mar-ring-${m.id}`,
        lat: m.lat,
        lng: m.lng,
        color: withAlpha(c, 0.65),
        maxRadius: m.severity === "rough" ? 2.8 : 1.7,
        opacity: m.severity === "rough" ? 0.78 : 0.45,
      });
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
        label: "ISS Orbital Track",
        color: `rgba(125, 211, 252, ${0.15 + t * 0.4})`,
        radius: 0.2 + t * 0.18,
      });
    }
    if (opts.iss) {
      const label =
        opts.iss.peopleCount != null && opts.iss.peopleCount > 0
          ? `ISS · ${opts.iss.peopleCount} crew aboard`
          : "International Space Station";
      points.push({
        id: "iss-glow",
        lat: opts.iss.lat,
        lng: opts.iss.lng,
        kind: "iss",
        label,
        color: "rgba(56, 189, 248, 0.35)",
        radius: 1.0,
      });
      points.push({
        id: "iss",
        lat: opts.iss.lat,
        lng: opts.iss.lng,
        kind: "iss",
        label,
        color: "rgba(224, 242, 254, 0.98)",
        radius: 0.58,
      });
    }
  }

  if (opts.showAurora) {
    const kp = opts.spaceKp ?? 2;
    const aurOpacity = Math.min(0.85, 0.28 + kp * 0.08);
    const aurColor = kp >= 5 ? `rgba(192, 132, 252, ${aurOpacity})` : `rgba(52, 211, 153, ${aurOpacity})`;
    for (let lng = -150; lng <= 150; lng += 60) {
      rings.push({
        id: `aurora-n-${lng}`,
        lat: 67,
        lng,
        color: aurColor,
        maxRadius: 4.5 + kp * 0.4,
        opacity: aurOpacity,
      });
      rings.push({
        id: `aurora-s-${lng}`,
        lat: -67,
        lng: lng + 30,
        color: aurColor,
        maxRadius: 4.2 + kp * 0.4,
        opacity: aurOpacity,
      });
    }
  }

  if (opts.showWeather) {
    for (const w of opts.weather) {
      const c = tempToColor(w.tempC);
      points.push({
        id: `wx-halo-${w.iso3}`,
        lat: w.lat,
        lng: w.lng,
        kind: "weather",
        tempC: w.tempC,
        label: `${w.capital}: ${w.tempC.toFixed(1)}°C`,
        color: withAlpha(c, 0.22),
        radius: 0.52,
      });
      points.push({
        id: `wx-${w.iso3}`,
        lat: w.lat,
        lng: w.lng,
        kind: "weather",
        tempC: w.tempC,
        label: `${w.capital}: ${w.tempC.toFixed(1)}°C`,
        color: c,
        radius: 0.24,
      });
    }
  }

  if (opts.showCommodities) {
    for (const cmd of opts.commodities ?? []) {
      const c = commodityColor(cmd.changePct7d);
      const mag = cmd.changePct7d != null && Number.isFinite(cmd.changePct7d) ? Math.abs(cmd.changePct7d) : 0.4;
      const pctStr = cmd.changePct7d != null ? ` (${cmd.changePct7d >= 0 ? "+" : ""}${cmd.changePct7d.toFixed(2)}%)` : "";
      points.push({
        id: `cmdy-halo-${cmd.id}`,
        lat: cmd.lat,
        lng: cmd.lng,
        kind: "commodity",
        label: `${cmd.label}${pctStr}`,
        changePct: cmd.changePct7d,
        color: withAlpha(c, 0.22),
        radius: 0.65,
      });
      points.push({
        id: `cmdy-${cmd.id}`,
        lat: cmd.lat,
        lng: cmd.lng,
        kind: "commodity",
        label: `${cmd.label}${pctStr}`,
        changePct: cmd.changePct7d,
        color: c,
        radius: 0.3 + Math.min(mag, 3) * 0.08,
      });
      rings.push({
        id: `cmdy-ring-${cmd.id}`,
        lat: cmd.lat,
        lng: cmd.lng,
        color: withAlpha(c, 0.55),
        maxRadius: 1.6 + Math.min(mag, 4) * 0.35,
        opacity: 0.45 + Math.min(mag / 4, 0.35),
      });
    }
  }

  if (opts.showFearGreed && opts.fearGreed) {
    const c = fearGreedColor(opts.fearGreed.value);
    const label = `Crypto Fear & Greed: ${opts.fearGreed.value} (${opts.fearGreed.classification})`;
    points.push({
      id: "fg-ny",
      lat: 40.758,
      lng: -73.985,
      kind: "feargreed",
      label,
      color: c,
      radius: 0.42,
    });
    rings.push({
      id: "fg-ring-ny",
      lat: 40.758,
      lng: -73.985,
      color: withAlpha(c, 0.65),
      maxRadius: 2.8,
      opacity: 0.65,
    });
  }

  if (opts.showCapitals) {
    for (const c of CAPITAL_COORDS) {
      points.push({
        id: `cap-${c.iso3}`,
        lat: c.lat,
        lng: c.lon,
        kind: "capital",
        label: `${c.capital} (${c.iso3})`,
        color: "rgba(226, 232, 240, 0.85)",
        radius: 0.16,
      });
    }
  }

  if (opts.showImfGrowth) {
    for (const p of opts.imfGrowth ?? []) {
      const c = imfGrowthColor(p.value);
      const sign = p.value >= 0 ? "+" : "";
      const label = `${p.capital} · IMF GDP ${sign}${p.value.toFixed(1)}% (${p.year}${p.isForecast ? "*" : ""})`;
      points.push({
        id: `imfg-halo-${p.iso3}`,
        lat: p.lat,
        lng: p.lng,
        kind: "imfgrowth",
        label,
        color: withAlpha(c, 0.22),
        radius: 0.52,
      });
      points.push({
        id: `imfg-${p.iso3}`,
        lat: p.lat,
        lng: p.lng,
        kind: "imfgrowth",
        label,
        color: c,
        radius: 0.24,
      });
    }
  }

  if (opts.showImfCa) {
    for (const p of opts.imfCa ?? []) {
      const c = imfCaColor(p.value);
      const sign = p.value >= 0 ? "+" : "";
      const label = `${p.capital} · IMF CA ${sign}${p.value.toFixed(1)}% GDP (${p.year}${p.isForecast ? "*" : ""})`;
      const mag = Math.min(Math.abs(p.value), 12);
      points.push({
        id: `imfca-halo-${p.iso3}`,
        lat: p.lat,
        lng: p.lng,
        kind: "imfca",
        label,
        color: withAlpha(c, 0.22),
        radius: 0.55 + mag * 0.035,
      });
      points.push({
        id: `imfca-${p.iso3}`,
        lat: p.lat,
        lng: p.lng,
        kind: "imfca",
        label,
        color: c,
        radius: 0.22 + mag * 0.025,
      });
    }
  }

  if (opts.showImfCpi) {
    for (const p of opts.imfCpi ?? []) {
      const c = imfCpiColor(p.value);
      const norm = Math.min(Math.max(p.value, 0), 15) / 15;
      const label = `${p.capital} · IMF CPI ${p.value.toFixed(1)}% (${p.year}${p.isForecast ? "*" : ""})`;
      points.push({
        id: `imfcpi-halo-${p.iso3}`,
        lat: p.lat,
        lng: p.lng,
        kind: "imfcpi",
        label,
        color: withAlpha(c, 0.22),
        radius: 0.55 + norm * 0.4,
      });
      points.push({
        id: `imfcpi-${p.iso3}`,
        lat: p.lat,
        lng: p.lng,
        kind: "imfcpi",
        label,
        color: c,
        radius: 0.22 + norm * 0.28,
      });
    }
  }

  if (opts.showAir) {
    for (const a of opts.airQuality ?? []) {
      const c = pm25Color(a.pm25);
      const norm = Math.min(a.pm25, 80) / 80;
      const label = `${a.city}: PM2.5 ${a.pm25.toFixed(1)} µg/m³`;
      points.push({
        id: `aq-halo-${a.id}`,
        lat: a.lat,
        lng: a.lng,
        kind: "air",
        label,
        pm25: a.pm25,
        color: withAlpha(c, 0.22),
        radius: 0.55 + norm * 0.35,
      });
      points.push({
        id: `aq-${a.id}`,
        lat: a.lat,
        lng: a.lng,
        kind: "air",
        label,
        pm25: a.pm25,
        color: c,
        radius: 0.22 + norm * 0.28,
      });
    }
  }

  return { points, rings };
}
