import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

export type SeaStateSeverity = "calm" | "moderate" | "rough";

export type ChokepointMeta = {
  id: string;
  name: string;
  nameZh: string;
  lat: number;
  lng: number;
  tradeShareLabel: string;
  corridorHubIso: [string, string];
};

export type MaritimeChokepoint = ChokepointMeta & {
  waveHeightM: number | null;
  wavePeriodS: number | null;
  severity: SeaStateSeverity;
};

export const MARITIME_CHOKEPOINTS: ChokepointMeta[] = [
  {
    id: "malacca",
    name: "Strait of Malacca",
    nameZh: "马六甲海峡",
    lat: 2.5,
    lng: 101.2,
    tradeShareLabel: "~30% global seaborne trade",
    corridorHubIso: ["CHN", "SGP"],
  },
  {
    id: "suez",
    name: "Suez Canal Approach",
    nameZh: "苏伊士运河",
    lat: 30.2,
    lng: 32.5,
    tradeShareLabel: "~12% global trade",
    corridorHubIso: ["DEU", "IND"],
  },
  {
    id: "hormuz",
    name: "Strait of Hormuz",
    nameZh: "霍尔木兹海峡",
    lat: 26.55,
    lng: 56.3,
    tradeShareLabel: "~21% global oil transit",
    corridorHubIso: ["SAU", "JPN"],
  },
  {
    id: "panama",
    name: "Panama Canal",
    nameZh: "巴拿马运河",
    lat: 9.0,
    lng: -79.6,
    tradeShareLabel: "~5% global maritime trade",
    corridorHubIso: ["USA", "BRA"],
  },
  {
    id: "babelmandeb",
    name: "Bab el-Mandeb",
    nameZh: "曼德海峡",
    lat: 12.6,
    lng: 43.3,
    tradeShareLabel: "Red Sea gateway",
    corridorHubIso: ["ITA", "ARE"],
  },
  {
    id: "english",
    name: "English Channel",
    nameZh: "英吉利海峡",
    lat: 50.4,
    lng: -1.1,
    tradeShareLabel: "North Sea hub",
    corridorHubIso: ["GBR", "NLD"],
  },
  {
    id: "goodhope",
    name: "Cape of Good Hope",
    nameZh: "好望角航道",
    lat: -34.6,
    lng: 18.4,
    tradeShareLabel: "Suez bypass corridor",
    corridorHubIso: ["ZAF", "GBR"],
  },
  {
    id: "taiwan",
    name: "East China / Taiwan Strait",
    nameZh: "东海航运走廊",
    lat: 24.4,
    lng: 119.5,
    tradeShareLabel: "East Asia container lane",
    corridorHubIso: ["KOR", "SGP"],
  },
];

export function classifySeaState(waveHeightM: number | null): SeaStateSeverity {
  if (waveHeightM == null || !Number.isFinite(waveHeightM)) return "calm";
  if (waveHeightM >= 2.5) return "rough";
  if (waveHeightM >= 1.2) return "moderate";
  return "calm";
}

let marineCache: { points: MaritimeChokepoint[]; expiresAt: number } | null = null;

export async function fetchMaritimeChokepoints(): Promise<{
  chokepoints: MaritimeChokepoint[];
  source: string;
  stale: boolean;
}> {
  if (marineCache && marineCache.expiresAt > Date.now()) {
    return {
      chokepoints: marineCache.points,
      source: "Open-Meteo Marine",
      stale: false,
    };
  }
  const lats = MARITIME_CHOKEPOINTS.map((c) => c.lat).join(",");
  const lngs = MARITIME_CHOKEPOINTS.map((c) => c.lng).join(",");
  const url =
    `https://marine-api.open-meteo.com/v1/marine?latitude=${lats}&longitude=${lngs}` +
    "&current=wave_height,wave_period";
  try {
    const res = await fetchWithTimeout(url, { timeoutMs: 4_500 });
    if (!res.ok) throw new Error(`marine ${res.status}`);
    const body = (await res.json()) as
      | Array<{ current?: { wave_height?: number; wave_period?: number } }>
      | { current?: { wave_height?: number; wave_period?: number } };
    const rows = Array.isArray(body) ? body : [body];
    const points: MaritimeChokepoint[] = MARITIME_CHOKEPOINTS.map((c, idx) => {
      const cur = rows[idx]?.current;
      const wh =
        typeof cur?.wave_height === "number" && Number.isFinite(cur.wave_height)
          ? Math.round(cur.wave_height * 100) / 100
          : null;
      const wp =
        typeof cur?.wave_period === "number" && Number.isFinite(cur.wave_period)
          ? Math.round(cur.wave_period * 10) / 10
          : null;
      return {
        ...c,
        waveHeightM: wh,
        wavePeriodS: wp,
        severity: classifySeaState(wh),
      };
    });
    marineCache = { points, expiresAt: Date.now() + 300_000 };
    return { chokepoints: points, source: "Open-Meteo Marine", stale: false };
  } catch {
    const fallback =
      marineCache?.points ??
      MARITIME_CHOKEPOINTS.map((c) => ({
        ...c,
        waveHeightM: null,
        wavePeriodS: null,
        severity: "calm" as const,
      }));
    return { chokepoints: fallback, source: "Open-Meteo Marine", stale: true };
  }
}
