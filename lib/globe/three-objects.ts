import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SphereGeometry,
} from "three";

export type CustomGlobeObjectData = {
  id: string;
  kind: "iss" | "capital-pillar";
  lat: number;
  lng: number;
  alt: number;
  label?: string;
};

const issBodyGeo = new SphereGeometry(0.35, 16, 12);
const issPanelGeo = new BoxGeometry(1.4, 0.05, 0.42);

const PILLAR_H = 24;
const shaftGeo = new CylinderGeometry(0.85, 1.5, PILLAR_H, 14);
const coreGeo = new CylinderGeometry(0.25, 0.38, PILLAR_H + 0.4, 10);
const capGeo = new SphereGeometry(1.25, 14, 12);
const baseGeo = new RingGeometry(1.1, 3.0, 28);

const issBodyMat = new MeshBasicMaterial({ color: 0xb8e6ff });
const issPanelMat = new MeshBasicMaterial({ color: 0x38bdf8 });
const shaftMat = new MeshBasicMaterial({
  color: 0x2dd4bf,
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
  side: DoubleSide,
});
const coreMat = new MeshBasicMaterial({
  color: 0xccfbf1,
  transparent: true,
  opacity: 0.94,
  depthWrite: false,
});
const capMat = new MeshBasicMaterial({ color: 0xf0fdfa });
const baseMat = new MeshBasicMaterial({
  color: 0x5eead4,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
  side: DoubleSide,
});

export function setGlobeObjectsBloom(enabled: boolean): void {
  if (enabled) {
    issBodyMat.color.setHex(0xffffff);
    issPanelMat.color.setHex(0x7dd3fc);
    shaftMat.color.setHex(0x5eead4);
    shaftMat.opacity = 0.88;
    coreMat.color.setHex(0xffffff);
    coreMat.opacity = 1;
    baseMat.color.setHex(0x99f6e4);
    baseMat.opacity = 0.82;
  } else {
    issBodyMat.color.setHex(0xb8e6ff);
    issPanelMat.color.setHex(0x38bdf8);
    shaftMat.color.setHex(0x2dd4bf);
    shaftMat.opacity = 0.72;
    coreMat.color.setHex(0xccfbf1);
    coreMat.opacity = 0.94;
    baseMat.color.setHex(0x5eead4);
    baseMat.opacity = 0.55;
  }
  issBodyMat.needsUpdate = true;
  issPanelMat.needsUpdate = true;
  shaftMat.needsUpdate = true;
  coreMat.needsUpdate = true;
  baseMat.needsUpdate = true;
}

export function createCustomThreeObject(data: CustomGlobeObjectData): Group {
  if (data.kind === "iss") {
    const group = new Group();
    group.name = "iss-marker";
    const body = new Mesh(issBodyGeo, issBodyMat);
    const left = new Mesh(issPanelGeo, issPanelMat);
    const right = new Mesh(issPanelGeo, issPanelMat);
    left.position.x = -0.85;
    right.position.x = 0.85;
    group.add(body, left, right);
    group.scale.setScalar(1.1);
    return group;
  }
  const pillar = new Group();
  pillar.name = "capital-pillar";
  const shaft = new Mesh(shaftGeo, shaftMat);
  const core = new Mesh(coreGeo, coreMat);
  const cap = new Mesh(capGeo, capMat);
  const base = new Mesh(baseGeo, baseMat);
  shaft.position.y = PILLAR_H / 2;
  core.position.y = PILLAR_H / 2;
  cap.position.y = PILLAR_H + 0.4;
  base.rotation.x = -Math.PI / 2;
  base.position.y = 0.05;
  pillar.add(base, shaft, core, cap);
  return pillar;
}

export function buildCustomObjectsData(opts: {
  iss: { lat: number; lng: number; label?: string } | null;
  capital: { lat: number; lng: number; label?: string } | null;
  showIss: boolean;
}): CustomGlobeObjectData[] {
  const out: CustomGlobeObjectData[] = [];
  if (opts.showIss && opts.iss) {
    out.push({
      id: "iss-mesh",
      kind: "iss",
      lat: opts.iss.lat,
      lng: opts.iss.lng,
      alt: 0.09,
      label: opts.iss.label?.trim() || "ISS",
    });
  }
  if (opts.capital) {
    out.push({
      id: "capital-pillar",
      kind: "capital-pillar",
      lat: opts.capital.lat,
      lng: opts.capital.lng,
      alt: 0.018,
      label: opts.capital.label,
    });
  }
  return out;
}
