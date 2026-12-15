import type { ReplayStatus } from '../controllers/flight-replay';
import type { ControlInput } from '../controllers/input';
import { assertNever, type Species } from '../shared';
import type { AudioState } from '../umwelt/audio';

export type HudActions = {
  setSpecies(species: Species): void;
  rewind(): void;
  scrub(time: number): void;
  revisit(): void;
  toggleLayers(): void;
  setLens(held: boolean): void;
  toggleMute(): void;
  pluck(): void;
  land(): void;
  replay(): void;
  crouch(): void;
};

export type HudView = {
  species: Species;
  phase: 'explore' | 'transition';
  time: number;
  layers: boolean;
  lens: boolean;
  landed: boolean;
  replay: ReplayStatus;
  flightStart: number | undefined;
  replayAvailable: boolean;
  audio: AudioState;
  echo: string;
  reduced: boolean;
  touch: boolean;
  enabled: boolean;
};

type Direction = 1 | -1;

export function bindScienceDrawer(): void {
  const science = document.querySelector<HTMLButtonElement>('#science-toggle');
  const dialog = document.querySelector<HTMLDialogElement>('#science-drawer');
  science?.addEventListener('click', () => dialog?.showModal());
  document.querySelector('#science-close')?.addEventListener('click', () => dialog?.close());
  dialog?.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}

