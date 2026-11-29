import { Vector3 } from 'three';
import type { YardBounds } from '../world/garden';
import { windAt } from '../world/wind';
import type { ControlInput } from './input';
import { createPose, PITCH_LIMIT, type Pose } from './pose';

const WIND = new Vector3();
const WISH = new Vector3();
const TARGET = new Vector3();
const FORWARD = new Vector3();
const RIGHT = new Vector3();
const PREVIOUS = new Vector3();
const ANCHOR = new Vector3();
const BRACE = new Vector3();
const LANDING_OFFSET = new Vector3(0, 0.012, 0);

const BURST_SPEED = 2.45;
const BURST_RESPONSE = 6.2;
const HOVER_RESPONSE = 1.15;
const WIND_DRIFT = 0.92;
const WIND_WHILE_BURSTING = 0.34;
const LAND_ARRIVE = 0.02;

export type BeeBody = {
  readonly pose: Pose;
  landed: boolean;
  thrust: number;
  readonly effort: number;
  readonly airspeed: number;
  readonly lean: number;
  readonly sway: number;
  readonly wingPhase: number;
  readonly wingRate: number;
  update(dt: number, input: ControlInput, time: number, flowers: readonly Vector3[], bounds: YardBounds, reduced: boolean): void;
};

export function createBee(flowers: readonly Vector3[]): BeeBody {
  const home = flowers[0] ?? new Vector3();
  const pose = createPose('bee', new Vector3(home.x + 0.18, home.y + 0.09, home.z + 0.18), 0.68, -0.34);
  const velocity = new Vector3();
  let landed = false;
  let landing = false;
  let effort = 0.62;
  let lean = 0;
  let sway = 0;
  let wingPhase = 0;
  let thrust = 0;

  const settle = (dt: number, bursting: boolean): void => {
    const goal = landed ? 0.045 : bursting ? 0.74 + clamp(velocity.length() / BURST_SPEED, 0, 1) * 0.26 : 0.64;
    effort += (goal - effort) * Math.min(1, dt * 5);
    wingPhase = (wingPhase + dt * (172 + effort * 86) * Math.PI * 2) % (Math.PI * 8);
  };

  return {
    pose,
    get landed() {
      return landed;
    },
    set landed(next: boolean) {
      landed = next;
      if (next) landing = false;
    },
    get thrust() {
      return thrust;
    },
    set thrust(next: number) {
      thrust = next;
    },
    get effort() {
      return effort;
    },
    get airspeed() {
      return velocity.length();
    },
    get lean() {
      return lean;
    },
    get sway() {
      return sway;
    },
    get wingPhase() {
      return wingPhase;
    },
    get wingRate() {
      return 172 + effort * 86;
    },
    update(dt, input, time, points, bounds, reduced): void {
      const look = input.consumeLook();
      pose.yaw -= look.yaw;
      pose.pitch = clamp(pose.pitch - look.pitch, -PITCH_LIMIT, PITCH_LIMIT);
      input.consumePluck();
      input.consumeCrouchToggle();
      input.consumeOutPulses();
      input.consumeRadialPulses();
      thrust = input.forward;
      if (input.consumeLand()) landing = true;
      if (reduced) {
        velocity.set(0, 0, 0);
        lean = 0;
        sway = 0;
        if (landing) {
          pose.position.copy(anchorOn(nearestFlower(pose.position, points)));
          landed = true;
          landing = false;
        }
        effort = landed ? 0.04 : 0.4;
        settle(dt, false);
        return;
      }
      if (landing && !landed) {
        const flower = anchorOn(nearestFlower(pose.position, points));
        seekPoint(pose, velocity, flower, dt);
        lean = damp(lean, 0.04, dt);
        sway = damp(sway, 0, dt);
        if (pose.position.distanceTo(flower) < LAND_ARRIVE) {
          pose.position.copy(flower);
          velocity.multiplyScalar(0.12);
          BRACE.set(0, 0, 0);
          landed = true;
          landing = false;
        }
      } else if (landed) {
        windAt(time, pose.position, WIND);
        BRACE.lerp(TARGET.copy(WIND).multiplyScalar(0.011), 1 - Math.exp(-dt * 4));
        pose.position.copy(ANCHOR).add(BRACE);
        velocity.multiplyScalar(Math.exp(-dt * 6));
        lean = damp(lean, input.forward * 0.02, dt);
        sway = damp(sway, 0, dt);
        if (Math.abs(input.forward) > 0.2 || Math.abs(input.lift) > 0.2 || Math.abs(input.strafe) > 0.2) {
          landed = false;
          heading(pose, FORWARD, RIGHT);
          velocity.addScaledVector(FORWARD, 0.55);
          velocity.y += Math.max(0, input.lift) * 0.35;
        }
      } else {
        const amount = stick(input);
        heading(pose, FORWARD, RIGHT);
        windAt(time, pose.position, WIND);
        PREVIOUS.copy(velocity);
        if (amount > 0.15) {
          WISH.set(0, 0, 0);
          WISH.addScaledVector(FORWARD, input.forward);
          WISH.addScaledVector(RIGHT, input.strafe);
          WISH.y += input.lift * 0.85;
          if (WISH.lengthSq() > 1e-6) WISH.normalize();
          TARGET.copy(WISH).multiplyScalar(BURST_SPEED * Math.min(1, amount));
          TARGET.addScaledVector(WIND, WIND_WHILE_BURSTING);
          seek(velocity, TARGET, BURST_RESPONSE, dt);
        } else {
          TARGET.copy(WIND).multiplyScalar(WIND_DRIFT);
          seek(velocity, TARGET, HOVER_RESPONSE, dt);
        }
        pose.position.addScaledVector(velocity, dt);
        WISH.copy(velocity).sub(PREVIOUS);
        lean = damp(lean, dotHorizontal(WISH, FORWARD) * 8, dt);
        sway = damp(sway, dotHorizontal(WISH, RIGHT) * 8, dt);
      }
      pose.position.x = clamp(pose.position.x, bounds.minX, bounds.maxX);
      pose.position.z = clamp(pose.position.z, bounds.minZ, bounds.maxZ);
      pose.position.y = clamp(pose.position.y, 0.05, 2.5);
      settle(dt, !landed && !landing && stick(input) > 0.15);
    },
  };
}

