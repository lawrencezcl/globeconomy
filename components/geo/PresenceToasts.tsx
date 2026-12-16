"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { PresenceEvent } from "@/lib/geo/types";
import { cn } from "@/lib/utils";

const TOAST_MS = 4800;

type PresenceToastsProps = {
  latest: PresenceEvent | null;
  /** Suppress toast for our own light-up (handled inline). */
  suppressIso?: string | null;
};

export function PresenceToasts({
  latest,
  suppressIso,
}: PresenceToastsProps) {
  const t = useTranslations("geo");
  const [toast, setToast] = useState<PresenceEvent | null>(null);

  useEffect(() => {
    if (!latest) return;
    if (suppressIso && latest.iso3 === suppressIso) return;
    setToast(latest);
    const id = window.setTimeout(() => setToast(null), TOAST_MS);
    return () => window.clearTimeout(id);
  }, [latest, suppressIso]);

  if (!toast) return null;

  return (
    <div
      className="pointer-events-none absolute right-3 top-[8.5rem] z-50 max-w-xs sm:right-4"
      role="status"
    >
      <div
        className={cn(
          "rounded-lg border border-amber-400/30 bg-amber-950/80 px-3 py-2 shadow-lg backdrop-blur-md",
        )}
      >
        <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-200/90">
          {t("presenceToast")}
        </p>
        <p className="mt-1 text-xs leading-snug text-amber-50">
          {toast.headline}
        </p>
      </div>
    </div>
  );
}
