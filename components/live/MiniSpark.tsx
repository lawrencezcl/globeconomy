"use client";

import { cn } from "@/lib/utils";

/** Tiny SVG sparkline — no deps. */
export function MiniSpark({
  values,
  className,
  up,
}: {
  values: number[];
  className?: string;
  up?: boolean;
}) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const w = 40;
  const h = 14;
  const pts = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / span) * (h - 2) - 1;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className={cn("shrink-0 overflow-visible", className)}
      width={w}
      height={h}
      aria-hidden
    >
      <polyline
        fill="none"
        stroke={up === false ? "rgba(251,113,133,0.85)" : "rgba(52,211,153,0.85)"}
        strokeWidth="1.25"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={pts}
      />
    </svg>
  );
}
