#!/usr/bin/env node
/**
 * Build data/deep.json & data/economy.json:
 * - World Bank WDI historical & latest actuals (2000:2026) across 12 indicators
 * - Official IMF World Economic Outlook (October 2026 DataMapper API) for 2026 estimates,
 *   2025 gap-fills where WDI lags, and official 2027–2028 forecasts (replacing old stubs).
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

/** Official IMF WEO DataMapper indicator mappings */
const IMF_INDICATORS = {
  gdpUsd: { imfId: "NGDPD", scale: 1e9, digits: 0 },
  gdpGrowthPct: { imfId: "NGDP_RPCH", scale: 1, digits: 2 },
  gdpPerCapitaUsd: { imfId: "NGDPDPC", scale: 1, digits: 1 },
  gdpPerCapitaPppUsd: { imfId: "PPPPC", scale: 1, digits: 1 },
  cpiInflationPct: { imfId: "PCPIPCH", scale: 1, digits: 2 },
  population: { imfId: "LP", scale: 1e6, digits: 0 },
  unemploymentPct: { imfId: "LUR", scale: 1, digits: 2 },
  currentAccountPctGdp: { imfId: "BCA_NGDPD", scale: 1, digits: 2 },
};

const TARGET_YEAR = 2026;
const DATE_RANGE = `2000:${TARGET_YEAR}`;
const PER_PAGE = 20000;
const BASE = "https://api.worldbank.org/v2";
const IMF_BASE = "https://www.imf.org/external/datamapper/api/v1";
const IMF_UA =
  "GlobeConomy/1.0 (open-data research; +https://globeconomy.world)";

/** Aggregate / non-country ISO3 codes to skip */
const SKIP_ISO3 = new Set([
  "AFE", "AFW", "ARB", "CSS", "CEB", "EAR", "EAS", "EAP", "TEA", "EMU",
  "ECS", "ECA", "TEC", "EUU", "FCS", "HPC", "HIC", "IBD", "IBT", "IDB",
  "IDX", "IDA", "LTE", "LCN", "LAC", "TLA", "LDC", "LMY", "LIC", "LMC",
  "MEA", "MNA", "TMN", "MIC", "NAC", "INX", "OED", "OSS", "PSS", "PST",
  "PRE", "SST", "SAS", "TSA", "SSF", "SSA", "TSS", "UMC", "WLD", "",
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
  "priceLevel = (GDP per capita current US$ / GDP per capita PPP intl $) × 100 (USA = 100) derived from World Bank WDI (2000–2025) & IMF WEO (Oct 2026) for 2026.";
const DISCLAIMER =
  "Historical actuals (2000–2025) from World Bank WDI; 2026 estimates, 2025 gap-fills, and 2027–2028 projections (isForecast) from IMF World Economic Outlook (October 2026). ICP category values are derived proxies; missing values stay null.";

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

async function fetchImfIndicator(imfId) {
  const url = `${IMF_BASE}/${imfId}`;
  const res = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": IMF_UA,
    },
  });
  if (!res.ok) {
    throw new Error(`IMF DataMapper ${imfId}: HTTP ${res.status}`);
  }
  const body = await res.json();
  const raw = body?.values?.[imfId];
  if (!raw || typeof raw !== "object") {
    throw new Error(`IMF DataMapper ${imfId}: missing values`);
  }
  /** @type {Map<string, Map<number, number>>} */
  const out = new Map();
  for (const [iso, yearsObj] of Object.entries(raw)) {
    const code = iso.toUpperCase();
    if (!/^[A-Z]{3}$/.test(code) || SKIP_ISO3.has(code)) continue;
    const pts = new Map();
    for (const [yStr, val] of Object.entries(yearsObj || {})) {
      const y = Number.parseInt(yStr, 10);
      const n = Number(val);
      if (Number.isFinite(y) && Number.isFinite(n)) {
        pts.set(y, n);
      }
    }
    if (pts.size > 0) out.set(code, pts);
  }
  return out;
}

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

