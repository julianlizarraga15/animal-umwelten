import { Color, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';

import { canopyLight, DAYLIGHT } from '../world/daylight';

export const sensoryUniforms = {
  uBeeVision: { value: 0 },
  uGardenTime: { value: 0 },
  uCanopy: { value: canopyLight() },
  uHumanLens: { value: 0 },
  uLayers: { value: 0 },
  /** 0 when hovering or landed, 1 near burst speed. Gates optic-flow edges. */
  uAirspeed: { value: 0 },
};

const WEIGHT = new Vector3();

const GUIDE_PARS = /* glsl */ `
uniform float uBeeVision;
uniform float uHumanLens;
uniform float uLayers;
uniform float uAirspeed;
varying vec3 vUmweltUv;
float umweltGuideAmount() {
  return clamp(max(uBeeVision, uLayers * 0.95) * (1.0 - uHumanLens), 0.0, 1.0);
}
float umweltAbsorb() {
  return smoothstep(0.02, 0.11, vUmweltUv.b - vUmweltUv.r * 0.22);
}
float umweltReveal() {
  float explain = clamp(uLayers * (1.0 - uHumanLens), 0.0, 1.0);
  float dist = length(vViewPosition);
  float coarse = 1.0 - smoothstep(0.55, 2.4, dist);
  float fine = 1.0 - smoothstep(0.16, 0.7, dist);
  float settled = mix(0.62, 1.0, 1.0 - clamp(uAirspeed, 0.0, 1.0));
  return mix(max(coarse * 0.82, fine) * settled, 1.0, explain);
}
vec3 umweltGuideColor() {
  float absorb = smoothstep(0.28, 0.72, umweltAbsorb());
  float reveal = umweltReveal();
  float shown = mix(absorb * 0.55, absorb, reveal);
  vec3 beacon = vec3(0.98, 0.78, 0.18) * mix(1.15, 0.14, shown);
  vec3 chromatic = mix(vec3(1.05, 0.94, 0.28), vec3(0.07, 0.012, 0.52), shown);
  return mix(beacon, chromatic, reveal);
}
vec3 umweltEncode(vec3 albedo) {
  return mix(albedo, umweltGuideColor(), umweltGuideAmount());
}
vec3 umweltEmissive() {
  float amount = umweltGuideAmount();
  if (amount <= 0.001) return vec3(0.0);
  float absorb = smoothstep(0.28, 0.72, umweltAbsorb());
  float reveal = umweltReveal();
  float tip = (1.0 - absorb) * reveal * (1.0 - clamp(uAirspeed, 0.0, 1.0) * 0.75);
  return vec3(0.72, 0.5, 0.06) * tip * amount;
}
`;

const PLAIN_PARS = /* glsl */ `
uniform float uBeeVision;
uniform float uHumanLens;
uniform float uLayers;
uniform float uAirspeed;
uniform vec3 uWeights;
uniform float uFloral;
varying vec3 vGuidePos;
float umweltNear() {
  return 1.0 - smoothstep(0.25, 1.7, length(vViewPosition));
}
vec3 umweltFloral(vec3 bee, float nearness) {
  float axis = vGuidePos.y / max(length(vGuidePos), 1e-4);
  float throat = 1.0 - smoothstep(-0.25, 0.55, axis);
  vec3 salvia = mix(vec3(0.16, 0.22, 1.15), vec3(0.03, 0.008, 0.1), throat);
  float eye = smoothstep(0.05, 0.82, axis);
  vec3 yarrow = mix(vec3(0.98, 1.02, 0.9), vec3(0.1, 0.028, 0.42), eye);
  vec3 guide = mix(salvia, yarrow, step(1.5, uFloral));
  return mix(bee, guide, step(0.5, uFloral) * nearness);
}
vec3 umweltEncode(vec3 albedo) {
  float luma = dot(albedo, vec3(0.12, 0.78, 0.1));
  vec3 bee = vec3(
    uWeights.z * 0.46 + uWeights.y * 0.18,
    uWeights.z * 0.78 + uWeights.y * 0.26,
    uWeights.x * 1.25 + uWeights.y * 0.48
  );
  float presence = clamp(uWeights.x * 1.15 + uWeights.y * 0.5 + uWeights.z * 0.4, 0.0, 1.0);
  bee *= mix(0.42, 1.32, presence);
  bee *= mix(0.62, 1.22, clamp(luma, 0.0, 1.0));
  float explain = clamp(uLayers * (1.0 - uHumanLens), 0.0, 1.0);
  float nearness = mix(umweltNear(), 1.0, explain);
  bee = umweltFloral(bee, nearness);
  float speed = clamp(uAirspeed, 0.0, 1.0);
  float signal = max(step(0.5, uFloral), smoothstep(0.55, 0.9, presence));
  float chroma = mix(0.48, 1.0, mix(nearness, 1.0, signal));
  chroma *= mix(0.72, 1.0, 1.0 - speed * (1.0 - signal));
  chroma = mix(chroma, 0.92, explain);
  float greenL = dot(bee, vec3(0.1, 0.8, 0.1));
  vec3 achroma = vec3(greenL * 0.55, greenL * 0.82, greenL * 0.24) + vec3(0.025, 0.035, 0.02);
  bee = mix(achroma, bee, chroma);
  float beeAmt = clamp(uBeeVision * (1.0 - uHumanLens), 0.0, 1.0);
  float layerAmt = clamp(uLayers * (uFloral > 0.5 ? 0.92 : 0.24) * (1.0 - uHumanLens), 0.0, 1.0);
  vec3 layered = mix(albedo, bee, layerAmt);
  return mix(layered, bee, beeAmt);
}
vec3 umweltEmissive() {
  float amount = clamp(max(uBeeVision, uLayers * 0.95) * (1.0 - uHumanLens), 0.0, 1.0);
  if (amount <= 0.001 || uFloral < 0.5) return vec3(0.0);
  float explain = clamp(uLayers, 0.0, 1.0);
  float nearness = mix(umweltNear(), 1.0, explain);
  float axis = vGuidePos.y / max(length(vGuidePos), 1e-4);
  float salviaLip = smoothstep(-0.25, 0.55, axis);
  float yarrowRim = 1.0 - smoothstep(0.05, 0.82, axis);
  float bright = mix(salviaLip, yarrowRim, step(1.5, uFloral));
  vec3 glow = mix(vec3(0.04, 0.07, 0.26), vec3(0.2, 0.18, 0.08), step(1.5, uFloral));
  return glow * bright * nearness * amount * (1.0 - clamp(uAirspeed, 0.0, 1.0) * 0.8);
}
`;

export function bindSensoryMaterials(root: Object3D): boolean {
  let uvPetals = false;
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const guided = object.geometry.getAttribute('colorUv') !== undefined;
    if (guided) uvPetals = true;
    for (const material of materials) {
      if (!(material instanceof MeshStandardMaterial) || material.userData.sensoryBound === true) continue;
      attach(material, guided);
    }
  });
  return uvPetals;
}

