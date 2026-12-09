"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, TrendingUp } from "lucide-react";
import type { MacroPredictionMarket } from "@/lib/open-apis/polymarket";
import { cn } from "@/lib/utils";

function formatUsdCompact(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}k`;
  return `$${n}`;
}

export function PolymarketBoard() {
  const t = useTranslations("markets");
  const tAudit = useTranslations("audit");
  const [items, setItems] = useState<MacroPredictionMarket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/polymarket", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ items?: MacroPredictionMarket[] }>) : null))
      .then((d) => {
        if (!cancelled && d?.items) setItems(d.items);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      aria-label={t("polymarketTitle")}
      className="rounded-lg border border-white/10 bg-black/35 p-3"
    >
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold text-sky-100">
          <TrendingUp className="h-3.5 w-3.5 text-sky-400" aria-hidden />
          {t("polymarketTitle")}
        </h3>
        <span className="rounded border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-200">
          {tAudit("polymarketDisclaimer")}
        </span>
      </div>
      <p className="mb-2.5 text-[10px] text-zinc-400">{t("polymarketNote")}</p>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded bg-white/5" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="text-xs text-zinc-500">{t("polymarketEmpty")}</p>
      ) : (
        <ul className="space-y-2">
          {items.slice(0, 5).map((m) => (
            <li
              key={m.id}
              className="rounded-md border border-white/8 bg-white/[0.03] p-2"
            >
              <div className="flex items-start justify-between gap-2">
                <a
                  href={m.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="line-clamp-2 text-[11px] font-medium text-zinc-100 hover:text-sky-300"
                >
                  {m.title}
                </a>
                <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-zinc-500" aria-hidden />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
                <span className="text-zinc-400">
                  {m.topOutcome} · 24h {formatUsdCompact(m.volume24hrUsd)}
                </span>
                <span
                  className={cn(
                    "font-mono font-semibold tabular-nums",
                    m.probabilityPct >= 60
                      ? "text-emerald-300"
                      : m.probabilityPct >= 40
                        ? "text-amber-300"
                        : "text-sky-300",
                  )}
                >
                  {m.probabilityPct.toFixed(1)}%
                </span>
              </div>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400"
                  style={{ width: `${Math.min(100, Math.max(4, m.probabilityPct))}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
