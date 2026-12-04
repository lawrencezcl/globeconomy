"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp, Compass, Hexagon, Table2 } from "lucide-react";
import {
  CIV_LENSES,
  CIV_LENS_MAP,
  NULL_HEX_HEXCOLOR,
  formatLensValue,
  type ContinuousScaleStats,
} from "@/lib/civ/lenses";
import type { CivLensGroup, CivLensId } from "@/lib/civ/types";
import { cn } from "@/lib/utils";

type Props = {
  activeLens: CivLensId;
  onSelectLens: (id: CivLensId) => void;
  stats: ContinuousScaleStats | null;
  hexVisible: boolean;
  onToggleHex: () => void;
  citiesVisible: boolean;
  onToggleCities: () => void;
  cityCount: number;
  hexCount: number;
  onOpenExplorer: () => void;
};

const GROUPS: CivLensGroup[] = ["yields", "infrastructure", "geography"];

export function CivLensLegendDock({
  activeLens,
  onSelectLens,
  stats,
  hexVisible,
  onToggleHex,
  citiesVisible,
  onToggleCities,
  cityCount,
  hexCount,
  onOpenExplorer,
}: Props) {
  const t = useTranslations("civ");
  const [collapsed, setCollapsed] = useState(false);
  const lensDef = CIV_LENS_MAP[activeLens] ?? CIV_LENS_MAP.gdpBn;
  const [activeGroup, setActiveGroup] = useState<CivLensGroup>(lensDef.group);

  const groupLenses = CIV_LENSES.filter((l) => l.group === activeGroup);
  const maxBin = stats ? Math.max(1, ...stats.bins) : 1;

  return (
    <div
      data-testid="civ-lens-dock"
      className="pointer-events-auto fixed bottom-10 left-3 z-[52] w-[min(calc(100vw-1.5rem),24rem)] rounded-xl border border-sky-400/25 bg-slate-950/92 text-slate-100 shadow-2xl sm:left-4"
    >
      {/* Top Bar of Dock */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <Hexagon className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
            <span className="truncate text-xs font-semibold text-white">
              {t(`lens_${lensDef.id}`)}
            </span>
          </div>
          <div className="mt-0.5 pl-5 text-[10px] font-mono tabular-nums text-slate-400">
            {hexCount.toLocaleString()} hex · {cityCount.toLocaleString()} cities
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenExplorer}
            className="inline-flex items-center gap-1 rounded-md bg-sky-500/20 px-2 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/30 whitespace-nowrap"
          >
            <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("explorerBtn")}</span>
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? t("expandLenses") : t("collapseLenses")}
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            {collapsed ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-2.5 p-3">
          {/* Layer visibility toggles + Group tabs */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-0.5">
              {GROUPS.map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setActiveGroup(grp)}
                  className={cn(
                    "rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap",
                    activeGroup === grp
                      ? "bg-sky-500/25 text-sky-100"
                      : "text-slate-400 hover:text-slate-200",
                  )}
                >
                  {t(`lensGroup_${grp}`)}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleHex}
                aria-pressed={hexVisible}
                className={cn(
                  "rounded-md border px-2 py-1 text-[11px] font-medium whitespace-nowrap",
                  hexVisible
                    ? "border-amber-400/40 bg-amber-500/15 text-amber-200"
                    : "border-white/10 text-slate-400 hover:text-white",
                )}
              >
                {t("toggleHexGrid")}
              </button>
              <button
                type="button"
                onClick={onToggleCities}
                aria-pressed={citiesVisible}
                className={cn(
                  "rounded-md border px-2 py-1 text-[11px] font-medium whitespace-nowrap",
                  citiesVisible
                    ? "border-sky-400/40 bg-sky-500/15 text-sky-200"
                    : "border-white/10 text-slate-400 hover:text-white",
                )}
              >
                {t("toggleCitySpires")}
              </button>
            </div>
          </div>

          {/* Lenses in selected group */}
          <div className="flex flex-wrap gap-1">
            {groupLenses.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => onSelectLens(l.id)}
                aria-pressed={activeLens === l.id}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap",
                  activeLens === l.id
                    ? "bg-amber-400/25 text-amber-100 ring-1 ring-amber-400/50"
                    : "bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white",
                )}
              >
                {t(`lens_${l.id}`)}
              </button>
            ))}
          </div>

          {/* Legend: Histogram + 6-stop ramp OR Categorical swatches + Honest Null swatch */}
          {lensDef.scale === "categorical" && lensDef.categories ? (
            <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5 text-[11px]">
              {lensDef.categories.map((cat) => (
                <div key={cat.key} className="flex items-center gap-1.5">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="text-slate-300">
                    {lensDef.id === "district"
                      ? t(`district_${cat.key}`)
                      : lensDef.id === "terrain"
                        ? t(`terrain_${cat.key}`)
                        : cat.key}
                  </span>
                </div>
              ))}
              <div className="flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: NULL_HEX_HEXCOLOR }}
                />
                <span className="text-slate-400">{t("noDataLabel")}</span>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 pt-0.5">
              {/* 12-bin Histogram */}
              {stats && (
                <div className="flex h-7 items-end gap-0.5 px-0.5" aria-hidden="true">
                  {stats.bins.map((count, i) => {
                    const hPct = Math.max(8, Math.round((count / maxBin) * 100));
                    const stopIdx = Math.min(lensDef.ramp.length - 1, Math.floor((i / 12) * lensDef.ramp.length));
                    return (
                      <div
                        key={i}
                        className="flex-1 rounded-t-xs"
                        style={{
                          height: `${hPct}%`,
                          backgroundColor: lensDef.ramp[stopIdx],
                        }}
                      />
                    );
                  })}
                </div>
              )}
              {/* 6-stop ramp bar */}
              <div
                className="h-2 w-full rounded-full"
                style={{
                  background: `linear-gradient(90deg, ${lensDef.ramp.join(", ")})`,
                }}
              />
              <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-slate-400">
                <span>
                  P2: {stats ? formatLensValue(stats.p02, lensDef, "—") : "—"}
                </span>
                <span className="flex items-center gap-1.5 text-slate-300">
                  <span
                    className="inline-block h-2 w-2 rounded-xs"
                    style={{ backgroundColor: NULL_HEX_HEXCOLOR }}
                  />
                  <span>
                    {t("noDataNeverZero", {
                      count: stats?.nullCount ?? 0,
                    })}
                  </span>
                </span>
                <span>
                  P98: {stats ? formatLensValue(stats.p98, lensDef, "—") : "—"}
                </span>
              </div>
            </div>
          )}

          <p className="flex items-center gap-1.5 text-[10px] text-slate-400">
            <Compass className="h-3 w-3 shrink-0 text-sky-400" aria-hidden="true" />
            <span>{t("hexClickHint")}</span>
          </p>
        </div>
      )}
    </div>
  );
}
