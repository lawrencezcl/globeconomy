#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const BASE = "https://globeconomy.world";
const LOCALES = ["en", "zh", "ja", "ko", "es", "fr", "de", "ar"];
const STATIC_PATHS = [
  { path: "", changefreq: "daily", priority: "1.0" },
  { path: "/compare", changefreq: "weekly", priority: "0.8" },
  { path: "/about", changefreq: "monthly", priority: "0.6" },
  { path: "/privacy", changefreq: "monthly", priority: "0.4" },
  { path: "/terms", changefreq: "monthly", priority: "0.4" },
  { path: "/contact", changefreq: "monthly", priority: "0.4" },
];

const deep = JSON.parse(fs.readFileSync(path.join(root, "data/deep.json"), "utf8"));
const snapshotDate = (deep.meta?.fetchedAt || "2026-11-30").slice(0, 10);
const today = "2026-12-09";
const isoCodes = Object.keys(deep.countries || {})
  .filter((iso) => /^[A-Z]{3}$/.test(iso))
  .sort();

function xmlEscape(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function buildUrlBlock(subPath, locale, lastmod, changefreq, priority) {
  const loc = `${BASE}/${locale}${subPath}`;
  const alts = LOCALES.map(
    (l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${xmlEscape(`${BASE}/${l}${subPath}`)}" />`,
  );
  alts.push(
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${xmlEscape(`${BASE}/en${subPath}`)}" />`,
  );
  return [
    "  <url>",
    `    <loc>${xmlEscape(loc)}</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    ...alts,
    "  </url>",
  ].join("\n");
}

const blocks = [];
for (const sp of STATIC_PATHS) {
  for (const loc of LOCALES) {
    blocks.push(buildUrlBlock(sp.path, loc, today, sp.changefreq, sp.priority));
  }
}
for (const iso of isoCodes) {
  for (const loc of LOCALES) {
    blocks.push(buildUrlBlock(`/c/${iso}`, loc, snapshotDate, "monthly", "0.7"));
  }
}

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...blocks,
  "</urlset>",
  "",
].join("\n");

fs.writeFileSync(path.join(root, "public/sitemap.xml"), xml);
console.log(`Wrote public/sitemap.xml (${blocks.length} URLs, ${(xml.length / 1024).toFixed(1)} KB)`);

const robots = [
  "# GlobeConomy robots.txt — https://globeconomy.world",
  "User-agent: *",
  "Allow: /",
  "Disallow: /api/",
  "Disallow: /*?*panel=",
  "Disallow: /*?*layer=",
  "Disallow: /*?*m=",
  "",
  `Sitemap: ${BASE}/sitemap.xml`,
  "",
].join("\n");

fs.writeFileSync(path.join(root, "public/robots.txt"), robots);
console.log("Wrote public/robots.txt");