function seekPoint(pose: Pose, velocity: Vector3, point: Vector3, dt: number): void {
  WISH.copy(point).sub(pose.position);
  const distance = WISH.length();
  if (distance > 1e-5) WISH.multiplyScalar(1 / distance);
  TARGET.copy(WISH).multiplyScalar(clamp(distance * 2.1, 0.22, 1.35));
  seek(velocity, TARGET, 5.4, dt);
  pose.position.addScaledVector(velocity, dt);
}

function anchorOn(flower: Vector3): Vector3 {
  return ANCHOR.copy(flower).add(LANDING_OFFSET);
}

function heading(pose: Pose, forward: Vector3, right: Vector3): void {
  const cp = Math.cos(pose.pitch);
  forward.set(-Math.sin(pose.yaw) * cp, Math.sin(pose.pitch), -Math.cos(pose.yaw) * cp);
  right.set(Math.cos(pose.yaw), 0, -Math.sin(pose.yaw));
}

function seek(velocity: Vector3, target: Vector3, response: number, dt: number): void {
  velocity.lerp(target, 1 - Math.exp(-response * dt));
}

function stick(input: ControlInput): number {
  return Math.hypot(input.forward, input.strafe, input.lift);
}

function dotHorizontal(vector: Vector3, axis: Vector3): number {
  return vector.x * axis.x + vector.z * axis.z;
}

function damp(current: number, goal: number, dt: number): number {
  return current + (goal - current) * Math.min(1, dt * 8);
}

function nearestFlower(position: Vector3, flowers: readonly Vector3[]): Vector3 {
  let best = flowers[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const flower of flowers) {
    const distance = position.distanceToSquared(flower);
    if (distance < bestDistance) {
      best = flower;
      bestDistance = distance;
    }
  }
  return best ?? position;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
