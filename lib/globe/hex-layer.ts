import * as THREE from "three";
import type { GlobeMethods } from "react-globe.gl";
import { addSceneObject, removeSceneObject } from "@/lib/globe/three-bridge";
import {
  CIV_LENS_MAP,
  colorForHexLens,
  computeLensScale,
  type ContinuousScaleStats,
} from "@/lib/civ/lenses";
import type { CivCity, CivHexTile, CivLensId } from "@/lib/civ/types";

export type HexLayerHandle = {
  hexMesh: THREE.InstancedMesh;
  cityMesh: THREE.InstancedMesh;
  updateLens: (lensId: CivLensId, hexes: CivHexTile[]) => ContinuousScaleStats;
  setSelectedHex: (hex: CivHexTile | null) => void;
  setVisible: (hexVisible: boolean, citiesVisible: boolean) => void;
  dispose: () => void;
};

const _up = new THREE.Vector3(0, 1, 0);
const _normal = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();

export function mountCivHexLayer(
  globe: GlobeMethods,
  hexes: CivHexTile[],
  cities: CivCity[],
  initialLensId: CivLensId,
): HexLayerHandle {
  const R = globe.getGlobeRadius(); // 100
  const hexRadius = 2.08;

  // Flat-topped hexagonal prism centered at y=0.5 so scaling Y extrudes outward from surface
  const hexGeo = new THREE.CylinderGeometry(hexRadius, hexRadius * 1.04, 1, 6, 1, false);
  hexGeo.translate(0, 0.5, 0);

  const hexMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.14,
    transparent: true,
    opacity: 0.86,
  });

  const hexMesh = new THREE.InstancedMesh(hexGeo, hexMat, Math.max(1, hexes.length));
  hexMesh.name = "civ-hex-grid";
  hexMesh.frustumCulled = false;

  // City spires InstancedMesh for all 3,113 global cities
  const cityGeo = new THREE.CylinderGeometry(0.16, 0.28, 1, 6);
  cityGeo.translate(0, 0.5, 0);
  const cityMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.35,
    metalness: 0.35,
    emissive: new THREE.Color(0x0f172a),
    emissiveIntensity: 0.25,
  });
  const cityMesh = new THREE.InstancedMesh(cityGeo, cityMat, Math.max(1, cities.length));
  cityMesh.name = "civ-city-spires";
  cityMesh.frustumCulled = false;

  // Selection halo ring
  const ringGeo = new THREE.RingGeometry(hexRadius * 0.92, hexRadius * 1.24, 6);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.visible = false;
  selectionRing.name = "civ-hex-selection";

  // Position city spires once
  for (let i = 0; i < cities.length; i++) {
    const c = cities[i];
    const coords = globe.getCoords(c.lat, c.lng, 0.008);
    _pos.set(coords.x, coords.y, coords.z);
    _normal.copy(_pos).normalize();
    _quat.setFromUnitVectors(_up, _normal);
    const popScale = Math.max(0.7, Math.min(2.6, Math.log10(Math.max(10_000, c.pop)) - 3.6));
    const h = c.cap === 2 ? 2.4 + popScale * 0.55 : c.cap === 1 ? 1.5 + popScale * 0.4 : 0.8 + popScale * 0.35;
    const w = c.cap === 2 ? 1.45 : c.cap === 1 ? 1.15 : 0.85;
    _scale.set(w, h, w);
    _mat4.compose(_pos, _quat, _scale);
    cityMesh.setMatrixAt(i, _mat4);
    const colHex =
      c.primaryDistrict === "campus"
        ? 0x38bdf8
        : c.primaryDistrict === "green_grid"
          ? 0x34d399
          : c.primaryDistrict === "industrial"
            ? 0xfb923c
            : c.primaryDistrict === "theater"
              ? 0xe879f9
              : c.cap === 2
                ? 0xfef08a
                : 0xe2e8f0;
    _color.setHex(colHex);
    cityMesh.setColorAt(i, _color);
  }
  cityMesh.instanceMatrix.needsUpdate = true;
  if (cityMesh.instanceColor) cityMesh.instanceColor.needsUpdate = true;
  cityMesh.computeBoundingSphere();

  function updateLens(lensId: CivLensId, currentHexes: CivHexTile[]): ContinuousScaleStats {
    const lens = CIV_LENS_MAP[lensId] ?? CIV_LENS_MAP.gdpBn;
    const stats = computeLensScale(currentHexes, lens);

    for (let i = 0; i < currentHexes.length; i++) {
      const h = currentHexes[i];
      const { color, normHeight } = colorForHexLens(h, lens, stats);
      const coords = globe.getCoords(h.lat, h.lng, 0.0035);
      _pos.set(coords.x, coords.y, coords.z);
      _normal.copy(_pos).normalize();
      _quat.setFromUnitVectors(_up, _normal);

      const heightUnits = 0.25 + normHeight * (R * 0.032);
      _scale.set(1, heightUnits, 1);
      _mat4.compose(_pos, _quat, _scale);
      hexMesh.setMatrixAt(i, _mat4);

      _color.set(color);
      hexMesh.setColorAt(i, _color);
    }
    hexMesh.instanceMatrix.needsUpdate = true;
    if (hexMesh.instanceColor) hexMesh.instanceColor.needsUpdate = true;
    hexMesh.computeBoundingSphere();
    return stats;
  }

  updateLens(initialLensId, hexes);

  addSceneObject(globe, hexMesh);
  addSceneObject(globe, cityMesh);
  addSceneObject(globe, selectionRing);

  return {
    hexMesh,
    cityMesh,
    updateLens,
    setSelectedHex: (hex) => {
      if (!hex) {
        selectionRing.visible = false;
        return;
      }
      const coords = globe.getCoords(hex.lat, hex.lng, 0.025);
      selectionRing.position.set(coords.x, coords.y, coords.z);
      _normal.copy(selectionRing.position).normalize();
      selectionRing.quaternion.setFromUnitVectors(_up, _normal);
      selectionRing.visible = true;
    },
    setVisible: (hexVisible, citiesVisible) => {
      hexMesh.visible = hexVisible;
      cityMesh.visible = citiesVisible;
      if (!hexVisible) selectionRing.visible = false;
    },
    dispose: () => {
      removeSceneObject(globe, hexMesh, true);
      removeSceneObject(globe, cityMesh, true);
      removeSceneObject(globe, selectionRing, true);
    },
  };
}
