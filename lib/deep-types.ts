export type MetricId =
  | "gdpUsd"
  | "gdpGrowthPct"
  | "gdpPerCapitaUsd"
  | "gdpPerCapitaPppUsd"
  | "cpiInflationPct"
  | "population"
  | "unemploymentPct"
  | "laborForceParticipationPct"
  | "tradePctGdp"
  | "currentAccountPctGdp"
  | "gniPerCapitaUsd"
  | "lifeExpectancy"
  | "priceLevel";

export type IcpCategoryId =
  | "food"
  | "housing"
  | "transport"
  | "health"
  | "education";

export type SeriesPoint = {
  year: number;
  value: number;
  isForecast?: boolean;
};

export type IcpCategory = {
  id: IcpCategoryId;
  value: number;
  kind: string;
  year: number | null;
  note?: string;
};

export type ForecastPoint = {
  metricId: MetricId;
  year: number;
  value: number;
  isForecast: true;
  note?: string;
};

export type DeepCountry = {
  iso3: string;
  name: string;
  year: number | null;
  gdpUsd: number | null;
  gdpYear: number | null;
  gdpGrowthPct: number | null;
  gdpGrowthYear: number | null;
  gdpPerCapitaUsd: number | null;
  gdpPerCapitaYear: number | null;
  gdpPerCapitaPppUsd: number | null;
  gdpPerCapitaPppYear: number | null;
  cpiInflationPct: number | null;
  cpiInflationYear: number | null;
  population: number | null;
  populationYear: number | null;
  unemploymentPct: number | null;
  unemploymentYear: number | null;
  laborForceParticipationPct: number | null;
  laborForceParticipationYear: number | null;
  tradePctGdp: number | null;
  tradeYear: number | null;
  currentAccountPctGdp: number | null;
  currentAccountYear: number | null;
  gniPerCapitaUsd: number | null;
  gniPerCapitaYear: number | null;
  lifeExpectancy: number | null;
  lifeExpectancyYear: number | null;
  priceLevel: number | null;
  priceLevelYear: number | null;
  priceLevelKind?: string;
  priceLevelSource?: string;
  series: Partial<Record<MetricId, SeriesPoint[]>>;
  icpCategories: IcpCategory[];
  forecasts: ForecastPoint[];
};

export type DeepMeta = {
  fetchedAt: string;
  sources: string[];
  priceLevelNote: string;
  disclaimer: string;
  dateRange: string;
  countryCount: number;
};

export type DeepFile = {
  meta: DeepMeta;
  countries: Record<string, DeepCountry>;
};

export type RankingRow = {
  iso3: string;
  name: string;
  year: number;
  value: number;
};

export const CHOROPLETH_METRIC_IDS: MetricId[] = [
  "gdpPerCapitaUsd",
  "gdpPerCapitaPppUsd",
  "gdpUsd",
  "gdpGrowthPct",
  "cpiInflationPct",
  "priceLevel",
  "unemploymentPct",
  "laborForceParticipationPct",
  "tradePctGdp",
  "currentAccountPctGdp",
  "gniPerCapitaUsd",
  "lifeExpectancy",
];
