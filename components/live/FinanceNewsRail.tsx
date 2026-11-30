"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarClock, ExternalLink, Newspaper } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type {
  CalendarItem,
  FinanceArticle,
  FinanceNewsPayload,
  FinanceRegion,
} from "@/lib/finance-news";
import { HoloFrame } from "@/components/live/HoloFrame";
import { cn } from "@/lib/utils";

const REGION_ORDER: FinanceRegion[] = ["us", "eu", "asia", "china", "global"];

function formatCountdown(
  iso: string,
  pastLabel: string,
): string {
  const target = new Date(iso).getTime();
  const diff = target - Date.now();
  if (diff <= 0) return pastLabel;
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs < 48) return `${hrs}h ${rem}m`;
  const days = Math.floor(hrs / 24);
  return `${days}d`;
}

function formatShortDate(iso: string, locale: string): string {
  const loc = locale.startsWith("zh") ? "zh-CN" : "en-US";
  return new Intl.DateTimeFormat(loc, {
    month: "short",
    day: "numeric",
    weekday: "short",
  }).format(new Date(iso));
}

type Props = {
  className?: string;
  layout?: "vertical" | "horizontal";
};

export function FinanceNewsRail({ className, layout = "vertical" }: Props) {
  const locale = useLocale();
  const t = useTranslations("financeNews");
  const [data, setData] = useState<FinanceNewsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch("/api/finance-news", { cache: "no-store" });
      if (!res.ok) throw new Error("fetch failed");
      const json = (await res.json()) as FinanceNewsPayload;
      setData(json);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const refresh = setInterval(() => void load(), 180_000);
    return () => clearInterval(refresh);
  }, [load]);

  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  const macroEvents = useMemo(
    () => (data?.events ?? []).filter((e) => e.kind === "macro"),
    [data?.events],
  );
  const quakeEvents = useMemo(
    () => (data?.events ?? []).filter((e) => e.kind === "earthquake"),
    [data?.events],
  );
  const holidayEvents = useMemo(
    () => (data?.events ?? []).filter((e) => e.kind === "holiday"),
    [data?.events],
  );

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <p className="text-[10px] leading-snug text-amber-200/85">{t("honestyRss")}</p>
      <p className="text-[10px] leading-snug text-zinc-500">{t("honestyCalendar")}</p>

      {loading && !data ? (
        <p className="text-zinc-500">{t("loading")}</p>
      ) : null}
      {error && !data ? (
        <p className="text-amber-200/90">{t("loadError")}</p>
      ) : null}

      {data ? (
        <>
          <section>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              <CalendarClock className="h-3 w-3" aria-hidden />
              {t("eventsTitle")}
            </h3>
            <ul className="flex gap-2 overflow-x-auto pb-1">
              {macroEvents.slice(0, 8).map((ev) => (
                <EventChip key={ev.id} item={ev} locale={locale} t={t} tick={tick} />
              ))}
              {!macroEvents.length ? (
                <li className="text-zinc-500">{t("eventsEmpty")}</li>
              ) : null}
            </ul>
          </section>

          {holidayEvents.length ? (
            <section>
              <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-violet-200/85">
                {locale === "zh" ? "公共假日（Nager.Date）" : "Public holidays (Nager.Date)"}
              </h3>
              <ul className="flex gap-2 overflow-x-auto pb-1">
                {holidayEvents.slice(0, 8).map((ev) => (
                  <EventChip key={ev.id} item={ev} locale={locale} t={t} tick={tick} />
                ))}
              </ul>
            </section>
          ) : null}

          {quakeEvents.length ? (
            <section>
              <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-amber-200/85">
                {t("quakesTitle")}
              </h3>
              <p className="mb-1.5 text-[9px] text-zinc-500">{t("quakesNote")}</p>
              <ul className="flex gap-2 overflow-x-auto pb-1">
                {quakeEvents.slice(0, 4).map((ev) => (
                  <EventChip
                    key={ev.id}
                    item={ev}
                    locale={locale}
                    t={t}
                    tick={tick}
                  />
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              <Newspaper className="h-3 w-3" aria-hidden />
              {t("headlinesTitle")}
            </h3>
            <div
              className={cn(
                layout === "horizontal"
                  ? "flex gap-3 overflow-x-auto pb-1"
                  : "space-y-3",
              )}
            >
              {REGION_ORDER.map((region) => (
                <RegionBlock
                  key={region}
                  region={region}
                  articles={data.regions[region]}
                  layout={layout}
                  t={t}
                />
              ))}
            </div>
            {data.sourcesUsed.length ? (
              <p className="mt-2 text-[10px] text-zinc-500">
                {t("sourcesOk", { list: data.sourcesUsed.join(", ") })}
              </p>
            ) : null}
            {data.sourcesSkipped.length ? (
              <p className="mt-0.5 text-[10px] text-zinc-600">
                {t("sourcesSkip", { list: data.sourcesSkipped.join(", ") })}
              </p>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}

function EventChip({
  item,
  locale,
  t,
  tick,
}: {
  item: CalendarItem;
  locale: string;
  t: ReturnType<typeof useTranslations<"financeNews">>;
  tick: number;
}) {
  const title = locale.startsWith("zh") ? item.titleZh : item.title;
  const countdown = formatCountdown(item.estimatedAt, t("countdownPast"));
  void tick;

  return (
    <li className="min-w-[9.5rem] shrink-0">
      <HoloFrame
        innerClassName={cn(
          "flex flex-col gap-1 rounded-md border border-white/10 bg-black/40 px-2 py-1.5",
          item.kind === "earthquake" && "border-amber-400/35",
          item.marketMoving && item.kind !== "earthquake" && "border-rose-400/30",
        )}
      >
        <span
          className="line-clamp-2 text-[11px] font-medium text-zinc-100"
          title={title}
        >
          {title}
        </span>
        <div className="flex flex-wrap items-center gap-1 text-[10px]">
          <span className="rounded bg-sky-500/20 px-1 py-0.5 tabular-nums text-sky-100">
            {countdown}
          </span>
          <span className="text-zinc-500">{formatShortDate(item.estimatedAt, locale)}</span>
          {item.scheduleGuide ? (
            <span className="rounded bg-amber-500/15 px-1 text-amber-100/90">
              {t("scheduleGuide")}
            </span>
          ) : null}
          {item.marketMoving ? (
            <span className="rounded bg-rose-500/20 px-1 text-rose-100">
              {t("marketMoving")}
            </span>
          ) : null}
        </div>
        <a
          href={item.officialUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-0.5 text-[10px] text-sky-200/90 underline decoration-sky-500/30"
        >
          {t("officialLink")}
          <ExternalLink className="h-2.5 w-2.5" aria-hidden />
        </a>
      </HoloFrame>
    </li>
  );
}

function RegionBlock({
  region,
  articles,
  layout,
  t,
}: {
  region: FinanceRegion;
  articles: FinanceArticle[];
  layout: "vertical" | "horizontal";
  t: ReturnType<typeof useTranslations<"financeNews">>;
}) {
  return (
    <div
      className={cn(
        layout === "horizontal" && "min-w-[11rem] shrink-0",
        "rounded-md border border-white/8 bg-black/25 p-2",
      )}
    >
      <h4 className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-200/80">
        {t(`region_${region}`)}
      </h4>
      <ul className="space-y-1.5">
        {articles.map((a) => (
          <li key={a.link}>
            {/^https?:\/\//i.test(a.link) ? (
            <a
              href={a.link}
              target="_blank"
              rel="noopener noreferrer"
              className="line-clamp-2 text-[11px] text-sky-100/95 underline decoration-sky-500/25 underline-offset-2 hover:text-white"
            >
              {a.title}
            </a>
            ) : (
              <span className="line-clamp-2 text-[11px] text-sky-100/95">
                {a.title}
              </span>
            )}
            <span className="mt-0.5 block text-[9px] text-zinc-500">
              {a.source}
              {a.pubDate ? ` · ${a.pubDate}` : ""}
            </span>
          </li>
        ))}
        {!articles.length ? (
          <li className="text-[10px] text-zinc-500">{t("regionEmpty")}</li>
        ) : null}
      </ul>
    </div>
  );
}