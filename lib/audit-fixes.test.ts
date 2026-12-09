import test from "node:test";
import assert from "node:assert/strict";
import { resolveLocaleRedirect, pickPreferredLocale } from "./routing-guard";
import { getCountryNameByIso3 } from "./country-names";
import { formatUsdAmount, formatPerCapitaUsd } from "./format";
import { splitSeriesByYearGaps } from "./series-gaps";
import { buildCountryTimeSeriesCsv, buildRankingsCsv, UTF8_BOM } from "./csv-export";
import { parseGlobeUrlState, serializeGlobeUrlState } from "./url-state";
const CHOROPLETH_METRIC_IDS = ["gdpPerCapitaUsd","gdpPerCapitaPppUsd","gdpUsd","gdpGrowthPct","cpiInflationPct","priceLevel","unemploymentPct","laborForceParticipationPct","tradePctGdp","currentAccountPctGdp","gniPerCapitaUsd","lifeExpectancy"] as const;

test("P0-2 routing guard strips unsupported locales (/ru, /pt, /hi, /id, /tr, /vi, /th) instead of prefixing /zh/ru", () => {
  for (const bad of ["ru", "pt", "hi", "id", "tr", "vi", "th"]) {
    const res = resolveLocaleRedirect(`/${bad}`, null, "zh-CN,zh;q=0.9");
    assert.ok(res, `expected redirect for /${bad}`);
    assert.equal(res.redirectPathname, "/zh");
    assert.equal(res.status, 307);
  }
  const sub = resolveLocaleRedirect("/ru/compare", null, "en-US,en;q=0.9");
  assert.equal(sub?.redirectPathname, "/en/compare");

  const regional = resolveLocaleRedirect("/zh-cn/c/JPN", null, "en-US");
  assert.equal(regional?.redirectPathname, "/zh/c/JPN");

  const legal = resolveLocaleRedirect("/legal", null, "zh-CN");
  assert.equal(legal?.redirectPathname, "/zh/terms");

  const priv = resolveLocaleRedirect("/privacy", "ja", "en-US");
  assert.equal(priv?.redirectPathname, "/ja/privacy");

  assert.equal(resolveLocaleRedirect("/en", null, "zh-CN"), null);
  assert.equal(resolveLocaleRedirect("/zh/c/JPN", null, "en-US"), null);
  assert.equal(pickPreferredLocale(null, "fr-FR,fr;q=0.8,en;q=0.5"), "fr");
});

test("E-1 CLDR country names localize Luxembourg, Ireland, Japan across locales", () => {
  assert.equal(getCountryNameByIso3("LUX", "zh"), "卢森堡");
  assert.equal(getCountryNameByIso3("IRL", "zh"), "爱尔兰");
  assert.equal(getCountryNameByIso3("JPN", "zh"), "日本");
  assert.equal(getCountryNameByIso3("JPN", "en"), "Japan");
  assert.equal(getCountryNameByIso3("DEU", "ja"), "ドイツ");
  assert.equal(getCountryNameByIso3("USA", "fr"), "États-Unis");
});

test("G-1 unified currency formatter matches zh/ja/en scales without label contradiction", () => {
  assert.equal(formatUsdAmount(4.435e12, "zh"), "US$4.44 万亿");
  assert.equal(formatUsdAmount(4.435e12, "en"), "US$4.44T");
  assert.equal(formatUsdAmount(4.435e12, "ja"), "US$4.44 兆");
  assert.equal(formatUsdAmount(123.4e9, "en"), "US$123B");
  assert.equal(formatPerCapitaUsd(35951, "en"), "US$35,951");
  assert.equal(formatPerCapitaUsd(35951, "zh"), "US$35,951");
});

test("H-4 series gap splitter breaks segments across missing years", () => {
  const res = splitSeriesByYearGaps([
    { year: 2018, value: 1.2 },
    { year: 2019, value: 1.5 },
    { year: 2022, value: 2.8 },
    { year: 2023, value: 3.1 },
  ]);
  assert.equal(res.hasGaps, true);
  assert.deepEqual(res.missingYears, [2020, 2021]);
  assert.equal(res.segments.length, 2);
  assert.equal(res.segments[0].length, 2);
  assert.equal(res.segments[1].length, 2);
});

test("H-2 CSV builder emits UTF-8 BOM, provenance comments, and blanks for missing observations", () => {
  const csv = buildCountryTimeSeriesCsv({
    iso3: "JPN",
    countryName: "Japan",
    snapshotDate: "2026-11-30",
    metrics: [
      { metricId: "gdpUsd", series: [{ year: 2023, value: 4.2e12 }, { year: 2024, value: 4.4e12 }] },
      { metricId: "cpiInflationPct", series: [{ year: 2024, value: 3.17 }] },
    ],
  });
  assert.ok(csv.startsWith(UTF8_BOM));
  assert.ok(csv.includes("World Bank WDI"));
  assert.ok(csv.includes("2023,4200000000000,"));
  assert.ok(csv.includes("2024,4400000000000,3.17"));

  const rankCsv = buildRankingsCsv({
    metricId: "gdpPerCapitaUsd",
    year: 2025,
    snapshotDate: "2026-11-30",
    rows: [{ rank: 1, iso3: "LUX", name: "卢森堡", value: 147178 }],
  });
  assert.ok(rankCsv.startsWith(UTF8_BOM));
  assert.ok(rankCsv.includes("1,LUX,卢森堡,147178"));
});

test("H-1 URL deep-link state serializes and parses cleanly (including legacy params)", () => {
  const qs = serializeGlobeUrlState({
    metric: "cpiInflationPct",
    year: 2024,
    focus: "DEU",
    hex: false,
    layers: ["quakes", "eonet"],
    compare: ["USA", "JPN"],
  });
  const parsed = parseGlobeUrlState(qs, CHOROPLETH_METRIC_IDS);
  assert.equal(parsed.metric, "cpiInflationPct");
  assert.equal(parsed.year, 2024);
  assert.equal(parsed.focus, "DEU");
  assert.equal(parsed.hex, false);
  assert.deepEqual(parsed.layers, ["quakes", "eonet"]);
  assert.deepEqual(parsed.compare, ["USA", "JPN"]);

  const legacy = parseGlobeUrlState("?metric=priceLevel&year=2022", CHOROPLETH_METRIC_IDS);
  assert.equal(legacy.metric, "priceLevel");
  assert.equal(legacy.year, 2022);
});

import { getDeepCountry as getServerCountry, getDeepMeta as getServerMeta, getRanking as getServerRanking } from "./deep-server";

test("2026 macroeconomic dataset includes IMF WEO Oct 2026 data and 2027-2028 forecasts", () => {
  const meta = getServerMeta();
  assert.equal(meta.dateRange, "2000:2026");
  const usa = getServerCountry("USA");
  const chn = getServerCountry("CHN");
  const jpn = getServerCountry("JPN");
  assert.ok(usa && chn && jpn);
  assert.equal(usa.year, 2026);
  assert.equal(usa.gdpYear, 2026);
  assert.ok((usa.gdpUsd ?? 0) > 3e13, "USA 2026 GDP > $30T");
  assert.equal(chn.gdpYear, 2026);
  assert.equal(jpn.gdpYear, 2026);
  assert.ok(usa.forecasts.some((f) => f.year === 2027 && f.isForecast), "USA has 2027 IMF WEO forecast");
  const top2026 = getServerRanking("gdpUsd", 2026, "desc", 5);
  assert.equal(top2026[0]?.iso3, "USA");
  assert.equal(top2026[1]?.iso3, "CHN");
});
