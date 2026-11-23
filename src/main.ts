import './style.css';
import {
  ACESFilmicToneMapping, Color, DirectionalLight, Fog, HemisphereLight, PCFShadowMap,
  PerspectiveCamera, Raycaster, Scene, Vector2, Vector3,
  WebGLRenderer,
} from 'three';
import { createFlower, type View } from './flower';
import { createPatio, FLOWER_BED } from './patio';
import { createSpiderWeb, WEB_CENTER, WEB_SECTORS, type Sector } from './spider-web';

type Pose = { position: Vector3; yaw: number; pitch: number };

const INSPECTION_POSES = {
  reverse: poseLookingAt(new Vector3(0.75, -0.3, 0.95).add(FLOWER_BED), new Vector3(0, 1.4, 0).add(FLOWER_BED)),
} as const satisfies Record<string, Pose>;

type InspectionId = keyof typeof INSPECTION_POSES;
type LightRig = {
  readonly exposure: number;
  readonly sky: { readonly color: number; readonly ground: number; readonly intensity: number };
  readonly sun: {
    readonly color: number;
    readonly intensity: number;
    readonly from: readonly [number, number, number];
    readonly shadowRadius: number;
  };
  readonly background?: number;
  readonly fog?: { readonly color: number; readonly near: number; readonly far: number };
};
const LIGHTING = {
  afternoon: {
    exposure: 1.16,
    sky: { color: 0xffc9a0, ground: 0x3e4a34, intensity: 0.62 },
    sun: { color: 0xffa85c, intensity: 5.4, from: [-9.2, 6.8, 3.6], shadowRadius: 2.2 },
    background: 0xefb07a,
    fog: { color: 0xf0c09a, near: 11, far: 28 },
  },
  shade: {
    exposure: 1.06,
    sky: { color: 0xe8eff6, ground: 0x6c6878, intensity: 1.25 },
    sun: { color: 0xfff4e6, intensity: 2.5, from: [5.2, 8.5, 4.8], shadowRadius: 5.5 },
  },
  soft: {
    exposure: 1.08,
    sky: { color: 0xfff9ea, ground: 0x8f8a78, intensity: 1.35 },
    sun: { color: 0xfff4de, intensity: 2.6, from: [5, 9, 5], shadowRadius: 5 },
  },
  directional: {
    exposure: 1,
    sky: { color: 0xf4f8ff, ground: 0x8f8a78, intensity: 0.8 },
    sun: { color: 0xffefd2, intensity: 4, from: [6.5, 6.5, 3.2], shadowRadius: 2 },
  },
} as const satisfies Record<string, LightRig>;
type LightingId = keyof typeof LIGHTING;
const DEFAULT_LIGHTING: LightingId = 'afternoon';
type Trial = { readonly lighting: LightingId; readonly inspection: InspectionId | null };

type CameraState =
  | { kind: 'patio' }
  | { kind: 'approaching'; destination: 'flower' | 'web'; startTime: number; fromPos: Vector3; fromYaw: number; fromPitch: number }
  | { kind: 'flower' }
  | { kind: 'web' }
  | { kind: 'returning'; startTime: number; fromPos: Vector3; fromYaw: number; fromPitch: number }
  | { kind: 'inspection'; id: InspectionId };

type PlaceCopy = {
  specimenTitle: string;
  specimenLabel: string;
  hintHtml: string;
  showSpecimen: boolean;
  showBeeControls: boolean;
  showWebControls: boolean;
};

