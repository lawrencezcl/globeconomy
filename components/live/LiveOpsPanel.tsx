"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Radio, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLiveBundle, useLiveStream } from "@/lib/live-client";
import type {
  AirQualitySnapshot,
  CommoditiesProxySnapshot,
  CryptoPulseSnapshot,
  FxSnapshot,
  IssSnapshot,
  NewsSnapshot,
  QuakesSnapshot,
  SentimentSnapshot,
  SpaceWeatherLiveSnapshot,
  WeatherSnapshot,
} from "@/lib/live-sources";
import { cn } from "@/lib/utils";
import { LiveSkeletonBlocks } from "@/components/live/LiveSkeletonBlocks";
import type { EonetGlobePoint, MaritimeGlobePoint } from "@/lib/cinema/types";

type LiveOpsPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export type LiveOpsPanelContentProps = {
  embedded?: boolean;
  className?: string;
};

function formatIssTime(ts: number, locale: string) {
  if (!ts) return "—";
  const loc = locale.startsWith("zh") ? "zh-CN" : "en-US";
  return new Intl.DateTimeFormat(loc, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(ts * 1000));
}

export function LiveOpsToggle({
  onClick,
  active,
}: {
  onClick: () => void;
  active?: boolean;
}) {
  const t = useTranslations("liveOps");
  return (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      className={cn(
        "gap-1 border-0 bg-transparent shadow-none hover:bg-white/10",
        active && "text-sky-200",
      )}
      onClick={onClick}
      aria-pressed={active}
    >
      <Radio className="h-4 w-4" />
      {t("toggle")}
    </Button>
  );
}