function attach(material: MeshStandardMaterial, guided: boolean): void {
  material.userData.sensoryBound = true;
  const weights = weightsFor(material);
  const floral = floralKind(material);
  const earlier = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    earlier(shader, renderer);
    shader.uniforms.uGardenTime = sensoryUniforms.uGardenTime;
    shader.uniforms.uCanopy = sensoryUniforms.uCanopy;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGardenPosition;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 gardenPoint = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          gardenPoint = instanceMatrix * gardenPoint;
        #endif
        vGardenPosition = (modelMatrix * gardenPoint).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${DAYLIGHT}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float lightPatch = sunlight(vGardenPosition);
        reflectedLight.directDiffuse *= lightPatch;
        reflectedLight.directSpecular *= lightPatch;
        reflectedLight.indirectDiffuse *= mix(0.48, 1.0, smoothstep(0.0, 0.75, vGardenPosition.y));`);
    shader.uniforms.uBeeVision = sensoryUniforms.uBeeVision;
    shader.uniforms.uHumanLens = sensoryUniforms.uHumanLens;
    shader.uniforms.uLayers = sensoryUniforms.uLayers;
    shader.uniforms.uAirspeed = sensoryUniforms.uAirspeed;
    shader.uniforms.uWeights = { value: weights };
    shader.uniforms.uFloral = { value: floral };
    if (guided) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 colorUv;\nvarying vec3 vUmweltUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUmweltUv = colorUv;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${GUIDE_PARS}`);
    } else {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGuidePos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGuidePos = position;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PLAIN_PARS}`);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = umweltEncode(diffuseColor.rgb);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += umweltEmissive();');
  };
  const previous = material.customProgramCacheKey?.bind(material);
  const kind = guided ? 'guide' : `plain-${floral}-${weights.x.toFixed(3)}-${weights.y.toFixed(3)}-${weights.z.toFixed(3)}`;
  material.customProgramCacheKey = () => `${previous ? previous() : ''}umwelt-${kind}`;
}

function floralKind(material: MeshStandardMaterial): number {
  const kind = material.userData.floralGuide;
  return kind === 1 || kind === 2 ? kind : 0;
}

function weightsFor(material: MeshStandardMaterial): Vector3 {
  const stored = material.userData.reflectance;
  if (Array.isArray(stored) && stored.length === 3) {
    return new Vector3(Number(stored[0]), Number(stored[1]), Number(stored[2]));
  }
  const color = material.color ?? new Color(1, 1, 1);
  if (color.b > color.r && color.b > color.g) return WEIGHT.clone().set(0.45, 0.72, 0.28);
  if (color.g > color.r + 0.05) return WEIGHT.clone().set(0.10, 0.20, 0.56);
  if (color.r > 0.45 && color.r > color.b) return WEIGHT.clone().set(0.04, 0.08, 0.14);
  return WEIGHT.clone().set(0.08, 0.12, 0.20);
}
