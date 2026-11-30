import { fetchWithTimeout } from "@/lib/fetch-with-timeout";
import { fetchQuakes } from "@/lib/live-sources";
import { fetchUpcomingHolidays } from "@/lib/open-apis/nager-holidays";
import { safeHttpUrl } from "@/lib/safe-url";

export type FinanceRegion = "us" | "eu" | "asia" | "china" | "global";

export type FinanceArticle = {
  title: string;
  link: string;
  pubDate: string | null;
  source: string;
  region: FinanceRegion;
};

export type CalendarItemKind = "macro" | "earthquake" | "holiday";

export type CalendarItem = {
  id: string;
  title: string;
  titleZh: string;
  region: FinanceRegion | "global";
  estimatedAt: string;
  officialUrl: string;
  kind: CalendarItemKind;
  scheduleGuide: boolean;
  marketMoving?: boolean;
  mag?: number;
  place?: string;
};

export type FinanceNewsPayload = {
  regions: Record<FinanceRegion, FinanceArticle[]>;
  events: CalendarItem[];
  fetchedAt: string;
  sourcesUsed: string[];
  sourcesSkipped: string[];
};

const RSS_FEEDS: { url: string; label: string }[] = [
  { url: "https://feeds.bbci.co.uk/news/business/rss.xml", label: "BBC Business" },
  {
    url: "https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114",
    label: "CNBC Top News",
  },
  {
    url: "https://www.ft.com/?format=rss",
    label: "Financial Times",
  },
  {
    url: "https://feeds.reuters.com/reuters/businessNews",
    label: "Reuters Business",
  },
];

const CACHE_TTL_MS = 180_000;
let cache: { data: FinanceNewsPayload; expiresAt: number } | null = null;

function decodeXmlText(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) =>
      String.fromCodePoint(Number.parseInt(h, 16)),
    )
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

export function parseRssItems(
  xml: string,
  source: string,
  limit = 24,
): Omit<FinanceArticle, "region">[] {
  const items: Omit<FinanceArticle, "region">[] = [];
  const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  for (const block of blocks) {
    if (items.length >= limit) break;
    // link sanitized below after parse
    const titleM = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const linkM =
      block.match(/<link[^>]*>([\s\S]*?)<\/link>/i) ??
      block.match(/<link[^>]*href="([^"]+)"/i);
    const dateM = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
    const title = titleM ? decodeXmlText(titleM[1]) : "";
    const link = safeHttpUrl(linkM ? decodeXmlText(linkM[1]) : "");
    if (!title || !link) continue;
    items.push({
      title,
      link,
      pubDate: dateM ? decodeXmlText(dateM[1]) : null,
      source,
    });
  }
  return items;
}

const REGION_KEYWORDS: Record<Exclude<FinanceRegion, "global">, RegExp> = {
  china: /\b(china|chinese|beijing|shanghai|pboc|renminbi|yuan|hong kong|shenzhen|xi jinping)\b/i,
  us: /\b(u\.s\.|u\.s|usa|america|american|fed |fomc|federal reserve|wall street|nasdaq|s&p|treasury|biden|trump|nonfarm|nfp|bls|sec )\b/i,
  eu: /\b(euro(?:zone)?|ecb|european union|\beu\b|germany|france|brussels|lagarde|brexit|italy spain netherlands)\b/i,
  asia: /\b(japan|japanese|boj|india|indian|rbi|korea|korean|asean|singapore|taiwan|australia|indonesia|thailand|vietnam|asia)\b/i,
};

export function classifyArticleRegion(title: string): FinanceRegion {
  const t = title.toLowerCase();
  if (REGION_KEYWORDS.china.test(t)) return "china";
  if (REGION_KEYWORDS.us.test(t)) return "us";
  if (REGION_KEYWORDS.eu.test(t)) return "eu";
  if (REGION_KEYWORDS.asia.test(t)) return "asia";
  return "global";
}

function emptyRegions(): Record<FinanceRegion, FinanceArticle[]> {
  return { us: [], eu: [], asia: [], china: [], global: [] };
}

async function fetchOneFeed(
  url: string,
  label: string,
): Promise<Omit<FinanceArticle, "region">[] | null> {
  try {
    const res = await fetchWithTimeout(url, {
      timeoutMs: 8_000,
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
      next: { revalidate: 0 },
    });
    if (!res.ok) return null;
    const xml = await res.text();
    const items = parseRssItems(xml, label);
    return items.length ? items : null;
  } catch {
    return null;
  }
}

function dedupeByLink(articles: FinanceArticle[]): FinanceArticle[] {
  const seen = new Set<string>();
  const out: FinanceArticle[] = [];
  for (const a of articles) {
    const key = a.link.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(a);
  }
  return out;
}

