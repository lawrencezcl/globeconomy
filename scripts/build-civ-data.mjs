import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ETL_DIR = "/tmp/civ-etl";
const OUT_DIR = path.resolve(process.cwd(), "public/data");

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function haversineKm(lat1, lng1, lat2, lng2) {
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

function pointInRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    if ((yi > lat) !== (yj > lat)) {
      const xHit = ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
      if (lng < xHit) inside = !inside;
    }
  }
  return inside;
}

function pointInPolygon(lng, lat, rings) {
  if (!rings.length || !pointInRing(lng, lat, rings[0])) return false;
  for (let i = 1; i < rings.length; i++) {
    if (pointInRing(lng, lat, rings[i])) return false;
  }
  return true;
}

function bboxOfCoords(coords) {
  let minX = 180, maxX = -180, minY = 90, maxY = -90;
  for (const ring of coords) {
    for (const pt of ring) {
      if (pt[0] < minX) minX = pt[0];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[1] > maxY) maxY = pt[1];
    }
  }
  return [minX, minY, maxX, maxY];
}

function buildFeatureIndex(geojson) {
  const list = [];
  for (const f of geojson.features || []) {
    const g = f.geometry;
    if (!g) continue;
    const polys =
      g.type === "Polygon"
        ? [g.coordinates]
        : g.type === "MultiPolygon"
          ? g.coordinates
          : [];
    const bboxes = polys.map(bboxOfCoords);
    let minX = 180, maxX = -180, minY = 90, maxY = -90;
    for (const b of bboxes) {
      if (b[0] < minX) minX = b[0];
      if (b[1] < minY) minY = b[1];
      if (b[2] > maxX) maxX = b[2];
      if (b[3] > maxY) maxY = b[3];
    }
    list.push({ props: f.properties || {}, polys, bboxes, bbox: [minX, minY, maxX, maxY] });
  }
  return list;
}

function findContainingFeature(lng, lat, indexed) {
  for (const item of indexed) {
    const [minX, minY, maxX, maxY] = item.bbox;
    if (lng < minX || lng > maxX || lat < minY || lat > maxY) continue;
    for (let i = 0; i < item.polys.length; i++) {
      const b = item.bboxes[i];
      if (lng < b[0] || lng > b[2] || lat < b[1] || lat > b[3]) continue;
      if (pointInPolygon(lng, lat, item.polys[i])) return item.props;
    }
  }
  return null;
}

// Generate Goldberg geodesic dual grid (subdivided icosahedron, n = 28 -> 7,842 global cells)
function generateGeodesicGrid(n = 28) {
  const t = (1 + Math.sqrt(5)) / 2;
  const rawVerts = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map(([x, y, z]) => {
    const len = Math.hypot(x, y, z);
    return [x / len, y / len, z / len];
  });

  const faces = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];

  const vertMap = new Map();
  const verts = [];
  const adj = [];

  function getVertex(v) {
    const len = Math.hypot(v[0], v[1], v[2]);
    const nx = v[0] / len;
    const ny = v[1] / len;
    const nz = v[2] / len;
    const key = `${Math.round(nx * 20000)},${Math.round(ny * 20000)},${Math.round(nz * 20000)}`;
    let idx = vertMap.get(key);
    if (idx === undefined) {
      idx = verts.length;
      vertMap.set(key, idx);
      verts.push([nx, ny, nz]);
      adj.push(new Set());
    }
    return idx;
  }

  for (const [ia, ib, ic] of faces) {
    const A = rawVerts[ia];
    const B = rawVerts[ib];
    const C = rawVerts[ic];
    const grid = [];
    for (let i = 0; i <= n; i++) {
      const row = [];
      for (let j = 0; j <= n - i; j++) {
        const k = n - i - j;
        const p = [
          (i * A[0] + j * B[0] + k * C[0]) / n,
          (i * A[1] + j * B[1] + k * C[1]) / n,
          (i * A[2] + j * B[2] + k * C[2]) / n,
        ];
        row.push(getVertex(p));
      }
      grid.push(row);
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n - i; j++) {
        const v0 = grid[i][j];
        const v1 = grid[i + 1][j];
        const v2 = grid[i][j + 1];
        adj[v0].add(v1); adj[v1].add(v0);
        adj[v1].add(v2); adj[v2].add(v1);
        adj[v2].add(v0); adj[v0].add(v2);
        if (j + 1 < n - i) {
          const v3 = grid[i + 1][j + 1];
          adj[v1].add(v3); adj[v3].add(v1);
          adj[v3].add(v2); adj[v2].add(v3);
        }
      }
    }
  }

  // Convert to lat/lng matching three-globe convention:
  // x = sin(phi)*cos(theta), y = cos(phi), z = sin(phi)*sin(theta)
  // Wait: three-globe has:
  // phi = (90 - lat) * pi/180 -> y = cos(phi) = sin(lat)
  // theta = (90 - lng) * pi/180 -> x = sin(phi)*cos(theta), z = sin(phi)*sin(theta)
  // Wait: let's match standard unit sphere directly: lat = asin(y), lng = 90 - atan2(z, x)
  return verts.map((v, id) => {
    const [x, y, z] = v;
    const lat = (Math.asin(Math.max(-1, Math.min(1, y))) * 180) / Math.PI;
    let lng = 90 - (Math.atan2(z, x) * 180) / Math.PI;
    if (lng > 180) lng -= 360;
    if (lng < -180) lng += 360;
    return {
      id,
      nx: x,
      ny: y,
      nz: z,
      lat: Math.round(lat * 1000) / 1000,
      lng: Math.round(lng * 1000) / 1000,
      neighbors: Array.from(adj[id]),
    };
  });
}

