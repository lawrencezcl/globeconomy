"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { MapPin, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

type HomeCountryBannerProps = {
  countryName: string;
  iso3: string;
  city?: string | null;
  source: string;
  lit: boolean;
  lighting?: boolean;
  onConfirm: () => void;
  onLight: () => void;
  onChange: () => void;
  onDismiss: () => void;
  className?: string;
};

export function HomeCountryBanner({
  countryName,
  iso3,
  city,
  source,
  lit,
  lighting,
  onConfirm,
  onLight,
  onChange,
  onDismiss,
  className,
}: HomeCountryBannerProps) {
  const t = useTranslations("geo");
  const place =
    city && source === "cloudflare"
      ? t("placeWithCity", { city, country: countryName })
      : countryName;

  return (
    <div
      role="region"
      aria-label={t("bannerLabel")}
      className={cn(
        "pointer-events-auto absolute left-1/2 top-[4.35rem] z-50 w-[min(100%-1.5rem,28rem)] -translate-x-1/2 rounded-lg border border-sky-400/30 bg-slate-950/90 px-3 py-2.5 shadow-lg backdrop-blur-md sm:top-[4.6rem]",
        className,
      )}
    >
      <div className="flex items-start gap-2">
        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-sky-50">
            {t("locatedAs", { place })}
          </p>
          <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
            {t("accuracyNote")}
            <span className="ml-1 text-zinc-500">({iso3})</span>
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              className="h-7 bg-sky-500/90 px-2.5 text-xs text-white hover:bg-sky-400"
              onClick={onConfirm}
            >
              {t("confirmHome")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-7 gap-1 border border-amber-400/25 bg-amber-950/50 px-2.5 text-xs text-amber-100"
              disabled={lit || lighting}
              onClick={onLight}
            >
              <Sparkles className="h-3 w-3" />
              {lit ? t("alreadyLit") : t("lightUp")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs text-zinc-400 hover:text-zinc-200"
              onClick={onChange}
            >
              {t("changeCountry")}
            </Button>
          </div>
        </div>
        <button
          type="button"
          className="rounded p-1 text-zinc-500 hover:bg-white/5 hover:text-zinc-300"
          aria-label={t("dismiss")}
          onClick={onDismiss}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
