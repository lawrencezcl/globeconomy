/**
 * Browser WebGL capability probe for GlobeConomy.
 * Used to decide react-globe.gl vs 2D fallback (see docs/research/THREEJS_WEBGL_INTEGRATION.md).
 */

export type WebGlCapability = {
  supported: boolean;
  webgl2: boolean;
  renderer: string | null;
  vendor: string | null;
};

export function probeWebGl(): WebGlCapability {
  if (typeof document === "undefined") {
    return { supported: false, webgl2: false, renderer: null, vendor: null };
  }
  try {
    const canvas = document.createElement("canvas");
    const gl2 = canvas.getContext("webgl2");
    const gl =
      gl2 ??
      canvas.getContext("webgl") ??
      canvas.getContext("experimental-webgl");
    if (!gl || typeof (gl as WebGLRenderingContext).getExtension !== "function") {
      return { supported: false, webgl2: false, renderer: null, vendor: null };
    }
    const ctx = gl as WebGLRenderingContext;
    const dbg = ctx.getExtension("WEBGL_debug_renderer_info");
    const renderer = dbg
      ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
      : null;
    const vendor = dbg
      ? ctx.getParameter(dbg.UNMASKED_VENDOR_WEBGL)
      : null;
    return {
      supported: true,
      webgl2: Boolean(gl2),
      renderer: typeof renderer === "string" ? renderer : null,
      vendor: typeof vendor === "string" ? vendor : null,
    };
  } catch {
    return { supported: false, webgl2: false, renderer: null, vendor: null };
  }
}
