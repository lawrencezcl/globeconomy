"use client";

import { cn } from "@/lib/utils";

type Props = {
  active: boolean;
  scanlines?: boolean;
};

export function CinemaAtmosphere({ active, scanlines = false }: Props) {
  if (!active) return null;

  return (
    <>
      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-[5]",
          "cinema-aurora-boost",
        )}
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 z-[5] cinema-particle-dust"
        aria-hidden
      />
      {scanlines ? (
        <div
          className="pointer-events-none absolute inset-0 z-[6] cinema-scanlines"
          aria-hidden
        />
      ) : null}
    </>
  );
}