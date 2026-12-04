export type WebGlCapability = {
  supported: boolean;
  webgl2: boolean;
  software: boolean;
  renderer: string | null;
  vendor: string | null;
};

export function isSoftwareRenderer(renderer: string | null): boolean {
  if (!renderer) return false;
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
}

export function probeWebGl(): WebGlCapability {
  if (typeof document === "undefined") {
    return { supported: false, webgl2: false, software: false, renderer: null, vendor: null };
  }
  try {
    const canvas = document.createElement("canvas");
    const gl2 = canvas.getContext("webgl2");
    const gl =
      gl2 ??
      canvas.getContext("webgl") ??
      canvas.getContext("experimental-webgl");
    if (!gl || typeof (gl as WebGLRenderingContext).getExtension !== "function") {
      return { supported: false, webgl2: false, software: false, renderer: null, vendor: null };
    }
    const ctx = gl as WebGLRenderingContext;
    const dbg = ctx.getExtension("WEBGL_debug_renderer_info");
    const renderer = dbg
      ? ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL)
      : ctx.getParameter(ctx.RENDERER);
    const vendor = dbg
      ? ctx.getParameter(dbg.UNMASKED_VENDOR_WEBGL)
      : null;
    const rendererStr = typeof renderer === "string" ? renderer : null;
    ctx.getExtension("WEBGL_lose_context")?.loseContext();
    return {
      supported: true,
      webgl2: Boolean(gl2),
      software: isSoftwareRenderer(rendererStr),
      renderer: rendererStr,
      vendor: typeof vendor === "string" ? vendor : null,
    };
  } catch {
    return { supported: false, webgl2: false, software: false, renderer: null, vendor: null };
  }
}
