export type CityCamSource = {
  id: string;
  city: string;
  countryIso3: string;
  /** Public live page (attribution). */
  attribution: string;
  /** YouTube nocookie embed when available. */
  youtubeEmbedId?: string;
  posterUrl?: string;
  externalUrl: string;
};

/**
 * Curated public skyline / city cams — YouTube Live or municipal pages only.
 * Sources documented in EarthCameraBay UI.
 */
export const CITY_CAMS: CityCamSource[] = [
  {
    id: "nyc",
    city: "New York",
    countryIso3: "USA",
    attribution: "EarthCam / public YouTube live",
    youtubeEmbedId: "1-iS3LAmx1k",
    externalUrl: "https://www.youtube.com/watch?v=1-iS3LAmx1k",
  },
  {
    id: "tokyo",
    city: "Tokyo",
    countryIso3: "JPN",
    attribution: "Tokyo Tower live (YouTube)",
    youtubeEmbedId: "DjdUEyjxPkk",
    externalUrl: "https://www.youtube.com/watch?v=DjdUEyjxPkk",
  },
  {
    id: "london",
    city: "London",
    countryIso3: "GBR",
    attribution: "Abbey Road / EarthCam style public stream",
    youtubeEmbedId: "8CRdwM-Ig8s",
    externalUrl: "https://www.youtube.com/watch?v=8CRdwM-Ig8s",
  },
  {
    id: "paris",
    city: "Paris",
    countryIso3: "FRA",
    attribution: "Eiffel Tower area public cam",
    youtubeEmbedId: "OzMR51T_lQU",
    externalUrl: "https://www.youtube.com/watch?v=OzMR51T_lQU",
  },
  {
    id: "berlin",
    city: "Berlin",
    countryIso3: "DEU",
    attribution: "Brandenburg Gate public live",
    youtubeEmbedId: "pJ0nx5Km6rQ",
    externalUrl: "https://www.youtube.com/watch?v=pJ0nx5Km6rQ",
  },
  {
    id: "sydney",
    city: "Sydney",
    countryIso3: "AUS",
    attribution: "Sydney Harbour public live",
    youtubeEmbedId: "3LXQWU67Y_w",
    externalUrl: "https://www.youtube.com/watch?v=3LXQWU67Y_w",
  },
  {
    id: "dubai",
    city: "Dubai",
    countryIso3: "ARE",
    attribution: "Dubai Marina public skyline",
    youtubeEmbedId: "7dEkL14_a_Q",
    externalUrl: "https://www.youtube.com/watch?v=7dEkL14_a_Q",
  },
  {
    id: "singapore",
    city: "Singapore",
    countryIso3: "SGP",
    attribution: "Marina Bay public cam",
    youtubeEmbedId: "zuZ2zaLwKGE",
    externalUrl: "https://www.youtube.com/watch?v=zuZ2zaLwKGE",
  },
  {
    id: "default",
    city: "Global",
    countryIso3: "UNK",
    attribution: "NASA ISS Live (public)",
    youtubeEmbedId: "86YLFOog4GM",
    externalUrl: "https://www.youtube.com/watch?v=86YLFOog4GM",
  },
];

export function camForCountry(isoA3: string | null): CityCamSource {
  if (!isoA3) return CITY_CAMS.find((c) => c.id === "default")!;
  const match = CITY_CAMS.find(
    (c) => c.countryIso3 === isoA3.toUpperCase() && c.id !== "default",
  );
  return match ?? CITY_CAMS.find((c) => c.id === "default")!;
}