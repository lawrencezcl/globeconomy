import { fetchFrankfurterRates, fxToQuotes } from "@/lib/markets/fx";
import {
  getRegion,
  isMarketRegion,
  MARKET_REGIONS,
  type MarketRegion,
  type RegionBundle,
} from "@/lib/markets/regions";
import { fetchYahooQuotes, type QuoteSnapshot } from "@/lib/markets/yahoo";

export type MarketsPayload = {
  region: MarketRegion;
  labelEn: string;
  labelZh: string;
  equities: QuoteSnapshot[];
  fx: QuoteSnapshot[];
  bonds: QuoteSnapshot[];
  asOf: string;
  disclaimerEn: string;
  disclaimerZh: string;
  sources: string[];
  anyMock: boolean;
  anyStale: boolean;
};

const DISCLAIMER_EN =
  "Delayed/unofficial public quotes (Yahoo chart API, Frankfurter ECB reference FX). Not investment advice.";
const DISCLAIMER_ZH =
  "延迟/非官方公开行情（Yahoo 图表 API、Frankfurter 欧洲央行参考汇率）。非投资建议。";

export async function fetchMarketsForRegion(
  regionId: MarketRegion,
): Promise<MarketsPayload> {
  const bundle = getRegion(regionId)!;
  return buildPayload(bundle);
}

export async function fetchAllMarketsRegions(): Promise<MarketsPayload[]> {
  return Promise.all(MARKET_REGIONS.map((b) => buildPayload(b)));
}

async function buildPayload(bundle: RegionBundle): Promise<MarketsPayload> {
  const equityItems = bundle.equities.map((i) => ({
    symbol: i.symbol,
    name: i.name,
  }));
  const bondItems = bundle.bonds.map((i) => ({
    symbol: i.symbol,
    name: i.name,
  }));

  const fxCurrencies = bundle.fx.map((i) => i.symbol);
  const [equities, bonds, fxMeta] = await Promise.all([
    fetchYahooQuotes(equityItems),
    fetchYahooQuotes(bondItems),
    fetchFrankfurterRates(fxCurrencies),
  ]);

  const fx = fxToQuotes(
    bundle.fx.map((i) => ({ symbol: i.symbol, name: i.name })),
    fxMeta.rates,
    fxMeta.date,
    fxMeta.stale,
  );

  const timestamps = [
    ...equities.map((q) => q.asOf),
    ...bonds.map((q) => q.asOf),
    fxMeta.date,
  ].filter(Boolean) as string[];
  const asOf =
    timestamps.sort().reverse()[0] ?? new Date().toISOString();

  const all = [...equities, ...bonds, ...fx];
  return {
    region: bundle.id,
    labelEn: bundle.labelEn,
    labelZh: bundle.labelZh,
    equities,
    fx,
    bonds,
    asOf,
    disclaimerEn: DISCLAIMER_EN,
    disclaimerZh: DISCLAIMER_ZH,
    sources: [
      "Yahoo Finance (unofficial)",
      fxMeta.provider || "Frankfurter.app",
    ],
    anyMock: all.some((q) => q.mock),
    anyStale: all.some((q) => q.stale),
  };
}

export function parseRegionParam(raw: string | null): MarketRegion | "all" {
  if (!raw || raw === "all") return "all";
  if (isMarketRegion(raw)) return raw;
  return "americas";
}