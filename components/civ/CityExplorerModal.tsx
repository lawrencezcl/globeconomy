"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDownUp, Search, Sparkles, X } from "lucide-react";
import { getLocalizedCityName, getLocalizedRegionName, isRtlLocale } from "@/lib/civ/localization";
import type { CivCity, CivDistrictId } from "@/lib/civ/types";
import { cn } from "@/lib/utils";

type AxisMetric = "pop" | "gdpBn" | "sciCited" | "powerMw" | "cleanPct" | "gdpPc" | "gold" | "science" | "production";
type SortCol = "pop" | "gdpBn" | "sciCited" | "powerMw" | "cleanPct" | "gold";

type Props = {
  open: boolean;
  onClose: () => void;
  cities: CivCity[];
  selectedCityId: string | null;
  onSelectCity: (city: CivCity) => void;
};

const DISTRICT_COLORS: Record<CivDistrictId, string> = {
  campus: "#38bdf8",
  commercial: "#eab308",
  industrial: "#f97316",
  harbor: "#2563eb",
  aerodrome: "#818cf8",
  theater: "#e879f9",
  green_grid: "#10b981",
};

const DISTRICTS: CivDistrictId[] = [
  "campus",
  "commercial",
  "industrial",
  "harbor",
  "aerodrome",
  "theater",
  "green_grid",
];

