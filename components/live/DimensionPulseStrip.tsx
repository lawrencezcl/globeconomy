"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { FlipValue } from "@/components/live/FlipValue";
import { MiniSpark } from "@/components/live/MiniSpark";
import { cn } from "@/lib/utils";
import type { MarketsPayload } from "@/lib/markets/aggregate";
import type { LiveBundle } from "@/lib/live-sources";

type Chip = {
  id: string;
  label: string;
  value: string;
  spark?: number[];
  up?: boolean;
};

/**
 * Thin multi-dimension pulse — Equities Δ / FX / Quakes / ISS lat.
 * One job: ambient live awareness without cluttering the globe hero.
 */
export function DimensionPulseStrip({
  className,
  enabled = true,
}: {
  className?: string;
  enabled?: boolean;
}) {
  const t = useTranslations("dimensions");
  const [chips, setChips] = useState<Chip[]>([]);

  const load = useCallback(async () => {
    try {
      const [mRes, lRes] = await Promise.all([
        fetch("/api/markets?region=americas", { cache: "no-store" }),
        fetch("/api/live", { cache: "no-store" }),
      ]);
      const markets = mRes.ok
        ? ((await mRes.json()) as MarketsPayload)
        : null;
      const live = lRes.ok ? ((await lRes.json()) as LiveBundle) : null;

      const next: Chip[] = [];

      // 1) Equities Δ
      const eq = markets?.equities?.[0];
      if (eq?.price != null) {
        const delta =
          eq.changePct != null
            ? `${eq.changePct >= 0 ? "+" : ""}${eq.changePct.toFixed(2)}%`
            : "—";
        next.push({
          id: "eq",
          label: t("equities"),
          value: delta,
          spark: eq.spark?.length ? eq.spark : undefined,
          up: (eq.changePct ?? 0) >= 0,
        });
      } else {
        next.push({ id: "eq", label: t("equities"), value: "—" });
      }

      // 2) FX sample
      const fx = markets?.fx?.[0];
      next.push({
        id: "fx",
        label: t("fx"),
        value:
          fx?.price != null
            ? `${fx.name} ${fx.price.toFixed(fx.price >= 100 ? 2 : 4)}`
            : "—",
      });

      // 3) Quakes count
      const qCount = live?.quakes?.features?.length ?? 0;
      next.push({
        id: "quakes",
        label: t("quakes"),
        value: String(qCount),
      });

      // 4) ISS lat
      if (live?.iss) {
        next.push({
          id: "iss",
          label: t("iss"),
          value: `${live.iss.lat.toFixed(1)}°`,
        });
      } else {
        next.push({ id: "iss", label: t("iss"), value: "—" });
      }

      setChips(next.slice(0, 4));
    } catch {
      /* keep prior chips */
    }
  }, [t]);

  useEffect(() => {
    if (!enabled) return;
    void load();
    const id = window.setInterval(() => void load(), 45_000);
    return () => window.clearInterval(id);
  }, [enabled, load]);

  if (!enabled || !chips.length) return null;

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-[3.25rem] z-40 flex justify-center px-3 sm:bottom-[5.75rem]",
        className,
      )}
      role="status"
      aria-label={t("aria")}
    >
      <div className="glass-panel-subtle dimension-pulse-strip pointer-events-auto flex max-w-full items-stretch gap-0 overflow-x-auto shadow-lg shadow-black/25">
        {chips.map((c, i) => (
          <div
            key={c.id}
            className={cn(
              "flex min-w-[5.5rem] flex-col justify-center px-2.5 py-1.5",
              i > 0 && "border-l border-white/8",
            )}
          >
            <span className="text-[9px] font-semibold uppercase tracking-wide text-zinc-500">
              {c.label}
            </span>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span
                className={cn(
                  "font-mono text-[11px] tabular-nums text-zinc-100",
                  c.up === true && "text-emerald-300/90",
                  c.up === false && "text-rose-300/90",
                )}
              >
                <FlipValue value={c.value} />
              </span>
              {c.spark && c.spark.length >= 2 ? (
                <MiniSpark values={c.spark} up={c.up} />
              ) : null}
            </div>
          </div>
        ))}
        <p className="hidden items-center border-l border-white/8 px-2 text-[8px] leading-tight text-zinc-600 sm:flex">
          {t("honesty")}
        </p>
      </div>
    </div>
  );
}
