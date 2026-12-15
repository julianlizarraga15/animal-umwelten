import {
  ACESFilmicToneMapping,
  DepthTexture,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  NearestFilter,
  NoToneMapping,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  UnsignedShortType,
  Vector2,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';

export type PostMode = 'bloom-dof' | 'direct';

export type Composer = {
  mode: PostMode;
  render(
    scene: Scene,
    camera: PerspectiveCamera,
    focus: number,
    dof: number,
    desaturate: number,
    beeTint?: number,
    flow?: number,
  ): void;
  setSize(width: number, height: number): void;
  rebuild(): void;
  dispose(): void;
};

export function createComposer(renderer: WebGLRenderer): Composer {
  const gl = renderer.getContext();
  let width = Math.max(2, gl.drawingBufferWidth);
  let height = Math.max(2, gl.drawingBufferHeight);
  let mode: PostMode = 'direct';
  let colorTarget = createColorTarget(width, height, true);
  let blurA = createColorTarget(Math.ceil(width / 2), Math.ceil(height / 2), false);
  let blurB = createColorTarget(Math.ceil(width / 2), Math.ceil(height / 2), false);
  const texel = new Vector2(1 / width, 1 / height);

  const blitUniforms = {
    tColor: { value: colorTarget.texture },
    tBlur: { value: blurB.texture },
    tDepth: { value: colorTarget.depthTexture },
    uNear: { value: 0.1 },
    uFar: { value: 30 },
    uFocus: { value: 3 },
    uDof: { value: 0.2 },
    uDesat: { value: 0 },
    uBeeTint: { value: 0 },
    uFlow: { value: 0 },
    uTexel: { value: texel },
  };
  const blit = new ShaderMaterial({
    uniforms: blitUniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: CLIP_VERTEX,
    fragmentShader: COMPOSITE_FRAGMENT,
  });
  const blurMaterial = new ShaderMaterial({
    uniforms: {
      tColor: { value: colorTarget.texture },
      uDirection: { value: new Vector2(1, 0) },
      uTexel: { value: texel },
    },
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: CLIP_VERTEX,
    fragmentShader: BLUR_FRAGMENT,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), blit);
  quad.frustumCulled = false;
  const blitScene = new Scene();
  blitScene.add(quad);
  const blitCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  mode = framebufferReady(renderer, colorTarget) ? 'bloom-dof' : 'direct';

  function applyOutputSpace(): void {
    renderer.outputColorSpace = SRGBColorSpace;
    if (mode === 'bloom-dof') {
      renderer.toneMapping = NoToneMapping;
      return;
    }
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
  }

  applyOutputSpace();

  const composer: Composer = {
    get mode() {
      return mode;
    },
    set mode(next: PostMode) {
      mode = next;
    },
    render(scene, camera, focus, dof, desaturate, beeTint = 0, flow = 0): void {
      renderer.info.reset();
      if (mode === 'direct') {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return;
      }
      try {
        renderer.setRenderTarget(colorTarget);
        renderer.render(scene, camera);
        blurMaterial.uniforms.tColor.value = colorTarget.texture;
        blurMaterial.uniforms.uDirection.value.set(1, 0);
        quad.material = blurMaterial;
        renderer.setRenderTarget(blurA);
        renderer.render(blitScene, blitCamera);
        blurMaterial.uniforms.tColor.value = blurA.texture;
        blurMaterial.uniforms.uDirection.value.set(0, 1);
        renderer.setRenderTarget(blurB);
        renderer.render(blitScene, blitCamera);
        blitUniforms.tColor.value = colorTarget.texture;
        blitUniforms.tBlur.value = blurB.texture;
        blitUniforms.tDepth.value = colorTarget.depthTexture;
        blitUniforms.uNear.value = camera.near;
        blitUniforms.uFar.value = camera.far;
        blitUniforms.uFocus.value = focus;
        blitUniforms.uDof.value = dof;
        blitUniforms.uDesat.value = desaturate;
        blitUniforms.uBeeTint.value = beeTint;
        blitUniforms.uFlow.value = flow;
        quad.material = blit;
        renderer.setRenderTarget(null);
        renderer.render(blitScene, blitCamera);
      } catch {
        mode = 'direct';
        applyOutputSpace();
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
      }
    },
    setSize(nextWidth: number, nextHeight: number): void {
      width = Math.max(2, nextWidth);
      height = Math.max(2, nextHeight);
      composer.rebuild();
    },
    rebuild(): void {
      disposeTarget(colorTarget);
      disposeTarget(blurA);
      disposeTarget(blurB);
      colorTarget = createColorTarget(width, height, true);
      const halfW = Math.ceil(width / 2);
      const halfH = Math.ceil(height / 2);
      blurA = createColorTarget(halfW, halfH, false);
      blurB = createColorTarget(halfW, halfH, false);
      texel.set(1 / width, 1 / height);
      mode = framebufferReady(renderer, colorTarget) ? 'bloom-dof' : 'direct';
      applyOutputSpace();
    },
    dispose(): void {
      disposeTarget(colorTarget);
      disposeTarget(blurA);
      disposeTarget(blurB);
      blit.dispose();
      blurMaterial.dispose();
      quad.geometry.dispose();
    },
  };
  return composer;
}

const CLIP_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const BLUR_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform vec2 uDirection;
  uniform vec2 uTexel;
  void main() {
    vec2 offset = uDirection * uTexel * 1.8;
    vec3 color = texture2D(tColor, vUv).rgb * 0.227;
    color += texture2D(tColor, vUv + offset).rgb * 0.194;
    color += texture2D(tColor, vUv - offset).rgb * 0.194;
    color += texture2D(tColor, vUv + offset * 2.0).rgb * 0.122;
    color += texture2D(tColor, vUv - offset * 2.0).rgb * 0.122;
    color += texture2D(tColor, vUv + offset * 3.0).rgb * 0.071;
    color += texture2D(tColor, vUv - offset * 3.0).rgb * 0.071;
    gl_FragColor = vec4(color, 1.0);
  }
`;

const COMPOSITE_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform sampler2D tBlur;
  uniform sampler2D tDepth;
  uniform float uNear;
  uniform float uFar;
  uniform float uFocus;
  uniform float uDof;
  uniform float uDesat;
  uniform float uBeeTint;
  uniform float uFlow;
  uniform vec2 uTexel;
  vec3 aces(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }
  void main() {
    vec3 sharp = texture2D(tColor, vUv).rgb;
    vec3 soft = texture2D(tBlur, vUv).rgb;
    float depth = texture2D(tDepth, vUv).r;
    float ndc = depth * 2.0 - 1.0;
    float dist = (2.0 * uNear * uFar) / (uFar + uNear - ndc * (uFar - uNear));

    float coc = clamp(abs(dist - uFocus) / max(dist, 0.001), 0.0, 1.0);
    float bee = clamp(uBeeTint, 0.0, 1.0);
    float flow = clamp(uFlow, 0.0, 1.0);
    float acuity = smoothstep(0.95, 2.6, dist) * bee;
    float blur = smoothstep(0.04, 0.94, coc * uDof + acuity * 0.42);
    vec3 defocused = soft;
    if (blur > 0.08) {
      // A disk aperture on the prefiltered half-size buffer keeps point highlights round.
      vec2 ray = vec2(1.0, 0.0);
      vec3 sum = vec3(0.0);
      float weights = 0.0;
      for (int i = 0; i < 16; i++) {
        ray = mat2(-0.73737, 0.67549, -0.67549, -0.73737) * ray;
        vec2 offset = ray * sqrt(float(i) + 0.5) * uTexel * min(4.0, 0.004 / uTexel.y) * blur;
        vec3 tap = texture2D(tBlur, vUv + offset).rgb;
        float sampleDepth = texture2D(tDepth, vUv + offset).r;
        float weight = (1.0 + dot(tap, tap)) * smoothstep(-0.12, 0.0, (sampleDepth - depth) * dist / uNear);
        sum += tap * weight;
        weights += weight;
      }
      defocused = (sum + sharp * 0.06) / (weights + 0.06);
    }
    vec3 color = mix(sharp, defocused, blur);
    vec2 radial = vUv - vec2(0.5);
    float radius = length(radial);
    vec2 dir = radius > 0.001 ? radial / radius : vec2(0.0);
    vec2 kick = dir * uTexel * (14.0 + 56.0 * radius) * flow;
    vec2 aheadUv = clamp(vUv + kick, vec2(0.001), vec2(0.999));
    vec2 behindUv = clamp(vUv - kick, vec2(0.001), vec2(0.999));
    vec3 downstream = texture2D(tColor, behindUv).rgb;
    color = mix(color, downstream, clamp(flow * radius * 1.55, 0.0, 0.36));
    float greenHere = dot(sharp, vec3(0.12, 0.78, 0.1));
    float greenAhead = dot(texture2D(tColor, aheadUv).rgb, vec3(0.12, 0.78, 0.1));
    color += vec3(0.025, 0.16, 0.03) * abs(greenAhead - greenHere) * flow * (0.3 + radius);
    float settle = bee * (1.0 - flow) * (1.0 - smoothstep(0.06, 0.5, dist));
    color += (sharp - soft) * settle * 0.4;
    vec3 bloom = max(soft - vec3(mix(0.56, 0.38, bee)), vec3(0.0));
    vec3 bloomTint = mix(vec3(0.36, 0.24, 0.12), vec3(0.7, 0.5, 0.14), bee);
    color += bloom * bloomTint * mix(1.0, 1.2, bee);
    float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
    color = mix(color, vec3(luma), clamp(uDesat, 0.0, 1.0));
    color = mix(vec3(luma), color, mix(1.0, 1.14, bee));
    vec3 grade = mix(vec3(1.06, 1.0, 0.92), vec3(1.02, 1.06, 1.0), bee);
    color = aces(color * grade * (1.0 - 0.65 * dot(radial, radial)));
    color = color * vec3(0.98, 0.995, 0.97) + vec3(0.005, 0.012, 0.018) * (1.0 - color);
    gl_FragColor = linearToOutputTexel(vec4(color, 1.0));
  }
`;

function createColorTarget(width: number, height: number, depth: boolean): WebGLRenderTarget {
  const target = new WebGLRenderTarget(width, height, {
    type: UnsignedByteType,
    format: RGBAFormat,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
  });
  target.texture.colorSpace = LinearSRGBColorSpace;
  if (depth) {
    const depthTexture = new DepthTexture(width, height, UnsignedShortType);
    depthTexture.minFilter = NearestFilter;
    depthTexture.magFilter = NearestFilter;
    target.depthTexture = depthTexture;
  }
  return target;
}

function framebufferReady(renderer: WebGLRenderer, target: WebGLRenderTarget): boolean {
  const gl = renderer.getContext();
  renderer.setRenderTarget(target);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  renderer.setRenderTarget(null);
  return status === gl.FRAMEBUFFER_COMPLETE;
}

function disposeTarget(target: WebGLRenderTarget): void {
  target.depthTexture?.dispose();
  target.dispose();
}
