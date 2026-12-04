import type { CivCity, CivDistrictId, CivTerrainId } from "./types";

export type LocalHexCell = {
  q: number;
  r: number;
  distKm: number;
  terrain: CivTerrainId | "ocean";
  district: CivDistrictId | null;
  featureType: "city_core" | "plant" | "university" | "wonder" | "airport" | "port" | "neighbor_city" | null;
  label: string | null;
  sublabel: string | null;
  elevM: number;
};

export type LocalCityDiorama = {
  city: CivCity;
  cols: number;
  rows: number;
  hexKm: number;
  cells: LocalHexCell[];
};

const HEX_KM = 25;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function deterministicHash(seed: string, q: number, r: number): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= (q + 31) * 73856093;
  h ^= (r + 17) * 19349663;
  return ((h >>> 0) % 10000) / 10000;
}

function offsetToAxial(col: number, row: number): { q: number; r: number } {
  const q = col;
  const r = row - ((col - (col & 1)) >> 1);
  return { q, r };
}

function axialDistance(q1: number, r1: number, q2: number, r2: number): number {
  const dq = q1 - q2;
  const dr = r1 - r2;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
}

/**
 * Projects a relative (lat, lng) onto the 9x7 local 25km hex grid centered on (city.lat, city.lng).
 */
function latLngToLocalCell(
  cityLat: number,
  cityLng: number,
  targetLat: number,
  targetLng: number,
  cols: number,
  rows: number,
): { col: number; row: number } {
  const cosLat = Math.max(0.25, Math.cos((cityLat * Math.PI) / 180));
  const dyKm = (targetLat - cityLat) * 111.32;
  const dxKm = (targetLng - cityLng) * 111.32 * cosLat;
  const centerCol = Math.floor(cols / 2);
  const centerRow = Math.floor(rows / 2);
  const col = Math.max(0, Math.min(cols - 1, Math.round(centerCol + dxKm / (HEX_KM * 1.5))));
  const row = Math.max(0, Math.min(rows - 1, Math.round(centerRow - dyKm / (HEX_KM * 1.732))));
  return { col, row };
}

