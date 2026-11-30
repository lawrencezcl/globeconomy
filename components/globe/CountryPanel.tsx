"use client";

import { useLocale, useTranslations } from "next-intl";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getCountryEconomy } from "@/lib/economy";
import { getDeepCountry, getWorldPercentile } from "@/lib/deep";
import {
  anonymousContext,
  entitlements,
} from "@/lib/entitlements";

type CountryPanelProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  countryName: string | null;
  isoA3: string | null;
  side?: "right" | "bottom";
  compareIsos: string[];
  onToggleCompare: (isoA3: string) => void;
};

function formatNumber(n: number, localeHint = "en") {
  return new Intl.NumberFormat(localeHint === "zh" ? "zh-CN" : "en-US", {
    maximumFractionDigits: 1,
  }).format(n);
}

export function CountryPanel({
  open,
  onOpenChange,
  countryName,
  isoA3,
  side = "right",
  compareIsos,
  onToggleCompare,
}: CountryPanelProps) {
  const t = useTranslations("panel");
  const locale = useLocale();
  const economy = isoA3 ? getCountryEconomy(isoA3) : null;
  const deep = isoA3 ? getDeepCountry(isoA3) : null;
  const ctx = anonymousContext();
  const limit = entitlements.compare.limit(ctx);
  const inCompare = isoA3 ? compareIsos.includes(isoA3) : false;
  const canAdd =
    isoA3 != null &&
    (inCompare || entitlements.compare.canAdd(compareIsos, ctx));
  const pct =
    isoA3 && deep
      ? getWorldPercentile(isoA3, "gdpPerCapitaUsd", deep.gdpPerCapitaYear ?? undefined)
      : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{countryName || t("title")}</SheetTitle>
          <SheetDescription>
            {isoA3 ? `${t("iso")}: ${isoA3}` : t("title")}
            {pct != null && (
              <span className="mt-1 block text-sky-300/90">
                {t("percentile", { value: pct })}
              </span>
            )}
          </SheetDescription>
        </SheetHeader>

        {economy && isoA3 && (
          <div className="space-y-4 px-6 pb-6">
            <MetricRow
              label={t("gdp")}
              value={formatNumber(economy.gdpUsdBn, locale)}
            />
            <MetricRow
              label={t("gdpPerCapita")}
              value={formatNumber(economy.gdpPerCapitaUsd, locale)}
            />
            <MetricRow
              label={t("cpi")}
              value={formatNumber(economy.cpiInflationPct, locale)}
            />
            <MetricRow
              label={t("priceLevel")}
              value={formatNumber(economy.priceLevelIndex, locale)}
            />
            <MetricRow label={t("year")} value={String(economy.year)} />

            {isoA3 && (
              <Link href={`/c/${isoA3}`} className="block">
                <Button type="button" className="w-full" variant="default">
                  {t("openWorkbench")}
                </Button>
              </Link>
            )}

            <div className="pt-1">
              {inCompare ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={() => onToggleCompare(isoA3)}
                >
                  {t("removeCompare")}
                </Button>
              ) : (
                <Button
                  type="button"
                  className="w-full"
                  variant="outline"
                  disabled={!canAdd}
                  onClick={() => onToggleCompare(isoA3)}
                >
                  {canAdd
                    ? t("addCompare")
                    : t("compareFull", { limit })}
                </Button>
              )}
            </div>

            <p className="text-xs leading-relaxed text-zinc-500">
              {t("mockNote")}
            </p>
            <p className="text-xs leading-relaxed text-zinc-600">
              {t("membershipNote")}
            </p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-white/5 pb-3">
      <span className="text-sm text-zinc-400">{label}</span>
      <span className="font-mono text-base text-zinc-50 tabular-nums">
        {value}
      </span>
    </div>
  );
}