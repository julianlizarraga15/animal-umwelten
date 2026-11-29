import { Color, Mesh, MeshStandardMaterial, Object3D, Vector3 } from 'three';

export const sensoryUniforms = {
  uBeeVision: { value: 0 },
  uHumanLens: { value: 0 },
  uLayers: { value: 0 },
};

const WEIGHT = new Vector3();

const GUIDE_PARS = /* glsl */ `
uniform float uBeeVision;
uniform float uHumanLens;
uniform float uLayers;
uniform vec3 uWeights;
varying vec3 vUmweltUv;
float umweltGuideAmount() {
  return clamp(max(uBeeVision, uLayers * 0.95) * (1.0 - uHumanLens), 0.0, 1.0);
}
float umweltAbsorb() {
  return smoothstep(0.015, 0.095, vUmweltUv.b - vUmweltUv.r * 0.22);
}
vec3 umweltGuideColor() {
  float absorb = umweltAbsorb();
  vec3 uvDarkBase = vec3(0.10, 0.04, 0.36);
  vec3 uvBrightTip = vec3(0.98, 0.94, 0.34);
  return mix(uvBrightTip, uvDarkBase, absorb);
}
vec3 umweltEncode(vec3 albedo) {
  return mix(albedo, umweltGuideColor(), umweltGuideAmount());
}
vec3 umweltEmissive() {
  float amount = umweltGuideAmount();
  if (amount <= 0.001) return vec3(0.0);
  float absorb = umweltAbsorb();
  vec3 baseGlow = vec3(0.16, 0.05, 0.48);
  vec3 tipGlow = vec3(0.38, 0.36, 0.08);
  return mix(tipGlow, baseGlow, absorb) * amount * 0.55;
}
`;

const PLAIN_PARS = /* glsl */ `
uniform float uBeeVision;
uniform float uHumanLens;
uniform float uLayers;
uniform vec3 uWeights;
vec3 umweltEncode(vec3 albedo) {
  vec3 bee = vec3(
    uWeights.z * 0.34 + uWeights.y * 0.14,
    uWeights.z * 0.56 + uWeights.y * 0.30,
    uWeights.x * 0.98 + uWeights.y * 0.36
  );
  bee *= mix(0.28, 1.08, clamp(uWeights.x * 0.9 + uWeights.y * 0.35 + uWeights.z * 0.2, 0.0, 1.0));
  float beeAmt = clamp(uBeeVision * (1.0 - uHumanLens), 0.0, 1.0);
  float layerAmt = clamp(uLayers * 0.24 * (1.0 - uHumanLens), 0.0, 1.0);
  vec3 layered = mix(albedo, vec3(dot(albedo, vec3(0.3, 0.55, 0.15))) * vec3(0.72, 0.78, 0.86), layerAmt);
  return mix(layered, bee, beeAmt);
}
vec3 umweltEmissive() {
  return vec3(0.0);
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
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uBeeVision = sensoryUniforms.uBeeVision;
    shader.uniforms.uHumanLens = sensoryUniforms.uHumanLens;
    shader.uniforms.uLayers = sensoryUniforms.uLayers;
    shader.uniforms.uWeights = { value: weights };
    if (guided) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 colorUv;\nvarying vec3 vUmweltUv;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUmweltUv = colorUv;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${GUIDE_PARS}`);
    } else {
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PLAIN_PARS}`);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = umweltEncode(diffuseColor.rgb);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += umweltEmissive();');
  };
  const previous = material.customProgramCacheKey?.bind(material);
  material.customProgramCacheKey = () => `${previous ? previous() : ''}umwelt-${guided ? 'guide' : 'plain'}`;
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
