import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * NOAA Space Weather Prediction Center — planetary K-index (keyless JSON).
 */

export type SpaceWeatherSnapshot = {
  timeTag: string;
  kp: number;
  estimatedKp: number | null;
  kpLabel: string | null;
  source: string;
};

export async function fetchPlanetaryKp(): Promise<SpaceWeatherSnapshot | null> {
  try {
    const res = await fetchWithTimeout(
      "https://services.swpc.noaa.gov/json/planetary_k_index_1m.json",
      { timeoutMs: 10_000 },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as {
      time_tag?: string;
      kp_index?: number;
      estimated_kp?: number;
      kp?: string;
    }[];
    if (!Array.isArray(rows) || !rows.length) return null;
    const last = rows[rows.length - 1];
    if (last?.kp_index == null && last?.estimated_kp == null) return null;
    return {
      timeTag: last.time_tag ?? "",
      kp: last.kp_index ?? last.estimated_kp ?? 0,
      estimatedKp: last.estimated_kp ?? null,
      kpLabel: last.kp ?? null,
      source: "NOAA SWPC planetary_k_index_1m",
    };
  } catch {
    return null;
  }
}

export type NoaaSpaceAlert = {
  productId: string;
  issuedAt: string;
  headline: string;
  source: string;
};

export async function fetchLatestSpaceAlert(): Promise<NoaaSpaceAlert | null> {
  try {
    const res = await fetchWithTimeout(
      "https://services.swpc.noaa.gov/products/alerts.json",
      { timeoutMs: 10_000 },
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as {
      product_id?: string;
      issue_datetime?: string;
      message?: string;
    }[];
    if (!Array.isArray(rows) || !rows.length) return null;
    const last = rows[0];
    const message = last.message ?? "";
    const codeMatch = message.match(/Space Weather Message Code:\s*(\S+)/i);
    const headline =
      message
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find(
          (l) =>
            l.length > 12 &&
            !l.startsWith("Space Weather Message") &&
            !l.startsWith("Serial Number") &&
            !l.startsWith("Issue Time"),
        ) ??
      codeMatch?.[1] ??
      "Space weather alert";
    return {
      productId: last.product_id ?? codeMatch?.[1] ?? "alert",
      issuedAt: last.issue_datetime ?? "",
      headline: headline.slice(0, 160),
      source: "NOAA SWPC alerts.json",
    };
  } catch {
    return null;
  }
}