export function bindHud(canvas: HTMLCanvasElement, input: ControlInput, actions: HudActions): { sync(view: HudView): void } {
  const human = requiredButton('species-human');
  const bee = requiredButton('species-bee');
  const spider = requiredButton('species-spider');
  const rewind = requiredButton('rewind');
  const layers = requiredButton('layers');
  const compare = requiredButton('compare');
  const pluck = requiredButton('pluck');
  const land = requiredButton('land');
  const replay = requiredButton('replay');
  const touchControls = document.querySelector<HTMLElement>('.touch-controls');
  const crouch = requiredButton('crouch');
  const mute = requiredButton('mute');
  const timeline = requiredInput('timeline');
  const dialog = document.querySelector<HTMLDialogElement>('#science-drawer');
  const hint = requiredElement('hint');
  const readout = requiredElement('timeline-readout');
  const landing = requiredButton('landing-marker');
  landing.addEventListener('click', () => actions.revisit());
  const place = requiredElement('place-title');
  let timelineDragging = false;
  let lastHint = '';
  let idleTimer: number | undefined;
  let keyboardNavigation = false;
  window.addEventListener('pointerdown', () => { keyboardNavigation = false; });

  function showHint(): void {
    document.body.dataset.hudIdle = 'false';
    window.clearTimeout(idleTimer);
    idleTimer = window.setTimeout(() => {
      document.body.dataset.hudIdle = 'true';
    }, 6500);
  }

  showHint();
  window.addEventListener('pointerdown', showHint);
  window.addEventListener('keydown', showHint);
  document.querySelector('.hud')?.addEventListener('pointerenter', showHint);

  human.addEventListener('click', () => actions.setSpecies('human'));
  bee.addEventListener('click', () => actions.setSpecies('bee'));
  spider.addEventListener('click', () => actions.setSpecies('spider'));
  rewind.addEventListener('click', () => actions.rewind());
  layers.addEventListener('click', () => actions.toggleLayers());
  compare.addEventListener('pointerdown', () => actions.setLens(true));
  compare.addEventListener('pointerup', () => actions.setLens(false));
  compare.addEventListener('pointerleave', () => actions.setLens(false));
  compare.addEventListener('pointercancel', () => actions.setLens(false));
  compare.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code === 'Enter') actions.setLens(true);
  });
  compare.addEventListener('keyup', () => actions.setLens(false));
  compare.addEventListener('blur', () => actions.setLens(false));
  pluck.addEventListener('click', () => actions.pluck());
  land.addEventListener('click', () => actions.land());
  replay.addEventListener('click', () => actions.replay());
  crouch.addEventListener('click', () => actions.crouch());
  mute.addEventListener('click', () => actions.toggleMute());

  timeline.addEventListener('pointerdown', () => {
    timelineDragging = true;
  });
  timeline.addEventListener('pointerup', () => {
    timelineDragging = false;
  });
  timeline.addEventListener('pointercancel', () => {
    timelineDragging = false;
  });
  timeline.addEventListener('input', () => actions.scrub(Number(timeline.value)));

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-move]')) {
    const direction = button.dataset.move === 'back' || button.dataset.move === 'down' ? -1 : 1;
    const axis = button.dataset.move === 'left' || button.dataset.move === 'right' ? 'strafe' : 'forward';
    button.addEventListener('pointerdown', () => pressAxis(input, axis, direction));
    button.addEventListener('pointerup', () => releaseAxis(input, axis, direction));
    button.addEventListener('pointerleave', () => releaseAxis(input, axis, direction));
    button.addEventListener('pointercancel', () => releaseAxis(input, axis, direction));
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-look]')) {
    button.addEventListener('click', () => nudgeLook(input, button.dataset.look ?? ''));
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    canvas.setPointerCapture(event.pointerId);
    dragX = event.clientX;
    dragY = event.clientY;
  });
  canvas.addEventListener('pointermove', (event) => {
    if (document.pointerLockElement === canvas) {
      input.addLook(event.movementX * 0.0024, event.movementY * 0.002);
      return;
    }
    if (!canvas.hasPointerCapture(event.pointerId)) return;
    input.addLook((event.clientX - dragX) * 0.0032, (event.clientY - dragY) * 0.0026);
    dragX = event.clientX;
    dragY = event.clientY;
  });
  canvas.addEventListener('dblclick', () => {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    else void canvas.requestPointerLock();
  });

  window.addEventListener('keydown', (event) => {
    if (dialog?.open) return;
    if (event.target instanceof HTMLInputElement) return;
    if (event.repeat && event.code !== 'KeyW' && event.code !== 'KeyA' && event.code !== 'KeyS' && event.code !== 'KeyD') return;
    if (event.code === 'Tab') {
      if (event.shiftKey || document.body.dataset.species !== 'bee') keyboardNavigation = true;
      if (keyboardNavigation) return;
    }
    onKey(event, true, input, actions);
  }, true);
  window.addEventListener('keyup', (event) => {
    onKey(event, false, input, actions);
  }, true);

  return {
    sync(view: HudView): void {
      document.querySelectorAll<HTMLButtonElement | HTMLInputElement>('.hud button, .hud input, #mute').forEach((control) => {
        control.disabled = !view.enabled || (control.id === 'mute' && view.audio === 'unavailable');
      });
      human.setAttribute('aria-pressed', String(view.species === 'human'));
      bee.setAttribute('aria-pressed', String(view.species === 'bee'));
      spider.setAttribute('aria-pressed', String(view.species === 'spider'));
      const watching = view.replay !== 'off';
      replay.hidden = watching ? view.reduced : !view.replayAvailable;
      replay.disabled = !view.enabled || view.replay === 'playing';
      const replayLabel = view.reduced ? 'Ver aterrizaje' : view.replay === 'ended' ? 'Volver a ver mi vuelo' : 'Ver mi vuelo';
      if (replay.textContent !== replayLabel) replay.textContent = replayLabel;
      layers.hidden = view.species !== 'human' || watching;
      if (touchControls) touchControls.hidden = watching;
      compare.hidden = view.species !== 'bee';
      pluck.hidden = view.species !== 'spider';
      land.hidden = view.species !== 'bee';
      crouch.hidden = view.species !== 'human' || watching;
      layers.setAttribute('aria-pressed', String(view.layers));
      compare.setAttribute('aria-pressed', String(view.lens));
      land.setAttribute('aria-pressed', String(view.landed));
      const audioLabel = muteLabel(view.audio);
      if (mute.title !== audioLabel) {
        mute.title = audioLabel;
        mute.setAttribute('aria-label', audioLabel);
      }
      mute.setAttribute('aria-pressed', String(view.audio === 'muted'));
      mute.disabled = view.audio === 'unavailable' || !view.enabled;
      const flightStart = view.flightStart;
      landing.hidden = flightStart === undefined || watching || view.species !== 'human' || view.reduced;
      if (!landing.hidden && flightStart !== undefined) landing.style.left = (flightStart / 60 * 100) + '%';
      if (!timelineDragging) timeline.value = String(view.time);
      timeline.style.setProperty('--progress', `${Number(timeline.value) / 60 * 100}%`);
      readout.textContent = formatMinute(view.time);
      place.textContent = watching ? 'Mi vuelo · Vista humana' : placeTitle(view.species);
      const hintText = hintFor(view);
      if (hintText !== lastHint) {
        showHint();
        hint.textContent = hintText;
        lastHint = hintText;
      }
      document.body.dataset.species = view.species;
      document.body.dataset.phase = view.phase;
      document.body.dataset.layers = view.layers ? 'on' : 'off';
      document.body.dataset.humanLens = view.lens ? '1' : '0';
      document.body.dataset.audio = view.audio;
      document.body.dataset.reduced = view.reduced ? 'true' : 'false';
      document.body.dataset.input = view.touch ? 'touch' : 'desktop';
    },
  };
}

let dragX = 0;
let dragY = 0;

