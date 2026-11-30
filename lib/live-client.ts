"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LiveBundle, LiveChannel, LiveStreamEvent } from "@/lib/live-sources";

const LIVE_PATH = "/api/live";
const LIVE_STREAM_PATH = "/api/live/stream";
const MAX_BACKOFF_MS = 30_000;
const BUNDLE_REFRESH_MS = 45_000;

type StreamListener = (event: LiveStreamEvent) => void;

let streamSource: EventSource | null = null;
let streamListeners = new Set<StreamListener>();
let streamReconnectAttempt = 0;
let streamReconnectTimer: ReturnType<typeof setTimeout> | null = null;

const channelSnapshots: Partial<Record<LiveChannel, LiveStreamEvent>> = {};

function scheduleStreamReconnect() {
  if (streamReconnectTimer || streamListeners.size === 0) return;
  const delay = Math.min(1000 * 2 ** streamReconnectAttempt, MAX_BACKOFF_MS);
  streamReconnectAttempt += 1;
  streamReconnectTimer = setTimeout(() => {
    streamReconnectTimer = null;
    openLiveStream();
  }, delay);
}

function openLiveStream() {
  if (typeof window === "undefined" || streamSource) return;
  streamSource = new EventSource(LIVE_STREAM_PATH);

  streamSource.onopen = () => {
    streamReconnectAttempt = 0;
  };

  streamSource.onmessage = (message) => {
    try {
      const event = JSON.parse(message.data) as LiveStreamEvent;
      channelSnapshots[event.channel] = event;
      for (const listener of streamListeners) listener(event);
    } catch {
      /* ignore malformed */
    }
  };

  streamSource.onerror = () => {
    streamSource?.close();
    streamSource = null;
    scheduleStreamReconnect();
  };
}

function closeStreamIfIdle() {
  if (streamListeners.size > 0) return;
  if (streamReconnectTimer) {
    clearTimeout(streamReconnectTimer);
    streamReconnectTimer = null;
  }
  streamSource?.close();
  streamSource = null;
  streamReconnectAttempt = 0;
}

export function subscribeLiveStream(onEvent: StreamListener): () => void {
  streamListeners.add(onEvent);
  openLiveStream();
  return () => {
    streamListeners.delete(onEvent);
    closeStreamIfIdle();
  };
}

export function getChannelSnapshots(): Readonly<
  Partial<Record<LiveChannel, LiveStreamEvent>>
> {
  return channelSnapshots;
}

export function useLiveBundle() {
  const [bundle, setBundle] = useState<LiveBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(LIVE_PATH, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as LiveBundle;
      setBundle(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "fetch failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), BUNDLE_REFRESH_MS);
    return () => window.clearInterval(id);
  }, [load]);

  return { bundle, loading, error, refresh: load };
}

export function useLiveStream() {
  const [lastEvent, setLastEvent] = useState<LiveStreamEvent | null>(null);
  const [connected, setConnected] = useState(false);
  const [byChannel, setByChannel] = useState<
    Partial<Record<LiveChannel, LiveStreamEvent>>
  >(() => ({ ...channelSnapshots }));

  useEffect(() => {
    const onEvent = (event: LiveStreamEvent) => {
      setLastEvent(event);
      setByChannel((prev) => ({ ...prev, [event.channel]: event }));
    };
    const unsub = subscribeLiveStream(onEvent);
    setConnected(true);

    const poll = window.setInterval(() => {
      setConnected(streamSource?.readyState === EventSource.OPEN);
    }, 2000);

    return () => {
      window.clearInterval(poll);
      unsub();
      setConnected(false);
    };
  }, []);

  return { lastEvent, byChannel, connected };
}