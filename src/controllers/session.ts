import {
  ACESFilmicToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { assertNever, type Echo, type Species } from '../shared';
import { sensoryUniforms } from '../umwelt/spectral';
import { createComposer } from '../umwelt/post';
import { createGardenAudio, type AudioFrame } from '../umwelt/audio';
import { createGarden } from '../world/garden';
import { TRANSITION_SECONDS } from '../world/scale';
import { createTimeline, flyPhase, leafEnergy } from '../world/timeline';
import { windAt, windStrength } from '../world/wind';
import { createBee } from './bee';
import { createFlightReplay } from './flight-replay';
import { createHuman } from './human';
import { ControlInput } from './input';
import { copyPose, createPose, mixPose, type Pose } from './pose';
import { createSpider } from './spider';
import { bindHud, bindScienceDrawer, type HudActions } from '../ui/hud';

type Phase =
  | { kind: 'explore'; species: Species }
  | { kind: 'transition'; from: Species; to: Species; start: number; duration: number };

const LOOK = new Vector3();

export function startExperience(viewport: HTMLElement, errorMessage: HTMLElement): void {
  bindScienceDrawer();
  document.body.dataset.species = 'human';
  document.body.dataset.phase = 'explore';
  document.body.dataset.webgl = 'starting';
  document.body.dataset.focus = document.hasFocus() ? 'here' : 'away';
  try {
    mount(viewport, errorMessage);
  } catch {
    document.body.dataset.webgl = 'failed';
    errorMessage.hidden = false;
    errorMessage.textContent = 'No se ha podido iniciar la vista 3D. Prueba a recargar la página o a usar un navegador con WebGL. Puedes seguir leyendo la explicación y las fuentes.';
    document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.hud button, .hud input, #mute').forEach((control) => {
      control.disabled = true;
    });
  }
}

