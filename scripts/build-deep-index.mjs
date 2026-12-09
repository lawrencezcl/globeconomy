#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const deep = JSON.parse(fs.readFileSync(path.join(root, "data/deep.json"), "utf8"));

// Compact representation: drop redundant forecast stubs on index, keep full series rounded sensibly
const compactCountries = {};
for (const [iso, c] of Object.entries(deep.countries)) {
  const series = {};
  for (const [m, pts] of Object.entries(c.series || {})) {
    if (!Array.isArray(pts) || pts.length === 0) continue;
    series[m] = pts.map((p) => {
      const v = typeof p.value === "number" ? Math.round(p.value * 100) / 100 : p.value;
      return p.isForecast ? { year: p.year, value: v, isForecast: true } : { year: p.year, value: v };
    });
  }
  compactCountries[iso] = {
    ...c,
    series,
  };
}

const out = {
  meta: deep.meta,
  countries: compactCountries,
};

const outPath = path.join(root, "public/data/deep-index.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
const json = JSON.stringify(out);
fs.writeFileSync(outPath, json);
console.log("Wrote public/data/deep-index.json:", (json.length / 1024).toFixed(1), "KB");
