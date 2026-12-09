import {
  CHOROPLETH_METRIC_IDS,
  getDeepCountry,
  getRanking,
  getSeries,
  listDeepCountries,
  type MetricId,
} from "@/lib/deep-server";
import type { PulseEvent, PulseEventType } from "@/lib/pulse-event";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TICK_MS_MIN = 2000;
const TICK_MS_MAX = 3000;
const KEEPALIVE_MS = 15_000;

const liveValues = new Map<string, number>();

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function jitterMs(): number {
  return (
    TICK_MS_MIN + Math.floor(Math.random() * (TICK_MS_MAX - TICK_MS_MIN + 1))
  );
}

function seriesKey(iso3: string, metricId: MetricId): string {
  return `${iso3}:${metricId}`;
}

function latestActualPoint(iso3: string, metricId: MetricId) {
  const series = getSeries(iso3, metricId).filter((p) => !p.isForecast);
  if (!series.length) return null;
  return series[series.length - 1];
}

function stepSizeFor(metricId: MetricId, anchor: number): number {
  if (metricId === "gdpUsd" || metricId === "population") return anchor * 0.0008;
  if (metricId === "gdpPerCapitaUsd" || metricId === "gdpPerCapitaPppUsd")
    return Math.max(anchor * 0.0015, 5);
  return Math.max(Math.abs(anchor) * 0.02, 0.01);
}

function formatDemoValue(metricId: MetricId, value: number): string {
  if (metricId === "gdpUsd") return `${(value / 1e12).toFixed(3)}T USD`;
  if (metricId === "population") return `${(value / 1e6).toFixed(2)}M`;
  if (metricId.includes("Pct") || metricId === "gdpGrowthPct")
    return `${value.toFixed(2)}%`;
  if (
    metricId === "gdpPerCapitaUsd" ||
    metricId === "gdpPerCapitaPppUsd" ||
    metricId === "gniPerCapitaUsd"
  )
    return `$${Math.round(value).toLocaleString("en-US")}`;
  if (metricId === "lifeExpectancy") return `${value.toFixed(1)} yrs`;
  return value.toFixed(2);
}

function headlineFor(
  type: PulseEventType,
  iso3: string,
  metricId: MetricId,
  value: number,
  delta: number | undefined,
  year: number,
): string {
  const country = getDeepCountry(iso3)?.name ?? iso3;
  const formatted = formatDemoValue(metricId, value);
  const deltaStr =
    delta != null && Number.isFinite(delta)
      ? ` (${delta >= 0 ? "+" : ""}${formatDemoValue(metricId, delta)})`
      : "";

  if (type === "release") {
    return `[Demo] Simulated release — ${country} ${metricId} (${year}): ${formatted}`;
  }
  if (type === "insight") {
    return `[Demo] Insight — ${country} ${metricId} pulse ${formatted}${deltaStr}`;
  }
  return `[Demo] Live tick — ${country} ${metricId}: ${formatted}${deltaStr}`;
}

function eligiblePairs(): { iso3: string; metricId: MetricId; year: number; anchor: number }[] {
  const countries = listDeepCountries();
  const pairs: {
    iso3: string;
    metricId: MetricId;
    year: number;
    anchor: number;
  }[] = [];

  for (const c of countries) {
    for (const metricId of CHOROPLETH_METRIC_IDS) {
      const point = latestActualPoint(c.iso3, metricId);
      if (point && Number.isFinite(point.value)) {
        pairs.push({
          iso3: c.iso3,
          metricId,
          year: point.year,
          anchor: point.value,
        });
      }
    }
  }
  return pairs;
}

function nextEvent(tickIndex: number): PulseEvent | null {
  const pairs = eligiblePairs();
  if (!pairs.length) return null;

  let type: PulseEventType = "tick";
  if (tickIndex > 0 && tickIndex % 11 === 0) type = "release";
  else if (tickIndex > 0 && tickIndex % 7 === 0) type = "insight";

  let iso3: string;
  let metricId: MetricId;
  let year: number;
  let anchor: number;

  if (type === "insight") {
    const metric = pick(CHOROPLETH_METRIC_IDS);
    const ranking = getRanking(metric, undefined, "desc", 10);
    if (ranking.length) {
      const row = pick(ranking);
      iso3 = row.iso3;
      metricId = metric;
      year = row.year;
      anchor = row.value;
    } else {
      const p = pick(pairs);
      ({ iso3, metricId, year, anchor } = p);
    }
  } else {
    const p = pick(pairs);
    ({ iso3, metricId, year, anchor } = p);
  }

  const key = seriesKey(iso3, metricId);
  let value = liveValues.get(key);
  if (value == null) value = anchor;

  const step = stepSizeFor(metricId, anchor);
  const delta = (Math.random() - 0.5) * step * 2;
  value = value + delta;
  const meanRevert = (anchor - value) * 0.08;
  value = value + meanRevert;
  liveValues.set(key, value);

  const ts = Date.now();
  return {
    type,
    iso3,
    metricId,
    value,
    delta: type === "tick" ? delta : undefined,
    year,
    ts,
    headline: headlineFor(type, iso3, metricId, value, delta, year),
  };
}

function sseChunk(event: PulseEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function GET(request: Request) {
  const pairs = eligiblePairs();
  if (!pairs.length) {
    return new Response("No deep data for pulse simulation", { status: 503 });
  }

  let tickIndex = 0;
  let tickTimer: ReturnType<typeof setTimeout> | null = null;
  let keepaliveTimer: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (tickTimer) clearTimeout(tickTimer);
        if (keepaliveTimer) clearInterval(keepaliveTimer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      const scheduleTick = () => {
        if (closed) return;
        const event = nextEvent(tickIndex);
        tickIndex += 1;
        if (event) {
          controller.enqueue(encoder.encode(sseChunk(event)));
        }
        tickTimer = setTimeout(scheduleTick, jitterMs());
      };

      controller.enqueue(
        encoder.encode(
          `: globeconomy demo pulse — simulated micro-ticks on WDI snapshot\n\n`,
        ),
      );

      const first = nextEvent(tickIndex);
      tickIndex += 1;
      if (first) controller.enqueue(encoder.encode(sseChunk(first)));

      tickTimer = setTimeout(scheduleTick, jitterMs());

      keepaliveTimer = setInterval(() => {
        if (closed) return;
        controller.enqueue(encoder.encode(`: keepalive ${Date.now()}\n\n`));
      }, KEEPALIVE_MS);

      request.signal.addEventListener("abort", cleanup, { once: true });
    },
    cancel() {
      closed = true;
      if (tickTimer) clearTimeout(tickTimer);
      if (keepaliveTimer) clearInterval(keepaliveTimer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}