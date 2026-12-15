import { Vector3 } from 'three';
import type { FlowerPerch, YardBounds } from '../world/garden';
import { windAt } from '../world/wind';
import type { ControlInput } from './input';
import { createPose, lerpAngle, PITCH_LIMIT, type Pose } from './pose';

const WIND = new Vector3();
const WISH = new Vector3();
const TARGET = new Vector3();
const FORWARD = new Vector3();
const RIGHT = new Vector3();
const PREVIOUS = new Vector3();
const ANCHOR = new Vector3();
const BRACE = new Vector3();
const PERCH_UP = new Vector3(0, 1, 0);
const SETTLE_POINTS = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
let settleStops = 2;

const BURST_SPEED = 2.45;
const BURST_RESPONSE = 6.2;
const HOVER_RESPONSE = 1.15;
const WIND_DRIFT = 0.92;
const WIND_WHILE_BURSTING = 0.34;
const GATE_ANGLE = (55 * Math.PI) / 180;
const HEAD_AXIAL = 0.045;
const HEAD_RADIAL = 0.09;
const APPROACH_AXIAL = 0.2;
const DEPART_THRESHOLD = 0.2;
const LAUNCH_SPEED = 0.55;
const REDUCED_HOP = 0.12;

export type BeeBody = {
  readonly pose: Pose;
  landed: boolean;
  readonly perch: FlowerPerch | null;
  thrust: number;
  readonly effort: number;
  readonly airspeed: number;
  readonly lean: number;
  readonly sway: number;
  readonly wingPhase: number;
  readonly wingRate: number;
  update(dt: number, input: ControlInput, time: number, perches: readonly FlowerPerch[], bounds: YardBounds, reduced: boolean): void;
};

