"use client";

import { cn } from "@/lib/utils";

export type CinemaAtmosphereMode = "cinema" | "ambient" | "off";

type Props = {
  /** Prefer `mode`. When omitted, `active` maps true→cinema / false→ambient. */
  mode?: CinemaAtmosphereMode;
  /** @deprecated prefer `mode` */
  active?: boolean;
  /** Cinema-only CRT-style scanlines; ignored in ambient mode. */
  scanlines?: boolean;
};

/**
 * Full-bleed atmospheric layers behind the globe HUD.
 * - cinema: stronger aurora + particle dust (+ optional scanlines)
 * - ambient: soft vignette + slow star dust (always-on depth)
 */
export function CinemaAtmosphere({
  mode,
  active,
  scanlines = false,
}: Props) {
  const resolved: CinemaAtmosphereMode =
    mode ?? (active ? "cinema" : "ambient");

  if (resolved === "off") return null;

  const cinema = resolved === "cinema";

  return (
    <>
      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-[5]",
          cinema ? "cinema-aurora-boost" : "ambient-aurora",
        )}
        aria-hidden
      />
      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-[5]",
          cinema ? "cinema-particle-dust" : "ambient-particle-dust",
        )}
        aria-hidden
      />
      {/* Soft vignette always — deeper in ambient; cinema keeps edge depth */}
      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-[5] ambient-vignette",
          cinema && "opacity-60",
        )}
        aria-hidden
      />
      {cinema && scanlines ? (
        <div
          className="pointer-events-none absolute inset-0 z-[6] cinema-scanlines"
          aria-hidden
        />
      ) : null}
    </>
  );
}