export function buildLocalCityDiorama(
  city: CivCity,
  allCities: CivCity[],
): LocalCityDiorama {
  const cols = 9;
  const rows = 7;
  const centerCol = Math.floor(cols / 2);
  const centerRow = Math.floor(rows / 2);
  const centerAxial = offsetToAxial(centerCol, centerRow);

  const cells: LocalHexCell[] = [];
  const baseElev = city.elevM ?? 35;
  const isCoast = city.terrain === "coast" || city.ports > 0;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const { q, r } = offsetToAxial(col, row);
      const hexDist = axialDistance(q, r, centerAxial.q, centerAxial.r);
      const n = deterministicHash(city.id, col, row);

      let terrain: CivTerrainId | "ocean" = city.terrain;
      if (isCoast && row >= rows - 2 && (col <= 2 || col >= cols - 3 || row === rows - 1) && hexDist >= 2) {
        terrain = "ocean";
      } else if (hexDist >= 3 && n > 0.72) {
        terrain = baseElev > 400 ? "mountain" : "hills";
      } else if (hexDist >= 2 && n < 0.28 && city.terrain !== "desert") {
        terrain = "forest";
      } else if (hexDist >= 2 && city.terrain === "coast") {
        terrain = n > 0.5 ? "plains" : "grassland";
      }

      cells.push({
        q: col,
        r: row,
        distKm: hexDist * HEX_KM,
        terrain,
        district: null,
        featureType: null,
        label: null,
        sublabel: null,
        elevM: Math.max(0, Math.round(baseElev + (n - 0.4) * (hexDist * 45))),
      });
    }
  }

  const cellAt = (col: number, row: number) => cells[row * cols + col];
  const center = cellAt(centerCol, centerRow);
  center.terrain = city.terrain;
  center.featureType = "city_core";
  center.district = city.primaryDistrict;
  center.label = city.name;
  center.sublabel = `${(city.pop / 1000).toFixed(0)}k`;

  const occupied = new Set<string>([`${centerCol},${centerRow}`]);

  function claimSlot(prefCol: number, prefRow: number, allowOcean = false): LocalHexCell | null {
    const candidates: { col: number; row: number; d: number }[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        if (occupied.has(`${col},${row}`)) continue;
        const c = cellAt(col, row);
        if (!allowOcean && c.terrain === "ocean") continue;
        const d = Math.hypot(col - prefCol, row - prefRow);
        candidates.push({ col, row, d });
      }
    }
    candidates.sort((a, b) => a.d - b.d);
    if (!candidates.length) return null;
    const hit = candidates[0];
    occupied.add(`${hit.col},${hit.row}`);
    return cellAt(hit.col, hit.row);
  }

  // Place Districts around city core
  const ringOffsets = [
    [1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, 1],
  ];
  let offsetIdx = 0;
  for (const dist of city.districts) {
    if (dist === city.primaryDistrict && offsetIdx === 0) {
      offsetIdx++;
      continue;
    }
    const [dx, dy] = ringOffsets[offsetIdx % ringOffsets.length];
    offsetIdx++;
    const slot = claimSlot(centerCol + dx, centerRow + dy, dist === "harbor");
    if (slot) {
      slot.district = dist;
    }
  }

  // Place Real Nearby OpenAlex Universities
  for (const inst of city.nearby?.insts || []) {
    const pos = latLngToLocalCell(city.lat, city.lng, inst.lat, inst.lng, cols, rows);
    const slot = claimSlot(pos.col, pos.row);
    if (slot) {
      slot.featureType = "university";
      slot.district = slot.district || "campus";
      slot.label = inst.n;
      slot.sublabel = `${(inst.w / 1000).toFixed(0)}k works`;
    }
  }

  // Place Real Nearby WRI Power Plants
  for (const pl of (city.nearby?.plants || []).slice(0, 3)) {
    const pos = latLngToLocalCell(city.lat, city.lng, pl.lat, pl.lng, cols, rows);
    const slot = claimSlot(pos.col, pos.row);
    if (slot) {
      slot.featureType = "plant";
      slot.district = slot.district || (["Solar", "Wind", "Hydro", "Nuclear"].includes(pl.f) ? "green_grid" : "industrial");
      slot.label = pl.n;
      slot.sublabel = `${pl.f} · ${pl.mw} MW`;
    }
  }

  // Place Real Nearby UNESCO Wonders
  for (const w of (city.nearby?.wonders || []).slice(0, 2)) {
    const pos = latLngToLocalCell(city.lat, city.lng, w.lat, w.lng, cols, rows);
    const slot = claimSlot(pos.col, pos.row);
    if (slot) {
      slot.featureType = "wonder";
      slot.district = slot.district || "theater";
      slot.label = w.n;
      slot.sublabel = w.cat;
    }
  }

  // Place Airport / Port tags
  if (city.nearby?.airports?.[0]) {
    const slot = claimSlot(centerCol + 2, centerRow - 1);
    if (slot) {
      slot.featureType = "airport";
      slot.district = slot.district || "aerodrome";
      slot.label = city.nearby.airports[0];
      slot.sublabel = "IATA";
    }
  }
  if (city.nearby?.ports?.[0]) {
    const slot = claimSlot(centerCol - 1, rows - 1, true);
    if (slot) {
      slot.featureType = "port";
      slot.district = "harbor";
      slot.label = city.nearby.ports[0];
      slot.sublabel = "Port";
    }
  }

  // Place up to 3 real Neighboring Cities within 180km
  const neighbors = allCities
    .filter((other) => other.id !== city.id && Math.abs(other.lat - city.lat) < 2 && Math.abs(other.lng - city.lng) < 2)
    .map((other) => ({ other, d: haversineKm(city.lat, city.lng, other.lat, other.lng) }))
    .filter((x) => x.d <= 180)
    .sort((a, b) => b.other.pop - a.other.pop)
    .slice(0, 3);

  for (const { other, d } of neighbors) {
    const pos = latLngToLocalCell(city.lat, city.lng, other.lat, other.lng, cols, rows);
    const slot = claimSlot(pos.col, pos.row);
    if (slot) {
      slot.featureType = "neighbor_city";
      slot.label = other.name;
      slot.sublabel = `${Math.round(d)} km`;
    }
  }

  return { city, cols, rows, hexKm: HEX_KM, cells };
}