function latLngToUnit(lat, lng) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((90 - lng) * Math.PI) / 180;
  const sinPhi = Math.sin(phi);
  return [sinPhi * Math.cos(theta), Math.cos(phi), sinPhi * Math.sin(theta)];
}

function buildSpatialGrid(cells, bucketDeg = 6) {
  const buckets = new Map();
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i];
    const bx = Math.floor((c.lng + 180) / bucketDeg);
    const by = Math.floor((c.lat + 90) / bucketDeg);
    const key = `${bx},${by}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(i);
  }
  return { buckets, bucketDeg };
}

function findNearestCell(lat, lng, cells, spatial, maxDistKm = Infinity) {
  const [ux, uy, uz] = latLngToUnit(lat, lng);
  const bx = Math.floor((lng + 180) / spatial.bucketDeg);
  const by = Math.floor((lat + 90) / spatial.bucketDeg);
  const maxDot = maxDistKm < Infinity ? Math.cos(maxDistKm / 6371) : -2;
  let bestIdx = -1;
  let bestDot = -2;
  const maxBx = Math.ceil(360 / spatial.bucketDeg);
  for (let ring = 0; ring <= 3; ring++) {
    for (let dx = -ring; dx <= ring; dx++) {
      for (let dy = -ring; dy <= ring; dy++) {
        if (ring > 0 && Math.abs(dx) < ring && Math.abs(dy) < ring) continue;
        const wx = ((bx + dx) % maxBx + maxBx) % maxBx;
        const wy = by + dy;
        const arr = spatial.buckets.get(`${wx},${wy}`);
        if (!arr) continue;
        for (const idx of arr) {
          const c = cells[idx];
          const dot = ux * c.nx + uy * c.ny + uz * c.nz;
          if (dot > bestDot) {
            bestDot = dot;
            bestIdx = idx;
          }
        }
      }
    }
    if (bestIdx !== -1 && bestDot >= maxDot) break;
  }
  if (bestIdx === -1 || bestDot < maxDot) return -1;
  return bestIdx;
}

function extractLangNames(altStr, neProps) {
  const names = {};
  if (neProps) {
    if (neProps.NAME_ZH) names.zh = neProps.NAME_ZH;
    if (neProps.NAME_JA) names.ja = neProps.NAME_JA;
    if (neProps.NAME_KO) names.ko = neProps.NAME_KO;
    if (neProps.NAME_ES) names.es = neProps.NAME_ES;
    if (neProps.NAME_FR) names.fr = neProps.NAME_FR;
    if (neProps.NAME_DE) names.de = neProps.NAME_DE;
    if (neProps.NAME_AR) names.ar = neProps.NAME_AR;
  }
  if (altStr) {
    const parts = altStr.split(",");
    for (const raw of parts) {
      const s = raw.trim();
      if (!s || s.length > 36) continue;
      if (!names.ko && /[\uAC00-\uD7AF]/.test(s)) {
        names.ko = s;
      } else if (!names.ja && /[\u3040-\u30FF]/.test(s)) {
        names.ja = s;
      } else if (!names.zh && /^[\u4E00-\u9FFF·・]+$/.test(s)) {
        names.zh = s;
      } else if (!names.ar && /^[\u0621-\u064A\s\u060C-]+$/.test(s)) {
        names.ar = s;
      }
    }
  }
  return names;
}

function classifyTerrain(lat, elevM, isCoastal, hasForestHint) {
  const absLat = Math.abs(lat);
  if (elevM >= 1650) return "mountain";
  if (elevM >= 680) return "hills";
  if (absLat >= 62) return "tundra";
  if (absLat >= 15 && absLat <= 34 && !isCoastal && elevM >= 120) {
    // Subtropical dry belt approximation refined by desert check later
    return hasForestHint ? "plains" : "desert";
  }
  if (isCoastal) return "coast";
  if (absLat <= 14 || (absLat >= 44 && absLat < 62)) return "forest";
  return elevM > 320 ? "plains" : "grassland";
}

function main() {
  console.log("1. Generating geodesic Goldberg grid (n=28)...");
  const allCells = generateGeodesicGrid(28);
  console.log("   Total global cells:", allCells.length);

  console.log("2. Loading Natural Earth country & Admin-1 boundaries...");
  const neCountries = JSON.parse(
    fs.readFileSync(path.join(OUT_DIR, "ne_110m_admin_0_countries.geojson"), "utf8"),
  );
  // Also download/load 50m admin1
  const neAdmin1Raw = JSON.parse(
    fs.readFileSync(path.join(ETL_DIR, "ne_admin1.geojson"), "utf8"),
  );
  const countryIndex = buildFeatureIndex(neCountries);
  const admin1Index = buildFeatureIndex(neAdmin1Raw);

  console.log("3. Loading countryInfo, admin1Codes, deep.json, economy.json...");
  const iso2ToIso3 = {};
  const countryInfoTxt = fs.readFileSync(path.join(ETL_DIR, "countryInfo.txt"), "utf8");
  for (const line of countryInfoTxt.split("\n")) {
    if (!line || line.startsWith("#")) continue;
    const cols = line.split("\t");
    if (cols[0] && cols[1]) iso2ToIso3[cols[0].trim()] = cols[1].trim();
  }

  const admin1Names = {};
  const admin1Txt = fs.readFileSync(path.join(ETL_DIR, "admin1CodesASCII.txt"), "utf8");
  for (const line of admin1Txt.split("\n")) {
    if (!line) continue;
    const cols = line.split("\t");
    if (cols[0] && cols[1]) admin1Names[cols[0].trim()] = cols[1].trim();
  }

  const deep = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "data/deep.json"), "utf8"));
  const ecoSnap = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), "data/economy.json"), "utf8"));
  const ecoByIso3 = {};
  for (const c of Object.values(ecoSnap.countries || ecoSnap || {})) {
    if (c.isoA3) ecoByIso3[c.isoA3] = c;
  }

  function latestCountryMetric(iso3, metricId) {
    const rec = deep?.countries?.[iso3];
    if (rec && rec[metricId] != null && Number.isFinite(Number(rec[metricId]))) {
      return Number(rec[metricId]);
    }
    const snap = ecoByIso3[iso3];
    if (snap && snap[metricId] != null && Number.isFinite(Number(snap[metricId]))) {
      return Number(snap[metricId]);
    }
    return null;
  }

  console.log("4. Indexing Natural Earth populated places for multilingual lookup...");
  const nePlaces = JSON.parse(fs.readFileSync(path.join(ETL_DIR, "ne_places_full.geojson"), "utf8"));
  const neByGeonamesId = new Map();
  for (const f of nePlaces.features || []) {
    const p = f.properties || {};
    if (p.GEONAMESID) neByGeonamesId.set(String(p.GEONAMESID), p);
  }

  console.log("5. Parsing GeoNames cities15000...");
  const citiesTxt = execFileSync(
    "unzip",
    ["-p", path.join(ETL_DIR, "cities15000.zip"), "cities15000.txt"],
    { maxBuffer: 64 * 1024 * 1024 },
  ).toString("utf8");

  const allCities = [];
  for (const line of citiesTxt.split("\n")) {
    if (!line) continue;
    const cols = line.split("\t");
    if (cols.length < 18) continue;
    const geonameid = cols[0];
    const name = cols[1];
    const asciiname = cols[2] || name;
    const altNames = cols[3] || "";
    const lat = parseFloat(cols[4]);
    const lng = parseFloat(cols[5]);
    const featureCode = cols[7];
    const iso2 = cols[8];
    const admin1Code = cols[10];
    const pop = parseInt(cols[14], 10) || 0;
    const elevStr = cols[15] || cols[16];
    const elevM = elevStr !== "" && !Number.isNaN(Number(elevStr)) ? Number(elevStr) : null;
    const tz = cols[17] || "";
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

    const iso3 = iso2ToIso3[iso2] || iso2;
    const admin1 = admin1Names[`${iso2}.${admin1Code}`] || "";
    const neMatch = neByGeonamesId.get(geonameid);
    const names = extractLangNames(altNames, neMatch);

    allCities.push({
      id: `gn-${geonameid}`,
      geonameid,
      name: neMatch?.NAME_EN || neMatch?.NAME || name,
      nativeName: name,
      names,
      iso2,
      iso3,
      admin1,
      featureCode,
      lat: Math.round(lat * 10000) / 10000,
      lng: Math.round(lng * 10000) / 10000,
      pop,
      elevM,
      tz,
    });
  }
  console.log("   Parsed GeoNames cities:", allCities.length);

  // Assign land mask to geodesic cells via Country polygons + Admin-1 + Cities
  const spatialAll = buildSpatialGrid(allCells, 6);
  const cellMeta = allCells.map((c) => {
    const countryProps = findContainingFeature(c.lng, c.lat, countryIndex);
    const admin1Props = countryProps
      ? findContainingFeature(c.lng, c.lat, admin1Index)
      : null;
    const iso3Raw =
      countryProps?.ISO_A3 && countryProps.ISO_A3 !== "-99"
        ? countryProps.ISO_A3
        : countryProps?.ADM0_A3 || null;
    return {
      ...c,
      isLand: Boolean(countryProps),
      iso3: iso3Raw ? String(iso3Raw).toUpperCase() : null,
      admin1: admin1Props?.name || admin1Props?.gn_name || "",
      pop: 0,
      cityCount: 0,
      elevSum: 0,
      elevCount: 0,
      powerMw: null,
      cleanMw: 0,
      totalPowerMw: 0,
      plantCount: 0,
      fuelMw: {},
      sciWorks: null,
      sciCited: 0,
      instCount: 0,
      airports: 0,
      ports: 0,
      wonders: 0,
      wonderList: [],
      topInst: null,
      primaryCityId: null,
      primaryCityPop: -1,
    };
  });

  // Ensure any hex containing a GeoNames city is marked as land (captures Singapore, HK, island states!)
  for (const city of allCities) {
    const idx = findNearestCell(city.lat, city.lng, allCells, spatialAll, 320);
    if (idx === -1) continue;
    const cm = cellMeta[idx];
    if (!cm.isLand) {
      cm.isLand = true;
      cm.iso3 = cm.iso3 || city.iso3;
      cm.admin1 = cm.admin1 || city.admin1;
    }
    cm.pop += city.pop;
    cm.cityCount += 1;
    if (city.elevM != null) {
      cm.elevSum += city.elevM;
      cm.elevCount += 1;
    }
    if (city.pop > cm.primaryCityPop) {
      cm.primaryCityPop = city.pop;
      cm.primaryCityId = city.id;
    }
    city.hexId = cm.id;
  }

  // Filter to land cells and build land-only spatial index
  const landCells = cellMeta.filter((c) => c.isLand && c.iso3 !== "ATA");
  const landIdToIdx = new Map();
  landCells.forEach((c, i) => landIdToIdx.set(c.id, i));
  const spatialLand = buildSpatialGrid(landCells, 6);
  console.log("   Land hex cells (excluding Antarctica):", landCells.length);

  // Mark coastal hexes (any land cell with fewer than all neighbors being land)
  for (const c of landCells) {
    c.isCoastal = c.neighbors.some((nid) => !landIdToIdx.has(nid));
  }

  console.log("6. Joining WRI Global Power Plant Database (~34,936 plants)...");
  const CLEAN_FUELS = new Set(["Solar", "Wind", "Hydro", "Nuclear", "Geothermal", "Wave and Tidal", "Biomass"]);
  const ppRaw = fs.readFileSync(path.join(ETL_DIR, "power_plants.csv"), "utf8").split("\n");
  const ppHeader = parseCsvLine(ppRaw[0]);
  const ppIdx = {
    country: ppHeader.indexOf("country"),
    name: ppHeader.indexOf("name"),
    mw: ppHeader.indexOf("capacity_mw"),
    lat: ppHeader.indexOf("latitude"),
    lng: ppHeader.indexOf("longitude"),
    fuel: ppHeader.indexOf("primary_fuel"),
  };
  const plants = [];
  const countriesWithPower = new Set();
  for (let i = 1; i < ppRaw.length; i++) {
    const line = ppRaw[i];
    if (!line) continue;
    const cols = parseCsvLine(line);
    const lat = parseFloat(cols[ppIdx.lat]);
    const lng = parseFloat(cols[ppIdx.lng]);
    const mw = parseFloat(cols[ppIdx.mw]);
    const fuel = (cols[ppIdx.fuel] || "Other").trim();
    const iso3 = (cols[ppIdx.country] || "").trim();
    const name = (cols[ppIdx.name] || "").trim();
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(mw) || mw <= 0) continue;
    countriesWithPower.add(iso3);
    plants.push({ name, iso3, mw, lat, lng, fuel, clean: CLEAN_FUELS.has(fuel) });
    const hIdx = findNearestCell(lat, lng, landCells, spatialLand, 250);
    if (hIdx !== -1) {
      const hc = landCells[hIdx];
      hc.totalPowerMw += mw;
      hc.plantCount += 1;
      if (CLEAN_FUELS.has(fuel)) hc.cleanMw += mw;
      hc.fuelMw[fuel] = (hc.fuelMw[fuel] || 0) + mw;
    }
  }
  console.log("   Parsed power plants:", plants.length);

  console.log("7. Joining OpenAlex Top 1,600 Research Institutions...");
  const oaList = JSON.parse(fs.readFileSync(path.join(ETL_DIR, "openalex_cited.json"), "utf8"));
  const institutions = [];
  for (const inst of oaList) {
    const lat = inst.geo?.latitude;
    const lng = inst.geo?.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const item = {
      name: inst.display_name,
      works: inst.works_count || 0,
      cited: inst.cited_by_count || 0,
      lat,
      lng,
      iso2: inst.country_code || "",
      city: inst.geo?.city || "",
    };
    institutions.push(item);
    const hIdx = findNearestCell(lat, lng, landCells, spatialLand, 200);
    if (hIdx !== -1) {
      const hc = landCells[hIdx];
      hc.sciWorks = (hc.sciWorks || 0) + item.works;
      hc.sciCited += item.cited;
      hc.instCount += 1;
      if (!hc.topInst || item.cited > hc.topInst.cited) {
        hc.topInst = { name: item.name, cited: item.cited, works: item.works };
      }
    }
  }
  console.log("   Joined institutions:", institutions.length);

  console.log("8. Joining OurAirports & Natural Earth Ports...");
  const apRaw = fs.readFileSync(path.join(ETL_DIR, "airports.csv"), "utf8").split("\n");
  const apHead = parseCsvLine(apRaw[0]);
  const apIdx = {
    type: apHead.indexOf("type"),
    name: apHead.indexOf("name"),
    lat: apHead.indexOf("latitude_deg"),
    lng: apHead.indexOf("longitude_deg"),
    iata: apHead.indexOf("iata_code"),
    elev: apHead.indexOf("elevation_ft"),
  };
  const airports = [];
  for (let i = 1; i < apRaw.length; i++) {
    const line = apRaw[i];
    if (!line) continue;
    const cols = parseCsvLine(line);
    const type = cols[apIdx.type];
    if (type !== "large_airport" && type !== "medium_airport") continue;
    const iata = (cols[apIdx.iata] || "").trim();
    if (!iata && type !== "large_airport") continue;
    const lat = parseFloat(cols[apIdx.lat]);
    const lng = parseFloat(cols[apIdx.lng]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const ap = {
      name: cols[apIdx.name],
      iata: iata || cols[apIdx.name].slice(0, 3).toUpperCase(),
      large: type === "large_airport",
      lat,
      lng,
    };
    airports.push(ap);
    const hIdx = findNearestCell(lat, lng, landCells, spatialLand, 200);
    if (hIdx !== -1) landCells[hIdx].airports += ap.large ? 2 : 1;
  }

  const portsGeo = JSON.parse(fs.readFileSync(path.join(ETL_DIR, "ne_ports.geojson"), "utf8"));
  const ports = [];
  for (const f of portsGeo.features || []) {
    const coords = f.geometry?.coordinates;
    if (!coords) continue;
    const p = {
      name: f.properties?.name || "Port",
      rank: f.properties?.scalerank ?? 8,
      lat: coords[1],
      lng: coords[0],
    };
    ports.push(p);
    const hIdx = findNearestCell(p.lat, p.lng, landCells, spatialLand, 200);
    if (hIdx !== -1) landCells[hIdx].ports += 1;
  }
  console.log("   Airports:", airports.length, "Ports:", ports.length);

  console.log("9. Joining UNESCO World Heritage Wonders...");
  const whcRaw = JSON.parse(fs.readFileSync(path.join(ETL_DIR, "unesco_whc.json"), "utf8"));
  const wonders = [];
  for (const w of whcRaw) {
    const pt = w.geo_point_2d;
    if (!pt || !Number.isFinite(pt.lat) || !Number.isFinite(pt.lon)) continue;
    const wonder = {
      id: `whc-${w.id_no}`,
      name: w.name_en,
      names: {
        en: w.name_en,
        zh: w.name_zh || w.name_en,
        fr: w.name_fr || w.name_en,
        es: w.name_es || w.name_en,
        ar: w.name_ar || w.name_en,
      },
      category: w.category || "Cultural",
      year: w.date_inscribed ? Number(String(w.date_inscribed).slice(0, 4)) : null,
      lat: Math.round(pt.lat * 1000) / 1000,
      lng: Math.round(pt.lon * 1000) / 1000,
      iso2: String(w.iso_codes || "").split(",")[0].trim().toUpperCase(),
    };
    wonders.push(wonder);
    const hIdx = findNearestCell(wonder.lat, wonder.lng, landCells, spatialLand, 200);
    if (hIdx !== -1) {
      landCells[hIdx].wonders += 1;
      if (landCells[hIdx].wonderList.length < 3) {
        landCells[hIdx].wonderList.push(wonder.name);
      }
    }
  }
  console.log("   UNESCO Wonders:", wonders.length);

  console.log("10. Selecting top ~3,200 representative global cities & computing 25km city telemetry...");
  // Bucket cities by country to guarantee balanced global city coverage
  const citiesByIso = new Map();
  for (const c of allCities) {
    if (!citiesByIso.has(c.iso3)) citiesByIso.set(c.iso3, []);
    citiesByIso.get(c.iso3).push(c);
  }
  const selectedIds = new Set();
  const selectedCities = [];
  const sortedCountries = Array.from(citiesByIso.entries()).sort((a, b) => {
    const maxA = Math.max(...a[1].map((c) => c.pop));
    const maxB = Math.max(...b[1].map((c) => c.pop));
    return maxB - maxA;
  });
  for (const [, list] of sortedCountries) {
    list.sort((a, b) => b.pop - a.pop);
    let picked = 0;
    for (const c of list) {
      const isCap = c.featureCode === "PPLC" || c.featureCode === "PPLA";
      if (isCap || c.pop >= 220000 || picked < 3) {
        if (!selectedIds.has(c.id)) {
          selectedIds.add(c.id);
          selectedCities.push(c);
          picked++;
        }
      }
      if (picked >= 35) break;
    }
  }
  // Ensure top OpenAlex university cities are always included
  for (const inst of institutions.slice(0, 250)) {
    let best = null, bestD = 45;
    for (const c of allCities) {
      if (Math.abs(c.lat - inst.lat) > 0.6 || Math.abs(c.lng - inst.lng) > 0.6) continue;
      const d = haversineKm(c.lat, c.lng, inst.lat, inst.lng);
      if (d < bestD) { bestD = d; best = c; }
    }
    if (best && !selectedIds.has(best.id)) {
      selectedIds.add(best.id);
      selectedCities.push(best);
    }
  }
  selectedCities.sort((a, b) => b.pop - a.pop);
  console.log("   Selected global cities:", selectedCities.length);

  // Spatial bucket helpers for fast 110km radius aggregation per city
  function bucketPoints(items, deg = 2) {
    const map = new Map();
    for (const it of items) {
      const k = `${Math.floor((it.lng + 180) / deg)},${Math.floor((it.lat + 90) / deg)}`;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(it);
    }
    return { map, deg };
  }
  function queryRadius(lat, lng, bucket, radiusKm) {
    const out = [];
    const bx = Math.floor((lng + 180) / bucket.deg);
    const by = Math.floor((lat + 90) / bucket.deg);
    const span = Math.ceil(radiusKm / 111 / bucket.deg) + 1;
    const maxBx = Math.ceil(360 / bucket.deg);
    for (let dx = -span; dx <= span; dx++) {
      for (let dy = -span; dy <= span; dy++) {
        const wx = ((bx + dx) % maxBx + maxBx) % maxBx;
        const arr = bucket.map.get(`${wx},${by + dy}`);
        if (!arr) continue;
        for (const it of arr) {
          const d = haversineKm(lat, lng, it.lat, it.lng);
          if (d <= radiusKm) out.push({ item: it, distKm: d });
        }
      }
    }
    return out.sort((a, b) => a.distKm - b.distKm);
  }

  const ppBucket = bucketPoints(plants, 2);
  const instBucket = bucketPoints(institutions, 2);
  const apBucket = bucketPoints(airports, 2);
  const portBucket = bucketPoints(ports, 2);
  const whcBucket = bucketPoints(wonders, 2);

  const cityRecords = selectedCities.map((c) => {
    const nearPlants = queryRadius(c.lat, c.lng, ppBucket, 95);
    const nearInst = queryRadius(c.lat, c.lng, instBucket, 65);
    const nearAps = queryRadius(c.lat, c.lng, apBucket, 75);
    const nearPorts = queryRadius(c.lat, c.lng, portBucket, 75);
    const nearWhc = queryRadius(c.lat, c.lng, whcBucket, 85);

    let powerMw = 0;
    let cleanMw = 0;
    const fuelMw = {};
    for (const { item } of nearPlants) {
      powerMw += item.mw;
      if (item.clean) cleanMw += item.mw;
      fuelMw[item.fuel] = (fuelMw[item.fuel] || 0) + item.mw;
    }
    const hasPowerCoverage = nearPlants.length > 0 || countriesWithPower.has(c.iso3);
    const topFuel = Object.entries(fuelMw).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    const cleanPct = powerMw > 0 ? Math.round((cleanMw / powerMw) * 1000) / 10 : null;

    let sciWorks = 0;
    let sciCited = 0;
    for (const { item } of nearInst) {
      sciWorks += item.works;
      sciCited += item.cited;
    }
    const topInst = nearInst.sort((a, b) => b.item.cited - a.item.cited)[0]?.item || null;

    const gdpPc = latestCountryMetric(c.iso3, "gdpPerCapitaUsd");
    const priceLevel = latestCountryMetric(c.iso3, "priceLevel");
    const cpi = latestCountryMetric(c.iso3, "cpiInflationPct");
    const lifeExp = latestCountryMetric(c.iso3, "lifeExpectancy");

    // Productivity multiplier from real capital status + R&D + infrastructure
    const capBoost = c.featureCode === "PPLC" ? 1.38 : c.featureCode === "PPLA" ? 1.15 : 1.0;
    const rdBoost = sciCited > 500000 ? 1.24 : sciCited > 50000 ? 1.12 : 1.0;
    const hubBoost = nearAps.some((a) => a.item.large) || nearPorts.length > 0 ? 1.1 : 1.0;
    const gdpBn =
      gdpPc != null
        ? Math.round(((c.pop * gdpPc * capBoost * rdBoost * hubBoost) / 1e9) * 100) / 100
        : null;

    // 4X Yields
    const gold = gdpBn != null ? Math.round(Math.sqrt(gdpBn * 12) * 10) / 10 : null;
    const science = sciCited > 0 ? Math.round(Math.log10(sciCited + 10) * 14 * 10) / 10 : null;
    const production =
      hasPowerCoverage && powerMw > 0
        ? Math.round(Math.sqrt(powerMw) * 1.4 * 10) / 10
        : hasPowerCoverage
          ? 0
          : null;
    const culture =
      nearWhc.length > 0
        ? nearWhc.length * 18 + (c.featureCode === "PPLC" ? 16 : 6)
        : c.featureCode === "PPLC"
          ? 14
          : Math.round(Math.log10(Math.max(c.pop, 1000)) * 2.5);
    const elev = c.elevM ?? 45;
    const food = Math.max(
      4,
      Math.round(
        (24 - Math.min(18, Math.abs(c.lat) * 0.25)) *
          (elev > 1400 ? 0.55 : 1.0) *
          (nearPorts.length > 0 ? 1.2 : 1.0),
      ),
    );

    // Algorithmic District Specialization (Karpathy usaciv style)
    const districts = [];
    if (sciCited >= 250000 || nearInst.length >= 2) districts.push("campus");
    if ((gdpBn ?? 0) >= 45 || c.featureCode === "PPLC") districts.push("commercial");
    if (powerMw >= 1800) districts.push("industrial");
    if (nearPorts.length >= 1) districts.push("harbor");
    if (nearAps.some((a) => a.item.large)) districts.push("aerodrome");
    if (nearWhc.length >= 1) districts.push("theater");
    if ((cleanPct ?? 0) >= 55 && powerMw >= 400) districts.push("green_grid");
    if (districts.length === 0) districts.push("commercial");

    const primaryDistrict =
      sciCited >= 2_500_000
        ? "campus"
        : nearPorts.length >= 2 && powerMw < 4000
          ? "harbor"
          : (cleanPct ?? 0) >= 65 && powerMw >= 800
            ? "green_grid"
            : nearWhc.length >= 2
              ? "theater"
              : powerMw >= 4500 && sciCited < 1_000_000
                ? "industrial"
                : nearAps.some((a) => a.item.large) && (gdpBn ?? 0) < 40
                  ? "aerodrome"
                  : districts[0];

    const terrain = classifyTerrain(
      c.lat,
      elev,
      nearPorts.length > 0,
      nearWhc.some((w) => w.item.category === "Natural"),
    );

    const hIdx = findNearestCell(c.lat, c.lng, landCells, spatialLand, 320);
    const hexId = hIdx !== -1 ? landCells[hIdx].id : null;

    return {
      id: c.id,
      name: c.name,
      names: c.names,
      iso2: c.iso2,
      iso3: c.iso3,
      admin1: c.admin1,
      cap: c.featureCode === "PPLC" ? 2 : c.featureCode === "PPLA" ? 1 : 0,
      lat: c.lat,
      lng: c.lng,
      pop: c.pop,
      elevM: c.elevM,
      tz: c.tz,
      hexId,
      terrain,
      gdpBn,
      gdpPc: gdpPc != null ? Math.round(gdpPc) : null,
      priceLevel: priceLevel != null ? Math.round(priceLevel * 10) / 10 : null,
      cpi: cpi != null ? Math.round(cpi * 10) / 10 : null,
      lifeExp: lifeExp != null ? Math.round(lifeExp * 10) / 10 : null,
      powerMw: hasPowerCoverage ? Math.round(powerMw) : null,
      cleanPct,
      topFuel,
      sciWorks: sciWorks > 0 ? sciWorks : null,
      sciCited: sciCited > 0 ? sciCited : null,
      topInst: topInst ? topInst.name : null,
      airports: nearAps.length,
      iata: nearAps[0]?.item.iata || null,
      ports: nearPorts.length,
      portName: nearPorts[0]?.item.name || null,
      wonders: nearWhc.length,
      wonderName: nearWhc[0]?.item.name || null,
      gold,
      science,
      production,
      culture,
      food,
      districts,
      primaryDistrict,
      nearby: {
        plants: nearPlants.slice(0, 5).map((x) => ({
          n: x.item.name,
          f: x.item.fuel,
          mw: Math.round(x.item.mw),
          lat: Math.round(x.item.lat * 100) / 100,
          lng: Math.round(x.item.lng * 100) / 100,
        })),
        insts: nearInst.slice(0, 4).map((x) => ({
          n: x.item.name,
          w: x.item.works,
          c: x.item.cited,
          lat: Math.round(x.item.lat * 100) / 100,
          lng: Math.round(x.item.lng * 100) / 100,
        })),
        wonders: nearWhc.slice(0, 3).map((x) => ({
          n: x.item.name,
          cat: x.item.category,
          lat: x.item.lat,
          lng: x.item.lng,
        })),
        ports: nearPorts.slice(0, 2).map((x) => x.item.name),
        airports: nearAps.slice(0, 3).map((x) => x.item.iata),
      },
    };
  });

  // Build compact city lookup by hexId
  const cityById = new Map(cityRecords.map((c) => [c.id, c]));
  const bestCityPerHex = new Map();
  for (const c of cityRecords) {
    if (c.hexId == null) continue;
    const prev = bestCityPerHex.get(c.hexId);
    if (!prev || c.pop > prev.pop) bestCityPerHex.set(c.hexId, c);
  }

  console.log("11. Finalizing ~", landCells.length, "land hex tiles...");
  const hexOutput = landCells.map((hc) => {
    const primCity = bestCityPerHex.get(hc.id) || cityById.get(hc.primaryCityId) || null;
    const iso3 = hc.iso3 || primCity?.iso3 || "UNK";
    const gdpPc = latestCountryMetric(iso3, "gdpPerCapitaUsd");
    const priceLevel = latestCountryMetric(iso3, "priceLevel");
    const elevM = hc.elevCount > 0 ? Math.round(hc.elevSum / hc.elevCount) : primCity?.elevM ?? 140;
    const hasPower = hc.totalPowerMw > 0 || countriesWithPower.has(iso3);
    const cleanPct = hc.totalPowerMw > 0 ? Math.round((hc.cleanMw / hc.totalPowerMw) * 1000) / 10 : null;
    const topFuel = Object.entries(hc.fuelMw).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    const gdpBn =
      gdpPc != null && hc.pop > 0
        ? Math.round(((hc.pop * gdpPc) / 1e9) * 100) / 100
        : gdpPc != null
          ? Math.round((gdpPc / 1000) * 10) / 10
          : null;
    const terrain = classifyTerrain(hc.lat, elevM, hc.isCoastal, hc.wonders > 0);
    const district =
      primCity?.primaryDistrict ||
      (hc.sciCited >= 200000
        ? "campus"
        : hc.ports > 0
          ? "harbor"
          : (cleanPct ?? 0) >= 60 && hc.totalPowerMw >= 300
            ? "green_grid"
            : hc.totalPowerMw >= 1500
              ? "industrial"
              : hc.wonders > 0
                ? "theater"
                : null);

    return {
      id: hc.id,
      lat: hc.lat,
      lng: hc.lng,
      nx: Math.round(hc.nx * 100000) / 100000,
      ny: Math.round(hc.ny * 100000) / 100000,
      nz: Math.round(hc.nz * 100000) / 100000,
      iso3,
      admin1: hc.admin1 || primCity?.admin1 || "",
      terrain,
      elevM,
      pop: hc.pop > 0 ? hc.pop : null,
      gdpBn,
      gdpPc: gdpPc != null ? Math.round(gdpPc) : null,
      priceLevel: priceLevel != null ? Math.round(priceLevel * 10) / 10 : null,
      powerMw: hasPower ? Math.round(hc.totalPowerMw) : null,
      cleanPct,
      topFuel,
      sciWorks: hc.sciWorks,
      sciCited: hc.sciCited > 0 ? hc.sciCited : null,
      topInst: hc.topInst?.name || null,
      logistics: hc.airports + hc.ports * 2 > 0 ? hc.airports + hc.ports * 2 : null,
      airports: hc.airports,
      ports: hc.ports,
      wonders: hc.wonders > 0 ? hc.wonders : null,
      wonderName: hc.wonderList[0] || null,
      district,
      cityId: primCity?.id || null,
      cityName: primCity?.name || null,
      nb: hc.neighbors.filter((nid) => landIdToIdx.has(nid)),
    };
  });

  // Also trim Admin-1 GeoJSON to lightweight coordinates (keep only name, iso_a2, adm0_a3, geometry rounded to 2 decimals)
  const admin1Slim = {
    type: "FeatureCollection",
    features: (neAdmin1Raw.features || []).map((f) => {
      const roundCoords = (arr) =>
        typeof arr[0] === "number"
          ? [Math.round(arr[0] * 100) / 100, Math.round(arr[1] * 100) / 100]
          : arr.map(roundCoords);
      return {
        type: "Feature",
        properties: {
          name: f.properties?.name || f.properties?.gn_name || "",
          iso_a2: f.properties?.iso_a2 || "",
          adm0_a3: f.properties?.adm0_a3 || "",
        },
        geometry: {
          type: f.geometry.type,
          coordinates: roundCoords(f.geometry.coordinates),
        },
      };
    }),
  };

  fs.writeFileSync(path.join(OUT_DIR, "civ-hexes.json"), JSON.stringify(hexOutput));
  fs.writeFileSync(path.join(OUT_DIR, "civ-cities.json"), JSON.stringify(cityRecords));
  fs.writeFileSync(path.join(OUT_DIR, "civ-wonders.json"), JSON.stringify(wonders));
  fs.writeFileSync(path.join(OUT_DIR, "ne_50m_admin_1_slim.geojson"), JSON.stringify(admin1Slim));

  const sizes = ["civ-hexes.json", "civ-cities.json", "civ-wonders.json", "ne_50m_admin_1_slim.geojson"].map(
    (f) => `${f}: ${(fs.statSync(path.join(OUT_DIR, f)).size / 1024).toFixed(1)} KB`,
  );
  console.log("DONE! Output sizes:", sizes.join(" | "));
}

main();
