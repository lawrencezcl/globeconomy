import {
  fetchIss,
  fetchLiveChannel,
  LIVE_STREAM_CHANNELS,
  type LiveChannel,
  type LiveStreamEvent,
} from "@/lib/live-sources";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Slowed to cut upstream fan-out under many concurrent SSE clients. */
const ISS_INTERVAL_MS = 8_000;
const ROTATE_INTERVAL_MS = 12_000;
const KEEPALIVE_MS = 25_000;

function sseData(event: LiveStreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function GET(request: Request) {
  let rotateIndex = 0;
  let issTimer: ReturnType<typeof setInterval> | null = null;
  let rotateTimer: ReturnType<typeof setInterval> | null = null;
  let keepaliveTimer: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (issTimer) clearInterval(issTimer);
        if (rotateTimer) clearInterval(rotateTimer);
        if (keepaliveTimer) clearInterval(keepaliveTimer);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      const push = async (channel: LiveChannel) => {
        if (closed) return;
        try {
          const payload = await fetchLiveChannel(channel);
          const frame: LiveStreamEvent = {
            channel,
            payload,
            ts: Date.now(),
          };
          controller.enqueue(encoder.encode(sseData(frame)));
        } catch {
          const frame: LiveStreamEvent = {
            channel,
            payload: null,
            ts: Date.now(),
          };
          controller.enqueue(encoder.encode(sseData(frame)));
        }
      };

      controller.enqueue(
        encoder.encode(
          `: globeconomy live ops — open-data channels (not market-grade)\n\n`,
        ),
      );

      void push("iss");
      rotateIndex = 1;

      issTimer = setInterval(() => {
        void fetchIss().then((payload) => {
          if (closed) return;
          const frame: LiveStreamEvent = {
            channel: "iss",
            payload,
            ts: Date.now(),
          };
          controller.enqueue(encoder.encode(sseData(frame)));
        });
      }, ISS_INTERVAL_MS);

      rotateTimer = setInterval(() => {
        const others = LIVE_STREAM_CHANNELS.filter((c) => c !== "iss");
        const channel = others[rotateIndex % others.length];
        rotateIndex += 1;
        void push(channel);
      }, ROTATE_INTERVAL_MS);

      keepaliveTimer = setInterval(() => {
        if (closed) return;
        controller.enqueue(encoder.encode(`: keepalive ${Date.now()}\n\n`));
      }, KEEPALIVE_MS);

      request.signal.addEventListener("abort", cleanup, { once: true });
    },
    cancel() {
      closed = true;
      if (issTimer) clearInterval(issTimer);
      if (rotateTimer) clearInterval(rotateTimer);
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