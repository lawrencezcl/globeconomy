"use client";

import { useTranslations } from "next-intl";

export function GlobeLoading() {
  const brand = useTranslations("brand");
  const t = useTranslations("globe");

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#030712]">
      <div className="aurora-orb pointer-events-none absolute inset-0 opacity-60" aria-hidden />
      <p
        className="shimmer-text relative text-2xl font-semibold tracking-[0.2em] text-zinc-200 sm:text-3xl"
        aria-busy="true"
      >
        {brand("name")}
      </p>
      <p className="text-xs text-zinc-500 motion-safe:animate-pulse">{t("loading")}</p>
    </div>
  );
}