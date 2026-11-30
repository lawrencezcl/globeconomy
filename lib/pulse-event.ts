import type { MetricId } from "@/lib/deep";

export type PulseEventType = "tick" | "release" | "insight";

/** Simulated live pulse event streamed from `/api/pulse` (WDI snapshot + random walk). */
export type PulseEvent = {
  type: PulseEventType;
  iso3: string;
  metricId: MetricId;
  value: number;
  delta?: number;
  year: number;
  ts: number;
  headline: string;
};