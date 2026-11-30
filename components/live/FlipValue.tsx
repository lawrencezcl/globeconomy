"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export function FlipValue({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const [flip, setFlip] = useState(false);
  const prev = useRef(value);

  useEffect(() => {
    if (prev.current === value) return;
    prev.current = value;
    setFlip(true);
    const t = window.setTimeout(() => {
      setDisplay(value);
      setFlip(false);
    }, 160);
    return () => window.clearTimeout(t);
  }, [value]);

  return (
    <span
      className={cn(
        "inline-block tabular-nums transition-transform duration-200",
        flip && "scale-y-0 opacity-40",
        className,
      )}
    >
      {display}
    </span>
  );
}