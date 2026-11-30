/**
 * Insight presets for Deep MVP — declarative lens states (i18n keys only).
 */

import type { MetricId } from "@/lib/deep";

export type InsightFilter =
  | "all"
  | "high_income"
  | "emerging"
  | "small_open_economy";

export type InsightPreset = {
  id: string;
  titleKey: string;
  descriptionKey: string;
  apply: {
    metric: MetricId;
    year?: number;
    compareIsos?: string[];
    filter?: InsightFilter;
  };
};

export const INSIGHT_PRESETS: InsightPreset[] = [
  {
    id: "living_standards_ppp",
    titleKey: "insights.livingStandardsPpp.title",
    descriptionKey: "insights.livingStandardsPpp.description",
    apply: {
      metric: "gdpPerCapitaPppUsd",
      year: 2023,
    },
  },
  {
    id: "inflation_heat",
    titleKey: "insights.inflationHeat.title",
    descriptionKey: "insights.inflationHeat.description",
    apply: {
      metric: "cpiInflationPct",
      year: 2023,
    },
  },
  {
    id: "price_level_vs_usa",
    titleKey: "insights.priceLevelVsUsa.title",
    descriptionKey: "insights.priceLevelVsUsa.description",
    apply: {
      metric: "priceLevel",
      compareIsos: ["USA", "CHN", "DEU", "IND", "BRA"],
    },
  },
  {
    id: "labor_market_stress",
    titleKey: "insights.laborMarketStress.title",
    descriptionKey: "insights.laborMarketStress.description",
    apply: {
      metric: "unemploymentPct",
      year: 2023,
    },
  },
  {
    id: "external_balance",
    titleKey: "insights.externalBalance.title",
    descriptionKey: "insights.externalBalance.description",
    apply: {
      metric: "currentAccountPctGdp",
      year: 2022,
    },
  },
  {
    id: "trade_openness",
    titleKey: "insights.tradeOpenness.title",
    descriptionKey: "insights.tradeOpenness.description",
    apply: {
      metric: "tradePctGdp",
      filter: "small_open_economy",
    },
  },
  {
    id: "longevity_development",
    titleKey: "insights.longevityDevelopment.title",
    descriptionKey: "insights.longevityDevelopment.description",
    apply: {
      metric: "lifeExpectancy",
      year: 2022,
    },
  },
  {
    id: "growth_momentum",
    titleKey: "insights.growthMomentum.title",
    descriptionKey: "insights.growthMomentum.description",
    apply: {
      metric: "gdpGrowthPct",
      year: 2024,
    },
  },
];

export function getInsightPreset(id: string): InsightPreset | undefined {
  return INSIGHT_PRESETS.find((p) => p.id === id);
}

export function listInsightPresets(): InsightPreset[] {
  return INSIGHT_PRESETS;
}