export type LiveLayerKey = "quakes" | "weather" | "iss" | "cinema";

export type LiveLayerToggles = Record<LiveLayerKey, boolean>;

export const DEFAULT_LIVE_LAYERS: LiveLayerToggles = {
  quakes: true,
  weather: false,
  iss: true,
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
};

export type WeatherCapitalPoint = {
  iso3: string;
  capital: string;
  lat: number;
  lng: number;
  tempC: number;
};

export type GlobeLivePoint = {
  id: string;
  lat: number;
  lng: number;
  kind: "quake" | "iss" | "weather";
  magnitude?: number;
  tempC?: number;
  color: string;
  radius: number;
};

export type GlobeLiveRing = {
  id: string;
  lat: number;
  lng: number;
  color: string;
  maxRadius: number;
  /** 0–1 ring stroke opacity (quake decay). */
  opacity?: number;
};