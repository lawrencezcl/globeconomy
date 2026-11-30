"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useMarketsBundle } from "@/lib/markets-client";
import type {
  BondQuote,
  EquityQuote,
  FinanceHeadline,
  MarketRegion,
  RegionalFxPair,
} from "@/lib/markets-sources";
import { LiveSkeletonBlocks } from "@/components/live/LiveSkeletonBlocks";
import { cn } from "@/lib/utils";

export type MarketsBoardProps = {
  enabled?: boolean;
  className?: string;
};

const REGIONS: MarketRegion[] = ["americas", "europe", "asiaPac", "global"];

function fmtPrice(n: number | null, digits = 2): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return n.toLocaleString(undefined, {
    maximumFractionDigits: digits,
    minimumFractionDigits: Math.min(2, digits),
  });
}

function fmtPct(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(2)}%`;
}

function fmtPts(n: number | null): string {
  if (n == null || !Number.isFinite(n)) return "—";
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(3)}`;
}

function changeTone(n: number | null): string {
  if (n == null || !Number.isFinite(n) || n === 0) return "text-zinc-400";
  return n > 0 ? "text-emerald-300/90" : "text-rose-300/90";
}

function EquityRow({ q }: { q: EquityQuote }) {
  return (
    <li className="flex items-baseline justify-between gap-2 border-b border-white/5 py-1 last:border-0">
      <span className="min-w-0 truncate text-[11px] text-zinc-200">{q.name}</span>
      <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-100">
        {fmtPrice(q.price, q.price != null && q.price >= 1000 ? 1 : 2)}
      </span>
      <span
        className={cn(
          "w-14 shrink-0 text-right font-mono text-[10px] tabular-nums",
          changeTone(q.changePct),
        )}
      >
        {fmtPct(q.changePct)}
      </span>
    </li>
  );
}

function BondRow({ q }: { q: BondQuote }) {
  return (
    <li className="flex items-baseline justify-between gap-2 border-b border-white/5 py-1 last:border-0">
      <span className="min-w-0 truncate text-[11px] text-zinc-200">{q.name}</span>
      <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-100">
        {q.yieldPct != null ? `${fmtPrice(q.yieldPct, 3)}%` : "—"}
      </span>
      <span
        className={cn(
          "w-14 shrink-0 text-right font-mono text-[10px] tabular-nums",
          changeTone(q.changePts),
        )}
      >
        {fmtPts(q.changePts)}
      </span>
    </li>
  );
}

function FxRow({ p }: { p: RegionalFxPair }) {
  const digits = p.quote === "JPY" || p.quote === "KRW" ? 2 : 4;
  return (
    <li className="flex items-baseline justify-between gap-2 border-b border-white/5 py-1 last:border-0">
      <span className="text-[11px] text-zinc-300">{p.label}</span>
      <span className="font-mono text-[11px] tabular-nums text-zinc-100">
        {fmtPrice(p.rate, digits)}
      </span>
    </li>
  );
}

function HeadlineRow({ h }: { h: FinanceHeadline }) {
  return (
    <li className="border-b border-white/5 py-1.5 last:border-0">
      <a
        href={h.link}
        target="_blank"
        rel="noopener noreferrer"
        className="block text-[11px] leading-snug text-sky-100/90 hover:text-sky-50 hover:underline"
      >
        {h.title}
      </a>
      <p className="mt-0.5 text-[9px] text-zinc-500">
        {h.source}
        {h.pubDate ? ` · ${h.pubDate}` : ""}
      </p>
    </li>
  );
}