function startOfDayUtc(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + n);
  return x;
}

function firstFridayOnOrAfter(d: Date): Date {
  let cur = startOfDayUtc(d);
  for (let i = 0; i < 14; i++) {
    if (cur.getUTCDay() === 5) return cur;
    cur = addDays(cur, 1);
  }
  return cur;
}

function firstFridayOfNextMonth(from: Date): Date {
  const next = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1));
  return firstFridayOnOrAfter(next);
}

function nthWeekdayOfMonth(
  year: number,
  month: number,
  weekday: number,
  n: number,
): Date {
  let count = 0;
  let cur = new Date(Date.UTC(year, month, 1));
  while (cur.getUTCMonth() === month) {
    if (cur.getUTCDay() === weekday) {
      count++;
      if (count === n) return cur;
    }
    cur = addDays(cur, 1);
  }
  return new Date(Date.UTC(year, month, 28));
}

function atUtcHour(d: Date, hour = 13, minute = 30): string {
  const x = new Date(d);
  x.setUTCHours(hour, minute, 0, 0);
  return x.toISOString();
}

type MacroTemplate = {
  id: string;
  titleEn: string;
  titleZh: string;
  region: FinanceRegion;
  officialUrl: string;
  nextAt: (now: Date) => Date;
};

const MACRO_TEMPLATES: MacroTemplate[] = [
  {
    id: "nfp",
    titleEn: "US Nonfarm Payrolls (NFP)",
    titleZh: "美国非农就业（NFP）",
    region: "us",
    officialUrl: "https://www.bls.gov/news.release/empsit.nr0.htm",
    nextAt: (now) => {
      const thisMonthFirstFri = firstFridayOnOrAfter(
        new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
      );
      const candidate =
        thisMonthFirstFri.getTime() >= startOfDayUtc(now).getTime()
          ? thisMonthFirstFri
          : firstFridayOfNextMonth(now);
      return candidate;
    },
  },
  {
    id: "us-cpi",
    titleEn: "US CPI (BLS)",
    titleZh: "美国 CPI（劳工统计局）",
    region: "us",
    officialUrl: "https://www.bls.gov/cpi/",
    nextAt: (now) => {
      let y = now.getUTCFullYear();
      let m = now.getUTCMonth();
      let day = new Date(Date.UTC(y, m, 12));
      if (day.getTime() < startOfDayUtc(now).getTime()) {
        m += 1;
        if (m > 11) {
          m = 0;
          y += 1;
        }
        day = new Date(Date.UTC(y, m, 12));
      }
      while (day.getUTCDay() === 0 || day.getUTCDay() === 6) {
        day = addDays(day, 1);
      }
      return day;
    },
  },
  {
    id: "fomc",
    titleEn: "FOMC rate decision (Fed)",
    titleZh: "FOMC 利率决议（美联储）",
    region: "us",
    officialUrl: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
    nextAt: (now) => {
      const meetingMonths = [0, 2, 4, 5, 6, 8, 10, 11];
      const y = now.getUTCFullYear();
      for (const mo of meetingMonths) {
        const wed = nthWeekdayOfMonth(y, mo, 3, 3);
        if (wed.getTime() >= startOfDayUtc(now).getTime()) return wed;
      }
      return nthWeekdayOfMonth(y + 1, 0, 3, 3);
    },
  },
  {
    id: "ecb",
    titleEn: "ECB governing council (guide)",
    titleZh: "欧央行理事会（日程参考）",
    region: "eu",
    officialUrl: "https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html",
    nextAt: (now) => {
      let probe = addDays(startOfDayUtc(now), 1);
      for (let i = 0; i < 45; i++) {
        if (probe.getUTCDay() === 4 && probe.getUTCDate() <= 7) return probe;
        probe = addDays(probe, 1);
      }
      return addDays(now, 14);
    },
  },
  {
    id: "boj",
    titleEn: "BOJ policy meeting (guide)",
    titleZh: "日本央行政策会议（日程参考）",
    region: "asia",
    officialUrl: "https://www.boj.or.jp/en/about/schedule/index.htm",
    nextAt: (now) => {
      let probe = addDays(startOfDayUtc(now), 0);
      for (let i = 0; i < 60; i++) {
        if (probe.getUTCDate() >= 14 && probe.getUTCDate() <= 18 && probe.getUTCDay() >= 1 && probe.getUTCDay() <= 5) {
          if (probe.getTime() >= startOfDayUtc(now).getTime()) return probe;
        }
        probe = addDays(probe, 1);
      }
      return addDays(now, 21);
    },
  },
  {
    id: "china-pmi",
    titleEn: "China manufacturing PMI (guide)",
    titleZh: "中国制造业 PMI（日程参考）",
    region: "china",
    officialUrl: "https://www.stats.gov.cn/english/",
    nextAt: (now) => {
      let y = now.getUTCFullYear();
      let m = now.getUTCMonth();
      let last = new Date(Date.UTC(y, m + 1, 0));
      while (last.getUTCDay() === 0 || last.getUTCDay() === 6) {
        last = addDays(last, -1);
      }
      if (last.getTime() < startOfDayUtc(now).getTime()) {
        m += 1;
        last = new Date(Date.UTC(y, m + 1, 0));
        while (last.getUTCDay() === 0 || last.getUTCDay() === 6) {
          last = addDays(last, -1);
        }
      }
      return last;
    },
  },
];

