/**
 * Mock macroeconomic / price-level indicators for the MVP skeleton.
 * Replace with World Bank WDI / IMF / ICP adapters later.
 */

export type CountryEconomy = {
  isoA3: string;
  /** GDP current USD, billions */
  gdpUsdBn: number;
  /** GDP per capita, current USD */
  gdpPerCapitaUsd: number;
  /** Annual CPI inflation % */
  cpiInflationPct: number;
  /** ICP price level index (world ≈ 100) */
  priceLevelIndex: number;
  year: number;
};

const KNOWN: Record<string, Omit<CountryEconomy, "isoA3">> = {
  USA: {
    gdpUsdBn: 27720,
    gdpPerCapitaUsd: 82769,
    cpiInflationPct: 2.9,
    priceLevelIndex: 148,
    year: 2024,
  },
  CHN: {
    gdpUsdBn: 17790,
    gdpPerCapitaUsd: 12614,
    cpiInflationPct: 0.2,
    priceLevelIndex: 72,
    year: 2024,
  },
  JPN: {
    gdpUsdBn: 4210,
    gdpPerCapitaUsd: 33834,
    cpiInflationPct: 2.7,
    priceLevelIndex: 102,
    year: 2024,
  },
  DEU: {
    gdpUsdBn: 4520,
    gdpPerCapitaUsd: 54120,
    cpiInflationPct: 2.2,
    priceLevelIndex: 118,
    year: 2024,
  },
  IND: {
    gdpUsdBn: 3890,
    gdpPerCapitaUsd: 2697,
    cpiInflationPct: 5.1,
    priceLevelIndex: 41,
    year: 2024,
  },
  GBR: {
    gdpUsdBn: 3490,
    gdpPerCapitaUsd: 51075,
    cpiInflationPct: 2.5,
    priceLevelIndex: 125,
    year: 2024,
  },
  FRA: {
    gdpUsdBn: 3050,
    gdpPerCapitaUsd: 46180,
    cpiInflationPct: 2.0,
    priceLevelIndex: 120,
    year: 2024,
  },
  BRA: {
    gdpUsdBn: 2180,
    gdpPerCapitaUsd: 10256,
    cpiInflationPct: 4.5,
    priceLevelIndex: 58,
    year: 2024,
  },
  CAN: {
    gdpUsdBn: 2140,
    gdpPerCapitaUsd: 53430,
    cpiInflationPct: 2.4,
    priceLevelIndex: 122,
    year: 2024,
  },
  AUS: {
    gdpUsdBn: 1790,
    gdpPerCapitaUsd: 66590,
    cpiInflationPct: 3.2,
    priceLevelIndex: 128,
    year: 2024,
  },
  KOR: {
    gdpUsdBn: 1810,
    gdpPerCapitaUsd: 35000,
    cpiInflationPct: 2.3,
    priceLevelIndex: 95,
    year: 2024,
  },
  SGP: {
    gdpUsdBn: 530,
    gdpPerCapitaUsd: 88740,
    cpiInflationPct: 2.4,
    priceLevelIndex: 130,
    year: 2024,
  },
};

/** Deterministic pseudo-random from ISO A3 for unknown countries. */
function hashIso(isoA3: string): number {
  let h = 0;
  for (let i = 0; i < isoA3.length; i++) {
    h = (h * 31 + isoA3.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function getMockEconomy(isoA3: string): CountryEconomy {
  const key = isoA3.toUpperCase();
  const known = KNOWN[key];
  if (known) {
    return { isoA3: key, ...known };
  }

  const h = hashIso(key);
  return {
    isoA3: key,
    gdpUsdBn: 20 + (h % 800),
    gdpPerCapitaUsd: 1500 + (h % 45000),
    cpiInflationPct: Number((((h % 90) / 10) - 1).toFixed(1)),
    priceLevelIndex: 35 + (h % 100),
    year: 2024,
  };
}
