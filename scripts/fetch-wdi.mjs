#!/usr/bin/env node
/**
 * Fetch core WDI indicators from the World Bank API (no API key) and write
 * data/economy.json keyed by ISO3.
 *
 * Usage: node scripts/fetch-wdi.mjs
 *        npm run data:fetch
 *
 * Price level: ICP PLI (World=100) is not reliably available on the free WDI
 * country/indicator endpoint (PA.NUS.PPPC.RF was archived). We derive
 * `priceLevel` ≈ (NY.GDP.PCAP.CD / NY.GDP.PCAP.PP.CD) × 100 so USA ≈ 100.
 * Treat as a PPP/price proxy, not official ICP PLI.
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "data", "economy.json");

/** @type {Record<string, { id: string; field: string; note?: string }>} */
const INDICATORS = {
  gdp: { id: "NY.GDP.MKTP.CD", field: "gdpUsd" },
  gdpGrowth: { id: "NY.GDP.MKTP.KD.ZG", field: "gdpGrowthPct" },
  gdpPerCapita: { id: "NY.GDP.PCAP.CD", field: "gdpPerCapitaUsd" },
  gdpPerCapitaPpp: { id: "NY.GDP.PCAP.PP.CD", field: "gdpPerCapitaPppUsd" },
  cpi: { id: "FP.CPI.TOTL", field: "cpiIndex" },
  cpiInflation: { id: "FP.CPI.TOTL.ZG", field: "cpiInflationPct" },
  population: { id: "SP.POP.TOTL", field: "population" },
  /** LCU per international $ — kept for reference; not used as cross-country PLI */
  pppConversion: { id: "PA.NUS.PPP", field: "pppConversionFactor" },
};

const DATE_RANGE = "2018:2026";
const PER_PAGE = 20000;
const BASE = "https://api.worldbank.org/v2";

/** Aggregate / non-country ISO3 codes to skip */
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
 * Pick latest non-null observation per countryiso3code.
 * @returns {Map<string, { value: number; year: number; name: string }>}
 */
function latestByIso3(rows) {
  /** @type {Map<string, { value: number; year: number; name: string }>} */
  const map = new Map();
  for (const row of rows) {
    const iso3 = (row.countryiso3code || "").toUpperCase();
    if (!iso3 || SKIP_ISO3.has(iso3) || row.value == null) continue;
    const year = Number(row.date);
    if (!Number.isFinite(year)) continue;
    const prev = map.get(iso3);
    if (!prev || year > prev.year) {
      map.set(iso3, {
        value: Number(row.value),
        year,
        name: row.country?.value || iso3,
      });
    }
  }
  return map;
}

function round(n, digits = 2) {
  if (!Number.isFinite(n)) return null;
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

async function main() {
  console.log("Fetching WDI indicators from World Bank API…");
  /** @type {Record<string, Map<string, { value: number; year: number; name: string }>>} */
  const byField = {};

  for (const meta of Object.values(INDICATORS)) {
    process.stdout.write(`  ${meta.id} → ${meta.field}… `);
    const rows = await fetchIndicator(meta.id);
    const latest = latestByIso3(rows);
    byField[meta.field] = latest;
    console.log(`${latest.size} countries`);
  }

  /** Collect all ISO3s that appear in any series */
  const allIso = new Set();
  for (const m of Object.values(byField)) {
    for (const iso of m.keys()) allIso.add(iso);
  }

  /** @type {Record<string, object>} */
  const countries = {};
  for (const iso3 of [...allIso].sort()) {
    const name =
      byField.gdpUsd?.get(iso3)?.name ||
      byField.population?.get(iso3)?.name ||
      iso3;

    const gdp = byField.gdpUsd?.get(iso3);
    const growth = byField.gdpGrowthPct?.get(iso3);
    const gdppc = byField.gdpPerCapitaUsd?.get(iso3);
    const gdppcPpp = byField.gdpPerCapitaPppUsd?.get(iso3);
    const cpi = byField.cpiIndex?.get(iso3);
    const infl = byField.cpiInflationPct?.get(iso3);
    const pop = byField.population?.get(iso3);
    const pppFx = byField.pppConversionFactor?.get(iso3);

    /**
     * Derived price-level proxy (USA ≈ 100):
     * (GDP per capita current USD) / (GDP per capita PPP intl $) × 100
     * Not official ICP Price Level Index (World=100).
     */
    let priceLevel = null;
    let priceLevelYear = null;
    if (
      gdppc?.value != null &&
      gdppcPpp?.value != null &&
      gdppcPpp.value !== 0
    ) {
      priceLevel = round((gdppc.value / gdppcPpp.value) * 100, 1);
      priceLevelYear = Math.min(gdppc.year, gdppcPpp.year);
    }

    const years = [gdp, growth, gdppc, gdppcPpp, cpi, infl, pop, pppFx]
      .filter(Boolean)
      .map((x) => x.year);
    const year = years.length ? Math.max(...years) : null;

    countries[iso3] = {
      iso3,
      name,
      year,
      // GDP current USD (raw); UI converts to billions
      gdpUsd: gdp ? round(gdp.value, 0) : null,
      gdpYear: gdp?.year ?? null,
      gdpGrowthPct: growth ? round(growth.value, 2) : null,
      gdpGrowthYear: growth?.year ?? null,
      gdpPerCapitaUsd: gdppc ? round(gdppc.value, 1) : null,
      gdpPerCapitaYear: gdppc?.year ?? null,
      gdpPerCapitaPppUsd: gdppcPpp ? round(gdppcPpp.value, 1) : null,
      gdpPerCapitaPppYear: gdppcPpp?.year ?? null,
      cpiIndex: cpi ? round(cpi.value, 2) : null,
      cpiIndexYear: cpi?.year ?? null,
      cpiInflationPct: infl ? round(infl.value, 2) : null,
      cpiInflationYear: infl?.year ?? null,
      population: pop ? Math.round(pop.value) : null,
      populationYear: pop?.year ?? null,
      pppConversionFactor: pppFx ? round(pppFx.value, 4) : null,
      pppConversionYear: pppFx?.year ?? null,
      // Placeholder / derived PLI — see priceLevelSource
      priceLevel,
      priceLevelYear,
      priceLevelSource:
        "Derived: (NY.GDP.PCAP.CD / NY.GDP.PCAP.PP.CD)×100 (USA≈100); not official ICP World=100 PLI",
    };
  }

  const payload = {
    meta: {
      source: "World Bank Open Data — World Development Indicators (WDI)",
      api: `${BASE}/country/all/indicator/{id}`,
      fetchedAt: new Date().toISOString(),
      dateRange: DATE_RANGE,
      indicators: Object.fromEntries(
        Object.entries(INDICATORS).map(([key, v]) => [
          key,
          { wdiId: v.id, field: v.field },
        ]),
      ),
      priceLevelNote:
        "ICP PLI (World=100) not fetched (WDI PA.NUS.PPPC.RF archived). priceLevel = (NY.GDP.PCAP.CD / NY.GDP.PCAP.PP.CD)×100 (USA≈100) as PPP/price proxy.",
      countryCount: Object.keys(countries).length,
    },
    countries,
  };

  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(
    `Wrote ${OUT} (${payload.meta.countryCount} countries, ${Object.keys(INDICATORS).length} indicators)`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
