"use client";

import { useId, useMemo } from "react";
import { useTranslations } from "next-intl";
import type { SeriesPoint } from "@/lib/deep";
import { splitSeriesByYearGaps } from "@/lib/series-gaps";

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
  const tAudit = useTranslations("audit");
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
        hasAnyGap: false,
        paths: [] as {
          id: string;
          d: string;
          dots: { cx: number; cy: number }[];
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

    let hasAnyGap = false;

    const buildPath = (
      sorted: SeriesPoint[],
      scale: { min: number; max: number },
    ) => {
      const toY = (v: number) =>
        pad.t +
        innerH -
        ((v - scale.min) / (scale.max - scale.min || 1)) * innerH;

      const actPts = sorted.filter((p) => !p.isForecast);
      const fcPts = sorted.filter((p) => p.isForecast);
      const sourceForActual = actPts.length > 0 ? actPts : sorted;

      // H-4: Split series at missing years so gaps break the stroke instead of bridging
      const segmented = splitSeriesByYearGaps(sourceForActual);
      if (segmented.hasGaps) hasAnyGap = true;

      const actualSegments: string[] = [];
      const isolatedDots: { cx: number; cy: number }[] = [];
      for (const seg of segmented.segments) {
        if (seg.length === 1) {
          isolatedDots.push({ cx: toX(seg[0].year), cy: toY(seg[0].value) });
        } else {
          actualSegments.push(
            seg
              .map((p, i) => `${i ? "L" : "M"}${toX(p.year)},${toY(p.value)}`)
              .join(""),
          );
        }
      }

      let forecast = "";
      if (fcPts.length > 0) {
        const lastActual = actPts[actPts.length - 1];
        const bridge =
          lastActual && fcPts[0].year - lastActual.year === 1
            ? [lastActual, ...fcPts]
            : fcPts;
        const fcSegmented = splitSeriesByYearGaps(bridge);
        forecast = fcSegmented.segments
          .filter((seg) => seg.length >= 2)
          .map((seg) =>
            seg
              .map((p, i) => `${i ? "L" : "M"}${toX(p.year)},${toY(p.value)}`)
              .join(""),
          )
          .join("");
      }

      return { actual: actualSegments.join(" "), dots: isolatedDots, forecast };
    };

    const paths = active.map((line, i) => {
      const axis: "left" | "right" = dual && i === 1 ? "right" : "left";
      const scale = axis === "right" ? right : left;
      const sorted = [...line.data].sort((a, b) => a.year - b.year);
      const { actual, dots, forecast } = buildPath(sorted, scale);
      return {
        id: line.id,
        d: actual,
        dots,
        forecast,
        color: line.color,
        axis,
      };
    });

    return { minX, maxX, left, right, hasAnyGap, paths };
  }, [lines, dual, innerW, innerH, pad.l, pad.t]);

  const { minX, maxX, left, right, hasAnyGap, paths } = layout;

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
    <div className="space-y-1.5">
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
            {p.dots.map((dot, idx) => (
              <circle
                key={`${p.id}-dot-${idx}`}
                cx={dot.cx}
                cy={dot.cy}
                r={2.5}
                fill={p.color}
              />
            ))}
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
      {hasAnyGap && (
        <p className="text-[11px] text-zinc-500">{tAudit("seriesGapNote")}</p>
      )}
    </div>
  );
}

function formatAxis(n: number): string {
  if (Math.abs(n) >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
  if (Math.abs(n) >= 1e9) return `${(n / 1e9).toFixed(0)}B`;
  if (Math.abs(n) >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (Math.abs(n) >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return n.toFixed(n % 1 === 0 ? 0 : 1);
}
