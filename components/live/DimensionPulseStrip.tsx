"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { FlipValue } from "@/components/live/FlipValue";
import { MiniSpark } from "@/components/live/MiniSpark";
import { cn } from "@/lib/utils";
import type { LiveBundle } from "@/lib/live-sources";
import type { MarketsPayload } from "@/lib/markets/aggregate";
import type { MacroPredictionMarket } from "@/lib/open-apis/polymarket";

type Chip = {
  id: string;
  label: string;
  value: string;
  up?: boolean;
  spark?: number[];
};

export function DimensionPulseStrip({
  enabled = true,
  className,
}: {
  enabled?: boolean;
  className?: string;
}) {
  const t = useTranslations("dimensions");
  const [chips, setChips] = useState<Chip[]>([]);

  const load = useCallback(async () => {
    try {
      const [mRes, lRes, pRes] = await Promise.all([
        fetch("/api/markets?region=americas", { cache: "no-store" }),
        fetch("/api/live", { cache: "no-store" }),
        fetch("/api/polymarket", { cache: "no-store" }),
      ]);
      const markets = mRes.ok ? ((await mRes.json()) as MarketsPayload) : null;
      const live = lRes.ok ? ((await lRes.json()) as LiveBundle) : null;
      const poly = pRes.ok
        ? ((await pRes.json()) as { items?: MacroPredictionMarket[] })
        : null;

      const next: Chip[] = [];

      const eq = markets?.equities?.[0];
      if (eq && eq.changePct != null) {
        const sign = eq.changePct > 0 ? "+" : "";
        next.push({
          id: "eq",
          label: t("equities"),
          value: `${sign}${eq.changePct.toFixed(2)}%`,
          up: eq.changePct >= 0,
          spark: eq.spark,
        });
      } else {
        next.push({ id: "eq", label: t("equities"), value: "—" });
      }

      const fx = markets?.fx?.[0];
      next.push({
        id: "fx",
        label: t("fx"),
        value:
          fx?.price != null
            ? `${fx.name} ${fx.price.toFixed(fx.price >= 100 ? 2 : 4)}`
            : "—",
      });

      const fg = live?.sentiment?.fearGreed;
      if (fg) {
        next.push({
          id: "fg",
          label: "Fear & Greed",
          value: `${fg.value} · ${fg.classification}`,
          up: fg.value >= 55 ? true : fg.value <= 30 ? false : undefined,
        });
      }

      const topPoly = poly?.items?.[0];
      if (topPoly) {
        const shortQ =
          topPoly.title.length > 22
            ? `${topPoly.title.slice(0, 20)}…`
            : topPoly.title;
        next.push({
          id: "poly",
          label: t("macroOdds"),
          value: `${shortQ} ${topPoly.probabilityPct.toFixed(0)}%`,
          up: topPoly.probabilityPct >= 50,
        });
      }

      const kp = live?.spaceWeather?.kp;
      if (kp != null) {
        next.push({
          id: "kp",
          label: "Kp",
          value: `Kp ${kp.toFixed(1)}`,
          up: kp < 4,
        });
      }

      setChips(next.slice(0, 5));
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
        "pointer-events-none absolute inset-x-0 bottom-10 z-30 flex justify-center px-3 sm:bottom-11 xl:left-[26rem] xl:right-[9.5rem]",
        className,
      )}
      role="status"
      aria-label={t("aria")}
    >
      <div className="glass-panel-subtle dimension-pulse-strip pointer-events-auto flex max-w-full min-w-0 items-stretch overflow-x-auto shadow-lg shadow-black/25 max-xl:hidden">
        {chips.map((c, i) => (
          <div
            key={c.id}
            className={cn(
              "flex shrink-0 flex-col justify-center px-2.5 py-1.5",
              i > 0 && "border-l border-white/8",
            )}
          >
            <span className="text-[9px] font-semibold uppercase tracking-wide text-zinc-400">
              {c.label}
            </span>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span
                className={cn(
                  "font-mono text-[11px] tabular-nums text-zinc-100 whitespace-nowrap",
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
      </div>
    </div>
  );
}
