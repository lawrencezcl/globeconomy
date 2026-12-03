export type LiveLayerKey =
  | "quakes"
  | "weather"
  | "iss"
  | "commodities"
  | "feargreed"
  | "capitals"
  | "tradearcs"
  | "imfgrowth"
  | "imfca"
  | "imfcpi"
  | "air"
  | "eonet"
  | "maritime"
  | "aurora"
  | "daynight"
  | "bloom"
  | "cinema";

export type LiveLayerToggles = Record<LiveLayerKey, boolean>;

export const DEFAULT_LIVE_LAYERS: LiveLayerToggles = {
  quakes: true,
  weather: false,
  iss: true,
  commodities: false,
  feargreed: false,
  capitals: false,
  tradearcs: false,
  imfgrowth: false,
  imfca: false,
  imfcpi: false,
  air: false,
  eonet: true,
  maritime: true,
  aurora: false,
  daynight: true,
  bloom: true,
  cinema: false,
};

export type QuakePoint = {
  id: string;
  lat: number;
  lng: number;
  magnitude: number;
  place: string;
  time: number;
};

export type IssPosition = {
  lat: number;
  lng: number;
  timestamp: number;
  peopleCount?: number | null;
};

export type WeatherCapitalPoint = {
  iso3: string;
  capital: string;
  lat: number;
  lng: number;
  tempC: number;
};

export type CommodityPoint = {
  id: string;
  label: string;
  lat: number;
  lng: number;
  latest: number | null;
  changePct7d: number | null;
};

export type FearGreedPoint = {
  value: number;
  classification: string;
};

export type ImfCapitalGlobePoint = {
  iso3: string;
  capital: string;
  lat: number;
  lng: number;
  year: number;
  value: number;
  isForecast: boolean;
};

export type AirQualityGlobePoint = {
  id: string;
  city: string;
  lat: number;
  lng: number;
  pm25: number;
};

export type EonetGlobePoint = {
  id: string;
  title: string;
  category: string;
  categoryLabel: string;
  lat: number;
  lng: number;
  date: string;
  link: string;
};

export type MaritimeGlobePoint = {
  id: string;
  name: string;
  nameZh: string;
  lat: number;
  lng: number;
  tradeShareLabel: string;
  corridorHubIso: [string, string];
  waveHeightM: number | null;
  wavePeriodS: number | null;
  severity: "calm" | "moderate" | "rough";
};

export type GlobeLivePoint = {
  id: string;
  lat: number;
  lng: number;
  kind:
    | "quake"
    | "weather"
    | "iss"
    | "commodity"
    | "feargreed"
    | "capital"
    | "imfgrowth"
    | "imfca"
    | "imfcpi"
    | "air"
    | "eonet"
    | "maritime"
    | "aurora";
  color: string;
  radius: number;
  label?: string;
  magnitude?: number;
  tempC?: number;
  changePct?: number | null;
  pm25?: number;
};

export type GlobeLiveRing = {
  id: string;
  lat: number;
  lng: number;
  color: string;
  maxRadius: number;
  opacity?: number;
};
