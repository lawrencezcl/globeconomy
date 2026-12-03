export type LivingFxCalculation = {
  usdAmount: number;
  localAmount: number | null;
  pppEquivalentUsd: number | null;
  purchasingRatio: number | null;
};

/**
 * Computes live nominal local currency value plus illustrative real purchasing power
 * adjusted by World Bank derived price level (USA = 100 baseline).
 */
export function computeLivingFx(opts: {
  usdAmount: number;
  usdToLocalRate: number | null;
  priceLevelIndex: number | null;
}): LivingFxCalculation {
  const usd = Number.isFinite(opts.usdAmount) && opts.usdAmount >= 0 ? opts.usdAmount : 0;
  const localAmount =
    opts.usdToLocalRate != null && Number.isFinite(opts.usdToLocalRate) && opts.usdToLocalRate > 0
      ? Math.round(usd * opts.usdToLocalRate * 100) / 100
      : null;
  const pl =
    opts.priceLevelIndex != null && Number.isFinite(opts.priceLevelIndex) && opts.priceLevelIndex > 5
      ? opts.priceLevelIndex
      : null;
  const purchasingRatio = pl != null ? Math.round((100 / pl) * 100) / 100 : null;
  const pppEquivalentUsd =
    purchasingRatio != null ? Math.round(usd * purchasingRatio * 100) / 100 : null;
  return {
    usdAmount: usd,
    localAmount,
    pppEquivalentUsd,
    purchasingRatio,
  };
}