function buildImfForecasts(iso3, imfByField) {
  const forecasts = [];
  const forecastFields = [
    "gdpGrowthPct",
    "cpiInflationPct",
    "gdpPerCapitaUsd",
    "unemploymentPct",
    "currentAccountPctGdp",
  ];
  for (const field of forecastFields) {
    const cfg = IMF_INDICATORS[field];
    const pts = imfByField[field]?.get(iso3);
    if (!pts) continue;
    for (const y of [TARGET_YEAR + 1, TARGET_YEAR + 2]) {
      const raw = pts.get(y);
      if (raw == null) continue;
      const v = round(raw * cfg.scale, cfg.digits);
      if (v == null) continue;
      forecasts.push({
        metricId: field,
        year: y,
        value: v,
        isForecast: true,
        note: "IMF World Economic Outlook (October 2026) projection.",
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

  const years = [
    gdp, growth, gdppc, gdppcPpp, infl, pop, unemp, lfp, trade, cab, gni, life, pl,
  ]
    .filter(Boolean)
    .map((x) => x.year);
  const year = years.length ? Math.max(...years) : TARGET_YEAR;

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

async function main() {
  console.log(`Building deep WDI + IMF WEO dataset (${DATE_RANGE})…`);
  const fetchedAt = new Date().toISOString();
  const errors = [];

  /** @type {Record<string, Map<string, { name: string; points: Map<number, number> }>>} */
  const rawByField = {};
  for (const [key, meta] of Object.entries(INDICATORS)) {
    process.stdout.write(`  WDI ${meta.wdiId} → ${meta.field}… `);
    try {
      const rows = await fetchIndicator(meta.wdiId);
      rawByField[key] = seriesByIso3(rows);
      console.log(`${rawByField[key].size} countries`);
    } catch (err) {
      errors.push(`WDI ${meta.wdiId}: ${err.message}`);
      rawByField[key] = new Map();
      console.log(`FAILED (${err.message})`);
    }
  }

  /** @type {Record<string, Map<string, Map<number, number>>>} */
  const imfByField = {};
  for (const [field, cfg] of Object.entries(IMF_INDICATORS)) {
    process.stdout.write(`  IMF WEO ${cfg.imfId} → ${field}… `);
    try {
      imfByField[field] = await fetchImfIndicator(cfg.imfId);
      let count2026 = 0;
      for (const pts of imfByField[field].values()) {
        if (pts.has(TARGET_YEAR)) count2026++;
      }
      console.log(`${imfByField[field].size} countries (${count2026} with ${TARGET_YEAR})`);
    } catch (err) {
      errors.push(`IMF ${cfg.imfId}: ${err.message}`);
      imfByField[field] = new Map();
      console.log(`FAILED (${err.message})`);
    }
  }

  const allIso = new Set();
  for (const m of Object.values(rawByField)) {
    for (const iso of m.keys()) allIso.add(iso);
  }
  if (allIso.size === 0) {
    throw new Error("No World Bank WDI data fetched — aborting build-deep.");
  }

  // Load existing deep.json names as nice fallback if needed
  let existingCountries = {};
  try {
    const prev = JSON.parse(await readFile(DEEP_OUT, "utf8"));
    existingCountries = prev?.countries || {};
  } catch {
    existingCountries = {};
  }

  /** @type {Record<string, object>} */
  const countries = {};
  let countriesWith2026Gdp = 0;

  for (const iso3 of [...allIso].sort()) {
    const name =
      rawByField.gdpUsd?.get(iso3)?.name ||
      rawByField.population?.get(iso3)?.name ||
      existingCountries[iso3]?.name ||
      iso3;

    /** @type {Record<string, { year: number; value: number }[]>} */
    const series = {};

    for (const [fieldKey, meta] of Object.entries(INDICATORS)) {
      const wdiEntry = rawByField[fieldKey]?.get(iso3);
      const merged = new Map(wdiEntry?.points ?? []);

      // Merge IMF WEO official 2025 gap-fills (if WDI lacks 2025) & 2026 estimates
      const imfCfg = IMF_INDICATORS[fieldKey];
      const imfPts = imfByField[fieldKey]?.get(iso3);
      if (imfCfg && imfPts) {
        for (const y of [2025, TARGET_YEAR]) {
          if (!merged.has(y) && imfPts.has(y)) {
            const val = imfPts.get(y) * imfCfg.scale;
            if (Number.isFinite(val)) {
              merged.set(y, val);
            }
          }
        }
      }

      if (!merged.size) continue;
      const digits =
        fieldKey === "gdpUsd" || fieldKey === "population"
          ? 0
          : fieldKey === "gdpPerCapitaUsd" || fieldKey === "gdpPerCapitaPppUsd"
            ? 1
            : 2;
      series[meta.field] = pointsToSeries(merged, digits);
    }

    const priceLevelSeries = derivePriceLevelSeries(
      series.gdpPerCapitaUsd ?? [],
      series.gdpPerCapitaPppUsd ?? [],
    );
    if (priceLevelSeries.length) {
      series.priceLevel = priceLevelSeries;
    }

    const snapshot = snapshotFromSeries(iso3, name, series, priceLevelSeries);
    if (snapshot.gdpYear === TARGET_YEAR) countriesWith2026Gdp++;

    const icpCategories = buildIcpCategories(
      iso3,
      snapshot.priceLevel,
      snapshot.priceLevelYear ?? snapshot.year,
    );
    const forecasts = buildImfForecasts(iso3, imfByField);

    countries[iso3] = {
      ...snapshot,
      series,
      icpCategories,
      forecasts,
    };
  }

  const deepPayload = {
    meta: {
      fetchedAt,
      sources: [
        "World Bank Open Data — World Development Indicators (WDI, 2000–2025 actuals)",
        "https://api.worldbank.org/v2/country/all/indicator/{id}",
        "International Monetary Fund — World Economic Outlook (October 2026 DataMapper API: 2026 estimates & 2027–2028 projections)",
        "https://www.imf.org/external/datamapper/api/v1/{id}",
      ],
      priceLevelNote: PRICE_LEVEL_NOTE,
      disclaimer: DISCLAIMER,
      dateRange: DATE_RANGE,
      indicators: INDICATORS,
      countryCount: Object.keys(countries).length,
      ...(errors.length ? { errors } : {}),
    },
    countries,
  };

  await mkdir(path.dirname(DEEP_OUT), { recursive: true });
  await writeFile(DEEP_OUT, JSON.stringify(deepPayload, null, 2) + "\n", "utf8");
  console.log(
    `Wrote ${DEEP_OUT} (${deepPayload.meta.countryCount} countries, ${countriesWith2026Gdp} with ${TARGET_YEAR} GDP)`,
  );

  const economyCountries = {};
  for (const [iso, c] of Object.entries(countries)) {
    economyCountries[iso] = economyRecordFromDeep(c);
  }
  const economyPayload = {
    meta: {
      source: "World Bank WDI (2000–2025) + IMF World Economic Outlook (Oct 2026)",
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
