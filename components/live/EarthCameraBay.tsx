"use client";

import { useMemo, useState } from "react";
import { Camera, ExternalLink, Satellite } from "lucide-react";
import { useTranslations } from "next-intl";
import { camForCountry } from "@/lib/cinema/city-cams";
import { HoloFrame } from "@/components/live/HoloFrame";
import { cn } from "@/lib/utils";

type Tab = "satellite" | "city";

type Props = {
  isoA3: string | null;
  className?: string;
};

function gibsSnapshotUrl(): string {
  const day = new Date().toISOString().slice(0, 10);
  const params = new URLSearchParams({
    REQUEST: "GetSnapshot",
    TIME: day,
    layers: "VIIRS_SNPP_CorrectedReflectance_TrueColor",
    bbox: "-180,-90,180,90",
    epsg: "4326",
    format: "image/jpeg",
    width: "640",
    height: "320",
  });
  return `https://wvs.earthdata.nasa.gov/api/v1/snapshot?${params.toString()}`;
}

const RAINVIEWER_EMBED =
  "https://www.rainviewer.com/map.html?loc=20,0,2&oFa=0&oC=0&oU=0&oCS=1&oF=0&oAP=0&c=1&o=83&lm=0&th=0&sm=1&sn=1";

export function EarthCameraBay({ isoA3, className }: Props) {
  const t = useTranslations("cinema");
  const [tab, setTab] = useState<Tab>("satellite");
  const [embedFailed, setEmbedFailed] = useState(false);

  const cam = useMemo(() => camForCountry(isoA3), [isoA3]);
  const gibsUrl = useMemo(() => gibsSnapshotUrl(), []);

  const youtubeSrc = cam.youtubeEmbedId
    ? `https://www.youtube-nocookie.com/embed/${cam.youtubeEmbedId}?autoplay=0&mute=1`
    : null;

  return (
    <HoloFrame
      className={cn(
        "glass-panel cinema-panel-glow pointer-events-auto w-[min(100vw-1.5rem,22rem)] overflow-hidden",
        className,
      )}
      innerClassName="flex flex-col"
    >
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <span className="flex items-center gap-2 text-xs font-semibold text-sky-100">
          <Camera className="h-4 w-4 text-sky-300" aria-hidden />
          {t("earthCameraTitle")}
        </span>
        <div className="flex gap-1 rounded-md bg-black/40 p-0.5">
          {(["satellite", "city"] as Tab[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setEmbedFailed(false);
              }}
              className={cn(
                "rounded px-2 py-0.5 text-[10px] font-medium",
                tab === id
                  ? "bg-sky-500/25 text-sky-100"
                  : "text-zinc-500 hover:text-zinc-300",
              )}
            >
              {id === "satellite" ? t("tabSatellite") : t("tabCityCams")}
            </button>
          ))}
        </div>
      </div>

      <div className="relative aspect-video w-full bg-black/80">
        {tab === "satellite" ? (
          <>
            <img
              src={gibsUrl}
              alt={t("satelliteAlt")}
              className="h-full w-full object-cover"
              loading="lazy"
              decoding="async"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = "none";
              }}
            />
            <iframe
              title={t("radarTitle")}
              src={RAINVIEWER_EMBED}
              className="absolute inset-0 h-full w-full border-0 opacity-0 transition-opacity duration-500 hover:opacity-100"
              loading="lazy"
              sandbox="allow-scripts allow-same-origin"
            />
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent px-2 py-1.5 text-[9px] text-zinc-400">
              <Satellite
                className="mr-1 inline h-3 w-3 text-sky-400"
                aria-hidden
              />
              {t("satelliteSource")}
            </div>
          </>
        ) : youtubeSrc && !embedFailed ? (
          <iframe
            title={`${cam.city} live`}
            src={youtubeSrc}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            loading="lazy"
            onError={() => setEmbedFailed(true)}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
            <p className="text-sm font-medium text-zinc-200">{cam.city}</p>
            <p className="text-[10px] text-zinc-500">{cam.attribution}</p>
            <a
              href={cam.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-950/50 px-3 py-1.5 text-xs text-sky-200 hover:bg-sky-900/60"
            >
              {t("openLiveCam")}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </div>

      {tab === "city" && (
        <p className="border-t border-white/8 px-3 py-2 text-[9px] leading-snug text-zinc-500">
          {t("camAttribution", { city: cam.city, source: cam.attribution })}
        </p>
      )}
    </HoloFrame>
  );
}