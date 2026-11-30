"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Clapperboard, LineChart, Radio, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LiveOpsPanelContent } from "@/components/live/LiveOpsPanel";
import { EarthCameraBay } from "@/components/live/EarthCameraBay";
import { LivingPowerStrip } from "@/components/live/LivingPowerStrip";
import { LivingBoardContent } from "@/components/live/LivingBoard";
import { RegionalMarketsBoard } from "@/components/live/RegionalMarketsBoard";
import { FinanceNewsRail } from "@/components/live/FinanceNewsRail";
import { cn } from "@/lib/utils";
import type { MarketRegion } from "@/lib/markets/regions";

export type CommandCenterTab = "ops" | "markets" | "cinema" | "living";

export type CommandCenterDockProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tab: CommandCenterTab;
  onTabChange: (tab: CommandCenterTab) => void;
  isoA3: string | null;
  countryName: string | null;
  marketsRegion?: MarketRegion;
};

const TABS: { id: CommandCenterTab; icon: typeof Radio }[] = [
  { id: "ops", icon: Radio },
  { id: "markets", icon: LineChart },
  { id: "cinema", icon: Clapperboard },
  { id: "living", icon: Sparkles },
];

function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

export function useCommandCenterShortcut(
  onOpen: () => void,
  enabled = true,
) {
  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key !== "l" && e.key !== "L") return;
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      onOpen();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onOpen, enabled]);
}

export function CommandCenterDock({
  open,
  onOpenChange,
  tab,
  onTabChange,
  isoA3,
  countryName,
  marketsRegion,
}: CommandCenterDockProps) {
  const t = useTranslations("commandCenter");
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const apply = () => setMobile(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  if (!open) return null;

  return (
    <div
      className={cn(
        "pointer-events-auto z-[58] flex flex-col command-dock-shell motion-safe:animate-slide-up",
        mobile
          ? "fixed inset-x-0 bottom-0 max-h-[48vh] rounded-t-2xl border-t border-sky-400/20"
          : "absolute bottom-4 right-3 w-[min(100vw-1.5rem,26rem)] sm:right-4 sm:bottom-[6.5rem]",
      )}
      role="region"
      aria-label={t("title")}
    >
      <div
        className={cn(
          "glass-panel command-dock-glass flex min-h-0 flex-1 flex-col overflow-hidden shadow-2xl shadow-black/50",
          mobile && "rounded-t-2xl",
        )}
      >
        <header className="flex shrink-0 items-center gap-2 border-b border-sky-400/10 px-2 py-2">
          <span className="hidden shrink-0 px-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500 sm:inline">
            {t("title")}
          </span>
          <div
            className="flex min-w-0 flex-1 justify-center gap-0.5 sm:justify-start"
            role="tablist"
          >
            {TABS.map(({ id, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={cn(
                  "command-dock-tab flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-medium transition-colors",
                  tab === id
                    ? "bg-sky-500/20 text-sky-100"
                    : "text-zinc-500 hover:bg-white/5 hover:text-zinc-200",
                )}
                onClick={() => onTabChange(id)}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span>{t(`tab_${id}`)}</span>
                {tab === id ? (
                  <span className="command-dock-tab-indicator" aria-hidden />
                ) : null}
              </button>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 w-8 shrink-0 p-0 text-zinc-400 hover:text-white"
            onClick={() => onOpenChange(false)}
            aria-label={t("close")}
          >
            <X className="h-4 w-4" />
          </Button>
        </header>

        <div
          key={tab}
          className={cn(
            "min-h-0 flex-1 overflow-y-auto px-3 py-3 motion-safe:animate-fade-in",
            mobile
              ? "max-h-[calc(48vh-3.25rem)]"
              : tab === "markets"
                ? "max-h-[min(76dvh,44rem)]"
                : "max-h-[min(52dvh,28rem)]",
          )}
          role="tabpanel"
          id={`command-center-panel-${tab}`}
        >
          {tab === "ops" ? (
            <div className="px-0.5">
              <LiveOpsPanelContent embedded className="px-0" />
            </div>
          ) : null}
          {tab === "markets" ? (
            <div className="flex flex-col gap-3 px-0.5">
              <RegionalMarketsBoard
                open={open && tab === "markets"}
                onOpenChange={(next) => {
                  if (!next) onOpenChange(false);
                }}
                embedded
                preferredRegion={marketsRegion}
              />
              <FinanceNewsRail layout="vertical" />
            </div>
          ) : null}
          {tab === "cinema" ? (
            <div className="flex flex-col gap-2">
              <EarthCameraBay
                isoA3={isoA3}
                className="w-full max-w-none shadow-none"
              />
              <LivingPowerStrip
                isoA3={isoA3}
                countryName={countryName}
                className="w-full"
              />
            </div>
          ) : null}
          {tab === "living" ? (
            <LivingBoardContent
              isoA3={isoA3}
              countryName={countryName}
              enabled={open && tab === "living"}
              compact
              showHeader
            />
          ) : null}
        </div>

        <p className="shrink-0 border-t border-white/8 px-3 py-1.5 text-center text-[9px] text-zinc-600">
          {t("shortcutHint")}
        </p>
      </div>
    </div>
  );
}
