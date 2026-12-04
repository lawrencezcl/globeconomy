import type { CivHexTile, CivLensGroup, CivLensId } from "./types";

export const NULL_HEX_HEXCOLOR = "#475569";
export const NULL_HEX_RGBA = "rgba(71, 85, 105, 0.65)";

export type LensCategoryEntry = {
  key: string;
  color: string;
};

export type CivLensDef = {
  id: CivLensId;
  group: CivLensGroup;
  scale: "log" | "linear" | "categorical";
  unit: string;
  ramp: string[]; // 6-stop color ramp for continuous lenses
  categories?: LensCategoryEntry[];
  fixedRange?: [number, number];
};

const RAMP_GOLD = ["#1e293b", "#1e3a8a", "#0284c7", "#10b981", "#eab308", "#f97316"];
const RAMP_SCIENCE = ["#1e1b4b", "#4c1d95", "#7e22ce", "#c026d3", "#f43f5e", "#fde047"];
const RAMP_POWER = ["#18181b", "#450a0a", "#991b1b", "#ea580c", "#f59e0b", "#fef08a"];
const RAMP_CLEAN = ["#451a03", "#7c2d12", "#a16207", "#15803d", "#0d9488", "#34d399"];
const RAMP_ELEV = ["#064e3b", "#15803d", "#65a30d", "#ca8a04", "#a8a29e", "#f8fafc"];
const RAMP_LOGISTICS = ["#0f172a", "#1e3a8a", "#0369a1", "#06b6d4", "#38bdf8", "#bae6fd"];
const RAMP_PRICE = ["#0f172a", "#312e81", "#4338ca", "#0ea5e9", "#f59e0b", "#ef4444"];
const RAMP_HAZARD = ["#064e3b", "#0f766e", "#ca8a04", "#ea580c", "#dc2626", "#f43f5e"];

export const CIV_LENSES: CivLensDef[] = [
  { id: "gdpBn", group: "yields", scale: "log", unit: "$B", ramp: RAMP_GOLD },
  { id: "sciCited", group: "yields", scale: "log", unit: "citations", ramp: RAMP_SCIENCE },
  { id: "powerMw", group: "yields", scale: "log", unit: "MW", ramp: RAMP_POWER },
  { id: "pop", group: "yields", scale: "log", unit: "pop", ramp: RAMP_GOLD },
  { id: "wonders", group: "yields", scale: "linear", unit: "sites", ramp: RAMP_SCIENCE, fixedRange: [1, 5] },

  { id: "cleanPct", group: "infrastructure", scale: "linear", unit: "%", ramp: RAMP_CLEAN, fixedRange: [0, 100] },
  {
    id: "topFuel",
    group: "infrastructure",
    scale: "categorical",
    unit: "",
    ramp: [],
    categories: [
      { key: "Hydro", color: "#0ea5e9" },
      { key: "Solar", color: "#facc15" },
      { key: "Wind", color: "#2dd4bf" },
      { key: "Nuclear", color: "#a855f7" },
      { key: "Gas", color: "#fb923c" },
      { key: "Coal", color: "#64748b" },
      { key: "Oil", color: "#78350f" },
      { key: "Biomass", color: "#22c55e" },
      { key: "Geothermal", color: "#f43f5e" },
    ],
  },
  { id: "logistics", group: "infrastructure", scale: "log", unit: "score", ramp: RAMP_LOGISTICS },
  {
    id: "district",
    group: "infrastructure",
    scale: "categorical",
    unit: "",
    ramp: [],
    categories: [
      { key: "campus", color: "#38bdf8" },
      { key: "commercial", color: "#eab308" },
      { key: "industrial", color: "#f97316" },
      { key: "harbor", color: "#2563eb" },
      { key: "aerodrome", color: "#818cf8" },
      { key: "theater", color: "#e879f9" },
      { key: "green_grid", color: "#10b981" },
    ],
  },

  {
    id: "terrain",
    group: "geography",
    scale: "categorical",
    unit: "",
    ramp: [],
    categories: [
      { key: "coast", color: "#0284c7" },
      { key: "plains", color: "#65a30d" },
      { key: "grassland", color: "#16a34a" },
      { key: "forest", color: "#065f46" },
      { key: "hills", color: "#a16207" },
      { key: "mountain", color: "#94a3b8" },
      { key: "desert", color: "#d97706" },
      { key: "tundra", color: "#cbd5e1" },
    ],
  },
  { id: "elevM", group: "geography", scale: "linear", unit: "m", ramp: RAMP_ELEV, fixedRange: [0, 3200] },
  { id: "gdpPc", group: "geography", scale: "log", unit: "USD", ramp: RAMP_GOLD },
  { id: "priceLevel", group: "geography", scale: "linear", unit: "idx", ramp: RAMP_PRICE, fixedRange: [25, 130] },
  { id: "hazards", group: "geography", scale: "linear", unit: "idx", ramp: RAMP_HAZARD, fixedRange: [0, 100] },
];

export const CIV_LENS_MAP: Record<CivLensId, CivLensDef> = Object.fromEntries(
  CIV_LENSES.map((l) => [l.id, l]),
) as Record<CivLensId, CivLensDef>;

export function getHexLensRawValue(hex: CivHexTile, lensId: CivLensId): number | string | null {
  const v = hex[lensId as keyof CivHexTile];
  if (v === undefined || v === null) return null;
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") return v === "" ? null : v;
  return null;
}

