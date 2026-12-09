"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  ensureDeepLoaded,
  getDeepRevision,
  isDeepLoaded,
  subscribeDeep,
} from "@/lib/deep";

export function useDeepData(): { revision: number; ready: boolean } {
  const revision = useSyncExternalStore(
    subscribeDeep,
    getDeepRevision,
    () => 0,
  );

  useEffect(() => {
    void ensureDeepLoaded();
  }, []);

  return { revision, ready: isDeepLoaded() };
}