export function LiveOpsPanelContent({
  embedded = false,
  className,
}: LiveOpsPanelContentProps) {
  const locale = useLocale();
  const t = useTranslations("liveOps");
  const { bundle, loading, error } = useLiveBundle();
  const [eonet, setEonet] = useState<EonetGlobePoint[]>([]);
  const [maritime, setMaritime] = useState<MaritimeGlobePoint[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/cinema/eonet", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ events?: EonetGlobePoint[] }>) : null))
      .then((d) => {
        if (!cancelled && d?.events) setEonet(d.events);
      })
      .catch(() => {});
    fetch("/api/cinema/maritime", { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<{ chokepoints?: MaritimeGlobePoint[] }>) : null))
      .then((d) => {
        if (!cancelled && d?.chokepoints) setMaritime(d.chokepoints);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const { connected, byChannel } = useLiveStream();

  const fx = useMemo(() => {
    const stream = byChannel.fx?.payload as FxSnapshot | null | undefined;
    return stream ?? bundle?.fx ?? null;
  }, [byChannel.fx, bundle?.fx]);

  const quakes = useMemo(() => {
    const stream = byChannel.quakes?.payload as QuakesSnapshot | null | undefined;
    return stream ?? bundle?.quakes ?? null;
  }, [byChannel.quakes, bundle?.quakes]);

  const weather = useMemo(() => {
    const stream = byChannel.weather?.payload as WeatherSnapshot | null | undefined;
    return stream ?? bundle?.weather ?? null;
  }, [byChannel.weather, bundle?.weather]);

  const news = useMemo(() => {
    const stream = byChannel.news?.payload as NewsSnapshot | null | undefined;
    return stream ?? bundle?.news ?? null;
  }, [byChannel.news, bundle?.news]);

  const iss = useMemo(() => {
    const stream = byChannel.iss?.payload as IssSnapshot | null | undefined;
    return stream ?? bundle?.iss ?? null;
  }, [byChannel.iss, bundle?.iss]);

  const quakesDay = useMemo(() => {
    const stream = byChannel.quakesDay?.payload as QuakesSnapshot | null | undefined;
    return stream ?? bundle?.quakesDay ?? null;
  }, [byChannel.quakesDay, bundle?.quakesDay]);

  const crypto = useMemo(() => {
    const stream = byChannel.crypto?.payload as CryptoPulseSnapshot | null | undefined;
    return stream ?? bundle?.crypto ?? null;
  }, [byChannel.crypto, bundle?.crypto]);

  const airQuality = useMemo(() => {
    const stream = byChannel.airQuality?.payload as AirQualitySnapshot | null | undefined;
    return stream ?? bundle?.airQuality ?? null;
  }, [byChannel.airQuality, bundle?.airQuality]);

  const commodities = useMemo(() => {
    const stream = byChannel.commodities?.payload as
      | CommoditiesProxySnapshot
      | null
      | undefined;
    return stream ?? bundle?.commodities ?? null;
  }, [byChannel.commodities, bundle?.commodities]);

  const spaceWeather = useMemo(() => {
    const stream = byChannel.spaceWeather?.payload as
      | SpaceWeatherLiveSnapshot
      | null
      | undefined;
    return stream ?? bundle?.spaceWeather ?? null;
  }, [byChannel.spaceWeather, bundle?.spaceWeather]);

  const sentiment = useMemo(() => {
    const stream = byChannel.sentiment?.payload as
      | SentimentSnapshot
      | null
      | undefined;
    return stream ?? bundle?.sentiment ?? null;
  }, [byChannel.sentiment, bundle?.sentiment]);

  const loadingOnly = loading && !bundle;

  return (
    <div
      className={cn(
        "flex flex-col text-xs text-zinc-200",
        embedded ? "min-h-0 flex-1" : "",
        className,
      )}
      role="region"
      aria-label={t("title")}
    >
      {!embedded ? (
        <div className="mb-3 space-y-1 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "h-2 w-2 shrink-0 rounded-full",
                connected ? "animate-pulse bg-emerald-400" : "bg-amber-400",
              )}
              aria-hidden
            />
            <h2 className="text-sm font-semibold text-white">{t("title")}</h2>
          </div>
          <p className="text-[10px] leading-snug text-zinc-400">
            {t("honestyOpenData")}
          </p>
          <p className="text-[10px] leading-snug text-amber-200/80">
            {t("honestyPulse")}
          </p>
        </div>
      ) : (
        <div className="mb-2 flex items-center gap-2">
          <span
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              connected ? "animate-pulse bg-emerald-400" : "bg-amber-400",
            )}
            aria-hidden
          />
          <span className="text-[10px] text-zinc-500">
            {connected ? t("title") : t("reconnecting")}
          </span>
        </div>
      )}

        <div className="flex-1 space-y-4 overflow-y-auto">
          {loadingOnly ? (
            <LiveSkeletonBlocks rows={5} label={t("loading")} />
          ) : null}
          {error && !bundle ? (
            <p className="rounded-md border border-amber-500/25 bg-amber-950/40 px-2 py-2 text-[11px] text-amber-100/90">
              {t("empty")}
            </p>
          ) : null}

          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("crypto")}{" "}
              {crypto?.stale ? (
                <span className="text-amber-300/90">({t("stale")})</span>
              ) : null}
            </h3>
            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {(crypto?.spots ?? []).map((s) => (
                <li
                  key={s.pair}
                  className="rounded-md border border-white/8 bg-black/35 px-2 py-1.5 tabular-nums"
                >
                  <span className="text-zinc-400">{s.pair}</span>
                  <span className="ml-2 font-medium text-white">
                    {s.amount != null ? `$${s.amount.toLocaleString()}` : "—"}
                  </span>
                  {s.changePct24h != null ? (
                    <span
                      className={
                        s.changePct24h >= 0
                          ? "ml-2 text-emerald-300/90"
                          : "ml-2 text-rose-300/90"
                      }
                    >
                      {s.changePct24h >= 0 ? "+" : ""}
                      {s.changePct24h.toFixed(2)}% 24h
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
            {(crypto?.fearGreed || crypto?.mempool || crypto?.defiTvl) && (
              <ul className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {crypto.fearGreed ? (
                  <li className="rounded-md border border-white/8 bg-black/35 px-2 py-1.5">
                    <span className="text-zinc-400">{t("fearGreed")}</span>
                    <span className="ml-2 font-medium text-white">
                      {crypto.fearGreed.value}
                    </span>
                    <span className="ml-1.5 text-zinc-500">
                      {crypto.fearGreed.classification}
                    </span>
                  </li>
                ) : null}
                {crypto.mempool ? (
                  <li className="rounded-md border border-white/8 bg-black/35 px-2 py-1.5 tabular-nums">
                    <span className="text-zinc-400">{t("btcFees")}</span>
                    <span className="ml-2 font-medium text-white">
                      {crypto.mempool.fastestFee} sat/vB
                    </span>
                    <span className="ml-1.5 text-zinc-500">
                      ~{crypto.mempool.hourFee}/h
                    </span>
                  </li>
                ) : null}
                {crypto.defiTvl?.chains?.[0] ? (
                  <li className="rounded-md border border-white/8 bg-black/35 px-2 py-1.5 tabular-nums sm:col-span-2">
                    <span className="text-zinc-400">{t("defiTvl")}</span>
                    <span className="ml-2 font-medium text-white">
                      {crypto.defiTvl.chains
                        .slice(0, 3)
                        .map(
                          (c) =>
                            `${c.name} $${(c.tvlUsd / 1e9).toFixed(1)}B`,
                        )
                        .join(" · ")}
                    </span>
                  </li>
                ) : null}
              </ul>
            )}
            <p className="mt-1 text-[10px] text-amber-200/75">
              {crypto?.provider
                ? `${crypto.provider} · ${t("cryptoNote")}`
                : t("cryptoNote")}
            </p>
          </section>
          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("sentiment")}
            </h3>
            <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {sentiment?.ecbEur ? (
                <li className="rounded-md border border-white/8 bg-black/35 px-2 py-1.5 tabular-nums">
                  <span className="text-zinc-400">ECB EUR/USD</span>
                  <span className="ml-2 font-medium text-white">
                    {sentiment.ecbEur.usdPerEur.toFixed(4)}
                  </span>
                  {sentiment.ecbEur.asOf ? (
                    <span className="ml-1.5 text-zinc-500">
                      {sentiment.ecbEur.asOf}
                    </span>
                  ) : null}
                </li>
              ) : null}
              {sentiment?.ecbRates &&
              (sentiment.ecbRates.mroPct != null ||
                sentiment.ecbRates.dfrPct != null) ? (
                <li className="rounded-md border border-white/8 bg-black/35 px-2 py-1.5 tabular-nums">
                  <span className="text-zinc-400">{t("ecbRates")}</span>
                  <span className="ml-2 font-medium text-white">
                    {sentiment.ecbRates.mroPct != null
                      ? `MRO ${sentiment.ecbRates.mroPct.toFixed(2)}%`
                      : null}
                    {sentiment.ecbRates.mroPct != null &&
                    sentiment.ecbRates.dfrPct != null
                      ? " · "
                      : null}
                    {sentiment.ecbRates.dfrPct != null
                      ? `DFR ${sentiment.ecbRates.dfrPct.toFixed(2)}%`
                      : null}
                  </span>
                </li>
              ) : null}
              {spaceWeather && !spaceWeather.stale ? (
                <li className="rounded-md border border-white/8 bg-black/35 px-2 py-1.5 tabular-nums">
                  <span className="text-zinc-400">{t("spaceWeather")}</span>
                  <span className="ml-2 font-medium text-white">
                    Kp {spaceWeather.kp}
                  </span>
                  {spaceWeather.kpLabel ? (
                    <span className="ml-1.5 text-zinc-500">
                      {spaceWeather.kpLabel}
                    </span>
                  ) : null}
                </li>
              ) : null}
              {spaceWeather?.alertHeadline ? (
                <li className="rounded-md border border-white/8 bg-black/35 px-2 py-1.5 text-[11px] leading-snug text-zinc-300 sm:col-span-2">
                  {spaceWeather.alertHeadline}
                </li>
              ) : null}
            </ul>
            {!sentiment?.ecbEur && (!spaceWeather || spaceWeather.stale) ? (
              <p className="text-zinc-500">{t("empty")}</p>
            ) : null}
            <p className="mt-1 text-[10px] text-zinc-500">{t("sentimentNote")}</p>
          </section>
          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("airQuality")}{" "}
              {airQuality?.stale ? (
                <span className="text-amber-300/90">({t("stale")})</span>
              ) : null}
            </h3>
            <ul className="flex flex-wrap gap-1.5">
              {(airQuality?.capitals ?? [])
                .filter((c) => c.pm25 != null)
                .slice(0, 12)
                .map((c) => (
                  <li
                    key={c.city}
                    className="rounded-md border border-white/8 bg-black/35 px-2 py-1 text-[11px]"
                  >
                    <span className="font-medium text-white">{c.city}</span>
                    <span className="ml-1.5 tabular-nums text-zinc-300">
                      {c.pm25 != null ? `${c.pm25.toFixed(1)} µg/m³` : "—"}
                    </span>
                  </li>
                ))}
            </ul>
            {!airQuality?.capitals?.some((c) => c.pm25 != null) ? (
              <p className="text-zinc-500">{t("empty")}</p>
            ) : null}
            <p className="mt-1 text-[10px] text-zinc-500">{t("airQualityNote")}</p>
          </section>
          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("commodities")}{" "}
              {commodities?.stale ? (
                <span className="text-amber-300/90">({t("stale")})</span>
              ) : null}
            </h3>
            <ul className="space-y-1">
              {(commodities?.points ?? []).map((p) => (
                <li
                  key={p.id}
                  className="rounded-md border border-white/8 bg-black/35 px-2 py-1.5 tabular-nums"
                >
                  <span className="text-zinc-400">{p.label}</span>
                  <span className="ml-2 text-white">
                    {p.latest != null ? p.latest.toFixed(4) : "—"}
                  </span>
                  {p.changePct7d != null ? (
                    <span
                      className={cn(
                        "ml-2",
                        p.changePct7d >= 0 ? "text-emerald-300/90" : "text-rose-300/90",
                      )}
                    >
                      {p.changePct7d >= 0 ? "+" : ""}
                      {p.changePct7d.toFixed(2)}% 7d
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
            <p className="mt-1 text-[10px] text-amber-200/75">
              {commodities?.honestyNote ?? t("commoditiesNote")}
            </p>
          </section>
          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("fx")}{" "}
              {fx?.stale ? (
                <span className="text-amber-300/90">({t("stale")})</span>
              ) : null}
            </h3>
            {fx && Object.keys(fx.rates).length ? (
              <ul className="grid grid-cols-2 gap-1.5">
                {Object.entries(fx.rates).map(([quote, rate]) => (
                  <li
                    key={quote}
                    className="rounded-md border border-white/8 bg-black/35 px-2 py-1.5 tabular-nums"
                  >
                    <span className="text-zinc-400">USD→{quote}</span>
                    <span className="ml-2 font-medium text-white">
                      {rate.toFixed(quote === "JPY" ? 2 : 4)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-zinc-500">{t("empty")}</p>
            )}
            <p className="mt-1 text-[10px] text-zinc-500">{t("fxNote")}</p>
          </section>

          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("iss")}
            </h3>
            {iss && (iss.lat !== 0 || iss.lng !== 0) ? (
              <p className="rounded-md border border-white/8 bg-black/35 px-2 py-1.5 tabular-nums">
                {t("issCoords", {
                  lat: iss.lat.toFixed(2),
                  lng: iss.lng.toFixed(2),
                  time: formatIssTime(iss.timestamp, locale),
                })}
              </p>
            ) : (
              <p className="text-zinc-500">{t("empty")}</p>
            )}
          </section>

          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("weather")}
            </h3>
            <ul className="flex flex-wrap gap-1.5">
              {(weather?.capitals ?? []).map((c) => (
                <li
                  key={c.city}
                  className="rounded-md border border-white/8 bg-black/35 px-2 py-1 text-[11px]"
                  title={t("weatherCode", { code: String(c.weatherCode ?? "—") })}
                >
                  <span className="font-medium text-white">{c.city}</span>
                  <span className="ml-1.5 tabular-nums text-zinc-300">
                    {c.tempC != null ? `${Math.round(c.tempC)}°C` : "—"}
                  </span>
                  {c.windKmh != null ? (
                    <span className="ml-1 text-zinc-500">
                      {Math.round(c.windKmh)} {t("windKmh")}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("quakes")}
            </h3>
            <ul className="space-y-1">
              {(quakes?.features ?? []).slice(0, 6).map((q) => (
                <li
                  key={q.id}
                  className="rounded-md border border-white/8 bg-black/35 px-2 py-1 leading-snug"
                >
                  <span className="font-medium text-amber-100">
                    M{q.mag?.toFixed(1) ?? "?"}
                  </span>{" "}
                  <span className="text-zinc-300">{q.place ?? t("unknownPlace")}</span>
                  <span className="ml-1 tabular-nums text-zinc-500">
                    {q.lat.toFixed(1)}°, {q.lng.toFixed(1)}°
                  </span>
                </li>
              ))}
              {!quakes?.features?.length ? (
                <li className="text-zinc-500">{t("emptyQuakes")}</li>
              ) : null}
            </ul>
          </section>

          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-cyan-300/90">
              {t("maritime")}
            </h3>
            <p className="mb-1.5 text-[10px] text-zinc-500">{t("maritimeNote")}</p>
            <ul className="grid grid-cols-2 gap-1.5">
              {maritime.map((m) => (
                <li
                  key={m.id}
                  className="rounded border border-white/8 bg-black/35 px-2 py-1.5 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-medium text-zinc-100">
                      {locale.startsWith("zh") ? m.nameZh : m.name}
                    </span>
                    <span
                      className={cn(
                        "shrink-0 text-[10px] font-medium",
                        m.severity === "rough"
                          ? "text-rose-400"
                          : m.severity === "moderate"
                            ? "text-amber-300"
                            : "text-emerald-400",
                      )}
                    >
                      {m.waveHeightM != null ? `${m.waveHeightM.toFixed(1)}m` : t("seaCalm")}
                    </span>
                  </div>
                  <span className="block truncate text-[10px] text-zinc-500">
                    {m.tradeShareLabel}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("eonet")}
            </h3>
            <p className="mb-1.5 text-[10px] text-zinc-500">{t("eonetNote")}</p>
            <ul className="space-y-1">
              {eonet.slice(0, 6).map((ev) => (
                <li key={ev.id} className="text-[11px] leading-snug text-zinc-300">
                  <span className="font-medium text-sky-300">{ev.categoryLabel}</span>
                  <span className="mx-1 text-zinc-600">·</span>
                  <span>{ev.title}</span>
                </li>
              ))}
              {!eonet.length ? (
                <li className="text-[11px] text-zinc-500">{t("eonetEmpty")}</li>
              ) : null}
            </ul>
          </section>
          <section>
            <h3 className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-sky-300/90">
              {t("news")} {news?.source ? `· ${news.source}` : ""}
            </h3>
            <ul className="space-y-1.5">
              {(news?.items ?? []).slice(0, 8).map((item) => (
                <li key={item.link}>
                  {/^https?:\/\//i.test(item.link) ? (
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="line-clamp-2 text-sky-100/95 underline decoration-sky-500/30 underline-offset-2 hover:text-white"
                  >
                    {item.title}
                  </a>
                  ) : (
                    <span className="line-clamp-2 text-sky-100/95">
                      {item.title}
                    </span>
                  )}
                  {item.pubDate ? (
                    <span className="mt-0.5 block text-[10px] text-zinc-500">
                      {item.pubDate}
                    </span>
                  ) : null}
                </li>
              ))}
              {!news?.items?.length ? (
                <li className="text-zinc-500">{t("empty")}</li>
              ) : null}
            </ul>
          </section>

          {!connected && !loadingOnly ? (
            <p className="text-[10px] text-amber-200/90">{t("reconnecting")}</p>
          ) : null}
        </div>
    </div>
  );
}

export function LiveOpsPanel({ open, onOpenChange }: LiveOpsPanelProps) {
  const t = useTranslations("liveOps");
  if (!open) return null;

  return (
    <div
      className="pointer-events-auto absolute right-3 top-[4.5rem] z-[55] w-[min(100vw-1.5rem,24rem)] sm:right-4"
      role="region"
      aria-label={t("title")}
    >
      <div className="glass-panel flex max-h-[min(70dvh,32rem)] flex-col overflow-hidden px-3.5 py-3 shadow-xl shadow-black/40">
        <header className="mb-2 flex items-start justify-between gap-2">
          <span className="sr-only">{t("title")}</span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="ml-auto h-8 w-8 shrink-0 p-0 text-zinc-400 hover:text-white"
            onClick={() => onOpenChange(false)}
            aria-label={t("close")}
          >
            <X className="h-4 w-4" />
          </Button>
        </header>
        <LiveOpsPanelContent />
      </div>
    </div>
  );
}