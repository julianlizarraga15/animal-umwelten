import { Vector3 } from 'three';
import type { Collider, YardBounds } from '../world/garden';
import { HUMAN_CROUCH, HUMAN_EYE } from '../world/scale';
import type { ControlInput } from './input';
import { createPose, PITCH_LIMIT, type Pose } from './pose';

const WISH = new Vector3();

export type HumanBody = {
  readonly pose: Pose;
  faceFlower(center: Vector3): void;
  update(dt: number, input: ControlInput, reduced: boolean): void;
};

export function createHuman(bounds: YardBounds, colliders: readonly Collider[]): HumanBody {
  const pose = createPose('human', new Vector3(-0.50, HUMAN_EYE, 1.10), 0.555, -0.46);
  let crouching = false;
  return {
    pose,
    faceFlower(center): void {
      crouching = center.y < (HUMAN_EYE + HUMAN_CROUCH) / 2;
      pose.position.set(center.x + 0.22, crouching ? HUMAN_CROUCH : HUMAN_EYE, center.z + 0.36);
      resolveCollisions(pose.position, bounds, colliders);
      const dx = pose.position.x - center.x;
      const dz = pose.position.z - center.z;
      pose.yaw = Math.atan2(dx, dz);
      pose.pitch = Math.atan2(center.y - pose.position.y, Math.hypot(dx, dz)) - 0.06;
      pose.focus = pose.position.distanceTo(center);
    },
    update(dt: number, input: ControlInput, reduced: boolean): void {
      const look = input.consumeLook();
      pose.yaw -= look.yaw;
      pose.pitch = clamp(pose.pitch - look.pitch, -PITCH_LIMIT, PITCH_LIMIT);
      if (input.consumeCrouchToggle()) crouching = !crouching;
      input.consumePluck();
      input.consumeLand();
      input.consumeOutPulses();
      input.consumeRadialPulses();
      const targetHeight = crouching ? HUMAN_CROUCH : HUMAN_EYE;
      pose.position.y = reduced ? targetHeight : pose.position.y + (targetHeight - pose.position.y) * Math.min(1, dt * 6);
      const speed = crouching ? 0.7 : 1.35;
      WISH.set(
        -Math.sin(pose.yaw) * input.forward + Math.cos(pose.yaw) * input.strafe,
        0,
        -Math.cos(pose.yaw) * input.forward - Math.sin(pose.yaw) * input.strafe,
      );
      if (WISH.lengthSq() > 1) WISH.normalize();
      pose.position.x += WISH.x * speed * dt;
      pose.position.z += WISH.z * speed * dt;
      resolveCollisions(pose.position, bounds, colliders);
    },
  };
}

function resolveCollisions(position: Vector3, bounds: YardBounds, colliders: readonly Collider[]): void {
  position.x = clamp(position.x, bounds.minX, bounds.maxX);
  position.z = clamp(position.z, bounds.minZ, bounds.maxZ);
  for (const collider of colliders) {
    const dx = position.x - collider.x;
    const dz = position.z - collider.z;
    const distance = Math.hypot(dx, dz);
    if (distance < collider.radius && distance > 0.0001) {
      const push = (collider.radius - distance) / distance;
      position.x += dx * push;
      position.z += dz * push;
    }
  }
  position.x = clamp(position.x, bounds.minX, bounds.maxX);
  position.z = clamp(position.z, bounds.minZ, bounds.maxZ);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
