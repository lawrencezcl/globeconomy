import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * Bitcoin mempool fee estimates — mempool.space public API (keyless).
 */

export type MempoolFees = {
  fastestFee: number;
  halfHourFee: number;
  hourFee: number;
  economyFee: number;
  minimumFee: number;
  source: string;
};

export async function fetchMempoolFees(): Promise<MempoolFees | null> {
  try {
    const res = await fetchWithTimeout(
      "https://mempool.space/api/v1/fees/recommended",
      { timeoutMs: 8_000 },
    );
    if (!res.ok) return null;
    const body = (await res.json()) as Partial<MempoolFees>;
    if (typeof body.fastestFee !== "number") return null;
    return {
      fastestFee: body.fastestFee,
      halfHourFee: body.halfHourFee ?? body.fastestFee,
      hourFee: body.hourFee ?? body.fastestFee,
      economyFee: body.economyFee ?? body.fastestFee,
      minimumFee: body.minimumFee ?? 1,
      source: "mempool.space",
    };
  } catch {
    return null;
  }
}