function mount(viewport: HTMLElement, errorMessage: HTMLElement): void {
  const renderer = new WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setClearColor('#efb07a', 1);
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Jardín de tarde. Camina, vuela o recorre la red.');
  viewport.append(canvas);

  const gl = renderer.getContext();
  const software = /swiftshader|llvmpipe|softpipe|software/i.test(rendererLabel(gl));
  const garden = createGarden(software);
  const composer = createComposer(renderer);
  const audio = createGardenAudio();
  const timeline = createTimeline();
  const input = new ControlInput();
  const human = createHuman(garden.bounds, garden.colliders);
  const bee = createBee(garden.perches);
  const replay = createFlightReplay();
  const spider = createSpider(garden.web);
  const camera = new PerspectiveCamera(56, 1, 0.03, 32);
  const rendered = createPose('human', human.pose.position, human.pose.yaw, human.pose.pitch);
  const transitionFrom = createPose('human', human.pose.position, human.pose.yaw, human.pose.pitch);
  let phase: Phase = { kind: 'explore', species: 'human' };
  let flowerFocus = 0.2;
  let layers = false;
  let lens = false;
  let echo: Echo = 'none';
  let pluckAge = -1;
  let pluckDelay = 0.08;
  let pluckFrequency = 210;
  let pluckSharpness = 3.4;
  const pluckAt = new Vector3();
  const heardFly = new Vector3();
  const heardLeaf = new Vector3();
  const gust = new Vector3();
  let contextAvailable = true;
  let clock = performance.now();
  let previous = clock;
  let frameMs = 16;
  let flightTime = 0;
  let focused = document.hasFocus();

  const actions: HudActions = {
    setSpecies(next: Species): void {
      if (!contextAvailable) return;
      exitReplay();
      if (currentSpecies() !== next) replay.stop();
      beginSpecies(next);
    },
    rewind(): void {
      if (!contextAvailable) return;
      exitReplay();
      replay.stop();
      timeline.rewind();
      garden.web.reset(timeline.time, flyPhase(timeline.time));
    },
    scrub(time: number): void {
      if (!contextAvailable) return;
      exitReplay();
      replay.stop();
      timeline.scrub(time);
      garden.web.reset(timeline.time, flyPhase(timeline.time));
    },
    revisit(): void {
      const start = replay.flightStart;
      if (!contextAvailable || start === undefined || !bee.perch || currentSpecies() !== 'human') return;
      human.faceFlower(bee.perch.look);
      actions.scrub(start);
    },
    replay(): void {
      if (!contextAvailable || (!bee.landed && replay.status === 'off')) return;
      if (!replay.start(camera.aspect, reducedNow())) return;
      if (document.pointerLockElement) document.exitPointerLock();
      phase = { kind: 'explore', species: 'human' };
      lens = false;
    },
    toggleLayers(): void {
      if (replay.status === 'off' && currentSpecies() === 'human') layers = !layers;
    },
    setLens(held: boolean): void {
      lens = held && currentSpecies() === 'bee';
    },
    toggleMute(): void {
      if (audio.state === 'locked') audio.unlock();
      else audio.toggleMute();
    },
    pluck(): void {
      if (currentSpecies() === 'spider') input.requestPluck();
    },
    land(): void {
      if (currentSpecies() === 'bee') input.requestLand();
    },
    crouch(): void {
      if (replay.status === 'off' && currentSpecies() === 'human') input.requestCrouchToggle();
    },
  };
  const hud = bindHud(canvas, input, actions);

  const unlock = (event: Event): void => {
    const target = event.target;
    if (target instanceof Element && target.closest('#mute')) return;
    if (event instanceof KeyboardEvent && event.code === 'KeyM') return;
    audio.unlock();
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
  window.addEventListener('blur', () => {
    focused = false;
  });
  window.addEventListener('focus', () => {
    focused = true;
  });

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    contextAvailable = false;
    document.body.dataset.webgl = 'lost';
    canvas.dataset.ready = 'false';
    errorMessage.hidden = false;
    errorMessage.textContent = 'Se interrumpió la vista 3D. Esperando a que el navegador la recupere.';
  });
  canvas.addEventListener('webglcontextrestored', () => {
    contextAvailable = true;
    composer.rebuild();
    document.body.dataset.webgl = 'ok';
    errorMessage.hidden = true;
  });

  const resize = (): void => {
    const width = Math.max(1, viewport.clientWidth);
    const height = Math.max(1, viewport.clientHeight);
    renderer.setPixelRatio(software || width < 800 ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height, false);
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    composer.setSize(Math.floor(width * renderer.getPixelRatio()), Math.floor(height * renderer.getPixelRatio()));
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  };
  resize();
  window.addEventListener('resize', resize);

  const reducedNow = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touchNow = (): boolean => window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 800;

  function currentSpecies(): Species {
    return phase.kind === 'explore' ? phase.species : phase.to;
  }

  function exitReplay(): void {
    if (replay.status === 'off') return;
    replay.stop();
    input.drainEdges();
    input.forward = 0;
    input.strafe = 0;
    input.setLift(0);
    copyPose(human.pose, rendered);
  }

  function beginSpecies(next: Species): void {
    const from = currentSpecies();
    if (phase.kind === 'explore' && from === next) return;
    if (reducedNow()) {
      phase = { kind: 'explore', species: next };
      lens = false;
      return;
    }
    copyPose(rendered, transitionFrom);
    phase = { kind: 'transition', from, to: next, start: clock, duration: TRANSITION_SECONDS * 1000 };
    lens = false;
  }

  function embodiedPose(): Pose {
    const species = currentSpecies();
    switch (species) {
      case 'human':
        return human.pose;
      case 'bee':
        return bee.pose;
      case 'spider':
        return spider.pose;
      default:
        return assertNever(species);
    }
  }

  function frame(now: number): void {
    const dt = Math.min(0.05, Math.max(0, (now - previous) / 1000));
    previous = now;
    clock = now;
    frameMs = frameMs * 0.85 + dt * 1000 * 0.15;
    const reduced = reducedNow();
    try {
      if (contextAvailable) {
        step(dt, reduced);
        renderFrame();
      }
    } catch {
      contextAvailable = false;
      errorMessage.hidden = false;
      errorMessage.textContent = 'Se interrumpió la vista 3D. Esperando a que el navegador la recupere.';
    }
    publish(reduced);
    requestAnimationFrame(frame);
  }

  function step(dt: number, reduced: boolean): void {
    const species = currentSpecies();
    const watching = replay.status !== 'off';
    const showLayers = layers && species === 'human' && !watching;
    const rate = reduced ? 0 : 1;
    if (timeline.advance(dt * rate)) garden.web.reset(timeline.time, flyPhase(timeline.time));
    const phaseName = flyPhase(timeline.time);
    if (phase.kind === 'transition') {
      input.drainEdges();
      const progress = (clock - phase.start) / phase.duration;
      if (progress >= 1) {
        phase = { kind: 'explore', species: phase.to };
        copyPose(embodiedPose(), rendered);
      } else {
        mixPose(transitionFrom, embodiedPose(), progress, rendered);
      }
    }
    if (watching) {
      input.drainEdges();
      replay.step(dt, reduced, camera.aspect);
      copyPose(replay.camera, rendered);
    } else if (phase.kind === 'explore') {
      switch (phase.species) {
        case 'human': {
          human.update(dt, input, reduced);
          const eye = human.pose;
          const focus = flowerPlane(eye.position, eye.yaw, eye.pitch, garden.flowers, true);
          eye.focus += (focus - eye.focus) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
          break;
        }
        case 'bee': {
          const wasLanded = bee.landed;
          replay.record(bee, flightTime, wasLanded, reduced, timeline.time);
          bee.update(dt, input, timeline.time, garden.perches, garden.bounds, reduced);
          flightTime += dt;
          replay.record(bee, flightTime, wasLanded, reduced, timeline.time);
          break;
        }
        case 'spider': {
          const plucked = spider.update(dt, input, phaseName, reduced);
          if (plucked) {
            echo = plucked.echo;
            pluckAge = 0;
            pluckDelay = reduced ? 0.02 : plucked.delay;
            pluckFrequency = plucked.frequency;
            pluckSharpness = plucked.sharpness;
            pluckAt.copy(spider.pose.position);
          }
          break;
        }
        default:
          assertNever(phase.species);
      }
      copyPose(embodiedPose(), rendered);
    }
    if (pluckAge >= 0) {
      pluckAge += dt;
      if (pluckAge > pluckDelay + 1.5) pluckAge = -1;
    }
    const beeFeel = species === 'bee' && phase.kind === 'explore' && !reduced ? bee : null;
    applyCamera(camera, rendered, beeFeel);
    const recordedBee = watching ? replay.actor : species === 'bee' ? undefined : replay.inGarden(timeline.time, reduced);
    garden.update(timeline.time, dt, reduced, species, spider.node(), showLayers, camera, recordedBee);
    const beeVision = visionAmount(phase, lens);
    sensoryUniforms.uBeeVision.value = beeVision;
    sensoryUniforms.uHumanLens.value = lens && species === 'bee' ? 1 : 0;
    sensoryUniforms.uLayers.value = showLayers && !lens ? 1 : 0;
    const embodiedBee = beeVision * (1 - sensoryUniforms.uHumanLens.value);
    sensoryUniforms.uAirspeed.value = embodiedBee > 0.05 && !reduced ? Math.min(1, bee.airspeed / 2.2) * embodiedBee : 0;
    if (species === 'bee') {
      const goal = flowerPlane(rendered.position, rendered.yaw, rendered.pitch, garden.flowers);
      const follow = reduced ? 18 : 3.2;
      flowerFocus += (goal - flowerFocus) * (1 - Math.exp(-dt * follow));
    }
    const showSky = (beeVision > 0.05 || showLayers) && sensoryUniforms.uHumanLens.value < 0.5;
    const lookUp = Math.min(1, Math.max(0, (rendered.pitch - 0.04) / 0.95));
    garden.dome.setVisibility(showSky ? 0.12 + lookUp * 0.72 : 0);
    windAt(timeline.time, rendered.position, gust);
    garden.actors.copyFly(heardFly);
    garden.actors.copyLeaf(heardLeaf);
    const cp = Math.cos(rendered.pitch);
    const audioFrame: AudioFrame = {
      species,
      effort: bee.effort,
      wingRate: bee.wingRate,
      landed: bee.landed,
      wind: windStrength(timeline.time),
      gust: { x: gust.x, y: gust.y, z: gust.z },
      head: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      forward: {
        x: -Math.sin(rendered.yaw) * cp,
        y: Math.sin(rendered.pitch),
        z: -Math.cos(rendered.yaw) * cp,
      },
      time: timeline.time,
      flyPhase: phaseName,
      fly: { x: heardFly.x, y: heardFly.y, z: heardFly.z },
      leaf: { x: heardLeaf.x, y: heardLeaf.y, z: heardLeaf.z },
      leafEnergy: reduced ? 0 : leafEnergy(timeline.time),
      step: spider.step,
      pluckAge,
      pluckDelay,
      pluckFrequency,
      pluckSharpness,
      pluckAt: { x: pluckAt.x, y: pluckAt.y, z: pluckAt.z },
    };
    audio.update(audioFrame);
  }

  function renderFrame(): void {
    const width = window.innerWidth;
    const dofScale = width < 800 ? 0.85 : 1;
    const beeTint = sensoryUniforms.uBeeVision.value * (1 - sensoryUniforms.uHumanLens.value);
    const viewing = currentSpecies();
    const focus = viewing === 'bee' ? flowerFocus : rendered.focus;
    const dof = viewing === 'bee' ? rendered.dof * (0.82 + sensoryUniforms.uAirspeed.value * 0.45) : rendered.dof;
    composer.render(garden.scene, camera, focus, dof * dofScale, rendered.desaturate, beeTint, sensoryUniforms.uAirspeed.value);
  }

  function publish(reduced: boolean): void {
    const species = currentSpecies();
    const phaseKind = phase.kind;
    hud.sync({
      species,
      phase: phaseKind,
      time: timeline.time,
      layers: layers && replay.status === 'off',
      replay: replay.status,
      flightStart: replay.flightStart,
      replayAvailable: species === 'bee' && phaseKind === 'explore' && bee.landed && replay.available,
      lens: lens && species === 'bee',
      landed: bee.landed,
      audio: audio.state,
      echo,
      reduced,
      touch: touchNow(),
      enabled: contextAvailable,
    });
    document.body.dataset.replay = replay.status;
    document.body.dataset.timeline = timeline.time.toFixed(2);
    document.body.dataset.fly = flyPhase(timeline.time);
    document.body.dataset.landed = String(bee.landed);
    document.body.dataset.pluckEcho = echo;
    document.body.dataset.spiderNode = String(spider.node());
    document.body.dataset.beeVision = sensoryUniforms.uBeeVision.value.toFixed(2);
    document.body.dataset.focus = focused ? 'here' : 'away';
    document.body.dataset.quality = window.innerWidth < 800 ? 'mobile' : 'desktop';
    document.body.dataset.webgl = contextAvailable ? 'ok' : 'lost';
    canvas.dataset.pose = `${rendered.position.x.toFixed(3)},${rendered.position.y.toFixed(3)},${rendered.position.z.toFixed(3)},${rendered.yaw.toFixed(3)},${rendered.pitch.toFixed(3)}`;
    canvas.dataset.near = rendered.near.toFixed(4);
    canvas.dataset.far = rendered.far.toFixed(2);
    canvas.dataset.species = species;
    canvas.dataset.frameMs = frameMs.toFixed(2);
    canvas.dataset.post = composer.mode;
    canvas.dataset.uvPetals = String(garden.uvPetals);
    canvas.dataset.drawCalls = String(renderer.info.render.calls);
    canvas.dataset.triangles = String(renderer.info.render.triangles);
    canvas.dataset.geometries = String(renderer.info.memory.geometries);
    canvas.dataset.textures = String(renderer.info.memory.textures);
    canvas.dataset.ready = contextAvailable ? 'true' : 'false';
    if (species === 'bee' || !replay.available) {
      delete canvas.dataset.beePosition;
    } else {
      canvas.dataset.beePosition = garden.actors.bee.position.toArray().map((value) => value.toFixed(4)).join(',');
    }
    if (replay.status === 'off') {
      canvas.setAttribute('aria-label', ariaLabel(species));
    } else {
      canvas.setAttribute('aria-label', 'Repetición del vuelo de la abeja vista junto a la flor.');
    }
  }

  resize();
  requestAnimationFrame(frame);
}

