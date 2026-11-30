"use client";

import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import { usePulseFeed, type PulseEvent } from "@/lib/realtime";

export type LivePulseContextValue = {
  latestPulseIso3: string | null;
  latestEvent: PulseEvent | null;
  events: PulseEvent[];
  connected: boolean;
};

const LivePulseContext = createContext<LivePulseContextValue | null>(null);

export function LivePulseProvider({ children }: { children: ReactNode }) {
  const { events, latest, connected } = usePulseFeed();

  const value = useMemo(
    () => ({
      latestPulseIso3: latest?.iso3 ?? null,
      latestEvent: latest,
      events,
      connected,
    }),
    [latest, events, connected],
  );

  return (
    <LivePulseContext.Provider value={value}>
      {children}
    </LivePulseContext.Provider>
  );
}

export function useLivePulse(): LivePulseContextValue {
  const ctx = useContext(LivePulseContext);
  if (!ctx) {
    throw new Error("useLivePulse must be used within LivePulseProvider");
  }
  return ctx;
}