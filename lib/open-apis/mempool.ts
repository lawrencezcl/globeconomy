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

export type MempoolChainPulse = {
  tipHeight: number | null;
  difficultyChangePct: number | null;
  progressPercent: number | null;
  remainingBlocks: number | null;
  source: string;
};

export async function fetchMempoolChainPulse(): Promise<MempoolChainPulse | null> {
  try {
    const [tipRes, diffRes] = await Promise.all([
      fetchWithTimeout("https://mempool.space/api/blocks/tip/height", {
        timeoutMs: 8_000,
      }),
      fetchWithTimeout("https://mempool.space/api/v1/difficulty-adjustment", {
        timeoutMs: 8_000,
      }),
    ]);
    let tipHeight: number | null = null;
    if (tipRes.ok) {
      const text = await tipRes.text();
      const n = Number.parseInt(text.trim(), 10);
      if (Number.isFinite(n)) tipHeight = n;
    }
    let difficultyChangePct: number | null = null;
    let progressPercent: number | null = null;
    let remainingBlocks: number | null = null;
    if (diffRes.ok) {
      const body = (await diffRes.json()) as {
        difficultyChange?: number;
        progressPercent?: number;
        remainingBlocks?: number;
      };
      if (typeof body.difficultyChange === "number") {
        difficultyChangePct = Math.round(body.difficultyChange * 100) / 100;
      }
      if (typeof body.progressPercent === "number") {
        progressPercent = Math.round(body.progressPercent * 100) / 100;
      }
      if (typeof body.remainingBlocks === "number") {
        remainingBlocks = body.remainingBlocks;
      }
    }
    if (tipHeight == null && difficultyChangePct == null) return null;
    return {
      tipHeight,
      difficultyChangePct,
      progressPercent,
      remainingBlocks,
      source: "mempool.space",
    };
  } catch {
    return null;
  }
}
