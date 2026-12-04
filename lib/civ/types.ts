export type CivTerrainId =
  | "coast"
  | "plains"
  | "grassland"
  | "forest"
  | "hills"
  | "mountain"
  | "desert"
  | "tundra";

export type CivDistrictId =
  | "campus"
  | "commercial"
  | "industrial"
  | "harbor"
  | "aerodrome"
  | "theater"
  | "green_grid";

export type CivLensId =
  | "gdpBn"
  | "sciCited"
  | "powerMw"
  | "pop"
  | "wonders"
  | "cleanPct"
  | "topFuel"
  | "logistics"
  | "district"
  | "terrain"
  | "elevM"
  | "gdpPc"
  | "priceLevel"
  | "hazards";

export type CivLensGroup = "yields" | "infrastructure" | "geography";

export type CivHexTile = {
  id: number;
  lat: number;
  lng: number;
  nx: number;
  ny: number;
  nz: number;
  iso3: string;
  admin1: string;
  terrain: CivTerrainId;
  elevM: number;
  pop: number | null;
  gdpBn: number | null;
  gdpPc: number | null;
  priceLevel: number | null;
  powerMw: number | null;
  cleanPct: number | null;
  topFuel: string | null;
  sciWorks: number | null;
  sciCited: number | null;
  topInst: string | null;
  logistics: number | null;
  airports: number;
  ports: number;
  wonders: number | null;
  wonderName: string | null;
  district: CivDistrictId | null;
  cityId: string | null;
  cityName: string | null;
  nb: number[];
  // Runtime computed hazard score (null if no hazards feed yet)
  hazards?: number | null;
};

export type CivNearbyInfra = {
  plants: { n: string; f: string; mw: number; lat: number; lng: number }[];
  insts: { n: string; w: number; c: number; lat: number; lng: number }[];
  wonders: { n: string; cat: string; lat: number; lng: number }[];
  ports: string[];
  airports: string[];
};

export type CivCity = {
  id: string;
  name: string;
  names: Partial<Record<"zh" | "ja" | "ko" | "es" | "fr" | "de" | "ar", string>>;
  iso2: string;
  iso3: string;
  admin1: string;
  cap: 0 | 1 | 2;
  lat: number;
  lng: number;
  pop: number;
  elevM: number | null;
  tz: string;
  hexId: number | null;
  terrain: CivTerrainId;
  gdpBn: number | null;
  gdpPc: number | null;
  priceLevel: number | null;
  cpi: number | null;
  lifeExp: number | null;
  powerMw: number | null;
  cleanPct: number | null;
  topFuel: string | null;
  sciWorks: number | null;
  sciCited: number | null;
  topInst: string | null;
  airports: number;
  iata: string | null;
  ports: number;
  portName: string | null;
  wonders: number;
  wonderName: string | null;
  gold: number | null;
  science: number | null;
  production: number | null;
  culture: number;
  food: number;
  districts: CivDistrictId[];
  primaryDistrict: CivDistrictId;
  nearby: CivNearbyInfra;
};

export type CivWonder = {
  id: string;
  name: string;
  names: Partial<Record<"en" | "zh" | "fr" | "es" | "ar", string>>;
  category: string;
  year: number | null;
  lat: number;
  lng: number;
  iso2: string;
};

export type CivAdvisorRole = "economic" | "science" | "energy" | "logistics";

export type CivAdvisorInsight = {
  role: CivAdvisorRole;
  status: "strong" | "balanced" | "warning" | "missing";
  headlineKey: string;
  metricValue: string;
  benchmarkLabel: string;
  detailParams: Record<string, string | number>;
};
