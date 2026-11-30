import {
  fetchMarketsForRegion,
  parseRegionParam,
} from "@/lib/markets/aggregate";
import type { MarketRegion } from "@/lib/markets/regions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const REFRESH_MS = 45_000;
const KEEPALIVE_MS = 25_000;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = parseRegionParam(searchParams.get("region"));
  const region: MarketRegion =
    parsed === "all" ? "americas" : parsed;

  let refreshTimer: ReturnType<typeof setInterval> | null = null;
  let keepaliveTimer: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (refreshTimer) clearInterval(refreshTimer);
        if (keepaliveTimer) clearInterval(keepaliveTimer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      const push = async () => {
        if (closed) return;
        try {
          const payload = await fetchMarketsForRegion(region);
          const line = `data: ${JSON.stringify({ type: "markets", region, payload, ts: Date.now() })}\n\n`;
          controller.enqueue(encoder.encode(line));
        } catch {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ type: "error", region, ts: Date.now() })}\n\n`,
            ),
          );
        }
      };

      request.signal.addEventListener("abort", cleanup);

      controller.enqueue(
        encoder.encode(
          `: globeconomy regional markets — delayed unofficial quotes\n\n`,
        ),
      );

      void push();

      refreshTimer = setInterval(() => {
        void push();
      }, REFRESH_MS);

      keepaliveTimer = setInterval(() => {
        if (closed) return;
        controller.enqueue(encoder.encode(`: keepalive ${Date.now()}\n\n`));
      }, KEEPALIVE_MS);
    },
    cancel() {
      closed = true;
      if (refreshTimer) clearInterval(refreshTimer);
      if (keepaliveTimer) clearInterval(keepaliveTimer);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}