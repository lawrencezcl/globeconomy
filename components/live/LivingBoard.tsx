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

type LivingBoardProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isoA3: string | null;
  countryName: string | null;
  side?: "right" | "bottom";
};

export function LivingBoard({
  open,
  onOpenChange,
  isoA3,
  countryName,
  side = "bottom",
}: LivingBoardProps) {
  const t = useTranslations("living");
  const [world, setWorld] = useState<RadarProfile>(() =>
    getWorldMedianProfile(),
  );
  const [country, setCountry] = useState<RadarProfile | null>(null);

  useEffect(() => {
    setWorld(getWorldMedianProfile());
    if (!isoA3 || !open) {
      setCountry(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/living/${encodeURIComponent(isoA3)}`);
        if (!res.ok) return;
        const json = (await res.json()) as {
          radar: { world: RadarProfile; country: RadarProfile | null };
        };
        if (!cancelled) {
          setWorld(json.radar.world);
          setCountry(json.radar.country);
        }
      } catch {
        /* client fallback: world-only */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isoA3, open]);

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
          <LivingRadar world={world} country={country} />
          {isoA3 ? (
            <RealtimeDimensions iso={isoA3} />
          ) : (
            <p className="rounded-lg border border-white/5 bg-zinc-900/40 p-3 text-xs text-zinc-500">
              {t("selectCountryHint")}
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}