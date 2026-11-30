"use client";

import { useTranslations } from "next-intl";
import {
  listInsightPresets,
  type InsightPreset,
} from "@/lib/insights";

type InsightsPanelProps = {
  onApply: (preset: InsightPreset) => void;
};

export function InsightsPanel({ onApply }: InsightsPanelProps) {
  const t = useTranslations("insights");
  const items = listInsightPresets();

  return (
    <div className="space-y-2">
      <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
        {t("heading")}
      </p>
      <ul className="max-h-[min(50vh,20rem)] space-y-2 overflow-y-auto pr-1">
        {items.map((preset) => (
          <li key={preset.id}>
            <button
              type="button"
              className="w-full rounded-md border border-white/10 bg-white/5 px-3 py-2 text-left transition hover:border-sky-500/40 hover:bg-white/10"
              onClick={() => onApply(preset)}
            >
              <p className="text-sm font-medium text-zinc-50">
                {t(presetKey(preset.titleKey))}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                {t(descKey(preset.descriptionKey))}
              </p>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function presetKey(full: string): string {
  const m = full.match(/insights\.([^.]+)\.title$/);
  return m ? `${m[1]}.title` : full;
}

function descKey(full: string): string {
  const m = full.match(/insights\.([^.]+)\.description$/);
  return m ? `${m[1]}.description` : full;
}