export function MarketsBoardContent({
  enabled = true,
  className,
}: MarketsBoardProps) {
  const t = useTranslations("markets");
  const locale = useLocale();
  const { bundle, loading, error } = useMarketsBundle(enabled);
  const [region, setRegion] = useState<MarketRegion | "all">("all");

  const equities = useMemo(() => {
    const rows = bundle?.equities ?? [];
    if (region === "all") return rows;
    return rows.filter((r) => r.region === region);
  }, [bundle?.equities, region]);

  const bonds = useMemo(() => {
    const rows = bundle?.bonds ?? [];
    if (region === "all" || region === "global") return rows;
    return rows.filter((r) => r.region === region || r.region === "americas");
  }, [bundle?.bonds, region]);

  const fx = useMemo(() => {
    const rows = bundle?.fx ?? [];
    if (region === "all" || region === "global") return rows;
    return rows.filter((r) => r.region === region);
  }, [bundle?.fx, region]);

  const headlines = useMemo(() => {
    const rows = bundle?.headlines ?? [];
    if (region === "all") return rows;
    return rows.filter((r) => r.region === region || r.region === "global");
  }, [bundle?.headlines, region]);

  const events = useMemo(() => {
    const rows = bundle?.events ?? [];
    if (region === "all") return rows;
    return rows.filter((r) => r.region === region || r.region === "global");
  }, [bundle?.events, region]);

  const loadingOnly = loading && !bundle;

  return (
    <div className={cn("flex flex-col gap-3 text-zinc-200", className)}>
      <p className="text-[10px] leading-relaxed text-zinc-500">
        {t("honesty")}
        {bundle?.stale ? (
          <span className="ml-1 text-amber-200/80">({t("stale")})</span>
        ) : null}
      </p>

      <div className="flex flex-wrap gap-1" role="tablist" aria-label={t("regions")}>
        <button
          type="button"
          role="tab"
          aria-selected={region === "all"}
          className={cn(
            "rounded-md px-2 py-1 text-[10px] font-medium transition-colors",
            region === "all"
              ? "bg-sky-500/25 text-sky-100"
              : "text-zinc-500 hover:bg-white/5 hover:text-zinc-200",
          )}
          onClick={() => setRegion("all")}
        >
          {t("region_all")}
        </button>
        {REGIONS.filter((r) => r !== "global").map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={region === id}
            className={cn(
              "rounded-md px-2 py-1 text-[10px] font-medium transition-colors",
              region === id
                ? "bg-sky-500/25 text-sky-100"
                : "text-zinc-500 hover:bg-white/5 hover:text-zinc-200",
            )}
            onClick={() => setRegion(id)}
          >
            {t(`region_${id}`)}
          </button>
        ))}
      </div>

      {error && !bundle ? (
        <p className="text-[11px] text-rose-300/90">{t("error")}</p>
      ) : null}

      {loadingOnly ? <LiveSkeletonBlocks rows={6} /> : null}

      {!loadingOnly ? (
        <>
          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("equities")}
            </h3>
            {equities.length === 0 ? (
              <p className="text-[10px] text-zinc-500">{t("empty")}</p>
            ) : (
              <ul className="space-y-0">{equities.map((q) => (
                <EquityRow key={q.symbol} q={q} />
              ))}</ul>
            )}
          </section>

          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("fx")}
            </h3>
            {fx.length === 0 ? (
              <p className="text-[10px] text-zinc-500">{t("empty")}</p>
            ) : (
              <ul className="space-y-0">{fx.map((p) => (
                <FxRow key={`${p.base}${p.quote}`} p={p} />
              ))}</ul>
            )}
            <p className="mt-1 text-[9px] text-zinc-600">{t("fxNote")}</p>
          </section>

          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("bonds")}
            </h3>
            {bonds.length === 0 ? (
              <p className="text-[10px] text-zinc-500">{t("empty")}</p>
            ) : (
              <ul className="space-y-0">{bonds.map((q) => (
                <BondRow key={q.symbol} q={q} />
              ))}</ul>
            )}
            <p className="mt-1 text-[9px] text-zinc-600">{t("bondsNote")}</p>
          </section>

          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("events")}
            </h3>
            <p className="mb-1.5 text-[9px] text-amber-200/70">{t("eventsNote")}</p>
            <ul className="space-y-0">
              {events.map((ev) => {
                const title =
                  locale.startsWith("zh") ? ev.titleZh : ev.titleEn;
                const when = new Date(ev.when);
                const whenLabel = when.toLocaleDateString(
                  locale.startsWith("zh") ? "zh-CN" : "en-US",
                  { month: "short", day: "numeric", timeZone: "UTC" },
                );
                return (
                  <li
                    key={ev.id}
                    className="flex items-start justify-between gap-2 border-b border-white/5 py-1.5 last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] leading-snug text-zinc-200">
                        {title}
                      </p>
                      <p className="mt-0.5 text-[9px] text-zinc-500">
                        {t(`region_${ev.region}`)} · {t(`importance_${ev.importance}`)} ·{" "}
                        {t(`category_${ev.category}`)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                      {whenLabel}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("news")}
            </h3>
            {headlines.length === 0 ? (
              <p className="text-[10px] text-zinc-500">{t("emptyNews")}</p>
            ) : (
              <ul className="space-y-0">
                {headlines.slice(0, 12).map((h) => (
                  <HeadlineRow key={`${h.source}-${h.link}`} h={h} />
                ))}
              </ul>
            )}
          </section>

          {bundle?.fetchedAt ? (
            <p className="text-center text-[9px] text-zinc-600">
              {t("asOf", {
                time: new Date(bundle.fetchedAt).toLocaleTimeString(
                  locale.startsWith("zh") ? "zh-CN" : "en-US",
                  { hour: "2-digit", minute: "2-digit", second: "2-digit" },
                ),
              })}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
