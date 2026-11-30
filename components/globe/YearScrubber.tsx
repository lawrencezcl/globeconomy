"use client";

import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";

type YearScrubberProps = {
  years: number[];
  year: number;
  onYearChange: (year: number) => void;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
};

export function YearScrubber({
  years,
  year,
  onYearChange,
  playing,
  onPlayingChange,
}: YearScrubberProps) {
  const t = useTranslations("yearScrubber");
  const min = years[0] ?? year;
  const max = years[years.length - 1] ?? year;

  return (
    <div className="pointer-events-auto glass-panel-subtle flex items-center gap-2.5 px-3 py-2">
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="h-8 w-8 shrink-0 p-0"
        onClick={() => onPlayingChange(!playing)}
        aria-label={playing ? t("pause") : t("play")}
        title={playing ? t("pause") : t("play")}
      >
        {playing ? (
          <Pause className="h-4 w-4" />
        ) : (
          <Play className="h-4 w-4" />
        )}
      </Button>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={year}
        onChange={(e) => onYearChange(Number(e.target.value))}
        className="h-1.5 w-[min(12rem,32vw)] cursor-pointer accent-sky-500"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={year}
        aria-label={t("scrubLabel")}
      />
      <span className="min-w-[3.5rem] rounded-md border border-sky-500/25 bg-sky-500/10 px-1.5 py-0.5 text-center font-mono text-sm tabular-nums text-sky-100">
        {year}
      </span>
    </div>
  );
}