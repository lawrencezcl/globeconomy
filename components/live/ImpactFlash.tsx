"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLivePulse } from "@/components/live/LivePulseContext";
import { cn } from "@/lib/utils";

type ImpactFlashProps = {
  /** When this value changes (e.g. latest quake id), trigger a flash. */
  quakeSignal?: string | number | null;
  liveOpsOpen?: boolean;
  onGlobeRingFlash?: () => void;
  className?: string;
};

export function ImpactFlash({
  quakeSignal = null,
  liveOpsOpen = false,
  onGlobeRingFlash,
  className,
}: ImpactFlashProps) {
  const { latestEvent } = useLivePulse();
  const [active, setActive] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const lastPulseTs = useRef<number | null>(null);
  const lastQuakeSignal = useRef<string | number | null>(null);
  const hadLiveOps = useRef(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  const fire = useCallback(() => {
    onGlobeRingFlash?.();
    if (reducedMotion) return;
    setActive(true);
    const id = window.setTimeout(() => setActive(false), 720);
    return () => window.clearTimeout(id);
  }, [onGlobeRingFlash, reducedMotion]);

  useEffect(() => {
    if (!latestEvent) return;
    if (lastPulseTs.current === latestEvent.ts) return;
    lastPulseTs.current = latestEvent.ts;
    return fire();
  }, [latestEvent, fire]);

  useEffect(() => {
    if (quakeSignal == null) return;
    if (lastQuakeSignal.current === null) {
      lastQuakeSignal.current = quakeSignal;
      return;
    }
    if (lastQuakeSignal.current === quakeSignal) return;
    lastQuakeSignal.current = quakeSignal;
    return fire();
  }, [quakeSignal, fire]);

  useEffect(() => {
    if (liveOpsOpen && !hadLiveOps.current) {
      hadLiveOps.current = true;
      return fire();
    }
    if (!liveOpsOpen) hadLiveOps.current = false;
  }, [liveOpsOpen, fire]);

  if (!active || reducedMotion) return null;

  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-0 z-[45] impact-flash-edge",
        className,
      )}
      aria-hidden
    />
  );
}