const FLOWER_AHEAD = 0.2;
const FLOWER_MID_PLANE = 0.45;

function flowerPlane(position: Vector3, yaw: number, pitch: number, flowers: readonly Vector3[], walking = false): number {
  const cp = Math.cos(pitch);
  const forwardX = -Math.sin(yaw) * cp;
  const forwardY = Math.sin(pitch);
  const forwardZ = -Math.cos(yaw) * cp;
  let best = Number.POSITIVE_INFINITY;
  for (const flower of flowers) {
    const dx = flower.x - position.x;
    const dy = flower.y - position.y;
    const dz = flower.z - position.z;
    const distance = Math.hypot(dx, dy, dz);
    if (distance < 1e-4) continue;
    const ahead = (dx * forwardX + dy * forwardY + dz * forwardZ) / distance;
    if (ahead < (walking ? 0.87 : FLOWER_AHEAD)) continue;
    if (distance < best) best = distance;
  }
  if (walking) return Math.min(2.25, best);
  if (!Number.isFinite(best)) return FLOWER_MID_PLANE;
  return Math.min(0.58, Math.max(0.045, best));
}

function visionAmount(phase: Phase, lens: boolean): number {
  if (lens) return 0;
  if (phase.kind === 'explore') return phase.species === 'bee' ? 1 : 0;
  const from = phase.from === 'bee' ? 1 : 0;
  const to = phase.to === 'bee' ? 1 : 0;
  const progress = Math.min(1, Math.max(0, (performance.now() - phase.start) / phase.duration));
  return from + (to - from) * progress;
}

