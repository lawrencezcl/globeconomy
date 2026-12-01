import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

/**
 * UN Comtrade public preview API (keyless, limited).
 * Annual merchandise imports (flow M) vs world (partner 0).
 */

export type ComtradeImport = {
  iso3: string;
  year: number;
  primaryValueUsd: number;
  flow: "M";
  source: string;
};

/** ISO3 → UN M49 reporter codes used by Comtrade. */
const REPORTER: Record<string, number> = {
  USA: 842,
  CHN: 156,
  DEU: 276,
  JPN: 392,
  GBR: 826,
  FRA: 251,
  IND: 356,
  BRA: 76,
  CAN: 124,
  KOR: 410,
  ITA: 380,
  ESP: 724,
  AUS: 36,
  MEX: 484,
  NLD: 528,
  CHE: 756,
};

export function comtradeReporterForIso3(iso3: string): number | null {
  return REPORTER[iso3.toUpperCase()] ?? null;
}

export async function fetchComtradeAnnualImports(
  iso3: string,
  year = 2023,
): Promise<ComtradeImport | null> {
  const code = iso3.toUpperCase();
  const reporter = comtradeReporterForIso3(code);
  if (reporter == null) return null;

  const url =
    "https://comtradeapi.un.org/public/v1/preview/C/A/HS" +
    `?reporterCode=${reporter}&period=${year}&partnerCode=0` +
    "&cmdCode=TOTAL&flowCode=M&maxRecords=5&clCode=HS";

  try {
    const res = await fetchWithTimeout(url, {
      timeoutMs: 15_000,
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      data?: Array<{
        primaryValue?: number;
        cifvalue?: number;
        refYear?: number;
      }>;
    };
    const row = body.data?.[0];
    const value = row?.primaryValue ?? row?.cifvalue;
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    return {
      iso3: code,
      year: row?.refYear ?? year,
      primaryValueUsd: value,
      flow: "M",
      source: "UN Comtrade public preview",
    };
  } catch {
    return null;
  }
}
