/**
 * Coarse IANA timezone → ISO3 guess for local/dev when CF geo is absent.
 * Opt-in suggestion only — never auto-write presence from this alone.
 */
const TZ_TO_ISO3: Record<string, string> = {
  "Asia/Shanghai": "CHN",
  "Asia/Chongqing": "CHN",
  "Asia/Harbin": "CHN",
  "Asia/Urumqi": "CHN",
  "Asia/Hong_Kong": "HKG",
  "Asia/Macau": "MAC",
  "Asia/Taipei": "TWN",
  "Asia/Tokyo": "JPN",
  "Asia/Seoul": "KOR",
  "Asia/Singapore": "SGP",
  "Asia/Kuala_Lumpur": "MYS",
  "Asia/Jakarta": "IDN",
  "Asia/Bangkok": "THA",
  "Asia/Ho_Chi_Minh": "VNM",
  "Asia/Manila": "PHL",
  "Asia/Kolkata": "IND",
  "Asia/Dhaka": "BGD",
  "Asia/Karachi": "PAK",
  "Asia/Dubai": "ARE",
  "Asia/Riyadh": "SAU",
  "Asia/Tehran": "IRN",
  "Asia/Jerusalem": "ISR",
  "Asia/Baku": "AZE",
  "Asia/Almaty": "KAZ",
  "Asia/Tashkent": "UZB",
  "Europe/London": "GBR",
  "Europe/Dublin": "IRL",
  "Europe/Paris": "FRA",
  "Europe/Berlin": "DEU",
  "Europe/Rome": "ITA",
  "Europe/Madrid": "ESP",
  "Europe/Amsterdam": "NLD",
  "Europe/Brussels": "BEL",
  "Europe/Zurich": "CHE",
  "Europe/Vienna": "AUT",
  "Europe/Stockholm": "SWE",
  "Europe/Oslo": "NOR",
  "Europe/Copenhagen": "DNK",
  "Europe/Helsinki": "FIN",
  "Europe/Warsaw": "POL",
  "Europe/Prague": "CZE",
  "Europe/Budapest": "HUN",
  "Europe/Bucharest": "ROU",
  "Europe/Athens": "GRC",
  "Europe/Istanbul": "TUR",
  "Europe/Moscow": "RUS",
  "Europe/Kyiv": "UKR",
  "Europe/Lisbon": "PRT",
  "America/New_York": "USA",
  "America/Chicago": "USA",
  "America/Denver": "USA",
  "America/Los_Angeles": "USA",
  "America/Phoenix": "USA",
  "America/Anchorage": "USA",
  "America/Toronto": "CAN",
  "America/Vancouver": "CAN",
  "America/Mexico_City": "MEX",
  "America/Sao_Paulo": "BRA",
  "America/Argentina/Buenos_Aires": "ARG",
  "America/Santiago": "CHL",
  "America/Bogota": "COL",
  "America/Lima": "PER",
  "Africa/Cairo": "EGY",
  "Africa/Johannesburg": "ZAF",
  "Africa/Lagos": "NGA",
  "Africa/Nairobi": "KEN",
  "Australia/Sydney": "AUS",
  "Australia/Melbourne": "AUS",
  "Australia/Perth": "AUS",
  "Pacific/Auckland": "NZL",
};

export function iso3FromTimezone(
  timeZone: string | null | undefined,
): string | null {
  if (!timeZone) return null;
  if (TZ_TO_ISO3[timeZone]) return TZ_TO_ISO3[timeZone];
  // Prefix fallbacks for regional zones not listed exhaustively
  if (timeZone.startsWith("America/Argentina/")) return "ARG";
  if (timeZone.startsWith("America/")) {
    if (timeZone.includes("Mexico")) return "MEX";
    if (timeZone.includes("Canada") || timeZone.includes("Toronto"))
      return "CAN";
  }
  return null;
}

export function browserTimezone(): string | null {
  if (typeof Intl === "undefined") return null;
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
}