export type ContinuousScaleStats = {
  p02: number;
  p98: number;
  min: number;
  max: number;
  validCount: number;
  nullCount: number;
  bins: number[]; // 12 histogram bins across [p02, p98]
};

function transformVal(v: number, scale: "log" | "linear"): number {
  if (scale === "log") return Math.log10(Math.max(1, v));
  return v;
}

export function computeLensScale(
  hexes: CivHexTile[],
  lens: CivLensDef,
): ContinuousScaleStats {
  const vals: number[] = [];
  let nullCount = 0;
  for (const h of hexes) {
    const raw = getHexLensRawValue(h, lens.id);
    if (typeof raw !== "number") {
      nullCount++;
    } else {
      vals.push(raw);
    }
  }
  if (vals.length === 0) {
    return { p02: 0, p98: 1, min: 0, max: 1, validCount: 0, nullCount, bins: new Array(12).fill(0) };
  }
  vals.sort((a, b) => a - b);
  const p02 =
    lens.fixedRange != null
      ? lens.fixedRange[0]
      : vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.02))];
  const p98 =
    lens.fixedRange != null
      ? lens.fixedRange[1]
      : vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.98))];

  const safeMax = p98 > p02 ? p98 : p02 + 1;
  const tMin = transformVal(p02, lens.scale === "log" ? "log" : "linear");
  const tMax = transformVal(safeMax, lens.scale === "log" ? "log" : "linear");
  const bins = new Array(12).fill(0);
  const span = tMax > tMin ? tMax - tMin : 1;

  for (const v of vals) {
    const tv = transformVal(v, lens.scale === "log" ? "log" : "linear");
    const norm = Math.max(0, Math.min(0.9999, (tv - tMin) / span));
    bins[Math.floor(norm * 12)] += 1;
  }

  return {
    p02,
    p98: safeMax,
    min: vals[0],
    max: vals[vals.length - 1],
    validCount: vals.length,
    nullCount,
    bins,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function interpolateRamp(ramp: string[], t: number): string {
  if (!ramp.length) return NULL_HEX_HEXCOLOR;
  if (ramp.length === 1) return ramp[0];
  const clamped = Math.max(0, Math.min(1, t));
  const scaled = clamped * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(scaled));
  const frac = scaled - i;
  const [r1, g1, b1] = hexToRgb(ramp[i]);
  const [r2, g2, b2] = hexToRgb(ramp[i + 1]);
  return rgbToHex(r1 + (r2 - r1) * frac, g1 + (g2 - g1) * frac, b1 + (b2 - b1) * frac);
}

/**
 * Honest coloring: missing/null data ALWAYS returns neutral slate `#475569`,
 * NEVER coerced to 0!
 */
export function colorForHexLens(
  hex: CivHexTile,
  lens: CivLensDef,
  stats: ContinuousScaleStats | null,
): { color: string; isNull: boolean; normHeight: number } {
  const raw = getHexLensRawValue(hex, lens.id);
  if (raw === null) {
    return { color: NULL_HEX_HEXCOLOR, isNull: true, normHeight: 0.08 };
  }

  if (lens.scale === "categorical") {
    const hit = lens.categories?.find((c) => c.key === String(raw));
    if (!hit) return { color: NULL_HEX_HEXCOLOR, isNull: true, normHeight: 0.08 };
    const hBonus = lens.id === "terrain" && raw === "mountain" ? 0.72 : lens.id === "terrain" && raw === "hills" ? 0.42 : 0.22;
    return { color: hit.color, isNull: false, normHeight: hBonus };
  }

  if (typeof raw !== "number" || !stats) {
    return { color: NULL_HEX_HEXCOLOR, isNull: true, normHeight: 0.08 };
  }

  const mode = lens.scale === "log" ? "log" : "linear";
  const tMin = transformVal(stats.p02, mode);
  const tMax = transformVal(stats.p98, mode);
  const tVal = transformVal(raw, mode);
  const t = tMax > tMin ? Math.max(0, Math.min(1, (tVal - tMin) / (tMax - tMin))) : 0.5;
  return {
    color: interpolateRamp(lens.ramp, t),
    isNull: false,
    normHeight: 0.14 + t * 0.86,
  };
}

export function formatLensValue(
  raw: number | string | null,
  lens: CivLensDef,
  noDataLabel = "No data",
): string {
  if (raw === null || raw === undefined) return noDataLabel;
  if (typeof raw === "string") return raw;
  if (lens.id === "gdpBn") return `$${raw >= 100 ? raw.toFixed(0) : raw.toFixed(1)}B`;
  if (lens.id === "gdpPc") return `$${Math.round(raw).toLocaleString()}`;
  if (lens.id === "sciCited" || lens.id === "pop") {
    if (raw >= 1_000_000) return `${(raw / 1_000_000).toFixed(2)}M`;
    if (raw >= 1_000) return `${(raw / 1_000).toFixed(1)}k`;
    return `${Math.round(raw)}`;
  }
  if (lens.id === "powerMw") return `${Math.round(raw).toLocaleString()} MW`;
  if (lens.id === "cleanPct") return `${raw.toFixed(1)}%`;
  if (lens.id === "elevM") return `${Math.round(raw)} m`;
  return `${Math.round(raw * 10) / 10}${lens.unit ? ` ${lens.unit}` : ""}`;
}
