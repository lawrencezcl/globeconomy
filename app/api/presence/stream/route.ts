import { getPresenceSnapshot } from "@/lib/geo/presence-store";
import type { PresenceEvent } from "@/lib/geo/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const POLL_MS = 4000;
const KEEPALIVE_MS = 15_000;

function sseChunk(event: PresenceEvent): string {
  return `event: light\ndata: ${JSON.stringify(event)}\n\n`;
}

export async function GET(request: Request) {
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let keepaliveTimer: ReturnType<typeof setInterval> | null = null;
  let closed = false;
  let lastTs = Date.now() - 60_000;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (pollTimer) clearTimeout(pollTimer);
        if (keepaliveTimer) clearInterval(keepaliveTimer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      const poll = async () => {
        if (closed) return;
        try {
          const snap = await getPresenceSnapshot();
          for (const ev of snap.recent) {
            if (ev.ts > lastTs) {
              controller.enqueue(encoder.encode(sseChunk(ev)));
              lastTs = Math.max(lastTs, ev.ts);
            }
          }
        } catch {
          /* ignore transient store errors */
        }
        pollTimer = setTimeout(poll, POLL_MS);
      };

      controller.enqueue(
        encoder.encode(
          `: globeconomy presence — country-level opt-in lights\n\n`,
        ),
      );

      void poll();

      keepaliveTimer = setInterval(() => {
        if (closed) return;
        controller.enqueue(encoder.encode(`: keepalive ${Date.now()}\n\n`));
      }, KEEPALIVE_MS);

      request.signal.addEventListener("abort", cleanup, { once: true });
    },
    cancel() {
      closed = true;
      if (pollTimer) clearTimeout(pollTimer);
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
