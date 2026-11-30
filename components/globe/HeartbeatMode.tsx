"use client";

import { Activity } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type HeartbeatModeProps = {
  active: boolean;
  onToggle: () => void;
};

export function HeartbeatMode({ active, onToggle }: HeartbeatModeProps) {
  const t = useTranslations("surprise");

  return (
    <Button
      type="button"
      size="sm"
      variant={active ? "default" : "secondary"}
      className={cn(
        "h-8 gap-1.5 border border-white/10 bg-black/50 px-2.5 backdrop-blur-md",
        active && "border-sky-400/40 bg-sky-500/20 text-sky-100",
      )}
      onClick={onToggle}
      aria-pressed={active}
      title={t("heartbeatHint")}
    >
      <Activity className={cn("h-4 w-4", active && "animate-pulse")} />
      <span className="text-[11px] font-medium">{t("heartbeat")}</span>
    </Button>
  );
}