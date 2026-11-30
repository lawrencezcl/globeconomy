"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { LineChart, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HoloFrame } from "@/components/live/HoloFrame";
import { FlipValue } from "@/components/live/FlipValue";
import { MiniSpark } from "@/components/live/MiniSpark";
import { cn } from "@/lib/utils";
import {
  MARKET_REGIONS,
  type MarketRegion,
} from "@/lib/markets/regions";
import type { MarketsPayload } from "@/lib/markets/aggregate";
import type { QuoteSnapshot } from "@/lib/markets/yahoo";

function formatAsOf(
  iso: string | null,
  locale: string,
  timeZone?: string | null,
) {
  if (!iso) return "—";
  const loc = locale.startsWith("zh") ? "zh-CN" : "en-US";
  try {
    const d = new Date(iso.includes("T") ? iso : `${iso}T12:00:00Z`);
    return new Intl.DateTimeFormat(loc, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZoneName: "short",
      ...(timeZone ? { timeZone } : {}),
    }).format(d);
  } catch {
    return iso;
  }
}

function sessionTimezone(data: MarketsPayload): string | null {
  for (const q of [...data.equities, ...data.bonds]) {
    if (q.timezone) return q.timezone;
  }
  return null;
}

function formatQuotePrice(q: QuoteSnapshot): string {
  if (q.price == null) return "—";
  if (q.kind === "yield") return `${q.price.toFixed(3)}%`;
  if (q.kind === "fx") {
    const digits = q.price >= 100 ? 2 : 4;
    return q.price.toFixed(digits);
  }
  return q.price.toLocaleString(undefined, {
    maximumFractionDigits: q.price >= 1000 ? 1 : 2,
  });
}

function formatChange(q: QuoteSnapshot): string | null {
  if (q.kind === "yield" && q.changePts != null) {
    const bps = q.changePts * 100;
    const sign = bps > 0 ? "+" : "";
    return `${sign}${bps.toFixed(1)} bp`;
  }
  if (q.changePct != null) {
    const sign = q.changePct > 0 ? "+" : "";
    return `${sign}${q.changePct.toFixed(2)}%`;
  }
  return null;
}

function QuoteRow({
  q,
  showChange,
}: {
  q: QuoteSnapshot;
  showChange: boolean;
}) {
  const delta = q.kind === "yield" ? q.changePts : q.changePct;
  const up = (delta ?? 0) >= 0;
  const change = showChange ? formatChange(q) : null;
  return (
    <li className="min-w-0 border-b border-white/6 py-1.5 last:border-0">
      <div className="flex min-w-0 items-baseline justify-between gap-2">
        <span className="truncate text-[11px] text-zinc-300" title={q.name}>
          {q.name}
        </span>
        {q.mock ? (
          <span className="shrink-0 text-[9px] uppercase text-amber-400/90">
            mock
          </span>
        ) : null}
      </div>
      <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
        <span className="min-w-0 shrink font-medium text-white">
          <FlipValue value={formatQuotePrice(q)} />
        </span>
        {change ? (
          <span
            className={cn(
              "shrink-0 text-[10px] font-medium",
              up ? "text-emerald-400" : "text-rose-400",
            )}
          >
            {change}
          </span>
        ) : showChange ? (
          <span className="text-[10px] text-zinc-500">—</span>
        ) : null}
        {q.spark && q.spark.length >= 2 ? (
          <MiniSpark values={q.spark} up={up} className="ml-auto" />
        ) : null}
      </div>
    </li>
  );
}

function Column({
  title,
  items,
  showChange,
}: {
  title: string;
  items: QuoteSnapshot[];
  showChange: boolean;
}) {
  return (
    <div className="min-w-0 flex-1">
      <h4 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
        {title}
      </h4>
      <ul className="space-y-1">
        {items.map((q) => (
          <QuoteRow key={`${q.symbol}-${q.name}`} q={q} showChange={showChange} />
        ))}
        {!items.length ? (
          <li className="text-zinc-500">{title} —</li>
        ) : null}
      </ul>
    </div>
  );
}

type RegionalMarketsBoardProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When true, render inline (e.g. top of Live Ops) without outer chrome */
  embedded?: boolean;
  /** Cross-dim focus from selected country */
  preferredRegion?: MarketRegion;
};

export function MarketsToggle({
  onClick,
  active,
}: {
  onClick: () => void;
  active?: boolean;
}) {
  const t = useTranslations("markets");
  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      className={cn(
        "gap-1 border-0 bg-transparent shadow-none hover:bg-white/10",
        active && "text-emerald-200",
      )}
      onClick={onClick}
      aria-pressed={active}
    >
      <LineChart className="h-4 w-4" />
      {t("toggle")}
    </Button>
  );
}