function placeCopy(state: CameraState): PlaceCopy {
  const flower = {
    specimenTitle: '01 / FLOR · CONTRASTE',
    specimenLabel: 'Rudbeckia hirta',
  };
  const web = {
    specimenTitle: '02 / RED · VIBRACIONES',
    specimenLabel: 'Uloborus diversus',
  };
  switch (state.kind) {
    case 'patio':
      return {
        specimenTitle: '01 / JARDÍN · EXPLORAR',
        specimenLabel: '',
        hintHtml: 'Arrastra para mirar <span>·</span> Elige la flor o la red',
        showSpecimen: false,
        showBeeControls: false,
        showWebControls: false,
      };
    case 'approaching':
      return {
        ...(state.destination === 'web' ? web : flower),
        hintHtml: state.destination === 'web' ? 'Acercándose a la red…' : 'Acercándose a la flor…',
        showSpecimen: false,
        showBeeControls: false,
        showWebControls: false,
      };
    case 'flower':
      return {
        ...flower,
        hintHtml: 'Estás con la abeja <span>·</span> Mira alrededor <span>·</span> Cambia de referencia para el contraste',
        showSpecimen: true,
        showBeeControls: true,
        showWebControls: false,
      };
    case 'web':
      return {
        ...web,
        hintHtml: 'Red horizontal <span>·</span> Toca un sector o usa los botones numerados',
        showSpecimen: true,
        showBeeControls: false,
        showWebControls: true,
      };
    case 'returning':
      return {
        specimenTitle: '01 / JARDÍN · EXPLORAR',
        specimenLabel: '',
        hintHtml: 'Volviendo al patio…',
        showSpecimen: false,
        showBeeControls: false,
        showWebControls: false,
      };
    case 'inspection':
      return {
        ...flower,
        hintHtml: 'Vista de inspección <span>·</span> Reverso de los pétalos',
        showSpecimen: true,
        showBeeControls: true,
        showWebControls: false,
      };
    default:
      return assertNever(state);
  }
}

const APPROACH_DURATION_MS = 1150;
const FLOWER_APPROACH_MS = 2600;
const RETURN_DURATION_MS = 1050;
const DRAG_THRESHOLD_PX = 6;
const PITCH_LIMIT = Math.PI * 0.42;
const LOOK_STEP_RAD = Math.PI / 14;

function yawPitchFromLookAt(from: Vector3, target: Vector3): { yaw: number; pitch: number } {
  const dir = target.clone().sub(from).normalize();
  return {
    yaw: Math.atan2(-dir.x, -dir.z),
    pitch: Math.asin(Math.max(-1, Math.min(1, dir.y))),
  };
}

function poseLookingAt(position: Vector3, target: Vector3): Pose {
  return { position, ...yawPitchFromLookAt(position, target) };
}

function parseTrial(search: string): Trial {
  const params = new URLSearchParams(search);
  const light = params.get('light');
  const pose = params.get('pose');
  return {
    lighting: light !== null && Object.hasOwn(LIGHTING, light) ? light as LightingId : DEFAULT_LIGHTING,
    inspection: pose !== null && Object.hasOwn(INSPECTION_POSES, pose) ? pose as InspectionId : null,
  };
}

function normalizeAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function lerpAngle(from: number, to: number, t: number): number {
  const delta = normalizeAngle(to - from);
  return normalizeAngle(from + delta * t);
}

function easeInOutSmoother(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

const PATIO_LOOK = new Vector3(-0.05, 0.35, -0.35);
function patioPoseForAspect(aspect: number): Pose {
  if (aspect < 0.8) return poseLookingAt(new Vector3(0.42, 1.15, 12.6), new Vector3(0.55, 0.48, 0.2));
  return poseLookingAt(new Vector3(0.08, 0.72, 8.55), PATIO_LOOK);
}
let PATIO_POSE = patioPoseForAspect(window.innerWidth / window.innerHeight);

const FLOWER_HEAD = FLOWER_BED.clone().add(new Vector3(0, 1.58, 0));
const FLOWER_POS = FLOWER_BED.clone().add(new Vector3(1.12, 2.15, 1.38));
const FLOWER_POSE: Pose = poseLookingAt(FLOWER_POS, FLOWER_HEAD);

function arcTo(from: Vector3, to: Vector3, t: number): Vector3 {
  const mid = from.clone().lerp(to, 0.42);
  mid.y += 1.15;
  return from.clone().lerp(mid, t).lerp(mid.clone().lerp(to, t), t);
}

const WEB_POSE = poseLookingAt(WEB_CENTER.clone().add(new Vector3(0, 2.85, 1.72)), WEB_CENTER);

const viewport = document.querySelector('#viewport');
const errorMessage = document.querySelector('#webgl-error');
if (!(viewport instanceof HTMLElement) || !(errorMessage instanceof HTMLElement)) {
  throw new Error('Falta el contenedor de la vista 3D.');
}

const approachButton = document.querySelector<HTMLButtonElement>('#approach');
const approachWebButton = document.querySelector<HTMLButtonElement>('#approach-web');
const returnButton = document.querySelector<HTMLButtonElement>('#return-patio');
const travelStatus = document.querySelector<HTMLElement>('#travel-status');
const viewStatus = document.querySelector<HTMLElement>('#view-status');
const lessonDrawer = document.querySelector<HTMLDialogElement>('#lesson-drawer');
const lessonToggle = document.querySelector<HTMLButtonElement>('#lesson-toggle');
const lessonClose = document.querySelector<HTMLButtonElement>('#lesson-close');

lessonToggle?.addEventListener('click', () => lessonDrawer?.showModal());
lessonClose?.addEventListener('click', () => lessonDrawer?.close());
lessonDrawer?.addEventListener('click', (event) => {
  if (event.target === lessonDrawer) lessonDrawer.close();
});

function setLookButtonsDisabled(disabled: boolean): void {
  document.querySelectorAll<HTMLButtonElement>('#look-left, #look-right, #look-up, #look-down').forEach((button) => {
    button.disabled = disabled;
  });
}

function setAllControlsDisabled(disabled: boolean): void {
  document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.viewport-footer button, .viewport-footer input').forEach((button) => {
    button.disabled = disabled;
  });
}

