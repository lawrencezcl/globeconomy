"use client";

import { Layers } from "lucide-react";
import { useTranslations } from "next-intl";
import type { LiveLayerKey, LiveLayerToggles } from "@/lib/cinema/types";
import { cn } from "@/lib/utils";

const LAYER_KEYS: LiveLayerKey[] = ["quakes", "weather", "iss", "cinema"];

type Props = {
  layers: LiveLayerToggles;
  onToggle: (key: LiveLayerKey) => void;
  className?: string;
};

export function LiveLayersBar({ layers, onToggle, className }: Props) {
  const t = useTranslations("live");

  return (
    <div
      className={cn(
        "glass-panel-subtle flex flex-col gap-1.5 p-2",
        className,
      )}
      role="group"
      aria-label={t("layersTitle")}
    >
      <span className="flex items-center gap-1.5 px-1 text-[10px] font-semibold uppercase tracking-wide text-sky-200/80">
        <Layers className="h-3.5 w-3.5" aria-hidden />
        {t("layersTitle")}
      </span>
      <div className="flex flex-wrap gap-1">
        {LAYER_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => onToggle(key)}
            className={cn(
              "cinema-layer-toggle rounded px-2 py-1 text-[11px] font-medium transition-colors",
              layers[key]
                ? "bg-sky-500/30 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.25)] motion-safe:toggle-glow-pulse"
                : "text-zinc-500 hover:text-zinc-200",
            )}
            aria-pressed={layers[key]}
          >
            {t(`layer_${key}`)}
          </button>
        ))}
      </div>
    </div>
  );
}