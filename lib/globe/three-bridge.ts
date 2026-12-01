/**
 * Thin helpers for Path B/C Three.js integration on top of react-globe.gl.
 * Do not create a second WebGLRenderer — always reuse globe.renderer().
 *
 * @see docs/research/THREEJS_WEBGL_INTEGRATION.md
 */

import type { GlobeMethods } from "react-globe.gl";
import type { Object3D, WebGLRenderer } from "three";

export function getGlobeScene(globe: GlobeMethods | undefined | null) {
  return globe?.scene() ?? null;
}

export function getGlobeRenderer(
  globe: GlobeMethods | undefined | null,
): WebGLRenderer | null {
  return globe?.renderer() ?? null;
}

/** Clamp DPR to keep software / mobile WebGL from thrashing. */
export function clampGlobePixelRatio(
  globe: GlobeMethods | undefined | null,
  max = 1.5,
): void {
  const renderer = getGlobeRenderer(globe);
  if (!renderer || typeof window === "undefined") return;
  const dpr = Math.min(window.devicePixelRatio || 1, max);
  renderer.setPixelRatio(dpr);
}

export function addSceneObject(
  globe: GlobeMethods | undefined | null,
  object: Object3D,
): boolean {
  const scene = getGlobeScene(globe);
  if (!scene) return false;
  scene.add(object);
  return true;
}

export function removeSceneObject(
  globe: GlobeMethods | undefined | null,
  object: Object3D,
  dispose = true,
): void {
  const scene = getGlobeScene(globe);
  if (!scene) return;
  scene.remove(object);
  if (!dispose) return;
  object.traverse((child) => {
    const mesh = child as Object3D & {
      geometry?: { dispose?: () => void };
      material?: { dispose?: () => void } | { dispose?: () => void }[];
    };
    mesh.geometry?.dispose?.();
    if (Array.isArray(mesh.material)) {
      mesh.material.forEach((m) => m.dispose?.());
    } else {
      mesh.material?.dispose?.();
    }
  });
}

export function latLngToPosition(
  globe: GlobeMethods,
  lat: number,
  lng: number,
  altitude = 0.01,
): { x: number; y: number; z: number } {
  return globe.getCoords(lat, lng, altitude);
}
