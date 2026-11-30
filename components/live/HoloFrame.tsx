"use client";

import { cn } from "@/lib/utils";
import type { ElementType, ReactNode } from "react";

type HoloFrameProps = {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  as?: ElementType;
};

export function HoloFrame({
  children,
  className,
  innerClassName,
  as: Tag = "div",
}: HoloFrameProps) {
  return (
    <Tag className={cn("holo-frame", className)}>
      <span className="holo-frame-corner holo-frame-corner-tl" aria-hidden />
      <span className="holo-frame-corner holo-frame-corner-tr" aria-hidden />
      <span className="holo-frame-corner holo-frame-corner-bl" aria-hidden />
      <span className="holo-frame-corner holo-frame-corner-br" aria-hidden />
      <div className={cn("relative z-[1]", innerClassName)}>{children}</div>
    </Tag>
  );
}