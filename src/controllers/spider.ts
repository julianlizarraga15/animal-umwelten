import { Vector3 } from 'three';
import type { FlyPhase } from '../shared';
import type { PluckVoice, WebGraph } from '../world/web-physics';
import type { ControlInput } from './input';
import { createPose, PITCH_LIMIT, type Pose } from './pose';

const FROM = new Vector3();
const TO = new Vector3();
const SPAN_SECONDS = 0.34;
const EYE = 0.006;

export type SpiderBody = {
  readonly pose: Pose;
  readonly step: number;
  node(): number;
  radial(): number;
  update(dt: number, input: ControlInput, phase: FlyPhase, reduced: boolean): PluckVoice | null;
};

export function createSpider(web: WebGraph): SpiderBody {
  const pose = createPose('spider', new Vector3(), -1.15, -0.26);
  let radial = 0;
  let ring = 0;
  let fromRadial = 0;
  let fromRing = 0;
  let toRadial = 0;
  let toRing = 0;
  let travel = 1;
  let step = 0;

  const nodeOf = (spoke: number, band: number): number => (band === 0 ? web.hub : web.nodeAt(spoke, band));

  const place = (t: number): void => {
    web.copyPosition(nodeOf(fromRadial, fromRing), FROM);
    web.copyPosition(nodeOf(toRadial, toRing), TO);
    const shaped = t * t * (3 - 2 * t);
    pose.position.lerpVectors(FROM, TO, shaped);
    pose.position.y += EYE;
  };

  const begin = (out: number, side: number): void => {
    if (out === 0 && side === 0) return;
    fromRadial = radial;
    fromRing = ring;
    toRadial = radial;
    toRing = ring;
    if (out !== 0) toRing = clamp(ring + out, 0, web.rings);
    else {
      toRadial = (radial + side + web.radials) % web.radials;
      if (ring === 0) toRing = 1;
    }
    if (toRadial === radial && toRing === ring) return;
    travel = 0;
  };

  place(1);
  return {
    pose,
    get step() {
      return step;
    },
    node(): number {
      const band = travel < 0.5 ? fromRing : toRing;
      const spoke = travel < 0.5 ? fromRadial : toRadial;
      return nodeOf(spoke, band);
    },
    radial(): number {
      const band = travel < 0.5 ? fromRing : toRing;
      return band === 0 ? -1 : (travel < 0.5 ? fromRadial : toRadial);
    },
    update(dt, input, phase, reduced): PluckVoice | null {
      const look = input.consumeLook();
      pose.yaw -= look.yaw;
      pose.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pose.pitch - look.pitch));
      input.consumeLand();
      input.consumeCrouchToggle();
      step = Math.max(0, step - dt * 9);
      const tappedOut = Math.sign(input.consumeOutPulses());
      const tappedSide = Math.sign(input.consumeRadialPulses());
      const out = input.forward !== 0 ? Math.sign(input.forward) : tappedOut;
      const side = input.strafe !== 0 ? Math.sign(input.strafe) : tappedSide;
      if (reduced) {
        if (side !== 0) radial = (radial + side + web.radials) % web.radials;
        if (out > 0) ring = Math.min(web.rings, ring + out);
        if (out < 0) ring = Math.max(0, ring + out);
        fromRadial = toRadial = radial;
        fromRing = toRing = ring;
        travel = 1;
        place(1);
      } else {
        if (travel < 1) {
          travel = Math.min(1, travel + dt / SPAN_SECONDS);
          if (travel >= 1) {
            radial = toRadial;
            ring = toRing;
            step = 1;
          }
        }
        if (travel >= 1) begin(out !== 0 ? out : 0, out !== 0 ? 0 : side);
        place(travel);
      }
      if (input.consumePluck()) return web.pluck(this.node(), phase);
      return null;
    },
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