function showError(message: string): void {
  setAllControlsDisabled(true);
  if (errorMessage instanceof HTMLElement) {
    errorMessage.textContent = message;
    errorMessage.hidden = false;
  }
}

function assertNever(value: never): never {
  throw new Error(`Estado de cámara no manejado: ${String(value)}`);
}

function publishRenderStats(canvas: HTMLCanvasElement, renderer: WebGLRenderer): void {
  canvas.dataset.drawCalls = String(renderer.info.render.calls);
  canvas.dataset.triangles = String(renderer.info.render.triangles);
  canvas.dataset.geometries = String(renderer.info.memory.geometries);
  canvas.dataset.textures = String(renderer.info.memory.textures);
}

function installLighting(scene: Scene, renderer: WebGLRenderer, rig: LightRig): void {
  renderer.toneMappingExposure = rig.exposure;
  renderer.shadowMap.type = PCFShadowMap;
  if (rig.background !== undefined) scene.background = new Color(rig.background);
  if (rig.fog) scene.fog = new Fog(rig.fog.color, rig.fog.near, rig.fog.far);
  scene.add(new HemisphereLight(rig.sky.color, rig.sky.ground, rig.sky.intensity));
  const sunlight = new DirectionalLight(rig.sun.color, rig.sun.intensity);
  sunlight.position.set(...rig.sun.from);
  sunlight.target.position.set(0.1, 0.2, 1.4);
  sunlight.castShadow = true;
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.camera.left = -9;
  sunlight.shadow.camera.right = 9;
  sunlight.shadow.camera.top = 9;
  sunlight.shadow.camera.bottom = -9;
  sunlight.shadow.camera.near = 1;
  sunlight.shadow.camera.far = 28;
  sunlight.shadow.normalBias = 0.04;
  sunlight.shadow.bias = -0.00025;
  sunlight.shadow.radius = rig.sun.shadowRadius;
  scene.add(sunlight, sunlight.target);
  const fill = new DirectionalLight(0xc5d0c2, 0.42);
  fill.position.set(7.5, 3.2, 9);
  scene.add(fill);
}

