import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';

export type PolarizationDome = {
  readonly mesh: Mesh;
  setVisibility(amount: number): void;
  follow(position: Vector3, far: number, sun: Vector3, web: boolean): void;
};

export function createPolarizationDome(sun: Vector3): PolarizationDome {
  const uniforms = {
    uShow: { value: 0 },
    uWeb: { value: false },
    uSun: { value: sun.clone().normalize() },
    uZenith: { value: new Color('#b9c6d6') },
    uMidSky: { value: new Color('#f2b684') },
    uHorizon: { value: new Color('#fad2a4') },
  };
  const material = new ShaderMaterial({
    uniforms,
    side: BackSide,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform float uShow;
      uniform bool uWeb;
      uniform vec3 uSun;
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      void main() {
        vec3 dir = normalize(vDir);
        float elev = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uMidSky, smoothstep(0.0, 0.28, elev));
        sky = mix(sky, uZenith, smoothstep(0.24, 0.85, elev));
        vec3 sun = normalize(uSun);
        float alignment = dot(dir, sun);
        float glare = pow(clamp(alignment, 0.0, 1.0), 18.0);
        float halo = pow(clamp(alignment, 0.0, 1.0), 4.0);
        sky += vec3(1.0, 0.76, 0.44) * (glare * 0.95 + halo * 0.28);

        // Faint e-vector arcs. A compass to consult overhead, not a target in the court.
        float angleFromSun = acos(clamp(alignment, -1.0, 1.0));
        float maxPolar = sin(angleFromSun);
        float rings = smoothstep(0.55, 0.92, 0.5 + 0.5 * cos(angleFromSun * 10.0));
        vec3 axis = normalize(cross(sun, vec3(0.0, 1.0, 0.0)) + vec3(0.0001, 0.0, 0.0));
        vec3 tangent = dir - sun * alignment;
        float tLen = length(tangent);
        vec3 safe = tLen > 0.001 ? tangent / tLen : vec3(1.0, 0.0, 0.0);
        float spokes = smoothstep(0.78, 0.98, abs(sin(dot(safe, axis) * 4.0)));
        float skyMask = smoothstep(0.28, 0.58, elev) * smoothstep(0.25, 0.65, maxPolar);
        float pattern = max(rings * 0.9, spokes * 0.55) * skyMask;
        float show = clamp(uShow, 0.0, 1.0);
        vec3 cooled = mix(sky, sky * vec3(0.82, 0.9, 1.06), show * 0.4);
        sky = mix(cooled, vec3(0.12, 0.46, 0.95), pattern * show * 0.78);
        if (uWeb) sky = mix(vec3(0.045, 0.09, 0.085), sky, smoothstep(0.08, 0.52, dir.y));
        gl_FragColor = linearToOutputTexel(vec4(sky, 1.0));
      }
    `,
  });
  const mesh = new Mesh(new SphereGeometry(1, 36, 20), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.name = 'polarization-dome';
  return {
    mesh,
    setVisibility(amount: number): void {
      uniforms.uShow.value = amount;
    },
    follow(position: Vector3, far: number, direction: Vector3, web: boolean): void {
      uniforms.uWeb.value = web;
      mesh.position.copy(position);
      mesh.scale.setScalar(Math.max(0.2, far * 0.86));
      uniforms.uSun.value.copy(direction).normalize();
    },
  };
}
