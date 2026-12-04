import type { CivAdvisorInsight, CivCity } from "./types";

export function buildCityAdvisors(
  city: CivCity,
  allCities: CivCity[],
): CivAdvisorInsight[] {
  const insights: CivAdvisorInsight[] = [];

  // 1. Economic Advisor
  const validGdp = allCities.filter((c) => c.gdpBn != null).sort((a, b) => (b.gdpBn ?? 0) - (a.gdpBn ?? 0));
  if (city.gdpBn != null && validGdp.length > 0) {
    const rank = validGdp.findIndex((c) => c.id === city.id) + 1;
    const pct = Math.max(1, Math.round((1 - rank / validGdp.length) * 100));
    insights.push({
      role: "economic",
      status: pct >= 75 ? "strong" : pct >= 40 ? "balanced" : "warning",
      headlineKey: pct >= 75 ? "advEcoStrong" : "advEcoBalanced",
      metricValue: `$${city.gdpBn >= 100 ? city.gdpBn.toFixed(0) : city.gdpBn.toFixed(1)}B`,
      benchmarkLabel: `Top ${Math.max(1, 100 - pct)}% (#${rank})`,
      detailParams: {
        gdpBn: city.gdpBn.toFixed(1),
        gdpPc: (city.gdpPc ?? 0).toLocaleString(),
        rank,
      },
    });
  } else {
    insights.push({
      role: "economic",
      status: "missing",
      headlineKey: "advNoData",
      metricValue: "—",
      benchmarkLabel: "No WDI GDP",
      detailParams: {},
    });
  }

  // 2. Science & R&D Advisor
  const validSci = allCities.filter((c) => c.sciCited != null).sort((a, b) => (b.sciCited ?? 0) - (a.sciCited ?? 0));
  if (city.sciCited != null && city.sciCited > 0 && validSci.length > 0) {
    const rank = validSci.findIndex((c) => c.id === city.id) + 1;
    insights.push({
      role: "science",
      status: rank <= 50 ? "strong" : "balanced",
      headlineKey: rank <= 50 ? "advSciStrong" : "advSciActive",
      metricValue: `${(city.sciCited / 1_000_000).toFixed(1)}M`,
      benchmarkLabel: `#${rank} R&D`,
      detailParams: {
        inst: city.topInst || "—",
        works: (city.sciWorks ?? 0).toLocaleString(),
        rank,
      },
    });
  } else {
    insights.push({
      role: "science",
      status: "missing",
      headlineKey: "advSciNone",
      metricValue: "—",
      benchmarkLabel: "Outside Top 1.6k",
      detailParams: {},
    });
  }

  // 3. Energy & Grid Advisor
  if (city.powerMw != null) {
    const clean = city.cleanPct ?? 0;
    insights.push({
      role: "energy",
      status: clean >= 60 ? "strong" : clean >= 25 ? "balanced" : "warning",
      headlineKey: clean >= 60 ? "advEnergyClean" : "advEnergyFossil",
      metricValue: `${city.powerMw.toLocaleString()} MW`,
      benchmarkLabel: city.cleanPct != null ? `${clean.toFixed(0)}% Clean` : "0 MW local",
      detailParams: {
        mw: city.powerMw.toLocaleString(),
        clean: clean.toFixed(1),
        fuel: city.topFuel || "—",
      },
    });
  } else {
    insights.push({
      role: "energy",
      status: "missing",
      headlineKey: "advNoData",
      metricValue: "—",
      benchmarkLabel: "No WRI Plant",
      detailParams: {},
    });
  }

  // 4. Logistics & Heritage Advisor
  const hasHub = city.airports > 0 || city.ports > 0 || city.wonders > 0;
  insights.push({
    role: "logistics",
    status: city.wonders > 0 && (city.airports > 0 || city.ports > 0) ? "strong" : hasHub ? "balanced" : "warning",
    headlineKey: city.wonders > 0 ? "advLogWonder" : "advLogHub",
    metricValue: `${city.airports}✈ · ${city.ports}⚓ · ${city.wonders}★`,
    benchmarkLabel: city.iata || city.portName || "Inland",
    detailParams: {
      airports: city.airports,
      ports: city.ports,
      wonders: city.wonders,
      wonderName: city.wonderName || "—",
    },
  });

  return insights;
}
