#!/usr/bin/env node
/**
 * Build data/deep.json — WDI time series (2000:2025), labor/trade indicators,
 * derived price level, illustrative ICP category proxies, and forecast stubs.
 * Optionally refreshes data/economy.json latest snapshot.
 *
 * Usage: node scripts/build-deep.mjs
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DEEP_OUT = path.join(ROOT, "data", "deep.json");
const ECONOMY_OUT = path.join(ROOT, "data", "economy.json");

/** @type {Record<string, { wdiId: string; field: string }>} */
const INDICATORS = {
  gdpUsd: { wdiId: "NY.GDP.MKTP.CD", field: "gdpUsd" },
  gdpGrowthPct: { wdiId: "NY.GDP.MKTP.KD.ZG", field: "gdpGrowthPct" },
  gdpPerCapitaUsd: { wdiId: "NY.GDP.PCAP.CD", field: "gdpPerCapitaUsd" },
  gdpPerCapitaPppUsd: {
    wdiId: "NY.GDP.PCAP.PP.CD",
    field: "gdpPerCapitaPppUsd",
  },
  cpiInflationPct: { wdiId: "FP.CPI.TOTL.ZG", field: "cpiInflationPct" },
  population: { wdiId: "SP.POP.TOTL", field: "population" },
  unemploymentPct: { wdiId: "SL.UEM.TOTL.ZS", field: "unemploymentPct" },
  laborForceParticipationPct: {
    wdiId: "SL.TLF.CACT.ZS",
    field: "laborForceParticipationPct",
  },
  tradePctGdp: { wdiId: "NE.TRD.GNFS.ZS", field: "tradePctGdp" },
  currentAccountPctGdp: {
    wdiId: "BN.CAB.XOKA.GD.ZS",
    field: "currentAccountPctGdp",
  },
  gniPerCapitaUsd: { wdiId: "NY.GNP.PCAP.CD", field: "gniPerCapitaUsd" },
  lifeExpectancy: { wdiId: "SP.DYN.LE00.IN", field: "lifeExpectancy" },
};

const DATE_RANGE = "2000:2025";
const PER_PAGE = 20000;
const BASE = "https://api.worldbank.org/v2";

/** Aggregate / non-country ISO3 codes to skip (shared with fetch-wdi.mjs) */
const SKIP_ISO3 = new Set([
  "AFE",
  "AFW",
  "ARB",
  "CSS",
  "CEB",
  "EAR",
  "EAS",
  "EAP",
  "TEA",
  "EMU",
  "ECS",
  "ECA",
  "TEC",
  "EUU",
  "FCS",
  "HPC",
  "HIC",
  "IBD",
  "IBT",
  "IDB",
  "IDX",
  "IDA",
  "LTE",
  "LCN",
  "LAC",
  "TLA",
  "LDC",
  "LMY",
  "LIC",
  "LMC",
  "MEA",
  "MNA",
  "TMN",
  "MIC",
  "NAC",
  "INX",
  "OED",
  "OSS",
  "PSS",
  "PST",
  "PRE",
  "SST",
  "SAS",
  "TSA",
  "SSF",
  "SSA",
  "TSS",
  "UMC",
  "WLD",
  "",
]);

const ICP_CATEGORIES = ["food", "housing", "transport", "health", "education"];

const CATEGORY_SCALE = {
  food: 0.92,
  housing: 1.08,
  transport: 1.02,
  health: 1.05,
  education: 0.98,
};

const PRICE_LEVEL_NOTE =
  "ICP PLI (World=100) not fetched from WDI. priceLevel = (NY.GDP.PCAP.CD / NY.GDP.PCAP.PP.CD)×100 (USA≈100) as a PPP/price proxy.";

const DISCLAIMER =
  "ICP category values are illustrative_proxy_not_icp (deterministic offsets from derived price level). Forecast points (isForecast) are simple extrapolation stubs, not IMF WEO.";

