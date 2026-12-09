"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Building2,
  Compass,
  ExternalLink,
  Factory,
  FlaskConical,
  Plane,
  Sparkles,
  Thermometer,
  Wind,
  X,
} from "lucide-react";
import { CityDioramaCanvas } from "@/components/civ/CityDioramaCanvas";
import { buildCityAdvisors } from "@/lib/civ/advisors";
import { getLocalizedCityName, getLocalizedRegionName, isRtlLocale } from "@/lib/civ/localization";
import type { CivCity } from "@/lib/civ/types";
import { cn } from "@/lib/utils";

type CityLiveResponse = {
  weather: {
    tempC: number | null;
    humidityPct: number | null;
    windKmh: number | null;
    wmoCode: number | null;
    sunrise: string | null;
    sunset: string | null;
  } | null;
  air: { pm25: number | null; aqi: number | null } | null;
  wiki: { title: string; extract: string; url: string | null } | null;
};

type Props = {
  city: CivCity | null;
  allCities: CivCity[];
  onClose: () => void;
  onSelectCountry: (iso3: string) => void;
};

export function CityInspectorDrawer({
  city,
  allCities,
  onClose,
  onSelectCountry,
}: Props) {
  const locale = useLocale();
  const t = useTranslations("civ");
  const tAudit = useTranslations("audit");
  const rtl = isRtlLocale(locale);
  const reqKey = city ? `${city.id}:${locale}` : null;
  const [liveState, setLiveState] = useState<{
    key: string;
    data: CityLiveResponse | null;
  } | null>(null);

  useEffect(() => {
    if (!city || !reqKey) return;
    let cancelled = false;
    const params = new URLSearchParams({
      lat: String(city.lat),
      lng: String(city.lng),
      name: city.name,
      localName: getLocalizedCityName(city, locale),
      locale,
    });
    fetch(`/api/city/live?${params.toString()}`)
      .then((r) => (r.ok ? (r.json() as Promise<CityLiveResponse>) : Promise.resolve(null)))
      .then((data) => {
        if (!cancelled) setLiveState({ key: reqKey, data });
      })
      .catch(() => {
        if (!cancelled) setLiveState({ key: reqKey, data: null });
      });
    return () => {
      cancelled = true;
    };
  }, [city, locale, reqKey]);

  const live = reqKey && liveState?.key === reqKey ? liveState.data : null;
  const loadingLive = Boolean(reqKey && liveState?.key !== reqKey);

  const advisors = useMemo(
    () => (city ? buildCityAdvisors(city, allCities) : []),
    [city, allCities],
  );

  if (!city) return null;

  const localizedName = getLocalizedCityName(city, locale);
  const regionName = getLocalizedRegionName(city.iso2, locale, city.iso3);

  return (
    <aside
      dir={rtl ? "rtl" : "ltr"}
      data-testid="city-inspector-drawer"
      aria-label={localizedName}
      className="fixed bottom-12 right-3 top-14 z-[65] flex w-[min(calc(100vw-1.5rem),29rem)] flex-col overflow-hidden rounded-xl border border-sky-400/25 bg-slate-950/95 text-slate-100 shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-sky-300">
            <span>{regionName}</span>
            {city.admin1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate">{city.admin1}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {city.lat.toFixed(2)}°, {city.lng.toFixed(2)}°
            </span>
          </div>
          <h2 className="mt-0.5 truncate text-lg font-bold tracking-tight text-white">
            {localizedName}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {t("populationLabel")}:{" "}
            <span className="font-mono tabular-nums text-slate-200">
              {city.pop.toLocaleString()}
            </span>
            <span aria-hidden="true"> · </span>
            {t("elevationLabel")}:{" "}
            <span className="font-mono tabular-nums text-slate-200">
              {city.elevM != null ? `${city.elevM} m` : "—"}
            </span>
            <span aria-hidden="true"> · </span>
            <span>{t(`district_${city.primaryDistrict}`)}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectCountry(city.iso3)}
            className="rounded-md border border-white/15 px-2.5 py-1 text-xs font-medium text-sky-200 hover:bg-white/10 whitespace-nowrap"
          >
            {t("openCountryBtn")}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("closeInspector")}
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
        {/* Local 25km Karpathy Hex Diorama */}
        <CityDioramaCanvas city={city} allCities={allCities} />

        {/* 4X Civilization Yields */}
        <div>
          <h3 className="mb-2 text-xs font-semibold text-slate-300">
            {t("yieldsTitle")}
          </h3>
          <div className="grid grid-cols-5 gap-1.5 text-center">
            {[
              { k: "gold", val: city.gold, color: "text-amber-300" },
              { k: "science", val: city.science, color: "text-sky-300" },
              { k: "production", val: city.production, color: "text-orange-300" },
              { k: "culture", val: city.culture, color: "text-fuchsia-300" },
              { k: "food", val: city.food, color: "text-emerald-300" },
            ].map((y) => (
              <div
                key={y.k}
                className="rounded-lg border border-white/10 bg-slate-900/70 px-1.5 py-2"
              >
                <div className={cn("font-mono text-sm font-bold tabular-nums", y.color)}>
                  {y.val != null ? y.val : "—"}
                </div>
                <div className="mt-0.5 truncate text-[10px] text-slate-400">
                  {t(`yield_${y.k}`)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Live Telemetry + Wiki Brief */}
        <div className="rounded-lg border border-white/10 bg-slate-900/60 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">{t("liveTelemetryTitle")}</span>
            {loadingLive && <span className="text-sky-300">{t("loadingLive")}</span>}
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <Thermometer className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {live?.weather?.tempC != null ? `${live.weather.tempC.toFixed(1)}°C` : "—"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Wind className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                {live?.weather?.windKmh != null ? `${Math.round(live.weather.windKmh)} km/h` : "—"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
              <span className="font-mono tabular-nums">
                PM2.5 {live?.air?.pm25 != null ? live.air.pm25.toFixed(1) : "—"}
              </span>
            </div>
          </div>
          {live?.wiki?.extract && (
            <div className="mt-2.5 border-t border-white/10 pt-2 text-xs leading-relaxed text-slate-300">
              <p>{live.wiki.extract}</p>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                <span>{tAudit("wikiAttribution", { title: live.wiki.title })}</span>
                {live.wiki.url && (
                  <a
                    href={live.wiki.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:underline"
                  >
                    Wikipedia <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 4 Civilization Advisors */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-300">
            {t("advisorsTitle")}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {advisors.map((adv) => (
              <div
                key={adv.role}
                className="rounded-lg border border-white/10 bg-slate-900/60 p-2.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-slate-200">
                    {t(`advisor_${adv.role}`)}
                  </span>
                  <span className="font-mono text-xs font-bold tabular-nums text-sky-300">
                    {adv.metricValue}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  {t(adv.headlineKey, adv.detailParams)}
                </p>
                <div className="mt-1 text-[10px] font-mono text-slate-500">
                  {adv.benchmarkLabel}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Districts & Real Infrastructure Breakdown */}
        <div className="space-y-2 rounded-lg border border-white/10 bg-slate-900/50 p-3 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-slate-200">
            <Building2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
            <span>{t("districtsTitle")}</span>
          </div>
          <div className="text-slate-300">
            {city.districts.map((d) => t(`district_${d}`)).join(" · ")}
          </div>

          {city.nearby.insts.length > 0 && (
            <div className="border-t border-white/10 pt-2">
              <div className="mb-1 flex items-center gap-1.5 font-medium text-sky-300">
                <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("institutionsLabel")}</span>
              </div>
              <ul className="space-y-0.5 text-[11px] text-slate-300">
                {city.nearby.insts.map((inst) => (
                  <li key={inst.n} className="flex justify-between gap-2">
                    <span className="truncate">{inst.n}</span>
                    <span className="shrink-0 font-mono tabular-nums text-slate-400">
                      {(inst.c / 1e6).toFixed(1)}M cit.
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {city.nearby.plants.length > 0 && (
            <div className="border-t border-white/10 pt-2">
              <div className="mb-1 flex items-center gap-1.5 font-medium text-amber-300">
                <Factory className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("powerPlantsLabel")}</span>
              </div>
              <ul className="space-y-0.5 text-[11px] text-slate-300">
                {city.nearby.plants.map((pl, idx) => (
                  <li key={`${pl.n}-${idx}`} className="flex justify-between gap-2">
                    <span className="truncate">
                      {pl.n} ({pl.f})
                    </span>
                    <span className="shrink-0 font-mono tabular-nums text-slate-400">
                      {pl.mw.toLocaleString()} MW
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {(city.nearby.wonders.length > 0 || city.nearby.airports.length > 0 || city.nearby.ports.length > 0) && (
            <div className="border-t border-white/10 pt-2 text-[11px] text-slate-300">
              {city.nearby.wonders.length > 0 && (
                <div className="flex items-start gap-1.5">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-yellow-300" aria-hidden="true" />
                  <span>{city.nearby.wonders.map((w) => w.n).join(" · ")}</span>
                </div>
              )}
              {(city.nearby.airports.length > 0 || city.nearby.ports.length > 0) && (
                <div className="mt-1 flex items-center gap-1.5 text-slate-400">
                  <Plane className="h-3.5 w-3.5 shrink-0 text-indigo-300" aria-hidden="true" />
                  <span>
                    {[...city.nearby.airports, ...city.nearby.ports].join(" · ")}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
