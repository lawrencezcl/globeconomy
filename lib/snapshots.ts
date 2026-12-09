/**
 * Versioned WDI macro dataset snapshot catalog (G-2 / H-3).
 * Distinguishes statistical observation year (e.g. 2025) from pipeline snapshot date (e.g. 2026-11-30).
 */

export type SnapshotVersion = {
  id: string;
  date: string;
  label: string;
  dataRange: string;
  source: string;
  indexPath: string;
  notes: string;
};

export const DATA_SNAPSHOTS: SnapshotVersion[] = [
  {
    id: "2026-11-30",
    date: "2026-11-30",
    label: "2026-11-30 (Latest)",
    dataRange: "2000–2025",
    source: "World Bank WDI",
    indexPath: "/data/deep-index.json",
    notes: "Full 218-economy WDI release with 2025 observations and derived PPP price level index.",
  },
];

export const LATEST_SNAPSHOT = DATA_SNAPSHOTS[0];

export function formatSnapshotCitation(
  snapshotDate: string,
  latestYear: number,
  locale: string,
): string {
  const short = (locale || "en").split("-")[0].toLowerCase();
  if (short === "zh") {
    return `数据口径：World Bank WDI · 最新年份 ${latestYear} · 名义/PPP 已在指标名注明 · 快照日期 ${snapshotDate}`;
  }
  if (short === "ja") {
    return `データ基準：World Bank WDI · 最新年 ${latestYear} · 名目/PPP表記済 · スナップショット ${snapshotDate}`;
  }
  if (short === "ko") {
    return `데이터 기준: World Bank WDI · 최신 연도 ${latestYear} · 명목/PPP 표기 · 스냅샷 ${snapshotDate}`;
  }
  if (short === "es") {
    return `Fuente: World Bank WDI · Último año ${latestYear} · Nominal/PPP indicado · Instantánea ${snapshotDate}`;
  }
  if (short === "fr") {
    return `Source : World Bank WDI · Dernière année ${latestYear} · Nominal/PPA précisé · Instantané ${snapshotDate}`;
  }
  if (short === "de") {
    return `Datenbasis: World Bank WDI · Stand ${latestYear} · Nominal/KKP angegeben · Snapshot ${snapshotDate}`;
  }
  if (short === "ar") {
    return `مصدر البيانات: البنك الدولي WDI · أحدث سنة ${latestYear} · لقطة ${snapshotDate}`;
  }
  return `Methodology: World Bank WDI · Latest year ${latestYear} · Nominal/PPP labeled per metric · Snapshot ${snapshotDate}`;
}
