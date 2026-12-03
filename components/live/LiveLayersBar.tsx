"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import type { LiveLayerKey, LiveLayerToggles } from "@/lib/cinema/types";
import { cn } from "@/lib/utils";

const QUICK_KEYS: LiveLayerKey[] = [
  "quakes",
  "eonet",
  "maritime",
  "iss",
  "daynight",
];

const LAYER_GROUPS: {
  groupKey: "layerGroupGeo" | "layerGroupTrade" | "layerGroupMacro" | "layerGroupVisual";
  keys: LiveLayerKey[];
}[] = [
  {
    groupKey: "layerGroupGeo",
    keys: ["quakes", "eonet", "iss", "weather", "aurora"],
  },
  {
    groupKey: "layerGroupTrade",
    keys: ["maritime", "tradearcs", "commodities", "feargreed", "capitals"],
  },
  {
    groupKey: "layerGroupMacro",
    keys: ["imfgrowth", "imfca", "imfcpi", "air"],
  },
  {
    groupKey: "layerGroupVisual",
    keys: ["daynight", "bloom", "cinema"],
  },
];

type Props = {
  layers: LiveLayerToggles;
  onToggle: (key: LiveLayerKey) => void;
  className?: string;
};

export function LiveLayersBar({ layers, onToggle, className }: Props) {
  const t = useTranslations("live");
  const [expanded, setExpanded] = useState(false);

  const activeCount = Object.values(layers).filter(Boolean).length;

  return (
    <div
      className={cn("relative w-full", className)}
      role="group"
      aria-label={t("layersTitle")}
    >
      <div className="glass-panel-subtle flex flex-col gap-1.5 p-2">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wide text-sky-200/85">
            <Layers className="h-3.5 w-3.5 text-sky-400" aria-hidden />
            {t("layersTitle")}
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-sky-300 hover:bg-white/10"
          >
            <span>
              {t("layersButton")} ({activeCount})
            </span>
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden />
            )}
          </button>
        </div>

        <div className="flex flex-wrap gap-1">
          {QUICK_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onToggle(key)}
              className={cn(
                "cinema-layer-toggle whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors",
                layers[key]
                  ? "bg-sky-500/30 text-sky-100 shadow-[0_0_10px_rgba(56,189,248,0.25)]"
                  : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200",
              )}
              aria-pressed={layers[key]}
            >
              {t(`layer_${key}`)}
            </button>
          ))}
        </div>
      </div>

      {expanded && (
        <div className="glass-panel mt-1.5 w-[min(calc(100vw-1.5rem),25rem)] space-y-2.5 p-3 shadow-2xl">
          {LAYER_GROUPS.map((grp) => (
            <div key={grp.groupKey} className="space-y-1">
              <p className="text-[10px] font-medium text-zinc-400">
                {t(grp.groupKey)}
              </p>
              <div className="flex flex-wrap gap-1">
                {grp.keys.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onToggle(key)}
                    aria-pressed={layers[key]}
                    className={cn(
                      "whitespace-nowrap shrink-0 rounded px-2 py-1 text-[11px] font-medium transition-colors",
                      layers[key]
                        ? "bg-sky-500/30 text-sky-100 ring-1 ring-sky-400/40"
                        : "bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-200",
                    )}
                  >
                    {t(`layer_${key}`)}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
