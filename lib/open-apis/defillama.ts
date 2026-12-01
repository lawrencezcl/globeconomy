import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * DefiLlama public chains TVL API (keyless).
 * https://defillama.com/docs/api
 */

export type DefiLlamaChain = {
  name: string;
  tvlUsd: number;
  tokenSymbol: string | null;
};

export async function fetchDefiLlamaTopChains(
  limit = 8,
): Promise<{ chains: DefiLlamaChain[]; source: string } | null> {
  try {
    const res = await fetchWithTimeout("https://api.llama.fi/v2/chains", {
      timeoutMs: 12_000,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{
      name?: string;
      tvl?: number;
      tokenSymbol?: string;
    }>;
    if (!Array.isArray(rows)) return null;
    const chains = rows
      .filter(
        (r) =>
          typeof r.name === "string" &&
          typeof r.tvl === "number" &&
          Number.isFinite(r.tvl) &&
          r.tvl > 0,
      )
      .sort((a, b) => (b.tvl ?? 0) - (a.tvl ?? 0))
      .slice(0, limit)
      .map((r) => ({
        name: r.name!,
        tvlUsd: r.tvl!,
        tokenSymbol: r.tokenSymbol ?? null,
      }));
    if (!chains.length) return null;
    return { chains, source: "DefiLlama api.llama.fi/v2/chains" };
  } catch {
    return null;
  }
}