export function createBee(perches: readonly FlowerPerch[]): BeeBody {
  const home = perches[0]?.look ?? new Vector3();
  const pose = createPose('bee', new Vector3(home.x + 0.18, home.y + 0.09, home.z + 0.18), 0.68, -0.34);
  const velocity = new Vector3();
  let landed = false;
  let settling = false;
  let settleTime = 0;
  let settleDuration = 0.5;
  let settleYaw = 0;
  let settlePitch = 0;
  let effort = 0.62;
  let lean = 0;
  let sway = 0;
  let wingPhase = 0;
  let thrust = 0;
  let active: FlowerPerch | null = null;

  const settleWings = (dt: number, bursting: boolean): void => {
    const goal = landed ? 0.045 : bursting ? 0.74 + clamp(velocity.length() / BURST_SPEED, 0, 1) * 0.26 : 0.64;
    effort += (goal - effort) * Math.min(1, dt * 5);
    wingPhase = (wingPhase + dt * (172 + effort * 86) * Math.PI * 2) % (Math.PI * 8);
  };

  const commit = (perch: FlowerPerch): void => {
    active = perch;
    pose.position.copy(perch.eye);
    aimAt(pose, perch.eye, perch.look);
    ANCHOR.copy(perch.eye);
    PERCH_UP.copy(perch.up);
    velocity.set(0, 0, 0);
    BRACE.set(0, 0, 0);
    landed = true;
    settling = false;
  };

  const depart = (input: ControlInput, reduced: boolean): void => {
    const thrustOff = input.forward > DEPART_THRESHOLD;
    landed = false;
    settling = false;
    if (reduced) {
      pose.position.addScaledVector(PERCH_UP, REDUCED_HOP);
      if (thrustOff) aimAlong(pose, PERCH_UP);
      velocity.set(0, 0, 0);
      return;
    }
    if (thrustOff) aimAlong(pose, PERCH_UP);
    heading(pose, FORWARD, RIGHT);
    velocity.addScaledVector(FORWARD, LAUNCH_SPEED);
    if (!thrustOff) velocity.y += Math.max(0, input.lift) * 0.35;
  };

  return {
    pose,
    get landed() {
      return landed;
    },
    get perch() {
      return landed ? active : null;
    },
    set landed(next: boolean) {
      landed = next;
      if (next) settling = false;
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
      const landPressed = input.consumeLand();
      if (reduced) {
        velocity.set(0, 0, 0);
        lean = 0;
        sway = 0;
        if (settling && active) commit(active);
        if (landPressed && !landed) {
          const perch = choosePerch(pose, points);
          if (perch) commit(perch);
        }
        if (landed && departing(input)) depart(input, true);
        effort = landed ? 0.04 : 0.4;
        settleWings(dt, false);
        clampPosition(pose, bounds);
        return;
      }
      if (settling && active) {
        settleTime += dt;
        const progress = smoothstep(Math.min(1, settleTime / settleDuration));
        placeOnRoute(progress, pose.position);
        pose.yaw = lerpAngle(settleYaw, yawToward(active.eye, active.look), progress);
        pose.pitch = clamp(settlePitch + (pitchToward(active.eye, active.look) - settlePitch) * progress, -PITCH_LIMIT, PITCH_LIMIT);
        velocity.set(0, 0, 0);
        if (progress >= 1) commit(active);
        clampPosition(pose, bounds);
        settleWings(dt, false);
        return;
      }
      if (landPressed && !landed) {
        const perch = choosePerch(pose, points);
        if (perch) {
          active = perch;
          settling = true;
          settleTime = 0;
          settleDuration = clamp(0.5 + pose.position.distanceTo(perch.eye) * 0.22, 0.5, 1.2);
          settleYaw = pose.yaw;
          settlePitch = pose.pitch;
          writeRoute(pose.position, perch);
        }
      }
      if (settling) {
        clampPosition(pose, bounds);
        settleWings(dt, false);
        return;
      }
      if (landed) {
        windAt(time, pose.position, WIND);
        BRACE.lerp(TARGET.copy(WIND).multiplyScalar(0.011), 1 - Math.exp(-dt * 4));
        pose.position.copy(ANCHOR).add(BRACE);
        velocity.multiplyScalar(Math.exp(-dt * 6));
        lean = damp(lean, input.forward * 0.02, dt);
        sway = damp(sway, 0, dt);
        if (departing(input)) depart(input, false);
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
      clampPosition(pose, bounds);
      settleWings(dt, !landed && !settling && stick(input) > 0.15);
    },
  };
}

function choosePerch(pose: Pose, perches: readonly FlowerPerch[]): FlowerPerch | null {
  heading(pose, FORWARD, RIGHT);
  let best: FlowerPerch | null = null;
  let bestMiss = Infinity;
  for (const perch of perches) {
    WISH.copy(perch.look).sub(pose.position);
    const distance = WISH.length();
    const angle = distance <= 1e-5 ? 0 : Math.acos(clamp(FORWARD.dot(WISH.multiplyScalar(1 / distance)), -1, 1));
    if (angle > GATE_ANGLE) continue;
    // Aim at the whole bloom. A nearby petal can overlap a distant disk.
    const miss = Math.max(0, angle - Math.atan2(0.055, distance));
    if (miss >= bestMiss) continue;
    best = perch;
    bestMiss = miss;
  }
  return best;
}

function writeRoute(from: Vector3, perch: FlowerPerch): void {
  SETTLE_POINTS[0].copy(from);
  if (!segmentHits(from, perch.eye, perch)) {
    SETTLE_POINTS[1].copy(perch.eye);
    settleStops = 2;
    return;
  }
  const above = SETTLE_POINTS[2];
  above.copy(perch.look).addScaledVector(perch.up, APPROACH_AXIAL);
  if (!segmentHits(from, above, perch) && !segmentHits(above, perch.eye, perch)) {
    SETTLE_POINTS[1].copy(above);
    SETTLE_POINTS[2].copy(perch.eye);
    settleStops = 3;
    return;
  }
  WISH.copy(from).sub(perch.look);
  const radial = TARGET.copy(WISH).addScaledVector(perch.up, -WISH.dot(perch.up));
  if (radial.lengthSq() < 1e-8) {
    radial.set(-perch.up.z, 0, perch.up.x);
    if (radial.lengthSq() < 1e-8) radial.set(1, 0, 0);
  }
  radial.normalize();
  const aside = SETTLE_POINTS[1];
  for (const radius of [0.18, 0.32, 0.5]) {
    aside.copy(above).addScaledVector(radial, radius);
    if (!segmentHits(from, aside, perch)) {
      SETTLE_POINTS[2].copy(above);
      SETTLE_POINTS[3].copy(perch.eye);
      settleStops = 4;
      return;
    }
  }
  SETTLE_POINTS[1].copy(above);
  SETTLE_POINTS[2].copy(perch.eye);
  settleStops = 3;
}

function placeOnRoute(progress: number, out: Vector3): void {
  const last = SETTLE_POINTS[settleStops - 1];
  if (!last || progress >= 1) {
    if (last) out.copy(last);
    return;
  }
  const segments = settleStops - 1;
  const scaled = progress * segments;
  const index = Math.min(segments - 1, Math.floor(scaled));
  const next = SETTLE_POINTS[index + 1];
  const current = SETTLE_POINTS[index];
  if (!current || !next) return;
  out.lerpVectors(current, next, scaled - index);
}

function segmentHits(from: Vector3, to: Vector3, perch: FlowerPerch): boolean {
  const steps = Math.max(2, Math.ceil(from.distanceTo(to) / 0.02));
  for (let step = 0; step <= steps; step += 1) {
    BRACE.copy(from).lerp(to, step / steps);
    if (insideHead(BRACE, perch)) return true;
  }
  return false;
}

function insideHead(point: Vector3, perch: FlowerPerch): boolean {
  PREVIOUS.copy(point).sub(perch.look);
  const axial = PREVIOUS.dot(perch.up);
  const radialSq = PREVIOUS.lengthSq() - axial * axial;
  return Math.abs(axial) < HEAD_AXIAL && radialSq < HEAD_RADIAL * HEAD_RADIAL;
}

function departing(input: ControlInput): boolean {
  return Math.abs(input.forward) > DEPART_THRESHOLD || Math.abs(input.lift) > DEPART_THRESHOLD || Math.abs(input.strafe) > DEPART_THRESHOLD;
}

function aimAt(pose: Pose, eye: Vector3, look: Vector3): void {
  WISH.copy(look).sub(eye);
  aimAlong(pose, WISH);
}

function aimAlong(pose: Pose, direction: Vector3): void {
  pose.yaw = yawTowardVector(direction);
  pose.pitch = clamp(pitchTowardVector(direction), -PITCH_LIMIT, PITCH_LIMIT);
}

function yawToward(eye: Vector3, look: Vector3): number {
  return yawTowardVector(WISH.copy(look).sub(eye));
}

function pitchToward(eye: Vector3, look: Vector3): number {
  return pitchTowardVector(WISH.copy(look).sub(eye));
}

function yawTowardVector(direction: Vector3): number {
  return Math.atan2(-direction.x, -direction.z);
}

function pitchTowardVector(direction: Vector3): number {
  const length = direction.length();
  if (length <= 1e-5) return 0;
  return Math.asin(clamp(direction.y / length, -1, 1));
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

function smoothstep(value: number): number {
  return value * value * (3 - 2 * value);
}

function clampPosition(pose: Pose, bounds: YardBounds): void {
  pose.position.x = clamp(pose.position.x, bounds.minX, bounds.maxX);
  pose.position.z = clamp(pose.position.z, bounds.minZ, bounds.maxZ);
  pose.position.y = clamp(pose.position.y, 0.05, 2.5);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
