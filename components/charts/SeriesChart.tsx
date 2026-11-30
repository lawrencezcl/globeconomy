"use client";

import { useId, useMemo } from "react";
import type { SeriesPoint } from "@/lib/deep";

export type SeriesLine = {
  id: string;
  label: string;
  color: string;
  data: SeriesPoint[];
};

type SeriesChartProps = {
  lines: SeriesLine[];
  width?: number;
  height?: number;
  className?: string;
};

const DEFAULT_W = 640;
const DEFAULT_H = 280;

export function SeriesChart({
  lines,
  width = DEFAULT_W,
  height = DEFAULT_H,
  className,
}: SeriesChartProps) {
  const gid = useId();
  const pad = { t: 16, r: 16, b: 36, l: 52 };
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;

  const { minY, maxY, minX, maxX, paths } = useMemo(() => {
    const all: SeriesPoint[] = lines.flatMap((l) => l.data);
    if (all.length === 0) {
      return {
        minY: 0,
        maxY: 1,
        minX: 2000,
        maxX: 2024,
        paths: [] as { id: string; d: string; forecast: string; color: string }[],
      };
    }
    const years = all.map((p) => p.year);
    const vals = all.map((p) => p.value);
    const minX = Math.min(...years);
    const maxX = Math.max(...years);
    let minY = Math.min(...vals);
    let maxY = Math.max(...vals);
    if (minY === maxY) {
      minY -= 1;
      maxY += 1;
    }
    const yPad = (maxY - minY) * 0.08;
    minY -= yPad;
    maxY += yPad;

    const paths = lines
      .filter((l) => l.data.length > 0)
      .map((line) => {
        const sorted = [...line.data].sort((a, b) => a.year - b.year);
        const toX = (year: number) =>
          pad.l + ((year - minX) / (maxX - minX || 1)) * innerW;
        const toY = (v: number) =>
          pad.t + innerH - ((v - minY) / (maxY - minY)) * innerH;

        let actual = "";
        let forecast = "";
        let inForecast = false;
        for (let i = 0; i < sorted.length; i++) {
          const p = sorted[i];
          const cmd = i === 0 || (!inForecast && p.isForecast) ? "M" : "L";
          const seg = `${cmd}${toX(p.year)},${toY(p.value)}`;
          if (p.isForecast) {
            if (!inForecast) {
              const prev = sorted[i - 1];
              if (prev) {
                forecast += `M${toX(prev.year)},${toY(prev.value)}`;
              }
              inForecast = true;
            }
            forecast += forecast.endsWith(")") || forecast === "" ? seg.replace(/^M/, "L") : seg;
            if (forecast.startsWith("M") === false && !forecast.includes("M")) {
              forecast = "M" + forecast;
            }
          } else {
            actual += (actual ? "L" : "M") + `${toX(p.year)},${toY(p.value)}`;
            inForecast = false;
          }
        }

        if (!actual && sorted.length) {
          const splitIdx = sorted.findIndex((p) => p.isForecast);
          if (splitIdx <= 0) {
            actual = sorted
              .map((p, i) => `${i ? "L" : "M"}${toX(p.year)},${toY(p.value)}`)
              .join("");
          } else {
            const actPts = sorted.slice(0, splitIdx);
            const fcPts = sorted.slice(splitIdx - 1);
            actual = actPts
              .map((p, i) => `${i ? "L" : "M"}${toX(p.year)},${toY(p.value)}`)
              .join("");
            forecast = fcPts
              .map((p, i) => `${i ? "L" : "M"}${toX(p.year)},${toY(p.value)}`)
              .join("");
          }
        }

        return { id: line.id, d: actual, forecast, color: line.color };
      });

    return { minY, maxY, minX, maxX, paths };
  }, [lines, innerW, innerH, pad.l, pad.t]);

  const yTicks = 4;
  const tickYears = useMemo(() => {
    const span = maxX - minX;
    if (span <= 0) return [minX];
    const step = Math.max(1, Math.round(span / 5));
    const out: number[] = [];
    for (let y = minX; y <= maxX; y += step) out.push(y);
    if (out[out.length - 1] !== maxX) out.push(maxX);
    return out;
  }, [minX, maxX]);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      role="img"
      aria-label="Time series chart"
    >
      <defs>
        <linearGradient id={`${gid}-grid`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,0.06)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.02)" />
        </linearGradient>
      </defs>
      <rect
        x={pad.l}
        y={pad.t}
        width={innerW}
        height={innerH}
        fill={`url(#${gid}-grid)`}
        rx={4}
      />
      {Array.from({ length: yTicks + 1 }, (_, i) => {
        const t = i / yTicks;
        const y = pad.t + innerH * (1 - t);
        const v = minY + (maxY - minY) * t;
        return (
          <g key={i}>
            <line
              x1={pad.l}
              x2={pad.l + innerW}
              y1={y}
              y2={y}
              stroke="rgba(255,255,255,0.08)"
            />
            <text
              x={pad.l - 8}
              y={y + 4}
              textAnchor="end"
              className="fill-zinc-500 text-[10px]"
            >
              {formatAxis(v)}
            </text>
          </g>
        );
      })}
      {tickYears.map((year) => {
        const x =
          pad.l + ((year - minX) / (maxX - minX || 1)) * innerW;
        return (
          <text
            key={year}
            x={x}
            y={height - 8}
            textAnchor="middle"
            className="fill-zinc-500 text-[10px]"
          >
            {year}
          </text>
        );
      })}
      {paths.map((p) => (
        <g key={p.id}>
          {p.d && (
            <path
              d={p.d}
              fill="none"
              stroke={p.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {p.forecast && (
            <path
              d={p.forecast}
              fill="none"
              stroke={p.color}
              strokeWidth={2}
              strokeDasharray="6 4"
              strokeLinejoin="round"
              strokeLinecap="round"
              opacity={0.85}
            />
          )}
        </g>
      ))}
      {lines.length === 0 && (
        <text
          x={width / 2}
          y={height / 2}
          textAnchor="middle"
          className="fill-zinc-500 text-sm"
        >
          —
        </text>
      )}
    </svg>
  );
}

function formatAxis(n: number): string {
  if (Math.abs(n) >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
  if (Math.abs(n) >= 1e9) return `${(n / 1e9).toFixed(0)}B`;
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return n.toFixed(n % 1 === 0 ? 0 : 1);
}