function metricVal(c: CivCity, key: AxisMetric): number | null {
  const v = c[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function formatAxisTick(v: number, key: AxisMetric): string {
  if (key === "cleanPct") return `${Math.round(v)}%`;
  if (key === "gdpBn") return `$${v >= 100 ? Math.round(v) : v.toFixed(0)}B`;
  if (key === "gdpPc") return `$${Math.round(v / 1000)}k`;
  if (key === "pop" || key === "sciCited") {
    if (v >= 1e6) return `${(v / 1e6).toFixed(1)}M`;
    if (v >= 1e3) return `${(v / 1e3).toFixed(0)}k`;
  }
  return `${Math.round(v)}`;
}

export function CityExplorerModal({
  open,
  onClose,
  cities,
  selectedCityId,
  onSelectCity,
}: Props) {
  const locale = useLocale();
  const t = useTranslations("civ");
  const rtl = isRtlLocale(locale);

  const [query, setQuery] = useState("");
  const [districtFilter, setDistrictFilter] = useState<CivDistrictId | "all">("all");
  const [wondersOnly, setWondersOnly] = useState(false);
  const [xAxis, setXAxis] = useState<AxisMetric>("pop");
  const [yAxis, setYAxis] = useState<AxisMetric>("sciCited");
  const [sortCol, setSortCol] = useState<SortCol>("pop");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(0);
  const [hoveredDot, setHoveredDot] = useState<CivCity | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cities
      .filter((c) => {
        if (districtFilter !== "all" && c.primaryDistrict !== districtFilter) return false;
        if (wondersOnly && c.wonders === 0) return false;
        if (!q) return true;
        const locName = getLocalizedCityName(c, locale).toLowerCase();
        return (
          c.name.toLowerCase().includes(q) ||
          locName.includes(q) ||
          c.iso3.toLowerCase().includes(q) ||
          c.admin1.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const va = metricVal(a, sortCol);
        const vb = metricVal(b, sortCol);
        if (va === null && vb === null) return 0;
        if (va === null) return 1;
        if (vb === null) return -1;
        return sortAsc ? va - vb : vb - va;
      });
  }, [cities, query, districtFilter, wondersOnly, sortCol, sortAsc, locale]);

  // Scatter plot points (cap at top 650 filtered cities for razor-sharp SVG interaction)
  const scatterData = useMemo(() => {
    const isLogX = xAxis === "pop" || xAxis === "gdpBn" || xAxis === "sciCited" || xAxis === "powerMw" || xAxis === "gdpPc";
    const isLogY = yAxis === "pop" || yAxis === "gdpBn" || yAxis === "sciCited" || yAxis === "powerMw" || yAxis === "gdpPc";
    const pts: { city: CivCity; xv: number; yv: number; tx: number; ty: number }[] = [];
    for (const c of filtered.slice(0, 650)) {
      const xv = metricVal(c, xAxis);
      const yv = metricVal(c, yAxis);
      if (xv === null || yv === null) continue;
      const tx = isLogX ? Math.log10(Math.max(1, xv)) : xv;
      const ty = isLogY ? Math.log10(Math.max(1, yv)) : yv;
      pts.push({ city: c, xv, yv, tx, ty });
    }
    if (pts.length === 0) {
      return { pts: [], minX: 0, maxX: 1, minY: 0, maxY: 1, minRawX: 0, maxRawX: 1, minRawY: 0, maxRawY: 1 };
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    let minRawX = Infinity, maxRawX = -Infinity, minRawY = Infinity, maxRawY = -Infinity;
    for (const p of pts) {
      if (p.tx < minX) minX = p.tx;
      if (p.tx > maxX) maxX = p.tx;
      if (p.ty < minY) minY = p.ty;
      if (p.ty > maxY) maxY = p.ty;
      if (p.xv < minRawX) minRawX = p.xv;
      if (p.xv > maxRawX) maxRawX = p.xv;
      if (p.yv < minRawY) minRawY = p.yv;
      if (p.yv > maxRawY) maxRawY = p.yv;
    }
    return { pts, minX, maxX, minY, maxY, minRawX, maxRawX, minRawY, maxRawY };
  }, [filtered, xAxis, yAxis]);

  if (!open) return null;

  const PAGE_SIZE = 50;
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  function toggleSort(col: SortCol) {
    if (sortCol === col) setSortAsc((v) => !v);
    else {
      setSortCol(col);
      setSortAsc(false);
    }
    setPage(0);
  }

  return (
    <div
      dir={rtl ? "rtl" : "ltr"}
      data-testid="city-explorer-modal"
      role="dialog"
      aria-modal="true"
      aria-label={t("explorerTitle")}
      className="fixed inset-0 z-[85] flex items-center justify-center bg-black/70 p-3 sm:p-6"
    >
      <div className="flex h-[min(92vh,860px)] w-full max-w-7xl flex-col overflow-hidden rounded-xl border border-sky-400/25 bg-slate-950 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div>
            <h2 className="text-base font-bold text-white">{t("explorerTitle")}</h2>
            <p className="text-xs text-slate-400">
              {t("explorerSubtitle", {
                shown: filtered.length.toLocaleString(),
                total: cities.length.toLocaleString(),
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("closeInspector")}
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Filter Toolbar */}
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-slate-900/60 px-4 py-2.5">
          <div className="relative min-w-[210px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
              placeholder={t("explorerSearchPlaceholder")}
              className="w-full rounded-md border border-white/15 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setDistrictFilter("all");
                setPage(0);
              }}
              className={cn(
                "rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap",
                districtFilter === "all"
                  ? "bg-sky-500/30 text-sky-100"
                  : "bg-white/5 text-slate-400 hover:text-white",
              )}
            >
              {t("filterAllDistricts")}
            </button>
            {DISTRICTS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setDistrictFilter(d);
                  setPage(0);
                }}
                className={cn(
                  "rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap",
                  districtFilter === d
                    ? "bg-sky-500/30 text-sky-100"
                    : "bg-white/5 text-slate-400 hover:text-white",
                )}
              >
                {t(`district_${d}`)}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setWondersOnly((v) => !v);
              setPage(0);
            }}
            aria-pressed={wondersOnly}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap",
              wondersOnly
                ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                : "border-white/15 text-slate-300 hover:bg-white/5",
            )}
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>{t("wondersOnlyFilter")}</span>
          </button>
        </div>

        {/* Linked Scatter Plot + Multi-Column Data Table */}
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
          {/* Left: Interactive 2D Scatter Plot */}
          <div className="flex flex-col border-b border-white/10 p-4 lg:col-span-4 lg:border-b-0 lg:border-r">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5">
                <label className="text-slate-400" htmlFor="scatter-x">X:</label>
                <select
                  id="scatter-x"
                  value={xAxis}
                  onChange={(e) => setXAxis(e.target.value as AxisMetric)}
                  className="rounded border border-white/15 bg-slate-900 px-2 py-1 text-xs text-white"
                >
                  <option value="pop">{t("colPop")}</option>
                  <option value="gdpPc">{t("colGdpPc")}</option>
                  <option value="powerMw">{t("colPower")}</option>
                  <option value="cleanPct">{t("colClean")}</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <label className="text-slate-400" htmlFor="scatter-y">Y:</label>
                <select
                  id="scatter-y"
                  value={yAxis}
                  onChange={(e) => setYAxis(e.target.value as AxisMetric)}
                  className="rounded border border-white/15 bg-slate-900 px-2 py-1 text-xs text-white"
                >
                  <option value="sciCited">{t("colScience")}</option>
                  <option value="gdpBn">{t("colGdp")}</option>
                  <option value="powerMw">{t("colPower")}</option>
                  <option value="gold">{t("yield_gold")}</option>
                  <option value="production">{t("yield_production")}</option>
                </select>
              </div>
            </div>

            <div className="relative flex-1 rounded-lg border border-white/10 bg-[#060d1f] p-2">
              <svg viewBox="0 0 420 300" className="h-full w-full">
                {/* Grid lines */}
                {[0.2, 0.4, 0.6, 0.8].map((f) => (
                  <g key={f}>
                    <line
                      x1={38}
                      y1={20 + f * 245}
                      x2={402}
                      y2={20 + f * 245}
                      stroke="rgba(148,163,184,0.12)"
                    />
                    <line
                      x1={38 + f * 364}
                      y1={20}
                      x2={38 + f * 364}
                      y2={265}
                      stroke="rgba(148,163,184,0.12)"
                    />
                  </g>
                ))}
                {/* Axes */}
                <line x1={38} y1={265} x2={402} y2={265} stroke="rgba(148,163,184,0.35)" />
                <line x1={38} y1={20} x2={38} y2={265} stroke="rgba(148,163,184,0.35)" />
                <text x={40} y={282} fill="#94a3b8" fontSize="9">
                  {formatAxisTick(scatterData.minRawX, xAxis)}
                </text>
                <text x={398} y={282} textAnchor="end" fill="#94a3b8" fontSize="9">
                  {formatAxisTick(scatterData.maxRawX, xAxis)}
                </text>
                <text x={34} y={265} textAnchor="end" fill="#94a3b8" fontSize="9">
                  {formatAxisTick(scatterData.minRawY, yAxis)}
                </text>
                <text x={34} y={26} textAnchor="end" fill="#94a3b8" fontSize="9">
                  {formatAxisTick(scatterData.maxRawY, yAxis)}
                </text>

                {scatterData.pts.map(({ city: c, tx, ty }) => {
                  const spanX = scatterData.maxX - scatterData.minX || 1;
                  const spanY = scatterData.maxY - scatterData.minY || 1;
                  const px = 42 + ((tx - scatterData.minX) / spanX) * 354;
                  const py = 260 - ((ty - scatterData.minY) / spanY) * 234;
                  const isSel = c.id === selectedCityId || hoveredDot?.id === c.id;
                  return (
                    <circle
                      key={c.id}
                      cx={px}
                      cy={py}
                      r={isSel ? 5.5 : c.cap === 2 ? 4 : 2.8}
                      fill={DISTRICT_COLORS[c.primaryDistrict]}
                      fillOpacity={isSel ? 1 : 0.72}
                      stroke={isSel ? "#ffffff" : "none"}
                      strokeWidth={1.5}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredDot(c)}
                      onMouseLeave={() => setHoveredDot(null)}
                      onClick={() => {
                        onSelectCity(c);
                        onClose();
                      }}
                    />
                  );
                })}
              </svg>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-300">
                {hoveredDot ? (
                  <span className="truncate font-medium text-sky-200">
                    {getLocalizedCityName(hoveredDot, locale)} ({hoveredDot.iso3}) ·{" "}
                    {t(`district_${hoveredDot.primaryDistrict}`)}
                  </span>
                ) : (
                  <span className="text-slate-400">{t("scatterHint")}</span>
                )}
                <span className="font-mono text-[10px] text-slate-500">
                  {scatterData.pts.length} pts
                </span>
              </div>
            </div>
          </div>

          {/* Right: Multi-Column Sortable City Table */}
          <div className="flex min-h-0 flex-col lg:col-span-8">
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-900 text-[11px] text-slate-400">
                  <tr>
                    <th className="px-3 py-2 font-medium">{t("colCity")}</th>
                    <th className="px-2 py-2 font-medium">{t("colRegion")}</th>
                    {(
                      [
                        ["pop", "colPop"],
                        ["gdpBn", "colGdp"],
                        ["sciCited", "colScience"],
                        ["powerMw", "colPower"],
                        ["cleanPct", "colClean"],
                      ] as [SortCol, string][]
                    ).map(([col, key]) => (
                      <th key={col} className="px-2 py-2 text-right font-medium">
                        <button
                          type="button"
                          onClick={() => toggleSort(col)}
                          className="inline-flex items-center gap-1 hover:text-white whitespace-nowrap"
                        >
                          <span>{t(key)}</span>
                          <ArrowDownUp className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </th>
                    ))}
                    <th className="px-2 py-2 font-medium whitespace-nowrap">{t("colDistrict")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {pageRows.map((c) => {
                    const isSel = c.id === selectedCityId;
                    return (
                      <tr
                        key={c.id}
                        onClick={() => {
                          onSelectCity(c);
                          onClose();
                        }}
                        className={cn(
                          "cursor-pointer transition-colors hover:bg-sky-500/15",
                          isSel && "bg-sky-500/20",
                        )}
                      >
                        <td className="px-3 py-2 font-medium text-white">
                          <div className="truncate max-w-[115px]">
                            {getLocalizedCityName(c, locale)}
                          </div>
                        </td>
                        <td className="px-2 py-2 text-slate-400">
                          <div className="truncate max-w-[105px]">
                            {getLocalizedRegionName(c.iso2, locale, c.iso3)}
                            {c.admin1 ? ` · ${c.admin1}` : ""}
                          </div>
                        </td>
                        <td className="px-2 py-2 text-right font-mono tabular-nums text-slate-200">
                          {c.pop >= 1e6 ? `${(c.pop / 1e6).toFixed(2)}M` : `${(c.pop / 1e3).toFixed(0)}k`}
                        </td>
                        <td className="px-2 py-2 text-right font-mono tabular-nums text-amber-200">
                          {c.gdpBn != null ? `$${c.gdpBn.toFixed(1)}B` : "—"}
                        </td>
                        <td className="px-2 py-2 text-right font-mono tabular-nums text-sky-200">
                          {c.sciCited != null ? `${(c.sciCited / 1e6).toFixed(1)}M` : "—"}
                        </td>
                        <td className="px-2 py-2 text-right font-mono tabular-nums text-orange-200">
                          {c.powerMw != null ? `${c.powerMw.toLocaleString()}` : "—"}
                        </td>
                        <td className="px-2 py-2 text-right font-mono tabular-nums text-emerald-300">
                          {c.cleanPct != null ? `${c.cleanPct.toFixed(0)}%` : "—"}
                        </td>
                        <td className="px-2 py-2 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 whitespace-nowrap">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: DISTRICT_COLORS[c.primaryDistrict] }}
                            />
                            <span>{t(`district_${c.primaryDistrict}`)}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-xs text-slate-400">
              <span>
                {safePage + 1} / {pageCount}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="rounded border border-white/15 px-2.5 py-1 text-slate-200 disabled:opacity-40"
                >
                  ←
                </button>
                <button
                  type="button"
                  disabled={safePage >= pageCount - 1}
                  onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                  className="rounded border border-white/15 px-2.5 py-1 text-slate-200 disabled:opacity-40"
                >
                  →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
