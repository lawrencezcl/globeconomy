import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

export type MacroOddsCategory = "rates" | "macro" | "geopolitics" | "markets";

export type MacroPredictionMarket = {
  id: string;
  slug: string;
  title: string;
  question: string;
  topOutcome: string;
  probabilityPct: number;
  volume24hrUsd: number;
  liquidityUsd: number;
  category: MacroOddsCategory;
  url: string;
};

export type PolymarketSnapshot = {
  items: MacroPredictionMarket[];
  fetchedAt: string;
  source: string;
  stale: boolean;
};

type RawMarket = {
  question?: string;
  outcomes?: string | string[];
  outcomePrices?: string | string[];
  active?: boolean;
  closed?: boolean;
};

type RawEvent = {
  id?: string;
  slug?: string;
  title?: string;
  volume24hr?: number;
  liquidity?: number;
  tags?: Array<{ slug?: string; label?: string }>;
  markets?: RawMarket[];
};

const MACRO_KEYWORDS = [
  "fed",
  "fomc",
  "rate",
  "cpi",
  "inflation",
  "gdp",
  "recession",
  "tariff",
  "treasury",
  "ecb",
  "boj",
  "pboc",
  "bitcoin",
  "btc",
  "gold",
  "oil",
  "opec",
  "s&p",
  "china",
  "ukraine",
  "ceasefire",
  "election",
  "debt",
  "unemployment",
];

function parseJsonArray(raw: string | string[] | undefined): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw !== "string") return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function classifyMacroCategory(text: string): MacroOddsCategory {
  const low = text.toLowerCase();
  if (/\b(fed|fomc|ecb|boj|rate|bps|cut|hike|yield)\b/.test(low)) return "rates";
  if (/\b(cpi|inflation|gdp|recession|unemployment|payroll|tariff)\b/.test(low)) return "macro";
  if (/\b(bitcoin|btc|eth|gold|oil|s&p|nasdaq|stock)\b/.test(low)) return "markets";
  return "geopolitics";
}

export function parsePolymarketEvents(events: RawEvent[], limit = 8): MacroPredictionMarket[] {
  const scored: { score: number; item: MacroPredictionMarket }[] = [];
  for (const ev of events) {
    const title = ev.title?.trim();
    const slug = ev.slug?.trim();
    if (!title || !slug) continue;
    const market = (ev.markets ?? []).find((m) => m.active !== false && !m.closed) ?? ev.markets?.[0];
    if (!market) continue;
    const outcomes = parseJsonArray(market.outcomes);
    const prices = parseJsonArray(market.outcomePrices).map((p) => Number.parseFloat(p));
    if (!outcomes.length || !prices.length) continue;

    let bestIdx = 0;
    let bestProb = -1;
    for (let i = 0; i < Math.min(outcomes.length, prices.length); i++) {
      if (Number.isFinite(prices[i]) && prices[i] > bestProb) {
        bestProb = prices[i];
        bestIdx = i;
      }
    }
    if (bestProb <= 0 || bestProb > 1) continue;

    const tagText = (ev.tags ?? []).map((t) => `${t.slug ?? ""} ${t.label ?? ""}`).join(" ");
    const haystack = `${title} ${market.question ?? ""} ${tagText}`.toLowerCase();
    const pct = Math.round(bestProb * 1000) / 10;
    const activeOddsBoost = pct >= 2 && pct <= 98.5 ? 500 : 1;
    const macroBoost = MACRO_KEYWORDS.some((k) => haystack.includes(k)) ? 10 : 1;
    const vol = typeof ev.volume24hr === "number" && Number.isFinite(ev.volume24hr) ? ev.volume24hr : 0;
    const liq = typeof ev.liquidity === "number" && Number.isFinite(ev.liquidity) ? ev.liquidity : 0;

    scored.push({
      score: vol * macroBoost * activeOddsBoost,
      item: {
        id: String(ev.id ?? slug),
        slug,
        title,
        question: market.question?.trim() || title,
        topOutcome: outcomes[bestIdx] ?? "Yes",
        probabilityPct: Math.round(bestProb * 1000) / 10,
        volume24hrUsd: Math.round(vol),
        liquidityUsd: Math.round(liq),
        category: classifyMacroCategory(haystack),
        url: `https://polymarket.com/event/${encodeURIComponent(slug)}`,
      },
    });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.item);
}

let polyCache: { data: PolymarketSnapshot; expiresAt: number } | null = null;

export async function fetchPolymarketMacroOdds(limit = 8): Promise<PolymarketSnapshot> {
  if (polyCache && polyCache.expiresAt > Date.now()) {
    return polyCache.data;
  }
  const url =
    "https://gamma-api.polymarket.com/events?limit=28&active=true&closed=false&order=volume24hr&ascending=false";
  try {
    const res = await fetchWithTimeout(url, {
      timeoutMs: 5_000,
      headers: {
        Accept: "application/json",
        "User-Agent": "GlobeConomy/1.0 (+https://globeconomy.world)",
      },
    });
    if (!res.ok) throw new Error(`polymarket ${res.status}`);
    const events = (await res.json()) as RawEvent[];
    const items = parsePolymarketEvents(events, limit);
    const snap: PolymarketSnapshot = {
      items,
      fetchedAt: new Date().toISOString(),
      source: "Polymarket Gamma API",
      stale: items.length === 0,
    };
    polyCache = { data: snap, expiresAt: Date.now() + 120_000 };
    return snap;
  } catch {
    return (
      polyCache?.data ?? {
        items: [],
        fetchedAt: new Date().toISOString(),
        source: "Polymarket Gamma API",
        stale: true,
      }
    );
  }
}
