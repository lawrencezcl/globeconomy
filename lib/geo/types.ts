export type GeoSource = "cloudflare" | "timezone" | "manual" | "none";

export type VisitorGeo = {
  iso2: string | null;
  iso3: string | null;
  city: string | null;
  region: string | null;
  latitude: number | null;
  longitude: number | null;
  timezone: string | null;
  source: GeoSource;
  /** Honest accuracy note for UI. */
  accuracy: "country" | "city-estimate" | "unknown";
};

export type PresenceCounts = Record<string, number>;

export type PresenceSnapshot = {
  day: string;
  dayCounts: PresenceCounts;
  /** Approximate online (short TTL) by ISO3. */
  online: PresenceCounts;
  recent: PresenceEvent[];
  totalLitToday: number;
};

export type PresenceEvent = {
  type: "light";
  iso3: string;
  ts: number;
  headline: string;
};

export type PresenceLightResult = {
  ok: boolean;
  alreadyLit: boolean;
  iso3: string;
  snapshot: PresenceSnapshot;
};
