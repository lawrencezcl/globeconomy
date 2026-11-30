"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  BarChart2,
  Clapperboard,
  Command,
  Globe2,
  LayoutGrid,
  Lightbulb,
  LineChart,
  Radio,
  TrendingUp,
  Waves,
} from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { filterCountries, type CountrySummary } from "@/lib/countries";
import {
  CHOROPLETH_METRICS,
  type ChoroplethMetric,
} from "@/lib/choropleth";
import {
  INSIGHT_PRESETS,
  type InsightPreset,
} from "@/lib/insights";

export type CommandPaletteProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  countries: CountrySummary[];
  metric: ChoroplethMetric;
  selectedIsoA3: string | null;
  onSelectCountry: (isoA3: string, name?: string) => void;
  onMetricChange: (metric: ChoroplethMetric) => void;
  onApplyInsight: (preset: InsightPreset) => void;
  onOpenRankings: () => void;
  onOpenInsights: () => void;
  onOpenLiveOps?: () => void;
  onOpenMarkets?: () => void;
  onOpenEarthCamera?: () => void;
  onToggleQuakesLayer?: () => void;
  quakesLayerOn?: boolean;
};

type CommandItem = {
  id: string;
  group: "country" | "metric" | "insight" | "route";
  label: string;
  subtitle?: string;
  keywords: string;
  icon: React.ReactNode;
  run: () => void;
};

function insightTitleKey(titleKey: string) {
  const m = titleKey.match(/insights\.([^.]+)\.title$/);
  return m ? `${m[1]}.title` : titleKey;
}

