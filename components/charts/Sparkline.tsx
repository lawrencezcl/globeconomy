"use client";

import type { SeriesPoint } from "@/lib/deep";
import { splitSeriesByYearGaps } from "@/lib/series-gaps";

type SparklineProps = {
  data: SeriesPoint[];
  width?: number;
  height?: number;
  className?: string;
  stroke?: string;
};

export function Sparkline({
  data,
  width = 120,
  height = 32,
  className,
  stroke = "#38bdf8",
}: SparklineProps) {
  if (data.length < 2) {
    return (
      <svg
        width={width}
        height={height}
        className={className}
        aria-hidden
      />
    );
  }

  const sorted = [...data].sort((a, b) => a.year - b.year);
  const minYear = sorted[0].year;
  const maxYear = sorted[sorted.length - 1].year;
  const yearSpan = maxYear - minYear || 1;

  const values = sorted.map((d) => d.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pad = 2;

  const toX = (year: number) =>
    pad + ((year - minYear) / yearSpan) * (width - pad * 2);
  const toY = (val: number) =>
    height - pad - ((val - min) / range) * (height - pad * 2);

  // H-4: Break sparkline across missing years rather than connecting gaps
  const { segments } = splitSeriesByYearGaps(sorted);
  const d = segments
    .filter((seg) => seg.length >= 2)
    .map((seg) =>
      seg
        .map((pt, idx) => `${idx === 0 ? "M" : "L"}${toX(pt.year)},${toY(pt.value)}`)
        .join(""),
    )
    .join(" ");

  const singletons = segments.filter((seg) => seg.length === 1).map((seg) => seg[0]);

  return (
    <svg
      width={width}
      height={height}
      className={className}
      role="img"
      aria-hidden
    >
      {d && (
        <path
          d={d}
          fill="none"
          stroke={stroke}
          strokeWidth={1.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      )}
      {singletons.map((pt) => (
        <circle
          key={pt.year}
          cx={toX(pt.year)}
          cy={toY(pt.value)}
          r={1.5}
          fill={stroke}
        />
      ))}
    </svg>
  );
}
