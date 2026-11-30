"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { LivingRadar } from "@/components/live/LivingRadar";
import { RealtimeDimensions } from "@/components/live/RealtimeDimensions";
import type { RadarProfile } from "@/lib/living-radar";
import { getWorldMedianProfile } from "@/lib/living-radar";
import { LiveSkeletonBlocks } from "@/components/live/LiveSkeletonBlocks";
import { cn } from "@/lib/utils";

type LivingBoardProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isoA3: string | null;
  countryName: string | null;
  side?: "right" | "bottom";
};

export type LivingBoardContentProps = {
  isoA3: string | null;
  countryName: string | null;
  enabled?: boolean;
  compact?: boolean;
  showHeader?: boolean;
  className?: string;
};

export function LivingBoardContent({
  isoA3,
  countryName,
  enabled = true,
  compact = false,
  showHeader = true,
  className,
}: LivingBoardContentProps) {
  const t = useTranslations("living");
  const [world, setWorld] = useState<RadarProfile>(() =>
    getWorldMedianProfile(),
  );
  const [country, setCountry] = useState<RadarProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    setWorld(getWorldMedianProfile());
    if (!isoA3 || !enabled) {
      setCountry(null);
      setLoading(false);
      setLoadError(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(false);
    void (async () => {
      try {
        const res = await fetch(`/api/living/${encodeURIComponent(isoA3)}`);
        if (!res.ok) {
          if (!cancelled) {
            setLoadError(true);
            setLoading(false);
          }
          return;
        }
        const json = (await res.json()) as {
          radar: { world: RadarProfile; country: RadarProfile | null };
        };
        if (!cancelled) {
          setWorld(json.radar.world);
          setCountry(json.radar.country);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setLoadError(true);
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isoA3, enabled]);

  const title =
    isoA3 && countryName
      ? t("boardTitleCountry", { name: countryName })
      : t("boardTitleWorld");

  return (
    <div className={cn("space-y-4", compact ? "px-0" : "px-1", className)}>
      {showHeader &&
        (compact ? (
          <p className="text-xs font-medium text-sky-100">{title}</p>
        ) : (
          <div>
            <h3 className="text-sm font-semibold text-sky-50">{title}</h3>
            <p className="mt-0.5 text-[10px] leading-snug text-zinc-500">
              {t("boardSubtitle")}
            </p>
          </div>
        ))}
      {loading ? (
        <LiveSkeletonBlocks rows={3} label={t("loading")} />
      ) : loadError ? (
        <p className="rounded-lg border border-amber-500/25 bg-amber-950/35 p-3 text-xs text-amber-100/90">
          {t("loadError")}
        </p>
      ) : (
        <LivingRadar world={world} country={country} />
      )}
      {isoA3 ? (
        <RealtimeDimensions iso={isoA3} />
      ) : (
        <p className="glass-panel-subtle rounded-lg p-3 text-xs text-zinc-500">
          {t("selectCountryHint")}
        </p>
      )}
    </div>
  );
}

export function LivingBoard({
  open,
  onOpenChange,
  isoA3,
  countryName,
  side = "bottom",
}: LivingBoardProps) {
  const t = useTranslations("living");

  const title =
    isoA3 && countryName
      ? t("boardTitleCountry", { name: countryName })
      : t("boardTitleWorld");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={side}
        className="max-h-[92vh] w-full overflow-y-auto border-teal-500/20 sm:max-w-lg"
      >
        <SheetHeader>
          <SheetTitle className="text-sky-50">{title}</SheetTitle>
          <SheetDescription>{t("boardSubtitle")}</SheetDescription>
        </SheetHeader>
        <div className="space-y-5 px-6 pb-8">
          <LivingBoardContent
            isoA3={isoA3}
            countryName={countryName}
            enabled={open}
            showHeader={false}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}