import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * ECB key interest rates via SDW SDMX-JSON (keyless).
 * MRO = main refinancing operations; DFR = deposit facility.
 */

export type EcbKeyRates = {
  mroPct: number | null;
  dfrPct: number | null;
  asOf: string | null;
  source: string;
};

async function fetchOneRate(
  seriesKey: string,
): Promise<{ value: number; asOf: string | null } | null> {
  const url =
    `https://data-api.ecb.europa.eu/service/data/FM/${seriesKey}` +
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
          observation?:
            | { id?: string; values?: { id?: string }[] }
            | { id?: string; values?: { id?: string }[] }[];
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
    if (typeof raw !== "number" || !Number.isFinite(raw)) return null;

    const obsDims = body.structure?.dimensions?.observation;
    const dimList = Array.isArray(obsDims)
      ? obsDims
      : obsDims
        ? [obsDims]
        : [];
    const timeDim =
      dimList.find((d) => d.id === "TIME_PERIOD") ?? dimList[0];
    const asOf =
      timeDim?.values?.[Number.parseInt(lastKey, 10)]?.id ??
      new Date().toISOString().slice(0, 10);

    return { value: raw, asOf };
  } catch {
    return null;
  }
}

export async function fetchEcbKeyRates(): Promise<EcbKeyRates | null> {
  const [mro, dfr] = await Promise.all([
    fetchOneRate("D.U2.EUR.4F.KR.MRR_FR.LEV"),
    fetchOneRate("D.U2.EUR.4F.KR.DFR.LEV"),
  ]);
  if (!mro && !dfr) return null;
  return {
    mroPct: mro?.value ?? null,
    dfrPct: dfr?.value ?? null,
    asOf: mro?.asOf ?? dfr?.asOf ?? null,
    source: "ECB SDW FM key rates",
  };
}
