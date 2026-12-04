import * as THREE from "three";
import type { GlobeMethods } from "react-globe.gl";
import {
  addSceneObject,
  removeSceneObject,
} from "@/lib/globe/three-bridge";

const CLOUDS_ALT = 0.0045;
const CLOUDS_ROTATION_SPEED = 0.00028;
const TEXTURE_URL = "/globe/earth-clouds.png";

export type CloudLayerHandle = {
  dispose: () => void;
};

export function mountCloudLayer(
  globe: GlobeMethods,
  opts?: { reducedMotion?: boolean; softwareGl?: boolean },
): CloudLayerHandle {
  let disposed = false;
  let mesh: THREE.Mesh | null = null;
  let raf = 0;
  const reducedMotion = opts?.reducedMotion ?? false;
  const softwareGl = opts?.softwareGl ?? false;

  const radius = globe.getGlobeRadius() * (1 + CLOUDS_ALT);
  const geometry = new THREE.SphereGeometry(radius, 64, 32);
  const material = new THREE.MeshPhongMaterial({
    transparent: true,
    opacity: 0.18,
    emissive: new THREE.Color(0x94a3b8),
    emissiveIntensity: 0.14,
    depthWrite: false,
  });

  const loader = new THREE.TextureLoader();
  loader.load(
    TEXTURE_URL,
    (tex) => {
      if (disposed) {
        tex.dispose();
        geometry.dispose();
        material.dispose();
        return;
      }
      tex.colorSpace = THREE.SRGBColorSpace;
      material.map = tex;
      material.needsUpdate = true;
      mesh = new THREE.Mesh(geometry, material);
      mesh.name = "globeconomy-clouds";
      addSceneObject(globe, mesh);

      if (!reducedMotion && !softwareGl) {
        const tick = () => {
          if (disposed || !mesh) return;
          mesh.rotation.y += CLOUDS_ROTATION_SPEED;
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      }
    },
    undefined,
    () => {
      geometry.dispose();
      material.dispose();
    },
  );

  return {
    dispose: () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      if (mesh) {
        removeSceneObject(globe, mesh, true);
        mesh = null;
      } else {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}
