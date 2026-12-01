"use client";

import { useEffect, useState } from "react";
import {
  probeWebGl,
  type WebGlCapability,
} from "@/lib/globe/webgl-capability";

const FORCE_FALLBACK_PARAM = "nowebgl";

/**
 * Client-only WebGL probe. Supports ?nowebgl=1 to force 2D fallback for QA.
 */
export function useWebGlCapability(): {
  ready: boolean;
  capability: WebGlCapability;
  forceFallback: boolean;
  useGlobe: boolean;
} {
  const [ready, setReady] = useState(false);
  const [capability, setCapability] = useState<WebGlCapability>({
    supported: true,
    webgl2: true,
    renderer: null,
    vendor: null,
  });
  const [forceFallback, setForceFallback] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const forced =
      params.get(FORCE_FALLBACK_PARAM) === "1" ||
      params.get(FORCE_FALLBACK_PARAM) === "true";
    setForceFallback(forced);
    setCapability(probeWebGl());
    setReady(true);
  }, []);

  return {
    ready,
    capability,
    forceFallback,
    useGlobe: ready && capability.supported && !forceFallback,
  };
}
