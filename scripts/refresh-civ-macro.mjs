#!/usr/bin/env node
/**
 * Re-sync city (civ-cities.json) & hex grid (civ-hexes.json) macroeconomic fields
 * (gdpBn, gdpPc, priceLevel, cpi, lifeExp) against the latest 2026 data/deep.json.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const deep = JSON.parse(fs.readFileSync(path.join(root, "data/deep.json"), "utf8"));
const citiesPath = path.join(root, "public/data/civ-cities.json");
const hexesPath = path.join(root, "public/data/civ-hexes.json");

const cities = JSON.parse(fs.readFileSync(citiesPath, "utf8"));
const hexes = JSON.parse(fs.readFileSync(hexesPath, "utf8"));

function gdpRatio(country) {
  const s = country?.series?.gdpUsd;
  if (!Array.isArray(s) || s.length < 2) return 1;
  const p2026 = s.find((p) => p.year === 2026);
  const p2025 = s.find((p) => p.year === 2025);
  if (p2026 && p2025 && p2025.value > 0) {
    const r = p2026.value / p2025.value;
    if (Number.isFinite(r) && r > 0.4 && r < 2.5) return r;
  }
  return 1;
}

const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;

let updatedCities = 0;
for (const c of cities) {
  const dc = deep.countries?.[c.iso3];
  if (!dc) continue;
  const ratio = gdpRatio(dc);
  if (c.gdpBn != null) c.gdpBn = r2(c.gdpBn * ratio);
  if (dc.gdpPerCapitaUsd != null) c.gdpPc = Math.round(dc.gdpPerCapitaUsd);
  if (dc.priceLevel != null) c.priceLevel = r1(dc.priceLevel);
  if (dc.cpiInflationPct != null) c.cpi = r1(dc.cpiInflationPct);
  if (dc.lifeExpectancy != null) c.lifeExp = r1(dc.lifeExpectancy);
  updatedCities++;
}

let updatedHexes = 0;
for (const h of hexes) {
  const dc = deep.countries?.[h.iso3];
  if (!dc) continue;
  const ratio = gdpRatio(dc);
  if (h.gdpBn != null) h.gdpBn = r2(h.gdpBn * ratio);
  if (dc.gdpPerCapitaUsd != null) h.gdpPc = Math.round(dc.gdpPerCapitaUsd);
  if (dc.priceLevel != null) h.priceLevel = r1(dc.priceLevel);
  updatedHexes++;
}

fs.writeFileSync(citiesPath, JSON.stringify(cities));
fs.writeFileSync(hexesPath, JSON.stringify(hexes));
console.log(`Synced ${updatedCities} cities and ${updatedHexes} hex tiles to 2026 macro baseline.`);
