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
  const dual = lines.filter((l) => l.data.length > 0).length >= 2;
  const pad = { t: 16, r: dual ? 52 : 16, b: 36, l: 52 };
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;

  const layout = useMemo(() => {
    const active = lines.filter((l) => l.data.length > 0);
    if (active.length === 0) {
      return {
        minX: 2000,
        maxX: 2024,
        left: { min: 0, max: 1 },
        right: { min: 0, max: 1 },
        paths: [] as {
          id: string;
          d: string;
          forecast: string;
          color: string;
          axis: "left" | "right";
        }[],
      };
    }

    const years = active.flatMap((l) => l.data.map((p) => p.year));
    const minX = Math.min(...years);
    const maxX = Math.max(...years);

    const rangeOf = (pts: SeriesPoint[]) => {
      const vals = pts.map((p) => p.value);
      let min = Math.min(...vals);
      let max = Math.max(...vals);
      if (min === max) {
        min -= 1;
        max += 1;
      }
      const yPad = (max - min) * 0.08;
      return { min: min - yPad, max: max + yPad };
    };

    const left = rangeOf(active[0].data);
    const right = dual ? rangeOf(active[1].data) : left;

    const toX = (year: number) =>
      pad.l + ((year - minX) / (maxX - minX || 1)) * innerW;

    const buildPath = (
      sorted: SeriesPoint[],
      scale: { min: number; max: number },
    ) => {
      const toY = (v: number) =>
        pad.t +
        innerH -
        ((v - scale.min) / (scale.max - scale.min || 1)) * innerH;

      const actPts = sorted.filter((p) => !p.isForecast);
      const fcStart = sorted.findIndex((p) => p.isForecast);
      let actual = actPts
        .map((p, i) => `${i ? "L" : "M"}${toX(p.year)},${toY(p.value)}`)
        .join("");
      let forecast = "";
      if (fcStart >= 0) {
        const bridge =
          fcStart > 0 ? [sorted[fcStart - 1], ...sorted.slice(fcStart)] : sorted.slice(fcStart);
        forecast = bridge
          .map((p, i) => `${i ? "L" : "M"}${toX(p.year)},${toY(p.value)}`)
          .join("");
      }
      if (!actual && sorted.length) {
        actual = sorted
          .map((p, i) => `${i ? "L" : "M"}${toX(p.year)},${toY(p.value)}`)
          .join("");
      }
      return { actual, forecast };
    };

    const paths = active.map((line, i) => {
      const axis: "left" | "right" = dual && i === 1 ? "right" : "left";
      const scale = axis === "right" ? right : left;
      const sorted = [...line.data].sort((a, b) => a.year - b.year);
      const { actual, forecast } = buildPath(sorted, scale);
      return {
        id: line.id,
        d: actual,
        forecast,
        color: line.color,
        axis,
      };
    });

    return { minX, maxX, left, right, paths };
  }, [lines, dual, innerW, innerH, pad.l, pad.t]);

  const { minX, maxX, left, right, paths } = layout;

  const tickYears = useMemo(() => {
    const span = maxX - minX;
    if (span <= 0) return [minX];
    const step = Math.max(1, Math.round(span / 5));
    const out: number[] = [];
    for (let y = minX; y <= maxX; y += step) out.push(y);
    if (out[out.length - 1] !== maxX) out.push(maxX);
    return out;
  }, [minX, maxX]);

  const yTicks = 4;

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
        const leftV = left.min + (left.max - left.min) * t;
        const rightV = right.min + (right.max - right.min) * t;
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
              style={dual ? { fill: lines[0]?.color ?? "#a1a1aa" } : undefined}
            >
              {formatAxis(leftV)}
            </text>
            {dual && (
              <text
                x={pad.l + innerW + 8}
                y={y + 4}
                textAnchor="start"
                className="text-[10px]"
                style={{ fill: lines[1]?.color ?? "#a1a1aa" }}
              >
                {formatAxis(rightV)}
              </text>
            )}
          </g>
        );
      })}
      {tickYears.map((year) => {
        const x = pad.l + ((year - minX) / (maxX - minX || 1)) * innerW;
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
      {dual && (
        <text
          x={width / 2}
          y={12}
          textAnchor="middle"
          className="fill-zinc-500 text-[9px]"
        >
          dual axis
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