function mount(container: HTMLElement): void {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0xdfeaee, 0);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = ACESFilmicToneMapping;

  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Jardín de tarde con una flor y una red horizontal esquemáticas');
  container.append(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(48, 1, 0.1, 60);
  camera.rotation.order = 'YXZ';

  const trial = parseTrial(window.location.search);
  document.body.dataset.lighting = trial.lighting;
  installLighting(scene, renderer, LIGHTING[trial.lighting]);

  const patio = createPatio();
  scene.add(patio.root);
  const flower = createFlower();
  flower.root.position.copy(FLOWER_BED);
  flower.setView('human');
  flower.setBee(0.72);
  scene.add(flower.root);
  const web = createSpiderWeb();
  scene.add(web.root);
  const webControls = document.querySelector<HTMLElement>('#web-controls');
  const webStatus = document.querySelector<HTMLElement>('#web-status');
  const webApproach = document.querySelector<HTMLButtonElement>('#approach-web');
  const beeSelector = document.querySelector<HTMLElement>('#bee-selector');
  WEB_SECTORS.forEach((sector) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = sector.label;
    button.setAttribute('aria-label', sector.label);
    button.addEventListener('click', () => touchSector(sector));
    document.querySelector('#web-sectors')?.append(button);
    return button;
  });

  const inspection = trial.inspection;
  let cameraState: CameraState = inspection ? { kind: 'inspection', id: inspection } : { kind: 'patio' };
  let yaw = PATIO_POSE.yaw;
  let pitch = PATIO_POSE.pitch;
  let contextAvailable = true;
  let rafId = 0;
  let lastFrameAt = 0;

  const raycaster = new Raycaster();
  const pointerNdc = new Vector2();

  function applyPose(pos: Vector3, nextYaw: number, nextPitch: number): void {
    camera.position.copy(pos);
    yaw = normalizeAngle(nextYaw);
    pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, nextPitch));
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    canvas.dataset.pose = `${camera.position.x.toFixed(2)},${camera.position.y.toFixed(2)},${camera.position.z.toFixed(2)},${yaw.toFixed(3)},${pitch.toFixed(3)}`;
  }

  function syncUiState(): void {
    document.body.dataset.camera = cameraState.kind;
    const copy = placeCopy(cameraState);
    const atWeb = cameraState.kind === 'web';
    canvas.setAttribute('aria-label', atWeb ? 'Red horizontal con araña de ocho patas y cuatro sectores numerados. Usa los botones de sector para tocar o responder.' : 'Jardín de tarde con una flor y una red horizontal esquemáticas. Usa los botones para acercarte.');
    if (webControls) webControls.hidden = !copy.showWebControls;
    if (beeSelector) beeSelector.hidden = !copy.showBeeControls;
    const beeLesson = document.querySelector<HTMLElement>('#bee-lesson');
    const spiderLesson = document.querySelector<HTMLElement>('#spider-lesson');
    if (beeLesson) beeLesson.hidden = atWeb;
    if (spiderLesson) spiderLesson.hidden = !atWeb;
    const specimenHeading = document.querySelector<HTMLElement>('.specimen-heading');
    if (specimenHeading) specimenHeading.hidden = !copy.showSpecimen;
    const specimenTitle = document.querySelector('#specimen-title');
    if (specimenTitle) specimenTitle.textContent = copy.specimenTitle;
    const specimenLabel = document.querySelector('#specimen-label');
    if (specimenLabel) specimenLabel.textContent = copy.specimenLabel;
    if (webApproach) webApproach.disabled = cameraState.kind !== 'patio';
    if (approachButton) approachButton.setAttribute('aria-pressed', String(cameraState.kind === 'patio' || cameraState.kind === 'approaching' && cameraState.destination === 'flower' || cameraState.kind === 'flower'));
    if (approachWebButton) approachWebButton.setAttribute('aria-pressed', String(cameraState.kind === 'web' || cameraState.kind === 'approaching' && cameraState.destination === 'web'));
    document.querySelectorAll<HTMLInputElement>('input[name="view"]').forEach(input => input.disabled = false);
    document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('#web-controls button, #web-controls input').forEach(input => input.disabled = !atWeb);
    if (webStatus) webStatus.textContent = web.status;
    document.body.dataset.webPhase = web.phase;
    if (travelStatus) travelStatus.innerHTML = copy.hintHtml;
    if (!contextAvailable) {
      setAllControlsDisabled(true);
      return;
    }
    switch (cameraState.kind) {
      case 'patio':
        if (approachButton) approachButton.disabled = false;
        if (returnButton) returnButton.disabled = true;
        setLookButtonsDisabled(false);
        break;
      case 'approaching':
        if (approachButton) approachButton.disabled = true;
        if (returnButton) returnButton.disabled = false;
        setLookButtonsDisabled(true);
        break;
      case 'web':
        if (approachButton) approachButton.disabled = true;
        if (returnButton) returnButton.disabled = false;
        setLookButtonsDisabled(true);
        break;
      case 'flower':
        if (approachButton) approachButton.disabled = true;
        if (returnButton) returnButton.disabled = false;
        setLookButtonsDisabled(false);
        break;
      case 'returning':
        if (approachButton) approachButton.disabled = true;
        if (returnButton) returnButton.disabled = true;
        setLookButtonsDisabled(true);
        break;
      case 'inspection':
        document.querySelectorAll<HTMLButtonElement>('.camera-controls button').forEach(button => button.disabled = true);
        break;
      default:
        assertNever(cameraState);
    }
  }

  function render(): void {
    if (!contextAvailable) return;
    camera.updateMatrixWorld();
    const projectedWeb = WEB_CENTER.clone().project(camera);
    canvas.dataset.webX = ((projectedWeb.x + 1) / 2).toFixed(3);
    canvas.dataset.webY = ((1 - projectedWeb.y) / 2).toFixed(3);
    renderer.render(scene, camera);
    publishRenderStats(canvas, renderer);
    canvas.dataset.ready = 'true';
  }

  function stopTravelLoop(): void {
    if (rafId !== 0) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function prefersReducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function stepTravel(now: number): void {
    if (!contextAvailable) {
      stopTravelLoop();
      return;
    }
    rafId = 0;
    lastFrameAt = now;
    const reduced = prefersReducedMotion();
    const seconds = now / 1000;
    const webActive = web.update(now, reduced);
    const travel = cameraState.kind === 'approaching' || cameraState.kind === 'returning' ? cameraState : null;
    const flowerTravel = travel?.kind === 'approaching' && travel.destination === 'flower';
    const flowerT = flowerTravel ? Math.min(1, Math.max(0, (now - travel.startTime) / FLOWER_APPROACH_MS)) : 1;
    const beeLocal = flower.setBee(flowerT, reduced ? 0 : seconds);
    flower.root.rotation.z = reduced ? 0 : Math.sin(seconds * 0.65) * 0.02;
    patio.setBreeze(reduced ? null : seconds);
    if (travel === null) {
      render();
      if (!reduced || webActive) rafId = requestAnimationFrame(stepTravel);
      return;
    }
    const duration = travel.kind === 'returning'
      ? RETURN_DURATION_MS
      : travel.destination === 'flower' ? FLOWER_APPROACH_MS : APPROACH_DURATION_MS;
    const targetPose = travel.kind === 'approaching' ? (travel.destination === 'web' ? WEB_POSE : FLOWER_POSE) : PATIO_POSE;
    const elapsed = Math.max(0, now - travel.startTime);
    const rawT = Math.min(1, elapsed / duration);
    const eased = easeInOutSmoother(rawT);
    const nextPos = flowerTravel
      ? arcTo(travel.fromPos, targetPose.position, eased)
      : travel.fromPos.clone().lerp(targetPose.position, eased);
    if (flowerTravel) {
      const beeWorld = flower.root.localToWorld(beeLocal.clone());
      const look = beeWorld.lerp(FLOWER_HEAD, eased);
      const facing = yawPitchFromLookAt(nextPos, look);
      applyPose(nextPos, facing.yaw, facing.pitch);
    } else {
      const nextYaw = lerpAngle(travel.fromYaw, targetPose.yaw, eased);
      const nextPitch = travel.fromPitch + (targetPose.pitch - travel.fromPitch) * eased;
      applyPose(nextPos, nextYaw, nextPitch);
    }
    render();

    if (rawT >= 1) {
      applyPose(targetPose.position, targetPose.yaw, targetPose.pitch);
      cameraState = travel.kind === 'approaching' ? { kind: travel.destination } : { kind: 'patio' };
      syncUiState();
      render();
      if (!reduced || webActive) rafId = requestAnimationFrame(stepTravel);
      return;
    }
    rafId = requestAnimationFrame(stepTravel);
  }

  function startApproach(destination: 'flower' | 'web' = 'flower'): void {
    if (!contextAvailable || cameraState.kind !== 'patio') return;
    stopTravelLoop();
    patio.setBreeze(null);
    if (prefersReducedMotion()) {
      const target = destination === 'web' ? WEB_POSE : FLOWER_POSE;
      applyPose(target.position, target.yaw, target.pitch);
      if (destination === 'flower') flower.setBee(1);
      cameraState = { kind: destination };
      syncUiState();
      render();
      return;
    }
    cameraState = {
      kind: 'approaching',
      destination,
      startTime: performance.now(),
      fromPos: camera.position.clone(),
      fromYaw: yaw,
      fromPitch: pitch,
    };
    syncUiState();
    rafId = requestAnimationFrame(stepTravel);
  }

  function startReturn(): void {
    if (!contextAvailable) return;
    if (cameraState.kind !== 'flower' && cameraState.kind !== 'web' && cameraState.kind !== 'approaching') return;
    stopTravelLoop();
    patio.setBreeze(null);
    web.clear();
    if (prefersReducedMotion()) {
      applyPose(PATIO_POSE.position, PATIO_POSE.yaw, PATIO_POSE.pitch);
      cameraState = { kind: 'patio' };
      syncUiState();
      render();
      return;
    }
    cameraState = {
      kind: 'returning',
      startTime: performance.now(),
      fromPos: camera.position.clone(),
      fromYaw: yaw,
      fromPitch: pitch,
    };
    syncUiState();
    rafId = requestAnimationFrame(stepTravel);
  }

  function applyLookDelta(deltaYaw: number, deltaPitch: number): void {
    if (!contextAvailable) return;
    if (cameraState.kind !== 'patio' && cameraState.kind !== 'flower') return;
    applyPose(camera.position, yaw + deltaYaw, pitch + deltaPitch);
    render();
  }

  function sceneHit(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const webHit = raycaster.intersectObject(web.hitArea)[0];
    const flowerHit = raycaster.intersectObject(flower.root, true)[0];
    if (webHit && (!flowerHit || webHit.distance < flowerHit.distance)) return { kind: 'web' as const, point: webHit.point };
    return flowerHit ? { kind: 'flower' as const } : null;
  }

  let activePointerId: number | null = null;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let dragDistance = 0;

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    if (activePointerId !== null) return;
    activePointerId = event.pointerId;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    dragDistance = 0;
    canvas.setPointerCapture(event.pointerId);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (activePointerId === event.pointerId) {
      const dx = event.clientX - lastPointerX;
      const dy = event.clientY - lastPointerY;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      dragDistance += Math.hypot(dx, dy);
      if (dragDistance > 3) {
        applyLookDelta(dx * 0.0045, dy * 0.0045);
      }
      return;
    }
    if (event.pointerType === 'mouse' && cameraState.kind === 'patio') {
      canvas.style.cursor = sceneHit(event.clientX, event.clientY) ? 'pointer' : 'grab';
    } else {
      canvas.style.cursor = 'grab';
    }
  });

  canvas.addEventListener('pointerup', (event) => {
    if (activePointerId !== event.pointerId) return;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    activePointerId = null;
    if (dragDistance > DRAG_THRESHOLD_PX || !contextAvailable) return;
    const hit = sceneHit(event.clientX, event.clientY);
    if (cameraState.kind === 'patio' && hit) startApproach(hit.kind);
    else if (cameraState.kind === 'web' && hit?.kind === 'web') touchSector(web.sectorAt(hit.point));
  });

  canvas.addEventListener('pointercancel', (event) => {
    if (activePointerId === event.pointerId) {
      activePointerId = null;
    }
  });

  canvas.addEventListener('keydown', (event) => {
    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        applyLookDelta(LOOK_STEP_RAD, 0);
        break;
      case 'ArrowRight':
        event.preventDefault();
        applyLookDelta(-LOOK_STEP_RAD, 0);
        break;
      case 'ArrowUp':
        event.preventDefault();
        applyLookDelta(0, LOOK_STEP_RAD);
        break;
      case 'ArrowDown':
        event.preventDefault();
        applyLookDelta(0, -LOOK_STEP_RAD);
        break;
      case 'Enter':
      case ' ':
        if (cameraState.kind === 'patio') {
          event.preventDefault();
          startApproach();
        }
        break;
    }
  });

  const resize = new ResizeObserver(() => {
    const { width, height } = container.getBoundingClientRect();
    if (width <= 0 || height <= 0) return;
    camera.aspect = width / height;
    camera.fov = camera.aspect < 0.8 ? 54 : 40;
    camera.updateProjectionMatrix();
    PATIO_POSE = patioPoseForAspect(camera.aspect);
    if (cameraState.kind === 'patio') applyPose(PATIO_POSE.position, PATIO_POSE.yaw, PATIO_POSE.pitch);
    renderer.setSize(width, height);
    render();
  });
  resize.observe(container);

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    stopTravelLoop();
    patio.setBreeze(null);
    web.clear();
    if (cameraState.kind === 'approaching' || cameraState.kind === 'returning') {
      applyPose(PATIO_POSE.position, PATIO_POSE.yaw, PATIO_POSE.pitch);
      cameraState = { kind: 'patio' };
    }
    contextAvailable = false;
    activePointerId = null;
    canvas.hidden = true;
    syncUiState();
    showError('La vista 3D se ha interrumpido. Recarga la página para recuperar el patio. La explicación y las fuentes siguen disponibles.');
  });

  canvas.addEventListener('webglcontextrestored', () => {
    contextAvailable = true;
    canvas.hidden = false;
    if (errorMessage instanceof HTMLElement) errorMessage.hidden = true;
    syncUiState();
    render();
    if (!prefersReducedMotion() && rafId === 0) rafId = requestAnimationFrame(stepTravel);
  });

  document.querySelectorAll<HTMLInputElement>('input[name="view"]').forEach((input) => {
    input.addEventListener('change', () => {
      if (!input.checked || (input.value !== 'human' && input.value !== 'uv')) return;
      const nextView: View = input.value;
      flower.setView(nextView);
      document.body.dataset.view = nextView;
      if (viewStatus) {
        viewStatus.textContent = nextView === 'uv'
          ? 'Colores explicativos: el contraste UV solo se aplica a los pétalos superiores; la red tiene su propia representación.'
          : 'Referencia humana: los pétalos se ven amarillos. Selecciona «Contraste UV» para ver las dos regiones.';
      }
      render();
    });
  });

  function signalChanged(): void {
    web.update(performance.now(), prefersReducedMotion());
    syncUiState();
    render();
    if (rafId === 0) rafId = requestAnimationFrame(stepTravel);
  }
  function touchSector(sector: Sector): void {
    if (!contextAvailable || cameraState.kind !== 'web') return;
    web.touch(sector, performance.now(), prefersReducedMotion());
    signalChanged();
  }
  document.querySelector('#new-round')?.addEventListener('click', () => {
    if (!contextAvailable || cameraState.kind !== 'web') return;
    web.newRound(performance.now(), prefersReducedMotion());
    signalChanged();
  });
  document.querySelector('#repeat-signal')?.addEventListener('click', () => {
    if (!contextAvailable || cameraState.kind !== 'web') return;
    web.repeat(performance.now(), prefersReducedMotion());
    signalChanged();
  });
  document.querySelectorAll<HTMLInputElement>('input[name="web-view"]').forEach(input => input.addEventListener('change', () => {
    if (!contextAvailable || !input.checked || (input.value !== 'human' && input.value !== 'vibrations')) return;
    web.setView(input.value);
    signalChanged();
  }));
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => {
    if (!contextAvailable) return;
    if (prefersReducedMotion()) patio.setBreeze(null);
    if (prefersReducedMotion() && (cameraState.kind === 'approaching' || cameraState.kind === 'returning')) {
      const target = cameraState.kind === 'returning' ? PATIO_POSE : cameraState.destination === 'web' ? WEB_POSE : FLOWER_POSE;
      const kind = cameraState.kind === 'returning' ? 'patio' : cameraState.destination;
      stopTravelLoop();
      applyPose(target.position, target.yaw, target.pitch);
      cameraState = { kind };
    }
    signalChanged();
  });
  approachButton?.addEventListener('click', () => startApproach());
  webApproach?.addEventListener('click', () => startApproach('web'));
  returnButton?.addEventListener('click', startReturn);
  document.querySelector('#look-left')?.addEventListener('click', () => applyLookDelta(LOOK_STEP_RAD, 0));
  document.querySelector('#look-right')?.addEventListener('click', () => applyLookDelta(-LOOK_STEP_RAD, 0));
  document.querySelector('#look-up')?.addEventListener('click', () => applyLookDelta(0, LOOK_STEP_RAD));
  document.querySelector('#look-down')?.addEventListener('click', () => applyLookDelta(0, -LOOK_STEP_RAD));

  const initialPose = inspection ? INSPECTION_POSES[inspection] : PATIO_POSE;
  applyPose(initialPose.position, initialPose.yaw, initialPose.pitch);
  syncUiState();
  render();
  if (!prefersReducedMotion()) rafId = requestAnimationFrame(stepTravel);
  // Playwright updates the motion media query without firing a change event,
  // so a quiet timer restarts the breeze when motion is allowed again.
  window.setInterval(() => {
    if (!contextAvailable || prefersReducedMotion()) return;
    if (performance.now() - lastFrameAt < 400) return;
    if (rafId !== 0) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(stepTravel);
  }, 200);
}

try {
  mount(viewport);
} catch {
  viewport.querySelector('canvas')?.remove();
  showError('No se ha podido iniciar la vista 3D. Prueba a recargar la página o a usar un navegador con WebGL. Puedes seguir leyendo la explicación y las fuentes.');
}
