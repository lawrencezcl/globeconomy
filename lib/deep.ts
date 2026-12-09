/**
 * Client-safe Deep WDI dataset store (P0-6 bundle fix).
 * Zero bundled JSON: hydrated asynchronously from /data/deep-index.json (Cloudflare CDN)
 * or synchronously via hydrateDeepCountries() from Server Components.
 */
import { createDeepAccessors } from "@/lib/deep-core";
import type {
  DeepCountry,
  DeepFile,
  DeepMeta,
} from "@/lib/deep-types";

export {
  CHOROPLETH_METRIC_IDS,
  type DeepCountry,
  type DeepFile,
  type DeepMeta,
  type ForecastPoint,
  type IcpCategory,
  type IcpCategoryId,
  type MetricId,
  type RankingRow,
  type SeriesPoint,
} from "@/lib/deep-types";

const DEFAULT_META: DeepMeta = {
  fetchedAt: "2026-12-09T12:29:04.699Z",
  sources: [
    "World Bank Open Data — World Development Indicators (WDI, 2000–2025 actuals)",
    "International Monetary Fund — World Economic Outlook (October 2026: 2026 estimates & 2027–2028 projections)",
    "https://api.worldbank.org/v2/country/all/indicator/{id}",
  ],
  priceLevelNote:
    "priceLevel = (NY.GDP.PCAP.CD / NY.GDP.PCAP.PP.CD)×100 (USA≈100) as a PPP/price proxy.",
  disclaimer:
    "ICP category values are derived proxies; missing observations are left null.",
  dateRange: "2000:2026",
  countryCount: 218,
};

let store: DeepFile = {
  meta: DEFAULT_META,
  countries: {},
};

let revision = 0;
let fullLoaded = false;
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function notify() {
  revision += 1;
  for (const fn of listeners) fn();
}

export function getDeepRevision(): number {
  return revision;
}

export function isDeepLoaded(): boolean {
  return fullLoaded || Object.keys(store.countries).length > 50;
}

export function subscribeDeep(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function hydrateDeepData(file: DeepFile): void {
  store = file;
  fullLoaded = true;
  notify();
}

export function hydrateDeepCountries(
  countries: DeepCountry[],
  meta?: DeepMeta,
): void {
  if (meta) store = { ...store, meta };
  let changed = false;
  const next = { ...store.countries };
  for (const c of countries) {
    const k = c.iso3.toUpperCase();
    if (!next[k]) {
      next[k] = c;
      changed = true;
    }
  }
  if (changed) {
    store = { ...store, countries: next };
    notify();
  }
}

export function ensureDeepLoaded(indexPath = "/data/deep-index.json"): Promise<void> {
  if (fullLoaded) return Promise.resolve();
  if (typeof window === "undefined") return Promise.resolve();
  if (inflight) return inflight;
  inflight = fetch(indexPath)
    .then((r) => (r.ok ? (r.json() as Promise<DeepFile>) : null))
    .then((file) => {
      if (file?.countries) {
        store = file;
        fullLoaded = true;
        notify();
      }
    })
    .catch((err) => {
      console.error("Failed to load WDI deep-index.json", err);
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

const accessors = createDeepAccessors(() => store);

export const getDeepMeta = accessors.getDeepMeta;
export const listDeepCountries = accessors.listDeepCountries;
export const getDeepCountry = accessors.getDeepCountry;
export const getSeries = accessors.getSeries;
export const getValueAtYear = accessors.getValueAtYear;
export const availableYears = accessors.availableYears;
export const getWorldPercentile = accessors.getWorldPercentile;
export const getRanking = accessors.getRanking;
export const getIcpCategories = accessors.getIcpCategories;
export const choroplethValueForMetric = accessors.choroplethValueForMetric;
