"use client";

import { cn } from "@/lib/utils";

type Mode = "off" | "ambient" | "cinema";

type Props = {
  /** @deprecated prefer `mode` — kept for call-site compatibility */
  active?: boolean;
  scanlines?: boolean;
  mode?: Mode;
};

export function CinemaAtmosphere({
  active,
  scanlines = false,
  mode,
}: Props) {
  const resolved: Mode =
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
      <div
        className="pointer-events-none absolute inset-0 z-[5] ambient-vignette"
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
