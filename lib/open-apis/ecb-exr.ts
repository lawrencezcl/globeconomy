import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * ECB Statistical Data Warehouse — Exchange Rates (EXR) via SDMX-JSON.
 * Keyless. Series D.USD.EUR.SP00.A = USD per 1 EUR (spot).
 */

export type EcbEurUsd = {
  rate: number;
  /** USD per 1 EUR */
  usdPerEur: number;
  /** EUR per 1 USD (Frankfurter-compatible) */
  eurPerUsd: number;
  observationIndex: number;
  source: string;
  asOf: string | null;
};

type SdmxDim = {
  id?: string;
  values?: { id?: string; name?: string }[];
};

export async function fetchEcbUsdPerEur(): Promise<EcbEurUsd | null> {
  const url =
    "https://data-api.ecb.europa.eu/service/data/EXR/D.USD.EUR.SP00.A" +
    "?lastNObservations=1&format=jsondata";
  try {
    const res = await fetchWithTimeout(url, { timeoutMs: 12_000 });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      dataSets?: {
        series?: Record<
          string,
          { observations?: Record<string, (number | null)[]> }
        >;
      }[];
      structure?: {
        dimensions?: {
          observation?: SdmxDim | SdmxDim[];
        };
      };
    };
    const series = body.dataSets?.[0]?.series;
    if (!series) return null;
    const first = Object.values(series)[0];
    const obs = first?.observations;
    if (!obs) return null;
    const keys = Object.keys(obs).sort(
      (a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10),
    );
    const lastKey = keys[keys.length - 1];
    if (lastKey == null) return null;
    const raw = obs[lastKey]?.[0];
    if (typeof raw !== "number" || !Number.isFinite(raw) || raw === 0) {
      return null;
    }

    const obsDims = body.structure?.dimensions?.observation;
    const dimList: SdmxDim[] = Array.isArray(obsDims)
      ? obsDims
      : obsDims
        ? [obsDims]
        : [];
    const timeDim =
      dimList.find((d) => d.id === "TIME_PERIOD" || d.id === "time") ??
      dimList[0];
    const timeVals = timeDim?.values ?? [];
    const asOf =
      timeVals[Number.parseInt(lastKey, 10)]?.id ??
      timeVals[Number.parseInt(lastKey, 10)]?.name ??
      new Date().toISOString().slice(0, 10);

    return {
      rate: raw,
      usdPerEur: raw,
      eurPerUsd: Math.round((1 / raw) * 1e6) / 1e6,
      observationIndex: Number.parseInt(lastKey, 10),
      source: "ECB SDW EXR (data-api.ecb.europa.eu)",
      asOf,
    };
  } catch {
    return null;
  }
}
