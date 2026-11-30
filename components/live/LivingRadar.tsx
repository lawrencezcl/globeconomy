"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { RadarProfile } from "@/lib/living-radar";
import { LIVING_RADAR_AXES } from "@/lib/living-radar";
import { cn } from "@/lib/utils";

const SIZE = 220;
const CENTER = SIZE / 2;
const RADIUS = 88;

function pointFor(i: number, n: number, r: number) {
  const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
  return {
    x: CENTER + r * Math.cos(angle),
    y: CENTER + r * Math.sin(angle),
  };
}

function polygonPath(values: number[], n: number, maxR: number) {
  if (!values.length) return "";
  return values
    .map((v, i) => {
      const p = pointFor(i, n, maxR * v);
      return `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
    })
    .join(" ")
    .concat(" Z");
}

type LivingRadarProps = {
  world: RadarProfile;
  country: RadarProfile | null;
  className?: string;
};

export function LivingRadar({ world, country, className }: LivingRadarProps) {
  const t = useTranslations("living");
  const tMetrics = useTranslations("metrics");
  const gradId = useId();
  const [drawn, setDrawn] = useState(false);

  const n = world.values.length;
  const gridLevels = [0.25, 0.5, 0.75, 1];

  const worldPath = useMemo(
    () => polygonPath(world.values, n, RADIUS),
    [world.values, n],
  );
  const countryPath = useMemo(
    () => (country ? polygonPath(country.values, n, RADIUS) : ""),
    [country, n],
  );

  useEffect(() => {
    setDrawn(false);
    const id = requestAnimationFrame(() => setDrawn(true));
    return () => cancelAnimationFrame(id);
  }, [worldPath, countryPath]);

  const axisLabels = world.axes.map((id) => {
    const axis = LIVING_RADAR_AXES.find((a) => a.id === id);
    const key = axis?.metricId ?? id;
    return tMetrics(key as "gdpPerCapitaPppUsd");
  });

  return (
    <div
      className={cn(
        "relative rounded-xl border border-teal-500/25 bg-gradient-to-b from-sky-950/40 to-zinc-950/80 p-4 shadow-[0_0_24px_-8px_rgba(56,189,248,0.35)]",
        className,
      )}
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-medium text-sky-100">{t("radarTitle")}</h3>
        <span className="text-[10px] text-zinc-500">
          {t("radarYear", { year: world.year })}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="mx-auto w-full max-w-[240px]"
        role="img"
        aria-label={t("radarTitle")}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgb(56,189,248)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="rgb(45,212,191)" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        {gridLevels.map((g) => (
          <polygon
            key={g}
            points={Array.from({ length: n }, (_, i) => {
              const p = pointFor(i, n, RADIUS * g);
              return `${p.x},${p.y}`;
            }).join(" ")}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="1"
          />
        ))}
        {world.axes.map((_, i) => {
          const p = pointFor(i, n, RADIUS);
          return (
            <line
              key={i}
              x1={CENTER}
              y1={CENTER}
              x2={p.x}
              y2={p.y}
              stroke="rgba(255,255,255,0.08)"
            />
          );
        })}
        <path
          d={worldPath}
          fill="none"
          stroke="rgba(148,163,184,0.7)"
          strokeWidth="1.5"
          strokeDasharray={drawn ? "0" : "400"}
          strokeDashoffset={drawn ? "0" : "400"}
          className="transition-[stroke-dashoffset] duration-[900ms] ease-out"
        />
        {countryPath ? (
          <path
            d={countryPath}
            fill={`url(#${gradId})`}
            stroke="rgb(56,189,248)"
            strokeWidth="1.75"
            strokeDasharray={drawn ? "0" : "400"}
            strokeDashoffset={drawn ? "0" : "400"}
            className="transition-[stroke-dashoffset] duration-[1100ms] ease-out"
            style={{ transitionDelay: "120ms" }}
          />
        ) : null}
        {axisLabels.map((label, i) => {
          const p = pointFor(i, n, RADIUS + 18);
          return (
            <text
              key={label}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-zinc-400 text-[8px]"
            >
              {label.length > 14 ? `${label.slice(0, 12)}…` : label}
            </text>
          );
        })}
      </svg>
      <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-4 rounded border border-slate-400/60" />
          {t("legendWorld")}
        </span>
        {country ? (
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-4 rounded bg-sky-500/40 border border-sky-400/50" />
            {t("legendCountry")}
          </span>
        ) : (
          <span>{t("worldModeHint")}</span>
        )}
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-zinc-600">
        {t("radarHonesty")}
      </p>
    </div>
  );
}