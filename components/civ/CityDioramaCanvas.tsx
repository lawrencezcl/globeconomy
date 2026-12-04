"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { buildLocalCityDiorama, type LocalHexCell } from "@/lib/civ/city-diorama";
import { getLocalizedCityName } from "@/lib/civ/localization";
import type { CivCity, CivDistrictId } from "@/lib/civ/types";

type Props = {
  city: CivCity;
  allCities: CivCity[];
};

const TERRAIN_PALETTE: Record<string, string> = {
  ocean: "#0c2d48",
  coast: "#164e63",
  plains: "#365314",
  grassland: "#1e4620",
  forest: "#0f3d2e",
  hills: "#4a3b18",
  mountain: "#334155",
  desert: "#78350f",
  tundra: "#475569",
};

const DISTRICT_COLORS: Record<CivDistrictId, string> = {
  campus: "#38bdf8",
  commercial: "#eab308",
  industrial: "#f97316",
  harbor: "#2563eb",
  aerodrome: "#818cf8",
  theater: "#e879f9",
  green_grid: "#10b981",
};

function drawHexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 3) * i;
    const vx = cx + r * Math.cos(angle);
    const vy = cy + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();
}

function drawSkylineAndGlyph(
  ctx: CanvasRenderingContext2D,
  cell: LocalHexCell,
  cx: number,
  cy: number,
  r: number,
) {
  if (cell.featureType === "city_core") {
    // 3-tier procedural skyline silhouette
    const heights = [r * 0.42, r * 0.72, r * 0.56, r * 0.85, r * 0.48];
    const widths = [r * 0.16, r * 0.18, r * 0.15, r * 0.2, r * 0.15];
    let x = cx - r * 0.44;
    for (let i = 0; i < heights.length; i++) {
      const h = heights[i];
      const w = widths[i];
      ctx.fillStyle = i === 3 ? "#e2e8f0" : "#94a3b8";
      ctx.fillRect(x, cy + r * 0.22 - h, w, h);
      ctx.fillStyle = "#38bdf8";
      for (let wy = cy + r * 0.2 - h + 3; wy < cy + r * 0.18; wy += 4) {
        ctx.fillRect(x + 1.5, wy, Math.max(2, w - 3), 1.5);
      }
      x += w + 1.5;
    }
    return;
  }

  if (cell.featureType === "university") {
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(cx, cy - 2, r * 0.28, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(cx - r * 0.32, cy - 2, r * 0.64, r * 0.22);
    return;
  }

  if (cell.featureType === "plant") {
    const isClean = cell.district === "green_grid";
    ctx.fillStyle = isClean ? "#34d399" : "#fb923c";
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy - r * 0.38);
    ctx.lineTo(cx - r * 0.2, cy + 2);
    ctx.lineTo(cx + 1, cy + 2);
    ctx.lineTo(cx - 2, cy + r * 0.36);
    ctx.lineTo(cx + r * 0.24, cy - 2);
    ctx.lineTo(cx - 1, cy - 2);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (cell.featureType === "wonder") {
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a1 = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      const a2 = a1 + Math.PI / 5;
      const rOuter = r * 0.36;
      const rInner = r * 0.15;
      if (i === 0) ctx.moveTo(cx + rOuter * Math.cos(a1), cy + rOuter * Math.sin(a1));
      else ctx.lineTo(cx + rOuter * Math.cos(a1), cy + rOuter * Math.sin(a1));
      ctx.lineTo(cx + rInner * Math.cos(a2), cy + rInner * Math.sin(a2));
    }
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (cell.featureType === "airport") {
    ctx.strokeStyle = "#a5b4fc";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.3, cy + r * 0.15);
    ctx.lineTo(cx + r * 0.3, cy - r * 0.15);
    ctx.stroke();
    return;
  }

  if (cell.featureType === "neighbor_city") {
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Terrain subtle micro-texture
  if (cell.terrain === "mountain" || cell.terrain === "hills") {
    ctx.fillStyle = "rgba(226, 232, 240, 0.2)";
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.35, cy + r * 0.22);
    ctx.lineTo(cx, cy - r * 0.28);
    ctx.lineTo(cx + r * 0.35, cy + r * 0.22);
    ctx.closePath();
    ctx.fill();
  } else if (cell.terrain === "forest") {
    ctx.fillStyle = "rgba(52, 211, 153, 0.22)";
    ctx.beginPath();
    ctx.arc(cx - 4, cy + 2, 3.5, 0, Math.PI * 2);
    ctx.arc(cx + 4, cy - 2, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function CityDioramaCanvas({ city, allCities }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const locale = useLocale();
  const t = useTranslations("civ");
  const diorama = useMemo(() => buildLocalCityDiorama(city, allCities), [city, allCities]);
  const [hoveredCell, setHoveredCell] = useState<LocalHexCell | null>(null);
  const cellScreenCentersRef = useRef<{ cell: LocalHexCell; cx: number; cy: number; r: number }[]>([]);

  const localizedCityName = getLocalizedCityName(city, locale);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 460;
    const H = 300;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = "#060d1f";
    ctx.fillRect(0, 0, W, H);

    const r = 27;
    const dx = r * 1.5;
    const dy = r * Math.sqrt(3);
    const originX = (W - (diorama.cols - 1) * dx) / 2;
    const originY = (H - (diorama.rows - 0.5) * dy) / 2 + 12;

    const centers: { cell: LocalHexCell; cx: number; cy: number; r: number }[] = [];

    for (const cell of diorama.cells) {
      const cx = originX + cell.q * dx;
      const cy = originY + cell.r * dy + (cell.q % 2 === 1 ? dy / 2 : 0);
      centers.push({ cell, cx, cy, r });

      drawHexPath(ctx, cx, cy, r - 1.2);
      ctx.fillStyle = TERRAIN_PALETTE[cell.terrain] ?? "#1e293b";
      ctx.fill();

      if (cell.district) {
        drawHexPath(ctx, cx, cy, r - 3.5);
        ctx.strokeStyle = DISTRICT_COLORS[cell.district];
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      if (hoveredCell && hoveredCell.q === cell.q && hoveredCell.r === cell.r) {
        drawHexPath(ctx, cx, cy, r - 1.5);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      drawSkylineAndGlyph(ctx, cell, cx, cy, r);

      if (cell.featureType === "neighbor_city" && cell.label) {
        ctx.font = "600 9px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
        const tw = Math.min(72, ctx.measureText(cell.label).width + 8);
        ctx.fillRect(cx - tw / 2, cy + 7, tw, 12);
        ctx.fillStyle = "#e2e8f0";
        ctx.fillText(cell.label.slice(0, 12), cx, cy + 16);
      }
    }

    cellScreenCentersRef.current = centers;

    // Karpathy-style Metallic City Banner above center hex
    const center = centers.find((c) => c.cell.featureType === "city_core");
    if (center) {
      const bx = center.cx;
      const by = Math.max(36, center.cy - r - 24);
      const distLabel = t(`district_${city.primaryDistrict}`);
      ctx.font = "700 12px system-ui, sans-serif";
      const nameW = ctx.measureText(localizedCityName).width;
      const bw = Math.max(138, Math.min(240, nameW + 64));
      const bh = 36;

      // Metallic 3-stop banner
      const grad = ctx.createLinearGradient(bx - bw / 2, by, bx + bw / 2, by + bh);
      grad.addColorStop(0, "#1e293b");
      grad.addColorStop(0.5, "#0f172a");
      grad.addColorStop(1, "#1e293b");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(bx - bw / 2, by, bw, bh, 6);
      ctx.fill();
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Industry tab pill on top edge of banner
      ctx.font = "600 9px system-ui, sans-serif";
      const tabW = Math.min(120, ctx.measureText(distLabel).width + 14);
      ctx.fillStyle = DISTRICT_COLORS[city.primaryDistrict];
      ctx.beginPath();
      ctx.roundRect(bx - tabW / 2, by - 11, tabW, 13, 3);
      ctx.fill();
      ctx.fillStyle = "#020617";
      ctx.textAlign = "center";
      ctx.fillText(distLabel, bx, by - 1.5);

      // City title + yields row inside banner
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 11.5px system-ui, sans-serif";
      ctx.fillText(localizedCityName, bx, by + 15);

      ctx.font = "600 9.5px ui-monospace, monospace";
      ctx.fillStyle = "#fcd34d";
      const yieldsLine = `G:${city.gold ?? "—"}  S:${city.science ?? "—"}  P:${city.production ?? "—"}  C:${city.culture}`;
      ctx.fillText(yieldsLine, bx, by + 29);

      // Pointer stem down to city core
      ctx.strokeStyle = "#eab308";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(bx, by + bh);
      ctx.lineTo(center.cx, center.cy - r * 0.45);
      ctx.stroke();
    }

    ctx.restore();
  }, [diorama, city, hoveredCell, localizedCityName, t]);

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = 460 / rect.width;
    const scaleY = 300 / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    let best: LocalHexCell | null = null;
    let bestD = 28;
    for (const item of cellScreenCentersRef.current) {
      const d = Math.hypot(item.cx - x, item.cy - y);
      if (d < bestD) {
        bestD = d;
        best = item.cell;
      }
    }
    setHoveredCell(best);
  }

  return (
    <div className="space-y-1.5">
      <div className="relative overflow-hidden rounded-lg border border-sky-500/25 bg-[#060d1f]">
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoveredCell(null)}
          className="block h-[220px] w-full cursor-crosshair object-contain"
          aria-label={`${localizedCityName} 25km Hex Diorama`}
        />
        <div className="flex items-center justify-between border-t border-white/10 bg-slate-950/85 px-2.5 py-1.5 text-[11px] text-slate-300">
          {hoveredCell ? (
            <span className="truncate font-medium text-sky-200">
              {hoveredCell.label ?? t(`terrain_${hoveredCell.terrain}`)}
              {hoveredCell.sublabel ? ` · ${hoveredCell.sublabel}` : ""}
              {hoveredCell.district ? ` · ${t(`district_${hoveredCell.district}`)}` : ""}
              {` · ${hoveredCell.elevM}m`}
            </span>
          ) : (
            <span className="text-slate-400">{t("dioramaHint")}</span>
          )}
          <span className="shrink-0 font-mono text-[10px] text-slate-400">25 km / hex</span>
        </div>
      </div>
    </div>
  );
}
