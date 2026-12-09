"use client";

import { useEffect, useMemo, useState } from "react";
import { Banknote } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { currencyForIso3 } from "@/lib/cinema/iso-currency";
import { fetchUsdFxRates, type FxRatesPayload } from "@/lib/cinema/fetch-live";
import { getDeepCountry } from "@/lib/deep";
import { useDeepData } from "@/lib/use-deep-ready";
import { cn } from "@/lib/utils";

type Props = {
  isoA3: string | null;
  countryName?: string | null;
  className?: string;
};

export function LivingPowerStrip({ isoA3, countryName, className }: Props) {
  const locale = useLocale();
  const t = useTranslations("cinema");
  const { revision } = useDeepData();
  const [fx, setFx] = useState<FxRatesPayload | null>(null);

  const currency = useMemo(() => currencyForIso3(isoA3), [isoA3]);
  const deep = useMemo(
    () => (isoA3 ? getDeepCountry(isoA3) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isoA3, revision],
  );

  useEffect(() => {
    let cancelled = false;
    fetchUsdFxRates().then((data) => {
      if (!cancelled) setFx(data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!isoA3) return null;

  const priceLevel = deep?.priceLevel ?? null;
  const rate = currency && fx?.rates[currency] ? fx.rates[currency] : null;

  const illustrativeUsd100 =
    priceLevel != null && priceLevel > 0
      ? Math.round((100 / priceLevel) * 100)
      : null;

  const nf = new Intl.NumberFormat(locale.startsWith("zh") ? "zh-CN" : "en-US", {
    maximumFractionDigits: 2,
  });

  return (
    <div
      className={cn(
        "glass-panel cinema-panel-glow pointer-events-auto flex flex-col gap-2 p-3",
        className,
      )}
    >
      <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-emerald-200/90">
        <Banknote className="h-3.5 w-3.5" aria-hidden />
        {t("livingPowerTitle")}
        {countryName ? (
          <span className="font-normal normal-case text-zinc-400">
            — {countryName}
          </span>
        ) : null}
      </span>
      <div className="grid grid-cols-3 gap-2">
        <PowerCard
          label={t("fxToday")}
          value={
            rate != null && currency
              ? `1 USD = ${nf.format(rate)} ${currency}`
              : t("unavailable")
          }
        />
        <PowerCard
          label={t("priceLevelIndex")}
          value={
            priceLevel != null
              ? `${nf.format(priceLevel)} (${t("usaBenchmark")})`
              : t("unavailable")
          }
        />
        <PowerCard
          label={t("illustrativeBasket")}
          value={
            illustrativeUsd100 != null
              ? `≈ ${illustrativeUsd100}% ${t("usaSpendProxy")}`
              : t("unavailable")
          }
          highlight
        />
      </div>
      <p className="text-[9px] leading-snug text-zinc-500">{t("illustrativeNote")}</p>
    </div>
  );
}

function PowerCard({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-md border border-white/8 bg-black/35 px-2 py-1.5",
        highlight && "border-emerald-500/25 shadow-[0_0_14px_rgba(52,211,153,0.12)]",
      )}
    >
      <p className="text-[9px] text-zinc-500">{label}</p>
      <p className="text-[11px] font-medium tabular-nums text-zinc-100">{value}</p>
    </div>
  );
}