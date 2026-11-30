/**
 * Economy indicators for CountryPanel.
 * Prefers committed WDI snapshot in data/economy.json; falls back to mock.
 */

import economyData from "@/data/economy.json";
import {
  getMockEconomy,
  type CountryEconomy,
} from "@/lib/mock-economy";

export type { CountryEconomy };

export type EconomyRecord = {
  iso3: string;
  name: string;
  year: number | null;
  gdpUsd: number | null;
  gdpYear: number | null;
  gdpGrowthPct: number | null;
  gdpGrowthYear: number | null;
  gdpPerCapitaUsd: number | null;
  gdpPerCapitaYear: number | null;
  gdpPerCapitaPppUsd: number | null;
  gdpPerCapitaPppYear: number | null;
  cpiIndex: number | null;
  cpiIndexYear: number | null;
  cpiInflationPct: number | null;
  cpiInflationYear: number | null;
  population: number | null;
  populationYear: number | null;
  pppConversionFactor: number | null;
  pppConversionYear: number | null;
  /** Derived (GDP pc USD / GDP pc PPP)×100 (USA≈100); not official ICP World=100 PLI */
  priceLevel: number | null;
  priceLevelYear: number | null;
  priceLevelSource: string;
};

type EconomyFile = {
  meta: {
    source: string;
    fetchedAt: string;
    countryCount: number;
    priceLevelNote?: string;
  };
  countries: Record<string, EconomyRecord>;
};

const data = economyData as EconomyFile;

export function getEconomyMeta() {
  return data.meta;
}

export function getEconomyRecord(isoA3: string): EconomyRecord | null {
  const key = isoA3.toUpperCase();
  return data.countries[key] ?? null;
}

/**
 * Panel-facing shape compatible with the former mock-only API.
 * Uses WDI JSON when present; otherwise deterministic mock fallback.
 */
export function getCountryEconomy(isoA3: string): CountryEconomy {
  const key = isoA3.toUpperCase();
  const row = data.countries[key];

  if (
    row &&
    (row.gdpUsd != null ||
      row.gdpPerCapitaUsd != null ||
      row.cpiInflationPct != null ||
      row.priceLevel != null)
  ) {
    const year =
      row.year ??
      row.gdpYear ??
      row.gdpPerCapitaYear ??
      row.cpiInflationYear ??
      row.priceLevelYear ??
      2024;

    return {
      isoA3: key,
      gdpUsdBn:
        row.gdpUsd != null
          ? Number((row.gdpUsd / 1e9).toFixed(1))
          : getMockEconomy(key).gdpUsdBn,
      gdpPerCapitaUsd:
        row.gdpPerCapitaUsd != null
          ? row.gdpPerCapitaUsd
          : getMockEconomy(key).gdpPerCapitaUsd,
      cpiInflationPct:
        row.cpiInflationPct != null
          ? row.cpiInflationPct
          : getMockEconomy(key).cpiInflationPct,
      priceLevelIndex:
        row.priceLevel != null
          ? row.priceLevel
          : getMockEconomy(key).priceLevelIndex,
      year,
    };
  }

  return getMockEconomy(key);
}

/** @deprecated Prefer getCountryEconomy — kept for gradual migration */
export const getEconomy = getCountryEconomy;
