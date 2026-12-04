import test from "node:test";
import assert from "node:assert/strict";
import {
  CIV_LENS_MAP,
  NULL_HEX_HEXCOLOR,
  colorForHexLens,
  computeLensScale,
  formatLensValue,
} from "./lenses";
import { buildLocalCityDiorama } from "./city-diorama";
import { buildCityAdvisors } from "./advisors";
import { getLocalizedCityName, getLocalizedRegionName, isRtlLocale } from "./localization";
import type { CivCity, CivHexTile } from "./types";

function makeHex(overrides: Partial<CivHexTile> = {}): CivHexTile {
  return {
    id: 1,
    lat: 35.6,
    lng: 139.7,
    nx: 0,
    ny: 0,
    nz: 1,
    iso3: "JPN",
    admin1: "Tokyo",
    terrain: "coast",
    elevM: 40,
    pop: 1000000,
    gdpBn: 100,
    gdpPc: 36000,
    priceLevel: 65,
    powerMw: 5000,
    cleanPct: 45,
    topFuel: "Gas",
    sciWorks: 50000,
    sciCited: 1000000,
    topInst: "University of Tokyo",
    logistics: 10,
    airports: 4,
    ports: 3,
    wonders: 1,
    wonderName: "Mount Fuji",
    district: "campus",
    cityId: "gn-1850147",
    cityName: "Tokyo",
    nb: [2, 3],
    ...overrides,
  };
}

function makeCity(overrides: Partial<CivCity> = {}): CivCity {
  return {
    id: "gn-1850147",
    name: "Tokyo",
    names: { zh: "东京", ja: "東京都", ko: "도쿄도", ar: "طوكيو" },
    iso2: "JP",
    iso3: "JPN",
    admin1: "Tokyo",
    cap: 2,
    lat: 35.6895,
    lng: 139.6917,
    pop: 9733276,
    elevM: 44,
    tz: "Asia/Tokyo",
    hexId: 3916,
    terrain: "coast",
    gdpBn: 658.66,
    gdpPc: 35951,
    priceLevel: 64.9,
    cpi: 3.17,
    lifeExp: 84,
    powerMw: 41133,
    cleanPct: 2.8,
    topFuel: "Gas",
    sciWorks: 2000000,
    sciCited: 61882606,
    topInst: "The University of Tokyo",
    airports: 4,
    iata: "HND",
    ports: 3,
    portName: "Tokyo Port",
    wonders: 1,
    wonderName: "Mount Fuji",
    gold: 88.9,
    science: 109.1,
    production: 283.9,
    culture: 34,
    food: 18,
    districts: ["campus", "commercial", "industrial", "harbor", "aerodrome"],
    primaryDistrict: "campus",
    nearby: {
      plants: [{ n: "Futtsu Thermal", f: "Gas", mw: 5040, lat: 35.3, lng: 139.8 }],
      insts: [{ n: "The University of Tokyo", w: 500000, c: 30000000, lat: 35.71, lng: 139.76 }],
      wonders: [{ n: "Mount Fuji", cat: "Cultural", lat: 35.36, lng: 138.73 }],
      ports: ["Tokyo Port"],
      airports: ["HND", "NRT"],
    },
    ...overrides,
  };
}

test("Honest null handling: null lens values return neutral slate and never coerce to 0", () => {
  const hexes = [
    makeHex({ id: 1, sciCited: 1000 }),
    makeHex({ id: 2, sciCited: 1000000 }),
    makeHex({ id: 3, sciCited: null }),
  ];
  const lens = CIV_LENS_MAP.sciCited;
  const stats = computeLensScale(hexes, lens);
  assert.equal(stats.validCount, 2);
  assert.equal(stats.nullCount, 1);
  assert.equal(stats.bins.reduce((a, b) => a + b, 0), 2);

  const nullColor = colorForHexLens(hexes[2], lens, stats);
  assert.equal(nullColor.isNull, true);
  assert.equal(nullColor.color, NULL_HEX_HEXCOLOR);
  assert.equal(formatLensValue(null, lens, "No data"), "No data");

  const validColor = colorForHexLens(hexes[1], lens, stats);
  assert.equal(validColor.isNull, false);
  assert.notEqual(validColor.color, NULL_HEX_HEXCOLOR);
});

test("Categorical lens assigns distinct colors and marks missing values null", () => {
  const hex = makeHex({ district: "campus" });
  const missingHex = makeHex({ district: null });
  const lens = CIV_LENS_MAP.district;
  assert.equal(colorForHexLens(hex, lens, null).color, "#38bdf8");
  assert.equal(colorForHexLens(missingHex, lens, null).isNull, true);
});

test("Local 25km city diorama populates center city, university, power plant, and wonder", () => {
  const tokyo = makeCity();
  const yokohama = makeCity({
    id: "gn-1848354",
    name: "Yokohama",
    lat: 35.4437,
    lng: 139.638,
    pop: 3777491,
  });
  const diorama = buildLocalCityDiorama(tokyo, [tokyo, yokohama]);
  assert.equal(diorama.cells.length, 63);
  assert.equal(diorama.hexKm, 25);
  assert.ok(diorama.cells.some((c) => c.featureType === "city_core" && c.label === "Tokyo"));
  assert.ok(diorama.cells.some((c) => c.featureType === "university"));
  assert.ok(diorama.cells.some((c) => c.featureType === "plant"));
  assert.ok(diorama.cells.some((c) => c.featureType === "wonder"));
  assert.ok(diorama.cells.some((c) => c.featureType === "neighbor_city" && c.label === "Yokohama"));
});

test("Advisors return 4 roles and handle missing metrics honestly", () => {
  const c1 = makeCity();
  const c2 = makeCity({ id: "c2", name: "NoDataCity", gdpBn: null, sciCited: null, powerMw: null });
  const adv = buildCityAdvisors(c2, [c1, c2]);
  assert.equal(adv.length, 4);
  assert.equal(adv.find((a) => a.role === "economic")?.status, "missing");
  assert.equal(adv.find((a) => a.role === "science")?.status, "missing");
  assert.equal(adv.find((a) => a.role === "energy")?.status, "missing");
});

test("Multilingual localization resolves 8-language city names and RTL flag", () => {
  const city = makeCity();
  assert.equal(getLocalizedCityName(city, "en"), "Tokyo");
  assert.equal(getLocalizedCityName(city, "zh"), "东京");
  assert.equal(getLocalizedCityName(city, "ja"), "東京都");
  assert.equal(getLocalizedCityName(city, "ko"), "도쿄도");
  assert.equal(getLocalizedCityName(city, "ar"), "طوكيو");
  assert.equal(isRtlLocale("ar"), true);
  assert.equal(isRtlLocale("en"), false);
  assert.ok(getLocalizedRegionName("JP", "zh").length > 0);
});