function onKey(event: KeyboardEvent, down: boolean, input: ControlInput, actions: HudActions): void {
  const species = document.body.dataset.species;
  if (event.target instanceof HTMLButtonElement && (event.code === 'Space' || event.code === 'Enter')) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  switch (event.code) {
    case 'Digit1':
      if (down) actions.setSpecies('human');
      break;
    case 'Digit2':
      if (down) actions.setSpecies('bee');
      break;
    case 'Digit3':
      if (down) actions.setSpecies('spider');
      break;
    case 'KeyR':
      if (down) actions.rewind();
      break;
    case 'KeyL':
      if (down && species === 'human') actions.toggleLayers();
      break;
    case 'KeyM':
      if (down) actions.toggleMute();
      break;
    case 'Tab':
      if (species === 'bee') {
        event.preventDefault();
        actions.setLens(down);
      }
      break;
    case 'KeyW':
    case 'ArrowUp':
      if (down) input.pressForward(1);
      else input.releaseForward(1);
      break;
    case 'KeyS':
    case 'ArrowDown':
      if (down) input.pressForward(-1);
      else input.releaseForward(-1);
      break;
    case 'KeyA':
    case 'ArrowLeft':
      if (down) input.pressStrafe(-1);
      else input.releaseStrafe(-1);
      break;
    case 'KeyD':
    case 'ArrowRight':
      if (down) input.pressStrafe(1);
      else input.releaseStrafe(1);
      break;
    case 'Space':
      if (event.target instanceof HTMLButtonElement) break;
      if (!down) {
        if (species === 'bee') input.setLift(0);
        break;
      }
      if (species === 'human') actions.crouch();
      else if (species === 'bee') input.setLift(1);
      else if (species === 'spider') actions.pluck();
      break;
    case 'ControlLeft':
    case 'ControlRight':
    case 'KeyX':
      if (species === 'bee') input.setLift(down ? -1 : 0);
      break;
    case 'KeyF':
      if (down && species === 'bee') actions.land();
      break;
    case 'KeyC':
      if (down && species === 'human') actions.crouch();
      break;
    default:
      break;
  }
}

function pressAxis(input: ControlInput, axis: string, direction: Direction): void {
  if (axis === 'strafe') input.pressStrafe(direction);
  else input.pressForward(direction);
}

function releaseAxis(input: ControlInput, axis: string, direction: Direction): void {
  if (axis === 'strafe') input.releaseStrafe(direction);
  else input.releaseForward(direction);
}

function nudgeLook(input: ControlInput, direction: string): void {
  switch (direction) {
    case 'left':
      input.addLook(-0.18, 0);
      break;
    case 'right':
      input.addLook(0.18, 0);
      break;
    case 'up':
      input.addLook(0, -0.12);
      break;
    case 'down':
      input.addLook(0, 0.12);
      break;
    default:
      break;
  }
}

function hintFor(view: HudView): string {
  if (view.replay === 'playing') return 'Mira tu aproximación a la flor. Pulsa Humano para volver al jardín.';
  if (view.replay === 'ended') return 'La abeja se ha posado. Pulsa Humano para volver al jardín.';
  if (view.flightStart !== undefined && view.species === 'human' && !view.reduced && view.phase === 'explore')
    return 'Toca la marca dorada para volver junto a la flor y ver tu vuelo.';
  if (view.phase === 'transition') return 'Cambiando de cuerpo…';
  if (view.touch) {
    switch (view.species) {
      case 'human':
        return 'Arrastra para mirar. Elige un cuerpo para explorar.';
      case 'bee':
        return 'Vuela hacia la flor y pulsa Posarse.';
      case 'spider':
        return 'Recorre los hilos y pulsa para sentir el eco de la mosca.';
      default:
        return assertNever(view.species);
    }
  }
  switch (view.species) {
    case 'human':
      return 'WASD camina · Arrastra para mirar · 2 abeja · 3 araña · L capas · R rebobina';
    case 'bee':
      return 'W impulsa · Espacio sube · X baja · F pósate · Tab lente · Mayús + Tab navegar';
    case 'spider':
      return 'W y S recorren el hilo · A y D cambian de radio · Espacio pulsa';
    default:
      return assertNever(view.species);
  }
}

function placeTitle(species: Species): string {
  switch (species) {
    case 'human':
      return 'Jardín de la tarde';
    case 'bee':
      return 'Contraste y viento';
    case 'spider':
      return 'La red';
    default:
      return assertNever(species);
  }
}

function muteLabel(state: AudioState): string {
  switch (state) {
    case 'locked':
      return 'Sonido';
    case 'on':
      return 'Silencio';
    case 'muted':
      return 'Activar sonido';
    case 'unavailable':
      return 'Sin sonido';
    default:
      return assertNever(state);
  }
}

function formatMinute(time: number): string {
  const seconds = Math.min(59, Math.floor(time));
  return `0:${String(seconds).padStart(2, '0')}`;
}

function requiredButton(id: string): HTMLButtonElement {
  const element = document.querySelector(`#${id}`);
  if (!(element instanceof HTMLButtonElement)) throw new Error(`Falta el botón #${id}.`);
  return element;
}

function requiredInput(id: string): HTMLInputElement {
  const element = document.querySelector(`#${id}`);
  if (!(element instanceof HTMLInputElement)) throw new Error(`Falta el control #${id}.`);
  return element;
}

function requiredElement(id: string): HTMLElement {
  const element = document.querySelector(`#${id}`);
  if (!(element instanceof HTMLElement)) throw new Error(`Falta #${id}.`);
  return element;
}
