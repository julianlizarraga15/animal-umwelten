import { Vector3 } from 'three';
import type { YardBounds } from '../world/garden';
import { windAt } from '../world/wind';
import type { ControlInput } from './input';
import { createPose, PITCH_LIMIT, type Pose } from './pose';

const WIND = new Vector3();
const HOVER = new Vector3();
const LANDING_OFFSET = new Vector3(0, 0.012, 0);

export type BeeBody = {
  readonly pose: Pose;
  landed: boolean;
  thrust: number;
  update(dt: number, input: ControlInput, time: number, flowers: readonly Vector3[], bounds: YardBounds, reduced: boolean): void;
};

export function createBee(flowers: readonly Vector3[]): BeeBody {
  const home = flowers[0] ?? new Vector3();
  const pose = createPose('bee', new Vector3(home.x + 0.18, home.y + 0.09, home.z + 0.18), 0.68, -0.34);
  let landed = false;
  let landing = 0;
  const landingTarget = new Vector3();
  return {
    pose,
    get landed() {
      return landed;
    },
    set landed(next: boolean) {
      landed = next;
    },
    thrust: 0,
    update(dt, input, time, points, bounds, reduced): void {
      const look = input.consumeLook();
      pose.yaw -= look.yaw;
      pose.pitch = clamp(pose.pitch - look.pitch, -PITCH_LIMIT, PITCH_LIMIT);
      input.consumePluck();
      input.consumeCrouchToggle();
      input.consumeOutPulses();
      input.consumeRadialPulses();
      if (input.consumeLand()) landing = reduced ? 1 : 0.001;
      if (landing > 0 && !landed) {
        const nearest = nearestFlower(pose.position, points);
        landingTarget.copy(nearest).add(LANDING_OFFSET);
        landing = reduced ? 1 : Math.min(1, landing + dt / 0.7);
        pose.position.lerp(landingTarget, reduced ? 1 : Math.min(1, dt * 3.2));
        if (landing >= 1) {
          pose.position.copy(landingTarget);
          landed = true;
          landing = 0;
        }
      }
      const thrust = landed ? 0 : input.forward;
      this.thrust = thrust;
      if (!landed) {
        const lift = input.lift;
        const speed = 1.55;
        HOVER.set(
          -Math.sin(pose.yaw) * Math.cos(pose.pitch) * thrust + Math.cos(pose.yaw) * input.strafe,
          Math.sin(pose.pitch) * thrust + lift * 0.8,
          -Math.cos(pose.yaw) * Math.cos(pose.pitch) * thrust - Math.sin(pose.yaw) * input.strafe,
        );
        pose.position.addScaledVector(HOVER, speed * dt);
        if (!reduced) {
          windAt(time, pose.position, WIND);
          pose.position.addScaledVector(WIND, dt * 0.12);
        }
      } else if (Math.abs(input.forward) > 0.2 || Math.abs(input.lift) > 0.2) {
        landed = false;
      }
      pose.position.x = clamp(pose.position.x, bounds.minX, bounds.maxX);
      pose.position.z = clamp(pose.position.z, bounds.minZ, bounds.maxZ);
      pose.position.y = clamp(pose.position.y, 0.08, 2.45);
    },
  };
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
