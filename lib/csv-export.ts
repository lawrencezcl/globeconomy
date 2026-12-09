/**
 * Institutional CSV export utilities with UTF-8 BOM (Excel CJK safe) and provenance header (H-2).
 */

export const UTF8_BOM = "\uFEFF";

function csvEscape(val: string | number | null | undefined): string {
  if (val == null || val === "") return "";
  const s = String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export type CountryCsvMetricRow = {
  metricId: string;
  series: { year: number; value: number; isForecast?: boolean }[];
};

export function buildCountryTimeSeriesCsv(opts: {
  iso3: string;
  countryName: string;
  snapshotDate: string;
  metrics: CountryCsvMetricRow[];
}): string {
  const { iso3, countryName, snapshotDate, metrics } = opts;
  const yearSet = new Set<number>();
  const byMetricYear = new Map<string, Map<number, number>>();

  for (const m of metrics) {
    const ym = new Map<number, number>();
    for (const pt of m.series) {
      if (pt.isForecast) continue;
      yearSet.add(pt.year);
      ym.set(pt.year, pt.value);
    }
    byMetricYear.set(m.metricId, ym);
  }

  const years = [...yearSet].sort((a, b) => a - b);
  const lines: string[] = [
    `# GlobeConomy Data Export — ${countryName} (${iso3})`,
    `# Source: World Bank WDI (CC BY-4.0) · Snapshot: ${snapshotDate} · Missing values left blank (never zero-filled)`,
    ["year", ...metrics.map((m) => m.metricId)].map(csvEscape).join(","),
  ];

  for (const y of years) {
    const row: (string | number)[] = [y];
    for (const m of metrics) {
      const v = byMetricYear.get(m.metricId)?.get(y);
      row.push(v != null ? v : "");
    }
    lines.push(row.map(csvEscape).join(","));
  }

  return UTF8_BOM + lines.join("\r\n") + "\r\n";
}

export function buildRankingsCsv(opts: {
  metricId: string;
  year: number;
  snapshotDate: string;
  rows: { rank: number; iso3: string; name: string; value: number }[];
}): string {
  const { metricId, year, snapshotDate, rows } = opts;
  const lines: string[] = [
    `# GlobeConomy Rankings Export — ${metricId} (${year})`,
    `# Source: World Bank WDI (CC BY-4.0) · Snapshot: ${snapshotDate}`,
    ["rank", "iso3", "country", metricId].map(csvEscape).join(","),
  ];
  for (const r of rows) {
    lines.push([r.rank, r.iso3, r.name, r.value].map(csvEscape).join(","));
  }
  return UTF8_BOM + lines.join("\r\n") + "\r\n";
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  if (typeof window === "undefined") return;
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
