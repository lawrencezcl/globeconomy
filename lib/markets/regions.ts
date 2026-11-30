export type MarketRegion = "americas" | "europe" | "asia_pacific" | "china";

export type MarketInstrument = {
  symbol: string;
  name: string;
  kind: "equity" | "fx" | "bond";
};

export type RegionBundle = {
  id: MarketRegion;
  labelEn: string;
  labelZh: string;
  equities: MarketInstrument[];
  fx: MarketInstrument[];
  bonds: MarketInstrument[];
};

export const MARKET_REGIONS: RegionBundle[] = [
  {
    id: "americas",
    labelEn: "Americas",
    labelZh: "美洲",
    equities: [
      { symbol: "^GSPC", name: "S&P 500", kind: "equity" },
      { symbol: "^IXIC", name: "Nasdaq", kind: "equity" },
      { symbol: "^DJI", name: "Dow Jones", kind: "equity" },
      { symbol: "^BVSP", name: "Bovespa", kind: "equity" },
    ],
    fx: [
      { symbol: "EUR", name: "USD/EUR", kind: "fx" },
      { symbol: "GBP", name: "USD/GBP", kind: "fx" },
      { symbol: "MXN", name: "USD/MXN", kind: "fx" },
      { symbol: "BRL", name: "USD/BRL", kind: "fx" },
    ],
    bonds: [
      { symbol: "^TNX", name: "US 10Y yield", kind: "bond" },
      { symbol: "^FVX", name: "US 5Y yield", kind: "bond" },
      { symbol: "^TYX", name: "US 30Y yield", kind: "bond" },
    ],
  },
  {
    id: "europe",
    labelEn: "Europe",
    labelZh: "欧洲",
    equities: [
      { symbol: "^FTSE", name: "FTSE 100", kind: "equity" },
      { symbol: "^GDAXI", name: "DAX", kind: "equity" },
      { symbol: "^FCHI", name: "CAC 40", kind: "equity" },
    ],
    fx: [
      { symbol: "EUR", name: "USD/EUR", kind: "fx" },
      { symbol: "GBP", name: "USD/GBP", kind: "fx" },
      { symbol: "CHF", name: "USD/CHF", kind: "fx" },
      { symbol: "PLN", name: "USD/PLN", kind: "fx" },
    ],
    bonds: [
      { symbol: "^TNX", name: "US 10Y yield (ref)", kind: "bond" },
      { symbol: "^TYX", name: "US 30Y yield (ref)", kind: "bond" },
    ],
  },
  {
    id: "asia_pacific",
    labelEn: "Asia Pacific",
    labelZh: "亚太",
    equities: [
      { symbol: "^N225", name: "Nikkei 225", kind: "equity" },
      { symbol: "^HSI", name: "Hang Seng", kind: "equity" },
      { symbol: "^AXJO", name: "ASX 200", kind: "equity" },
      { symbol: "^BSESN", name: "Sensex", kind: "equity" },
    ],
    fx: [
      { symbol: "JPY", name: "USD/JPY", kind: "fx" },
      { symbol: "AUD", name: "USD/AUD", kind: "fx" },
      { symbol: "HKD", name: "USD/HKD", kind: "fx" },
      { symbol: "INR", name: "USD/INR", kind: "fx" },
    ],
    bonds: [
      { symbol: "^TNX", name: "US 10Y yield (ref)", kind: "bond" },
      { symbol: "^FVX", name: "US 5Y yield (ref)", kind: "bond" },
    ],
  },
  {
    id: "china",
    labelEn: "China",
    labelZh: "中国",
    equities: [
      { symbol: "000001.SS", name: "Shanghai Composite", kind: "equity" },
      { symbol: "^HSI", name: "Hang Seng", kind: "equity" },
    ],
    fx: [
      { symbol: "CNY", name: "USD/CNY", kind: "fx" },
      { symbol: "HKD", name: "USD/HKD", kind: "fx" },
      { symbol: "JPY", name: "USD/JPY", kind: "fx" },
    ],
    bonds: [
      { symbol: "^TNX", name: "US 10Y yield (ref)", kind: "bond" },
      { symbol: "^TYX", name: "US 30Y yield (ref)", kind: "bond" },
    ],
  },
];

export function getRegion(id: string): RegionBundle | undefined {
  return MARKET_REGIONS.find((r) => r.id === id);
}

export function isMarketRegion(id: string): id is MarketRegion {
  return MARKET_REGIONS.some((r) => r.id === id);
}

/** @deprecated use marketRegionForIso from `@/lib/markets/iso-region` */
export { marketRegionForIso as isoToMarketRegion } from "@/lib/markets/iso-region";