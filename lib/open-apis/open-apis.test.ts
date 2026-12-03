import test from "node:test";
import assert from "node:assert/strict";
import { classifyMacroCategory, parsePolymarketEvents } from "./polymarket";
import { extractEonetCoords, normalizeEonetCategory, parseEonetEvents } from "./eonet";
import { classifySeaState } from "./maritime";
import { computeLivingFx } from "../living-fx";

test("parsePolymarketEvents ranks macro events and parses probabilities", () => {
  const parsed = parsePolymarketEvents([
    {
      id: "1",
      slug: "fed-dec-cut",
      title: "Fed interest rate decision in December?",
      volume24hr: 250000,
      liquidity: 80000,
      markets: [
        {
          question: "Will the Fed cut 25 bps?",
          outcomes: '["Yes", "No"]',
          outcomePrices: '["0.68", "0.32"]',
          active: true,
          closed: false,
        },
      ],
    },
    {
      id: "2",
      slug: "random-sports",
      title: "Random sports match",
      volume24hr: 500000,
      liquidity: 10000,
      markets: [
        {
          question: "Team A wins?",
          outcomes: '["Yes", "No"]',
          outcomePrices: '["0.55", "0.45"]',
        },
      ],
    },
  ]);

  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].slug, "fed-dec-cut");
  assert.equal(parsed[0].probabilityPct, 68);
  assert.equal(parsed[0].category, "rates");
  assert.equal(classifyMacroCategory("US CPI inflation above 3%"), "macro");
});

test("parseEonetEvents extracts Point and Polygon coordinates cleanly", () => {
  assert.deepEqual(extractEonetCoords("Point", [120.5, 14.2]), [120.5, 14.2]);
  assert.deepEqual(extractEonetCoords("Polygon", [[[10.1, 20.2], [11, 21]]]), [10.1, 20.2]);
  assert.equal(normalizeEonetCategory("severeStorms"), "severeStorms");
  const events = parseEonetEvents([
    {
      id: "EONET_1",
      title: "Tropical Cyclone Example",
      categories: [{ id: "severeStorms", title: "Severe Storms" }],
      geometry: [{ date: "2026-12-03T00:00:00Z", type: "Point", coordinates: [135.4, 18.2] }],
    },
  ]);
  assert.equal(events.length, 1);
  assert.equal(events[0].lat, 18.2);
  assert.equal(events[0].lng, 135.4);
});

test("classifySeaState maps wave height thresholds accurately", () => {
  assert.equal(classifySeaState(null), "calm");
  assert.equal(classifySeaState(0.6), "calm");
  assert.equal(classifySeaState(1.4), "moderate");
  assert.equal(classifySeaState(2.9), "rough");
});

test("computeLivingFx computes nominal and PPP purchasing power accurately", () => {
  const res = computeLivingFx({
    usdAmount: 100,
    usdToLocalRate: 7.1,
    priceLevelIndex: 50,
  });
  assert.equal(res.localAmount, 710);
  assert.equal(res.purchasingRatio, 2);
  assert.equal(res.pppEquivalentUsd, 200);
});


test("parsePolymarketEvents prioritizes live uncertain odds over settled 100% contracts", () => {
  const out = parsePolymarketEvents([
    {
      id: "settled",
      slug: "fed-settled",
      title: "Fed Decision Settled",
      volume24hr: 900000,
      markets: [{ outcomes: '["Yes","No"]', outcomePrices: '["1.0","0.0"]', active: true }],
    },
    {
      id: "live",
      slug: "fed-live",
      title: "Fed Rate Cut June",
      volume24hr: 120000,
      markets: [{ outcomes: '["Yes","No"]', outcomePrices: '["0.42","0.58"]', active: true }],
    },
  ], 5);
  assert.equal(out[0]?.slug, "fed-live");
});
