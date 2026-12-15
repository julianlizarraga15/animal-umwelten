import { randomStream, reliefTexture, smoothstep, tileableNoise } from '../procedural';

// A tile of overlapping gaps between branches. Project it along the key light
// so a patch of sunlight crosses a wall, a leaf and the paving continuously.
export function canopyLight() {
  const random = randomStream('courtyard-canopy');
  const crown = tileableNoise(random, 5);
  const branch = tileableNoise(random, 13);
  const leaves = tileableNoise(random, 42);
  const detail = tileableNoise(random, 103);
  return reliefTexture({ width: 512, height: 512 }, (u, v) => {
    const gaps = crown(u, v) * 0.41 + branch(u, v) * 0.29 + leaves(u, v) * 0.22 + detail(u, v) * 0.08;
    return smoothstep(0.45, 0.59, gaps);
  });
}

export const DAYLIGHT = /* glsl */ `
  uniform sampler2D uCanopy;
  uniform float uGardenTime;
  varying vec3 vGardenPosition;
  float sunlight(vec3 p) {
    vec2 uv = (p.xz + vec2(0.94, -0.68) * p.y) * 0.18;
    vec2 sway = sin(vec2(1.3, 1.8) * uGardenTime + uv.yx * 21.0);
    float opening = texture2D(uCanopy, uv + sway * 0.0027).r;
    float shaft = 1.0 - smoothstep(0.025, 0.13, length(uv - vec2(0.11, -0.04)));
    return mix(0.045, 1.0, max(shaft, opening));
  }
`;