export function CommandPalette({
  open,
  onOpenChange,
  countries,
  metric,
  selectedIsoA3,
  onSelectCountry,
  onMetricChange,
  onApplyInsight,
  onOpenRankings,
  onOpenInsights,
  onOpenLiveOps,
  onOpenMarkets,
  onOpenEarthCamera,
  onToggleQuakesLayer,
  quakesLayerOn,
}: CommandPaletteProps) {
  const t = useTranslations("command");
  const tMetrics = useTranslations("metrics");
  const tInsights = useTranslations("insights");
  const locale = useLocale();
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const staticItems = useMemo((): CommandItem[] => {
    const routes: CommandItem[] = [
      {
        id: "route-explore",
        group: "route",
        label: t("goExplore"),
        subtitle: t("groupRoutes"),
        keywords: "explore globe home",
        icon: <Globe2 className="h-4 w-4 text-sky-300" />,
        run: () => {
          router.push("/");
          onOpenChange(false);
        },
      },
      {
        id: "route-compare",
        group: "route",
        label: t("goCompare"),
        subtitle: t("groupRoutes"),
        keywords: "compare studio",
        icon: <LayoutGrid className="h-4 w-4 text-sky-300" />,
        run: () => {
          router.push("/compare");
          onOpenChange(false);
        },
      },
      {
        id: "route-rankings",
        group: "route",
        label: t("openRankings"),
        subtitle: t("groupRoutes"),
        keywords: "rankings top bottom",
        icon: <BarChart2 className="h-4 w-4 text-sky-300" />,
        run: () => {
          onOpenRankings();
          onOpenChange(false);
        },
      },
      {
        id: "route-insights-panel",
        group: "route",
        label: t("openInsights"),
        subtitle: t("groupRoutes"),
        keywords: "insights presets lenses",
        icon: <Lightbulb className="h-4 w-4 text-sky-300" />,
        run: () => {
          onOpenInsights();
          onOpenChange(false);
        },
      },
    ];

    if (onOpenLiveOps) {
      routes.push({
        id: "route-live-ops",
        group: "route",
        label: t("openLiveOps"),
        subtitle: t("groupLive"),
        keywords: "live ops feeds fx quakes",
        icon: <Radio className="h-4 w-4 text-emerald-300" />,
        run: () => {
          onOpenLiveOps();
          onOpenChange(false);
        },
      });
    }
    if (onOpenMarkets) {
      routes.push({
        id: "route-markets",
        group: "route",
        label: t("openMarkets"),
        subtitle: t("groupLive"),
        keywords: "markets equities fx bonds finance news events stocks",
        icon: <LineChart className="h-4 w-4 text-amber-200" />,
        run: () => {
          onOpenMarkets();
          onOpenChange(false);
        },
      });
    }
    if (onOpenEarthCamera) {
      routes.push({
        id: "route-earth-camera",
        group: "route",
        label: t("openEarthCamera"),
        subtitle: t("groupLive"),
        keywords: "earth camera cinema satellite cams",
        icon: <Clapperboard className="h-4 w-4 text-violet-300" />,
        run: () => {
          onOpenEarthCamera();
          onOpenChange(false);
        },
      });
    }
    if (onToggleQuakesLayer) {
      routes.push({
        id: "route-toggle-quakes",
        group: "route",
        label: t("toggleQuakesLayer"),
        subtitle: quakesLayerOn ? t("layerOn") : t("layerOff"),
        keywords: "quakes layer usgs globe",
        icon: <Waves className="h-4 w-4 text-amber-200" />,
        run: () => {
          onToggleQuakesLayer();
          onOpenChange(false);
        },
      });
    }

    if (selectedIsoA3) {
      routes.push({
        id: `route-workbench-${selectedIsoA3}`,
        group: "route",
        label: t("openWorkbench", { iso: selectedIsoA3 }),
        subtitle: t("groupRoutes"),
        keywords: `workbench ${selectedIsoA3}`,
        icon: <TrendingUp className="h-4 w-4 text-sky-300" />,
        run: () => {
          router.push(`/c/${selectedIsoA3}`);
          onOpenChange(false);
        },
      });
    }

    const metrics: CommandItem[] = CHOROPLETH_METRICS.map((m) => ({
      id: `metric-${m}`,
      group: "metric" as const,
      label: tMetrics(m as "gdpPerCapitaUsd"),
      subtitle: t("groupMetrics"),
      keywords: `metric ${m} choropleth`,
      icon: <TrendingUp className="h-4 w-4 text-emerald-300/90" />,
      run: () => {
        onMetricChange(m);
        onOpenChange(false);
      },
    }));

    const insights: CommandItem[] = INSIGHT_PRESETS.map((preset) => {
      const key = insightTitleKey(preset.titleKey);
      return {
        id: `insight-${preset.id}`,
        group: "insight" as const,
        label: tInsights(key),
        subtitle: t("groupInsights"),
        keywords: `insight ${preset.id} lens preset`,
        icon: <Lightbulb className="h-4 w-4 text-amber-200/90" />,
        run: () => {
          onApplyInsight(preset);
          onOpenChange(false);
        },
      };
    });

    return [...routes, ...metrics, ...insights];
  }, [
    t,
    tMetrics,
    tInsights,
    router,
    selectedIsoA3,
    onMetricChange,
    onApplyInsight,
    onOpenRankings,
    onOpenInsights,
    onOpenChange,
    onOpenLiveOps,
    onOpenMarkets,
    onOpenEarthCamera,
    onToggleQuakesLayer,
    quakesLayerOn,
  ]);

  const countryItems = useMemo((): CommandItem[] => {
    if (!query.trim()) return [];
    return filterCountries(countries, query, locale).map((c) => {
      const label = locale.startsWith("zh") ? c.nameZh : c.nameEn;
      return {
        id: `country-${c.isoA3}`,
        group: "country" as const,
        label,
        subtitle: `${c.isoA3} · ${t("groupCountries")}`,
        keywords: `${label} ${c.isoA3} ${c.nameEn} ${c.nameZh}`,
        icon: <Globe2 className="h-4 w-4 text-zinc-300" />,
        run: () => {
          onSelectCountry(c.isoA3, label);
          onOpenChange(false);
        },
      };
    });
  }, [countries, query, locale, onSelectCountry, onOpenChange, t]);

  const filteredStatic = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return staticItems.slice(0, 16);
    return staticItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q),
    );
  }, [staticItems, query]);

  const items = useMemo(
    () => [...countryItems, ...filteredStatic],
    [countryItems, filteredStatic],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    const id = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.children[activeIndex] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const runActive = useCallback(() => {
    const item = items[activeIndex];
    if (item) item.run();
  }, [items, activeIndex]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      runActive();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onOpenChange(false);
    }
  };

  if (!open) return null;

  const groupLabel = (g: CommandItem["group"]) => {
    switch (g) {
      case "country":
        return t("groupCountries");
      case "metric":
        return t("groupMetrics");
      case "insight":
        return t("groupInsights");
      default:
        return t("groupRoutes");
    }
  };

  let lastGroup: CommandItem["group"] | null = null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/55 p-4 pt-[12vh] backdrop-blur-sm motion-safe:animate-fade-in"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false);
      }}
    >
      <div
        className="glass-panel motion-safe:animate-slide-up w-full max-w-lg overflow-hidden shadow-2xl shadow-sky-950/40"
        role="dialog"
        aria-modal="true"
        aria-label={t("title")}
        onKeyDown={onKeyDown}
      >
        <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2.5">
          <Command className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("placeholder")}
            className="min-w-0 flex-1 bg-transparent text-sm text-zinc-100 outline-none placeholder:text-zinc-500"
            autoComplete="off"
            aria-controls="command-list"
          />
          <kbd className="hidden rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400 sm:inline">
            esc
          </kbd>
        </div>
        <ul
          id="command-list"
          ref={listRef}
          className="max-h-[min(50vh,20rem)] overflow-y-auto py-1"
          role="listbox"
        >
          {items.length === 0 ? (
            <li className="px-4 py-6 text-center text-sm text-zinc-500">
              {t("noResults")}
            </li>
          ) : (
            items.map((item, index) => {
              const showHeader = item.group !== lastGroup;
              lastGroup = item.group;
              return (
                <li key={item.id} role="presentation">
                  {showHeader && (
                    <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                      {groupLabel(item.group)}
                    </p>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={index === activeIndex}
                    className={cn(
                      "flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors",
                      index === activeIndex
                        ? "bg-sky-500/20 text-zinc-50"
                        : "text-zinc-200 hover:bg-white/5",
                    )}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => item.run()}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/10 bg-black/30">
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{item.label}</span>
                      {item.subtitle && (
                        <span className="block truncate text-xs text-zinc-500">
                          {item.subtitle}
                        </span>
                      )}
                    </span>
                    {item.group === "metric" && item.id === `metric-${metric}` && (
                      <span className="text-[10px] uppercase tracking-wide text-sky-300/80">
                        {t("current")}
                      </span>
                    )}
                  </button>
                </li>
              );
            })
          )}
        </ul>
        <div className="flex items-center justify-between border-t border-white/10 px-3 py-2 text-[10px] text-zinc-500">
          <span>{t("hintNav")}</span>
          <span className="hidden sm:inline">{t("hintShortcut")}</span>
        </div>
      </div>
    </div>
  );
}

export function useCommandPaletteShortcut(onToggle: () => void) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onToggle();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onToggle]);
}