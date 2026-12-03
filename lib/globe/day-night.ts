import { ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2 } from "three";

const DAY_TEXTURE_URL = "/globe/earth-day.jpg";
const NIGHT_TEXTURE_URL = "/globe/earth-night.jpg";

const VERTEX_SHADER = `
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec2 vUv;
void main() {
  vNormal = normalize(normalMatrix * normal);
  vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
  vViewPos = -mvPos.xyz;
  vUv = uv;
  gl_Position = projectionMatrix * mvPos;
}
`;

const FRAGMENT_SHADER = `
#define PI 3.141592653589793
uniform sampler2D dayTexture;
uniform sampler2D nightTexture;
uniform vec2 sunPosition;
uniform vec2 globeRotation;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec2 vUv;

float toRad(in float a) {
  return a * PI / 180.0;
}

vec3 polar2Cartesian(in vec2 c) {
  float theta = toRad(90.0 - c.x);
  float phi = toRad(90.0 - c.y);
  return vec3(
    sin(phi) * cos(theta),
    cos(phi),
    sin(phi) * sin(theta)
  );
}

void main() {
  float invLon = toRad(globeRotation.x);
  float invLat = -toRad(globeRotation.y);
  mat3 rotX = mat3(
    1.0, 0.0, 0.0,
    0.0, cos(invLat), -sin(invLat),
    0.0, sin(invLat), cos(invLat)
  );
  mat3 rotY = mat3(
    cos(invLon), 0.0, sin(invLon),
    0.0, 1.0, 0.0,
    -sin(invLon), 0.0, cos(invLon)
  );
  vec3 normal = normalize(vNormal);
  vec3 viewDir = normalize(vViewPos);
  vec3 rotatedSunDirection = normalize(rotX * rotY * polar2Cartesian(sunPosition));
  float intensity = dot(normal, rotatedSunDirection);

  vec4 dayColor = texture2D(dayTexture, vUv);
  vec4 nightColor = texture2D(nightTexture, vUv);

  // Subtle contrast lift on night city lights & ocean depth
  nightColor.rgb = nightColor.rgb * 1.18 + vec3(0.008, 0.016, 0.036);

  // Warm twilight band right along the solar terminator
  float twilight = smoothstep(-0.18, 0.0, intensity) * (1.0 - smoothstep(0.0, 0.16, intensity));
  vec3 twilightTint = vec3(0.95, 0.48, 0.16) * twilight * 0.24;

  // Fresnel atmospheric rim scatter
  float fresnel = pow(1.0 - max(0.0, dot(normal, viewDir)), 3.2);
  vec3 rimColor = mix(vec3(0.14, 0.45, 0.85), vec3(0.45, 0.82, 1.0), clamp(intensity + 0.4, 0.0, 1.0));

  float blendFactor = smoothstep(-0.12, 0.14, intensity);
  vec3 base = mix(nightColor.rgb, dayColor.rgb, blendFactor);
  gl_FragColor = vec4(base + twilightTint + rimColor * fresnel * 0.34, 1.0);
}
`;

export function computeSubsolarPoint(now = new Date()): [number, number] {
  const utcHours =
    now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
  const lng = (((180 - utcHours * 15) % 360) + 540) % 360 - 180;
  const startOfYear = Date.UTC(now.getUTCFullYear(), 0, 0);
  const dayOfYear =
    (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) -
      startOfYear) /
    86_400_000;
  const lat = -23.44 * Math.cos((2 * Math.PI * (dayOfYear + 10)) / 365);
  return [lng, lat];
}

export type DayNightController = {
  material: ShaderMaterial;
  ready: Promise<boolean>;
  setGlobeRotation: (lng: number, lat: number) => void;
  tickSun: () => void;
  dispose: () => void;
};

export function createDayNightMaterial(): DayNightController {
  const uniforms = {
    dayTexture: { value: null as ReturnType<TextureLoader["load"]> | null },
    nightTexture: { value: null as ReturnType<TextureLoader["load"]> | null },
    sunPosition: { value: new Vector2(...computeSubsolarPoint()) },
    globeRotation: { value: new Vector2(0, 0) },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });
  const loader = new TextureLoader();
  let disposed = false;

  const ready = new Promise<boolean>((resolve) => {
    let left = 2;
    let ok = true;
    const done = () => {
      left -= 1;
      if (left <= 0) resolve(ok && !disposed);
    };
    loader.load(
      DAY_TEXTURE_URL,
      (tex) => {
        if (disposed) {
          tex.dispose();
          done();
          return;
        }
        tex.colorSpace = SRGBColorSpace;
        uniforms.dayTexture.value = tex;
        done();
      },
      undefined,
      () => {
        ok = false;
        done();
      },
    );
    loader.load(
      NIGHT_TEXTURE_URL,
      (tex) => {
        if (disposed) {
          tex.dispose();
          done();
          return;
        }
        tex.colorSpace = SRGBColorSpace;
        uniforms.nightTexture.value = tex;
        done();
      },
      undefined,
      () => {
        ok = false;
        done();
      },
    );
  });

  return {
    material,
    ready,
    setGlobeRotation: (lng: number, lat: number) => {
      uniforms.globeRotation.value.set(lng, lat);
    },
    tickSun: () => {
      uniforms.sunPosition.value.set(...computeSubsolarPoint());
    },
    dispose: () => {
      disposed = true;
      uniforms.dayTexture.value?.dispose();
      uniforms.nightTexture.value?.dispose();
      uniforms.dayTexture.value = null;
      uniforms.nightTexture.value = null;
      material.dispose();
    },
  };
}