function buildMacroCalendar(now: Date): CalendarItem[] {
  return MACRO_TEMPLATES.map((t) => {
    const day = t.nextAt(now);
    return {
      id: t.id,
      title: t.titleEn,
      titleZh: t.titleZh,
      region: t.region,
      estimatedAt: atUtcHour(day, 13, 30),
      officialUrl: t.officialUrl,
      kind: "macro" as const,
      scheduleGuide: true,
    };
  }).sort(
    (a, b) =>
      new Date(a.estimatedAt).getTime() - new Date(b.estimatedAt).getTime(),
  );
}

async function marketMovingQuakes(): Promise<CalendarItem[]> {
  const snap = await fetchQuakes();
  const features = snap?.features ?? [];
  return features
    .filter((q) => (q.mag ?? 0) >= 6)
    .slice(0, 4)
    .map((q) => ({
      id: `quake-${q.id}`,
      title: `M${q.mag?.toFixed(1) ?? "?"} ${q.place ?? "Earthquake"}`,
      titleZh: `M${q.mag?.toFixed(1) ?? "?"} ${q.place ?? "地震"}`,
      region: "global" as const,
      estimatedAt: new Date(q.time || Date.now()).toISOString(),
      officialUrl: "https://earthquake.usgs.gov/",
      kind: "earthquake" as const,
      scheduleGuide: false,
      marketMoving: true,
      mag: q.mag ?? undefined,
      place: q.place ?? undefined,
    }));
}

export async function fetchFinanceNewsBundle(): Promise<FinanceNewsPayload> {
  const now = Date.now();
  if (cache && cache.expiresAt > now) return cache.data;

  const sourcesUsed: string[] = [];
  const sourcesSkipped: string[] = [];
  const raw: FinanceArticle[] = [];

  const results = await Promise.all(
    RSS_FEEDS.map(async (f) => {
      const items = await fetchOneFeed(f.url, f.label);
      return { feed: f, items };
    }),
  );

  for (const { feed, items } of results) {
    if (items?.length) {
      sourcesUsed.push(feed.label);
      for (const item of items) {
        raw.push({
          ...item,
          region: classifyArticleRegion(item.title),
        });
      }
    } else {
      sourcesSkipped.push(feed.label);
    }
  }

  const merged = dedupeByLink(raw);
  const regions = emptyRegions();
  const perRegionCap = 8;
  for (const article of merged) {
    const bucket = regions[article.region];
    if (bucket.length < perRegionCap) bucket.push(article);
  }
  for (const article of merged) {
    if (regions.global.length >= perRegionCap) break;
    if (article.region === "global") regions.global.push(article);
  }

  const macroEvents = buildMacroCalendar(new Date());
  const [quakeEvents, holidays] = await Promise.all([
    marketMovingQuakes(),
    fetchUpcomingHolidays({ daysAhead: 45, limit: 10 }),
  ]);
  const holidayEvents: CalendarItem[] = holidays.map((h) => ({
    id: `holiday-${h.countryCode}-${h.date}-${h.name}`,
    title: `${h.countryCode} holiday: ${h.name}`,
    titleZh: `${h.countryCode} 假日：${h.localName || h.name}`,
    region: "global" as const,
    estimatedAt: `${h.date}T00:00:00.000Z`,
    officialUrl: "https://date.nager.at/",
    kind: "holiday" as const,
    scheduleGuide: false,
  }));
  if (holidays.length) sourcesUsed.push("Nager.Date holidays");
  const events = [...macroEvents, ...quakeEvents, ...holidayEvents].sort(
    (a, b) =>
      new Date(a.estimatedAt).getTime() - new Date(b.estimatedAt).getTime(),
  );

  const data: FinanceNewsPayload = {
    regions,
    events,
    fetchedAt: new Date().toISOString(),
    sourcesUsed,
    sourcesSkipped,
  };

  cache = { data, expiresAt: now + CACHE_TTL_MS };
  return data;
}