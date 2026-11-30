import type { CountryEconomy } from "@/lib/mock-economy";

export type LegacyChoroplethMetric =
  | "gdpPerCapita"
  | "priceLevel"
  | "gdp"
  | "cpi";

export function metricValue(
  economy: CountryEconomy,
  metric: LegacyChoroplethMetric,
): number {
  switch (metric) {
    case "gdpPerCapita":
      return economy.gdpPerCapitaUsd;
    case "priceLevel":
      return economy.priceLevelIndex;
    case "gdp":
      return economy.gdpUsdBn;
    case "cpi":
      return economy.cpiInflationPct;
  }
}