/**
 * Versioned macro dataset snapshot catalog (G-2 / H-3).
 * Distinguishes statistical observation year (e.g. 2026) from pipeline snapshot date (e.g. 2026-12-09).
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
    id: "2026-12-09",
    date: "2026-12-09",
    label: "2026-12-09 (Latest · 2026 Data)",
    dataRange: "2000–2026",
    source: "World Bank WDI + IMF WEO (Oct 2026)",
    indexPath: "/data/deep-index.json",
    notes: "218 economies combining World Bank WDI (2000–2025 actuals) with IMF World Economic Outlook (October 2026) 2026 estimates and 2027–2028 projections.",
  },
  {
    id: "2026-11-30",
    date: "2026-11-30",
    label: "2026-11-30 (WDI 2025 Baseline)",
    dataRange: "2000–2025",
    source: "World Bank WDI",
    indexPath: "/data/deep-index.json",
    notes: "218-economy WDI release with 2025 observations and derived PPP price level index.",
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
    return `数据口径：World Bank WDI + IMF WEO · 最新年份 ${latestYear} · 名义/PPP 已在指标名注明 · 快照日期 ${snapshotDate}`;
  }
  if (short === "ja") {
    return `データ基準：World Bank WDI + IMF WEO · 最新年 ${latestYear} · 名目/PPP表記済 · スナップショット ${snapshotDate}`;
  }
  if (short === "ko") {
    return `데이터 기준: World Bank WDI + IMF WEO · 최신 연도 ${latestYear} · 명목/PPP 표기 · 스냅샷 ${snapshotDate}`;
  }
  if (short === "es") {
    return `Fuente: World Bank WDI + IMF WEO · Último año ${latestYear} · Nominal/PPP indicado · Instantánea ${snapshotDate}`;
  }
  if (short === "fr") {
    return `Source : World Bank WDI + IMF WEO · Dernière année ${latestYear} · Nominal/PPA précisé · Instantané ${snapshotDate}`;
  }
  if (short === "de") {
    return `Datenbasis: World Bank WDI + IMF WEO · Stand ${latestYear} · Nominal/KKP angegeben · Snapshot ${snapshotDate}`;
  }
  if (short === "ar") {
    return `مصدر البيانات: البنك الدولي WDI وصندوق النقد IMF WEO · أحدث سنة ${latestYear} · لقطة ${snapshotDate}`;
  }
  return `Methodology: World Bank WDI + IMF WEO · Latest year ${latestYear} · Nominal/PPP labeled per metric · Snapshot ${snapshotDate}`;
}
