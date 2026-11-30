"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PulseEvent } from "@/lib/pulse-event";

export type { PulseEvent, PulseEventType } from "@/lib/pulse-event";

const DEFAULT_BUFFER_SIZE = 48;
const MAX_BACKOFF_MS = 30_000;
const PULSE_PATH = "/api/pulse";

type PulseListener = (event: PulseEvent) => void;

const ringBuffer: PulseEvent[] = [];
let source: EventSource | null = null;
let listeners = new Set<PulseListener>();
let reconnectAttempt = 0;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

function pushToRing(event: PulseEvent, max: number) {
  ringBuffer.push(event);
  while (ringBuffer.length > max) ringBuffer.shift();
}

function notify(event: PulseEvent) {
  for (const listener of listeners) listener(event);
}

function scheduleReconnect() {
  if (reconnectTimer || listeners.size === 0) return;
  const delay = Math.min(1000 * 2 ** reconnectAttempt, MAX_BACKOFF_MS);
  reconnectAttempt += 1;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    openSource();
  }, delay);
}

function openSource() {
  if (typeof window === "undefined" || source) return;
  source = new EventSource(PULSE_PATH);

  source.onopen = () => {
    reconnectAttempt = 0;
  };

  source.onmessage = (message) => {
    try {
      const event = JSON.parse(message.data) as PulseEvent;
      pushToRing(event, DEFAULT_BUFFER_SIZE);
      notify(event);
    } catch {
      /* ignore malformed frames */
    }
  };

  source.onerror = () => {
    source?.close();
    source = null;
    scheduleReconnect();
  };
}

function closeSourceIfIdle() {
  if (listeners.size > 0) return;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  source?.close();
  source = null;
  reconnectAttempt = 0;
}

/** Subscribe to simulated pulse SSE (singleton connection, shared across subscribers). */
export function subscribePulse(onEvent: PulseListener): () => void {
  listeners.add(onEvent);
  openSource();
  return () => {
    listeners.delete(onEvent);
    closeSourceIfIdle();
  };
}

/** Snapshot of the last N pulse events received in this tab. */
export function getPulseRingBuffer(): readonly PulseEvent[] {
  return ringBuffer;
}

export function usePulseFeed(bufferSize = DEFAULT_BUFFER_SIZE) {
  const [events, setEvents] = useState<PulseEvent[]>(() =>
    ringBuffer.slice(-bufferSize),
  );
  const [connected, setConnected] = useState(false);
  const bufferRef = useRef(bufferSize);
  bufferRef.current = bufferSize;

  const onEvent = useCallback((event: PulseEvent) => {
    setEvents((prev) => {
      const next = [...prev, event];
      return next.slice(-bufferRef.current);
    });
  }, []);

  useEffect(() => {
    const unsub = subscribePulse(onEvent);
    setConnected(true);

    const poll = window.setInterval(() => {
      setConnected(source?.readyState === EventSource.OPEN);
    }, 2000);

    return () => {
      window.clearInterval(poll);
      unsub();
      setConnected(false);
    };
  }, [onEvent]);

  const latest = events.length ? events[events.length - 1] : null;

  return { events, latest, connected };
}