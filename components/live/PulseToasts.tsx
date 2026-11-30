"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useLivePulse } from "@/components/live/LivePulseContext";
import type { PulseEvent } from "@/lib/realtime";
import { cn } from "@/lib/utils";

const TOAST_MS = 5200;

export function PulseToasts() {
  const t = useTranslations("live");
  const { latestEvent } = useLivePulse();
  const [toast, setToast] = useState<PulseEvent | null>(null);

  useEffect(() => {
    if (!latestEvent || latestEvent.type !== "release") return;

    setToast(latestEvent);
    const id = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(id);
  }, [latestEvent]);

  if (!toast) return null;

  return (
    <div
      className="pointer-events-none absolute right-3 top-[4.5rem] z-50 max-w-sm sm:right-4"
      role="status"
    >
      <div
        className="pointer-events-auto rounded-lg border border-amber-400/35 bg-amber-950/85 px-3 py-2 shadow-lg backdrop-blur-md"
      >
        <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-200/90">
          {t("releaseToast")}
        </p>
        <p className="mt-1 text-xs leading-snug text-amber-50">{toast.headline}</p>
        <p className="mt-1 text-[10px] text-amber-200/60">{t("simulatedNote")}</p>
      </div>
    </div>
  );
}