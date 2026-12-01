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

export type CoinGeckoGlobal = {
  totalMarketCapUsd: number;
  marketCapChangePct24h: number | null;
  btcDominancePct: number | null;
  activeCryptocurrencies: number | null;
  source: string;
};

export async function fetchCoinGeckoGlobal(): Promise<CoinGeckoGlobal | null> {
  try {
    const res = await fetchWithTimeout(
      "https://api.coingecko.com/api/v3/global",
      { timeoutMs: 8_000, headers: { Accept: "application/json" } },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as {
      data?: {
        total_market_cap?: { usd?: number };
        market_cap_change_percentage_24h_usd?: number;
        market_cap_percentage?: { btc?: number };
        active_cryptocurrencies?: number;
      };
    };
    const d = body.data;
    const mcap = d?.total_market_cap?.usd;
    if (typeof mcap !== "number" || !Number.isFinite(mcap)) return null;
    return {
      totalMarketCapUsd: mcap,
      marketCapChangePct24h:
        typeof d?.market_cap_change_percentage_24h_usd === "number"
          ? Math.round(d.market_cap_change_percentage_24h_usd * 100) / 100
          : null,
      btcDominancePct:
        typeof d?.market_cap_percentage?.btc === "number"
          ? Math.round(d.market_cap_percentage.btc * 100) / 100
          : null,
      activeCryptocurrencies: d?.active_cryptocurrencies ?? null,
      source: "CoinGecko /global",
    };
  } catch {
    return null;
  }
}

export type CoinGeckoTrendingItem = {
  id: string;
  symbol: string;
  name: string;
  marketCapRank: number | null;
};

export async function fetchCoinGeckoTrending(): Promise<{
  coins: CoinGeckoTrendingItem[];
  source: string;
} | null> {
  try {
    const res = await fetchWithTimeout(
      "https://api.coingecko.com/api/v3/search/trending",
      { timeoutMs: 8_000, headers: { Accept: "application/json" } },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as {
      coins?: Array<{
        item?: {
          id?: string;
          symbol?: string;
          name?: string;
          market_cap_rank?: number;
        };
      }>;
    };
    const coins = (body.coins ?? [])
      .map((c) => c.item)
      .filter(Boolean)
      .slice(0, 5)
      .map((item) => ({
        id: item!.id ?? "?",
        symbol: (item!.symbol ?? "?").toUpperCase(),
        name: item!.name ?? "?",
        marketCapRank:
          typeof item!.market_cap_rank === "number"
            ? item!.market_cap_rank
            : null,
      }));
    if (!coins.length) return null;
    return { coins, source: "CoinGecko /search/trending" };
  } catch {
    return null;
  }
}
