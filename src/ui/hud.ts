import type { ControlInput } from '../controllers/input';
import { assertNever, type Species } from '../shared';
import type { AudioState } from '../umwelt/audio';

export type HudActions = {
  setSpecies(species: Species): void;
  rewind(): void;
  scrub(time: number): void;
  toggleLayers(): void;
  setLens(held: boolean): void;
  toggleMute(): void;
  pluck(): void;
  land(): void;
  crouch(): void;
};

export type HudView = {
  species: Species;
  phase: 'explore' | 'transition';
  time: number;
  layers: boolean;
  lens: boolean;
  landed: boolean;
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
  const crouch = requiredButton('crouch');
  const mute = requiredButton('mute');
  const timeline = requiredInput('timeline');
  const dialog = document.querySelector<HTMLDialogElement>('#science-drawer');
  const hint = requiredElement('hint');
  const readout = requiredElement('timeline-readout');
  const place = requiredElement('place-title');
  let timelineDragging = false;
  let lastHint = '';

  human.addEventListener('click', () => actions.setSpecies('human'));
  bee.addEventListener('click', () => actions.setSpecies('bee'));
  spider.addEventListener('click', () => actions.setSpecies('spider'));
  rewind.addEventListener('click', () => actions.rewind());
  layers.addEventListener('click', () => actions.toggleLayers());
  compare.addEventListener('pointerdown', () => actions.setLens(true));
  compare.addEventListener('pointerup', () => actions.setLens(false));
  compare.addEventListener('pointerleave', () => actions.setLens(false));
  pluck.addEventListener('click', () => actions.pluck());
  land.addEventListener('click', () => actions.land());
  crouch.addEventListener('click', () => actions.crouch());
  mute.addEventListener('click', () => actions.toggleMute());

  timeline.addEventListener('pointerdown', () => {
    timelineDragging = true;
  });
  timeline.addEventListener('pointerup', () => {
    timelineDragging = false;
  });
  timeline.addEventListener('input', () => actions.scrub(Number(timeline.value)));

  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-move]')) {
    const direction = button.dataset.move === 'back' || button.dataset.move === 'down' ? -1 : 1;
    const axis = button.dataset.move === 'left' || button.dataset.move === 'right' ? 'strafe' : 'forward';
    button.addEventListener('pointerdown', () => pressAxis(input, axis, direction));
    button.addEventListener('pointerup', () => releaseAxis(input, axis, direction));
    button.addEventListener('pointerleave', () => releaseAxis(input, axis, direction));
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
    onKey(event, true, input, actions);
  }, true);
  window.addEventListener('keyup', (event) => {
    if (event.target instanceof HTMLInputElement) return;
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
      layers.hidden = view.species !== 'human';
      compare.hidden = view.species !== 'bee';
      pluck.hidden = view.species !== 'spider';
      land.hidden = view.species !== 'bee';
      crouch.hidden = view.species !== 'human';
      layers.setAttribute('aria-pressed', String(view.layers));
      compare.setAttribute('aria-pressed', String(view.lens));
      land.setAttribute('aria-pressed', String(view.landed));
      mute.textContent = muteLabel(view.audio);
      mute.setAttribute('aria-pressed', String(view.audio === 'muted'));
      mute.disabled = view.audio === 'unavailable' || !view.enabled;
      if (!timelineDragging) timeline.value = String(view.time);
      readout.textContent = formatMinute(view.time);
      place.textContent = placeTitle(view.species);
      const hintText = hintFor(view);
      if (hintText !== lastHint) {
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
  if (view.phase === 'transition') return 'Cambiando de cuerpo…';
  if (view.touch) {
    switch (view.species) {
      case 'human':
        return 'Camina y mira con los botones. Agáchate para acercarte a las flores.';
      case 'bee':
        return 'Impulsa, sube y pósate. Mantén la lente humana para comparar.';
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
      return 'W impulsa · Espacio sube · X baja · F pósate · Mantén Tab para la lente humana';
    case 'spider':
      return 'W y S recorren el hilo · A y D cambian de radio · Espacio pulsa';
    default:
      return assertNever(view.species);
  }
}

function placeTitle(species: Species): string {
  switch (species) {
    case 'human':
      return 'Humano · Jardín de la tarde';
    case 'bee':
      return 'Abeja · Contraste y viento';
    case 'spider':
      return 'Araña · La red';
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