function applyCamera(camera: PerspectiveCamera, pose: Pose, bee: { wingPhase: number; effort: number; lean: number; sway: number } | null): void {
  camera.position.copy(pose.position);
  let pitch = pose.pitch;
  if (bee) {
    const tremor = Math.sin(bee.wingPhase) * 0.0034 * bee.effort;
    const buzz = Math.sin(bee.wingPhase * 2) * 0.0012 * bee.effort;
    const rightX = Math.cos(pose.yaw);
    const rightZ = -Math.sin(pose.yaw);
    const lean = Math.max(-1, Math.min(1, bee.lean));
    camera.position.x += rightX * bee.sway * 0.016 + buzz;
    camera.position.z += rightZ * bee.sway * 0.016;
    camera.position.y += tremor;
    pitch += lean * 0.14;
  }
  camera.fov = pose.fov;
  camera.near = pose.near;
  camera.far = pose.far;
  camera.aspect = Math.max(0.2, camera.aspect);
  camera.updateProjectionMatrix();
  LOOK.set(
    camera.position.x - Math.sin(pose.yaw) * Math.cos(pitch),
    camera.position.y + Math.sin(pitch),
    camera.position.z - Math.cos(pose.yaw) * Math.cos(pitch),
  );
  camera.up.set(0, 1, 0);
  camera.lookAt(LOOK);
  camera.updateMatrixWorld();
}

function ariaLabel(species: Species): string {
  switch (species) {
    case 'human':
      return 'Jardín de tarde a escala humana. Camina y, si quieres, muestra las capas de señales.';
    case 'bee':
      return 'Vuelo de abeja. Lejos, contraste y flujo; cerca, la guía ultravioleta. Mantén Tab para la lente humana.';
    case 'spider':
      return 'Araña sobre su red horizontal. Pulsa un hilo para sentir el eco de la presa.';
    default:
      return assertNever(species);
  }
}

function rendererLabel(gl: WebGLRenderingContext): string {
  const extension = gl.getExtension('WEBGL_debug_renderer_info');
  if (!extension) return '';
  return String(gl.getParameter(extension.UNMASKED_RENDERER_WEBGL));
}
