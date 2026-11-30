"use client";

import { cn } from "@/lib/utils";

type Props = {
  rows?: number;
  label?: string;
  className?: string;
};

/** Glassy placeholder blocks + optional shimmer label for live panels */
export function LiveSkeletonBlocks({ rows = 4, label, className }: Props) {
  return (
    <div className={cn("space-y-3", className)} aria-busy aria-live="polite">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 animate-pulse rounded-md border border-white/8 bg-gradient-to-r from-black/50 via-white/5 to-black/50"
          style={{ animationDelay: `${i * 0.08}s` }}
        />
      ))}
      {label ? (
        <p className="shimmer-text text-center text-xs font-medium">{label}</p>
      ) : null}
    </div>
  );
}