export function RegionalMarketsBoard({
  open,
  onOpenChange,
  embedded = false,
  preferredRegion,
}: RegionalMarketsBoardProps) {
  const locale = useLocale();
  const t = useTranslations("markets");
  const [tab, setTab] = useState<MarketRegion>(
    preferredRegion ?? "americas",
  );
  const [data, setData] = useState<MarketsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [streamOk, setStreamOk] = useState(false);

  useEffect(() => {
    if (!preferredRegion) return;
    setTab(preferredRegion);
  }, [preferredRegion]);

  const regionLabel = useMemo(() => {
    const bundle = MARKET_REGIONS.find((r) => r.id === tab);
    if (!bundle) return tab;
    return locale.startsWith("zh") ? bundle.labelZh : bundle.labelEn;
  }, [tab, locale]);

  const load = useCallback(async (region: MarketRegion) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/markets?region=${region}`);
      if (res.ok) {
        const json = (await res.json()) as MarketsPayload;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    void load(tab);
  }, [open, tab, load]);

  useEffect(() => {
    if (!open) return;
    const es = new EventSource(`/api/markets/stream?region=${tab}`);
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as {
          type: string;
          payload?: MarketsPayload;
        };
        if (msg.type === "markets" && msg.payload) {
          setData(msg.payload);
          setStreamOk(true);
        }
      } catch {
        /* ignore */
      }
    };
    es.onerror = () => setStreamOk(false);
    return () => es.close();
  }, [open, tab]);

  if (!open && !embedded) return null;

  const inner = (
    <>
      {!embedded ? (
        <HoloFrame
          as="header"
          className="border-b border-white/10"
          innerClassName="flex items-start justify-between gap-2 px-3.5 py-3"
        >
          <div className="min-w-0">
            <MarketsHeader streamOk={streamOk} title={t("title")} />
            <p className="mt-1 text-[10px] leading-snug text-amber-200/85">
              {t("disclaimer")}
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 w-8 shrink-0 p-0 text-zinc-400 hover:text-white"
            onClick={() => onOpenChange(false)}
            aria-label={t("close")}
          >
            <X className="h-4 w-4" />
          </Button>
        </HoloFrame>
      ) : (
        <MarketsHeader streamOk={streamOk} title={t("title")} className="mb-2" />
      )}

      <div
        className={cn(
          "flex flex-wrap gap-1",
          embedded ? "mb-2" : "border-b border-white/10 px-3.5 py-2",
        )}
        role="tablist"
        aria-label={t("regions")}
      >
        {MARKET_REGIONS.map((r) => (
          <Button
            key={r.id}
            type="button"
            size="sm"
            variant="secondary"
            role="tab"
            aria-selected={tab === r.id}
            className={cn(
              "h-7 border-0 px-2 text-[11px] shadow-none",
              tab === r.id
                ? "bg-sky-500/25 text-sky-100"
                : "bg-transparent text-zinc-400 hover:bg-white/10",
            )}
            onClick={() => setTab(r.id)}
          >
            {locale.startsWith("zh") ? r.labelZh : r.labelEn}
          </Button>
        ))}
      </div>

      <div
        className={cn(
          "flex min-w-0 flex-col gap-3 overflow-x-hidden",
          // Dock is narrow — stack columns; floating panel can use a row
          !embedded && "sm:flex-row",
          embedded ? "min-h-0" : "flex-1 overflow-y-auto px-3.5 py-3",
        )}
      >
        {loading && !data ? (
          <p className="text-zinc-500">{t("loading")}</p>
        ) : data ? (
          <>
            <Column title={t("equities")} items={data.equities} showChange />
            <Column title={t("fx")} items={data.fx} showChange={false} />
            <Column title={t("bonds")} items={data.bonds} showChange />
          </>
        ) : (
          <p className="text-zinc-500">{t("empty")}</p>
        )}
      </div>

      {data ? (
        <footer
          className={cn(
            "border-t border-white/10 text-[10px] text-zinc-500",
            embedded ? "mt-2 pt-2" : "px-3.5 py-2",
          )}
        >
          <span>
            {t("asOf")}:{" "}
            {formatAsOf(data.asOf, locale, sessionTimezone(data))} ·{" "}
            {regionLabel}
          </span>
          {data.anyMock || data.anyStale ? (
            <span className="ml-2 text-amber-300/90">({t("stale")})</span>
          ) : null}
          {data.extras?.fearGreed || data.extras?.ecbEurUsd ? (
            <p className="mt-1 text-zinc-400">
              {data.extras.fearGreed
                ? `Fear&Greed ${data.extras.fearGreed.value} (${data.extras.fearGreed.classification})`
                : null}
              {data.extras.fearGreed && data.extras.ecbEurUsd ? " · " : null}
              {data.extras.ecbEurUsd
                ? `ECB EUR/USD ${data.extras.ecbEurUsd.usdPerEur.toFixed(4)}`
                : null}
            </p>
          ) : null}
          <p className="mt-1 text-zinc-500">{t("sessionNote")}</p>
          <p className="mt-1 text-amber-200/75">{t("bondsNote")}</p>
          <p className="mt-1 text-amber-200/75">{t("fxNote")}</p>
        </footer>
      ) : null}
    </>
  );

  if (embedded) {
    return (
      <section className="border-b border-white/10 pb-3" aria-label={t("title")}>
        <p className="mb-2 text-[10px] leading-snug text-amber-200/85">
          {t("disclaimer")}
        </p>
        {inner}
      </section>
    );
  }

  return (
    <div
      className="pointer-events-auto absolute right-3 top-[4.5rem] z-[56] w-[min(100vw-1.5rem,28rem)] sm:right-4"
      role="region"
      aria-label={t("title")}
    >
      <div className="glass-panel flex max-h-[min(75dvh,36rem)] flex-col overflow-hidden shadow-xl shadow-black/40">
        {inner}
      </div>
    </div>
  );
}

function MarketsHeader({
  streamOk,
  title,
  className,
}: {
  streamOk: boolean;
  title: string;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span
        className={cn(
          "h-2 w-2 shrink-0 rounded-full",
          streamOk ? "bg-emerald-400 animate-pulse" : "bg-amber-400",
        )}
        aria-hidden
      />
      <h2 className="text-sm font-semibold text-white">{title}</h2>
    </div>
  );
}