function round(n, digits = 2) {
  if (!Number.isFinite(n)) return null;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

function hashOffset(iso3, category) {
  let h = 0;
  const s = `${iso3}:${category}`;
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return (Math.abs(h) % 25) - 12;
}

function clamp(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

async function fetchIndicator(indicatorId) {
  const url = `${BASE}/country/all/indicator/${indicatorId}?format=json&per_page=${PER_PAGE}&date=${DATE_RANGE}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`World Bank API ${indicatorId}: HTTP ${res.status}`);
  }
  const json = await res.json();
  if (!Array.isArray(json) || json.length < 2 || !Array.isArray(json[1])) {
    const msg = json?.[0]?.message?.[0]?.value || "unexpected shape";
    throw new Error(`World Bank API ${indicatorId}: ${msg}`);
  }
  return json[1];
}

/**
 * @param {unknown[]} rows
 * @returns {Map<string, { name: string; points: Map<number, number> }>}
 */
function seriesByIso3(rows) {
  /** @type {Map<string, { name: string; points: Map<number, number> }>} */
  const map = new Map();
  for (const row of rows) {
    const iso3 = (row.countryiso3code || "").toUpperCase();
    if (!iso3 || SKIP_ISO3.has(iso3) || row.value == null) continue;
    const year = Number(row.date);
    if (!Number.isFinite(year)) continue;
    let entry = map.get(iso3);
    if (!entry) {
      entry = {
        name: row.country?.value || iso3,
        points: new Map(),
      };
      map.set(iso3, entry);
    }
    entry.points.set(year, Number(row.value));
  }
  return map;
}

/**
 * @param {Map<number, number>} points
 * @returns {{ year: number; value: number }[]}
 */
function pointsToSeries(points, digits = 2) {
  return [...points.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, value]) => ({
      year,
      value: round(value, digits) ?? value,
    }));
}

function latestFromSeries(series) {
  if (!series?.length) return null;
  const last = series[series.length - 1];
  return { year: last.year, value: last.value };
}

function derivePriceLevelSeries(gdppcSeries, gdppcPppSeries) {
  const byYear = new Map();
  for (const p of gdppcSeries) byYear.set(p.year, { ...byYear.get(p.year), usd: p.value });
  for (const p of gdppcPppSeries) byYear.set(p.year, { ...byYear.get(p.year), ppp: p.value });
  const out = [];
  for (const [year, { usd, ppp }] of [...byYear.entries()].sort((a, b) => a[0] - b[0])) {
    if (usd != null && ppp != null && ppp !== 0) {
      out.push({ year, value: round((usd / ppp) * 100, 1) });
    }
  }
  return out;
}

function buildIcpCategories(iso3, priceLevel, year) {
  if (priceLevel == null) return [];
  const base = priceLevel;
  return ICP_CATEGORIES.map((id) => {
    const raw = base * (CATEGORY_SCALE[id] ?? 1) + hashOffset(iso3, id);
    return {
      id,
      value: round(clamp(raw, 20, 180), 1),
      kind: "illustrative_proxy_not_icp",
      year,
      note: "Derived from priceLevel with deterministic per-country/category offset; not official ICP.",
    };
  });
}

function buildForecastStubs(seriesByField) {
  /** @type {object[]} */
  const forecasts = [];
  const decay = 0.85;

  for (const metricId of ["gdpGrowthPct", "cpiInflationPct"]) {
    const series = seriesByField[metricId];
    const latest = latestFromSeries(series);
    if (!latest) continue;
    let v = latest.value;
    for (let i = 1; i <= 2; i++) {
      const year = latest.year + i;
      v = round(v * decay, 2);
      if (v == null) continue;
      forecasts.push({
        metricId,
        year,
        value: v,
        isForecast: true,
        note: "Simple decay extrapolation stub; not IMF WEO.",
      });
    }
  }
  return forecasts;
}

function snapshotFromSeries(iso3, name, seriesByField, priceLevelSeries) {
  const pick = (field) => latestFromSeries(seriesByField[field]);
  const gdp = pick("gdpUsd");
  const growth = pick("gdpGrowthPct");
  const gdppc = pick("gdpPerCapitaUsd");
  const gdppcPpp = pick("gdpPerCapitaPppUsd");
  const infl = pick("cpiInflationPct");
  const pop = pick("population");
  const unemp = pick("unemploymentPct");
  const lfp = pick("laborForceParticipationPct");
  const trade = pick("tradePctGdp");
  const cab = pick("currentAccountPctGdp");
  const gni = pick("gniPerCapitaUsd");
  const life = pick("lifeExpectancy");
  const pl = latestFromSeries(priceLevelSeries);

  const yearCandidates = [
    gdp,
    growth,
    gdppc,
    gdppcPpp,
    infl,
    pop,
    unemp,
    lfp,
    trade,
    cab,
    gni,
    life,
    pl,
  ]
    .filter(Boolean)
    .map((x) => x.year);
  const year = yearCandidates.length ? Math.max(...yearCandidates) : null;

  return {
    iso3,
    name,
    year,
    gdpUsd: gdp ? round(gdp.value, 0) : null,
    gdpYear: gdp?.year ?? null,
    gdpGrowthPct: growth ? round(growth.value, 2) : null,
    gdpGrowthYear: growth?.year ?? null,
    gdpPerCapitaUsd: gdppc ? round(gdppc.value, 1) : null,
    gdpPerCapitaYear: gdppc?.year ?? null,
    gdpPerCapitaPppUsd: gdppcPpp ? round(gdppcPpp.value, 1) : null,
    gdpPerCapitaPppYear: gdppcPpp?.year ?? null,
    cpiInflationPct: infl ? round(infl.value, 2) : null,
    cpiInflationYear: infl?.year ?? null,
    population: pop ? Math.round(pop.value) : null,
    populationYear: pop?.year ?? null,
    unemploymentPct: unemp ? round(unemp.value, 2) : null,
    unemploymentYear: unemp?.year ?? null,
    laborForceParticipationPct: lfp ? round(lfp.value, 2) : null,
    laborForceParticipationYear: lfp?.year ?? null,
    tradePctGdp: trade ? round(trade.value, 2) : null,
    tradeYear: trade?.year ?? null,
    currentAccountPctGdp: cab ? round(cab.value, 2) : null,
    currentAccountYear: cab?.year ?? null,
    gniPerCapitaUsd: gni ? round(gni.value, 1) : null,
    gniPerCapitaYear: gni?.year ?? null,
    lifeExpectancy: life ? round(life.value, 2) : null,
    lifeExpectancyYear: life?.year ?? null,
    priceLevel: pl?.value ?? null,
    priceLevelYear: pl?.year ?? null,
    priceLevelKind: "derived_ppp_proxy",
    priceLevelSource: PRICE_LEVEL_NOTE,
  };
}

/** Economy.json snapshot — subset compatible with existing EconomyRecord */
function economyRecordFromDeep(snapshot) {
  return {
    iso3: snapshot.iso3,
    name: snapshot.name,
    year: snapshot.year,
    gdpUsd: snapshot.gdpUsd,
    gdpYear: snapshot.gdpYear,
    gdpGrowthPct: snapshot.gdpGrowthPct,
    gdpGrowthYear: snapshot.gdpGrowthYear,
    gdpPerCapitaUsd: snapshot.gdpPerCapitaUsd,
    gdpPerCapitaYear: snapshot.gdpPerCapitaYear,
    gdpPerCapitaPppUsd: snapshot.gdpPerCapitaPppUsd,
    gdpPerCapitaPppYear: snapshot.gdpPerCapitaPppYear,
    cpiIndex: null,
    cpiIndexYear: null,
    cpiInflationPct: snapshot.cpiInflationPct,
    cpiInflationYear: snapshot.cpiInflationYear,
    population: snapshot.population,
    populationYear: snapshot.populationYear,
    pppConversionFactor: null,
    pppConversionYear: null,
    priceLevel: snapshot.priceLevel,
    priceLevelYear: snapshot.priceLevelYear,
    priceLevelSource: snapshot.priceLevelSource,
  };
}

async function loadEconomyFallback() {
  try {
    const raw = await readFile(ECONOMY_OUT, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function main() {
  console.log("Building deep WDI dataset (2000:2025)…");
  const fetchedAt = new Date().toISOString();
  const errors = [];

  /** @type {Record<string, Map<string, { name: string; points: Map<number, number> }>>} */
  const rawByField = {};

  for (const [key, meta] of Object.entries(INDICATORS)) {
    process.stdout.write(`  ${meta.wdiId} → ${meta.field}… `);
    try {
      const rows = await fetchIndicator(meta.wdiId);
      rawByField[key] = seriesByIso3(rows);
      console.log(`${rawByField[key].size} countries`);
    } catch (err) {
      errors.push(`${meta.wdiId}: ${err.message}`);
      rawByField[key] = new Map();
      console.log(`FAILED (${err.message})`);
    }
  }

  const allIso = new Set();
  for (const m of Object.values(rawByField)) {
    for (const iso of m.keys()) allIso.add(iso);
  }

  if (allIso.size === 0) {
    const fallback = await loadEconomyFallback();
    if (!fallback?.countries) {
      throw new Error("No WDI data fetched and no economy.json fallback.");
    }
    console.warn("No fresh WDI rows; writing minimal deep.json from economy.json fallback.");
    const countries = {};
    for (const [iso, row] of Object.entries(fallback.countries)) {
      const series = {};
      const y = row.year ?? row.gdpYear ?? 2024;
      if (row.gdpUsd != null) series.gdpUsd = [{ year: y, value: row.gdpUsd }];
      if (row.gdpGrowthPct != null)
        series.gdpGrowthPct = [{ year: y, value: row.gdpGrowthPct }];
      if (row.gdpPerCapitaUsd != null)
        series.gdpPerCapitaUsd = [{ year: y, value: row.gdpPerCapitaUsd }];
      if (row.gdpPerCapitaPppUsd != null)
        series.gdpPerCapitaPppUsd = [
          { year: y, value: row.gdpPerCapitaPppUsd },
        ];
      if (row.cpiInflationPct != null)
        series.cpiInflationPct = [{ year: y, value: row.cpiInflationPct }];
      if (row.population != null)
        series.population = [{ year: y, value: row.population }];
      if (row.priceLevel != null)
        series.priceLevel = [{ year: row.priceLevelYear ?? y, value: row.priceLevel }];
      countries[iso] = {
        ...row,
        priceLevelKind: "derived_ppp_proxy",
        series,
        icpCategories: buildIcpCategories(iso, row.priceLevel, row.priceLevelYear ?? y),
        forecasts: [],
      };
    }
    const payload = {
      meta: {
        fetchedAt,
        sources: ["World Bank Open Data — WDI (partial/fallback)"],
        priceLevelNote: PRICE_LEVEL_NOTE,
        disclaimer: DISCLAIMER,
        dateRange: DATE_RANGE,
        indicators: Object.fromEntries(
          Object.entries(INDICATORS).map(([k, v]) => [k, v]),
        ),
        countryCount: Object.keys(countries).length,
        errors,
      },
      countries,
    };
    await mkdir(path.dirname(DEEP_OUT), { recursive: true });
    await writeFile(DEEP_OUT, JSON.stringify(payload, null, 2) + "\n", "utf8");
    console.log(`Wrote ${DEEP_OUT} (fallback, ${payload.meta.countryCount} countries)`);
    return;
  }

  /** @type {Record<string, object>} */
  const countries = {};

  for (const iso3 of [...allIso].sort()) {
    const name =
      rawByField.gdpUsd?.get(iso3)?.name ||
      rawByField.population?.get(iso3)?.name ||
      iso3;

    /** @type {Record<string, { year: number; value: number }[]>} */
    const series = {};

    for (const [fieldKey, meta] of Object.entries(INDICATORS)) {
      const entry = rawByField[fieldKey]?.get(iso3);
      if (!entry?.points.size) continue;
      const digits =
        fieldKey === "gdpUsd" || fieldKey === "population" ? 0 : 2;
      series[meta.field] = pointsToSeries(entry.points, digits);
    }

    const priceLevelSeries = derivePriceLevelSeries(
      series.gdpPerCapitaUsd ?? [],
      series.gdpPerCapitaPppUsd ?? [],
    );
    if (priceLevelSeries.length) {
      series.priceLevel = priceLevelSeries;
    }

    const snapshot = snapshotFromSeries(iso3, name, series, priceLevelSeries);
    const icpCategories = buildIcpCategories(
      iso3,
      snapshot.priceLevel,
      snapshot.priceLevelYear ?? snapshot.year,
    );
    const forecasts = buildForecastStubs(series);

    countries[iso3] = {
      ...snapshot,
      series,
      icpCategories,
      forecasts,
    };
  }

  const payload = {
    meta: {
      fetchedAt,
      sources: [
        "World Bank Open Data — World Development Indicators (WDI)",
        `${BASE}/country/all/indicator/{id}`,
      ],
      priceLevelNote: PRICE_LEVEL_NOTE,
      disclaimer: DISCLAIMER,
      dateRange: DATE_RANGE,
      indicators: Object.fromEntries(
        Object.entries(INDICATORS).map(([k, v]) => [k, v]),
      ),
      countryCount: Object.keys(countries).length,
      errors: errors.length ? errors : undefined,
    },
    countries,
  };

  await mkdir(path.dirname(DEEP_OUT), { recursive: true });
  await writeFile(DEEP_OUT, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(
    `Wrote ${DEEP_OUT} (${payload.meta.countryCount} countries, ${Object.keys(INDICATORS).length + 1} metric series incl. priceLevel)`,
  );

  const economyCountries = {};
  for (const [iso, c] of Object.entries(countries)) {
    economyCountries[iso] = economyRecordFromDeep(c);
  }
  const economyPayload = {
    meta: {
      source: "World Bank Open Data — World Development Indicators (WDI)",
      api: `${BASE}/country/all/indicator/{id}`,
      fetchedAt,
      dateRange: DATE_RANGE,
      priceLevelNote: PRICE_LEVEL_NOTE,
      countryCount: Object.keys(economyCountries).length,
      builtFrom: "scripts/build-deep.mjs",
    },
    countries: economyCountries,
  };
  await writeFile(
    ECONOMY_OUT,
    JSON.stringify(economyPayload, null, 2) + "\n",
    "utf8",
  );
  console.log(`Updated ${ECONOMY_OUT} (${economyPayload.meta.countryCount} countries)`);

  if (errors.length) {
    console.warn("Partial fetch errors:\n  " + errors.join("\n  "));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});