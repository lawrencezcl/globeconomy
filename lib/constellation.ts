import {
  choroplethValueForMetric,
  getRanking,
  type MetricId,
} from "@/lib/deep";

export type ConstellationArc = {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  color: [string, string];
  tradePct: number;
};

type Centroid = { lat: number; lng: number };

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function arcColor(tradePct: number): [string, string] {
  const t = Math.min(1, Math.max(0, tradePct / 160));
  const r = Math.round(56 + t * 120);
  const g = Math.round(189 + t * 40);
  const b = Math.round(248 - t * 80);
  const a = 0.35 + t * 0.45;
  const core = `rgba(${r},${g},${b},${a})`;
  const tail = `rgba(${r},${g},${b},0.05)`;
  return [core, tail];
}

/**
 * Connect trade-open economies to the nearest major GDP hub (top hubs by total GDP).
 */
export function buildConstellationArcs(
  centroids: Record<string, Centroid>,
  year?: number,
  topTradeCount = 24,
  hubCount = 8,
): ConstellationArc[] {
  const hubs = getRanking("gdpUsd" as MetricId, year, "desc", hubCount).filter(
    (h) => centroids[h.iso3],
  );
  if (!hubs.length) return [];

  const tradeRanked = getRanking("tradePctGdp" as MetricId, year, "desc", 80);
  const tradeMedian =
    tradeRanked.length > 0
      ? tradeRanked[Math.floor(tradeRanked.length / 2)].value
      : 50;

  const arcs: ConstellationArc[] = [];
  const seen = new Set<string>();

  for (const row of tradeRanked) {
    if (row.value < tradeMedian) continue;
    const start = centroids[row.iso3];
    if (!start) continue;

    let bestHub: (typeof hubs)[0] | null = null;
    let bestDist = Infinity;
    for (const hub of hubs) {
      if (hub.iso3 === row.iso3) continue;
      const end = centroids[hub.iso3];
      if (!end) continue;
      const d = haversineKm(start.lat, start.lng, end.lat, end.lng);
      if (d < bestDist) {
        bestDist = d;
        bestHub = hub;
      }
    }
    if (!bestHub) continue;
    const end = centroids[bestHub.iso3];
    const key = `${row.iso3}->${bestHub.iso3}`;
    if (seen.has(key)) continue;
    seen.add(key);

    arcs.push({
      startLat: start.lat,
      startLng: start.lng,
      endLat: end.lat,
      endLng: end.lng,
      color: arcColor(row.value),
      tradePct: row.value,
    });
    if (arcs.length >= topTradeCount) break;
  }

  return arcs;
}