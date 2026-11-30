import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

export type CoinGeckoSpot = {
  id: string;
  symbol: string;
  name: string;
  pair: string;
  amount: number | null;
  changePct24h: number | null;
  currency: string;
};

const MARKETS_URL =
  "https://api.coingecko.com/api/v3/coins/markets" +
  "?vs_currency=usd&ids=bitcoin,ethereum,solana,ripple,binancecoin" +
  "&order=market_cap_desc&sparkline=false&price_change_percentage=24h";

/**
 * CoinGecko public markets API (no key for light use).
 * Docs / wrappers: github.com/man-c/pycoingecko
 */
export async function fetchCoinGeckoMarkets(): Promise<CoinGeckoSpot[] | null> {
  try {
    const res = await fetchWithTimeout(MARKETS_URL, {
      timeoutMs: 8_000,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      id?: string;
      symbol?: string;
      name?: string;
      current_price?: number;
      price_change_percentage_24h?: number;
    }>;
    if (!Array.isArray(rows) || !rows.length) return null;
    return rows.map((r) => {
      const symbol = (r.symbol ?? "?").toUpperCase();
      return {
        id: r.id ?? symbol,
        symbol,
        name: r.name ?? symbol,
        pair: `${symbol}-USD`,
        amount:
          typeof r.current_price === "number" && Number.isFinite(r.current_price)
            ? r.current_price
            : null,
        changePct24h:
          typeof r.price_change_percentage_24h === "number" &&
          Number.isFinite(r.price_change_percentage_24h)
            ? Math.round(r.price_change_percentage_24h * 100) / 100
            : null,
        currency: "USD",
      };
    });
  } catch {
    return null;
  }
}
