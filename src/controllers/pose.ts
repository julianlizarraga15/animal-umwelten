import { Vector3 } from 'three';
import type { Species } from '../shared';
import { BODY_SCALE } from '../world/scale';

export type Pose = {
  position: Vector3;
  yaw: number;
  pitch: number;
  fov: number;
  near: number;
  far: number;
  focus: number;
  dof: number;
  desaturate: number;
};

export function createPose(species: Species, position: Vector3, yaw: number, pitch: number): Pose {
  const scale = BODY_SCALE[species];
  return {
    position: position.clone(),
    yaw,
    pitch,
    fov: scale.fov,
    near: scale.near,
    far: scale.far,
    focus: scale.focus,
    dof: scale.dof,
    desaturate: scale.desaturate,
  };
}

export function copyPose(from: Pose, to: Pose): Pose {
  to.position.copy(from.position);
  to.yaw = from.yaw;
  to.pitch = from.pitch;
  to.fov = from.fov;
  to.near = from.near;
  to.far = from.far;
  to.focus = from.focus;
  to.dof = from.dof;
  to.desaturate = from.desaturate;
  return to;
}

export function mixPose(from: Pose, to: Pose, progress: number, out: Pose): Pose {
  const t = progress * progress * progress * (progress * (progress * 6 - 15) + 10);
  out.position.lerpVectors(from.position, to.position, t);
  out.yaw = lerpAngle(from.yaw, to.yaw, t);
  out.pitch = from.pitch + (to.pitch - from.pitch) * t;
  out.fov = from.fov + (to.fov - from.fov) * t;
  out.near = Math.exp(Math.log(from.near) * (1 - t) + Math.log(to.near) * t);
  out.far = Math.exp(Math.log(from.far) * (1 - t) + Math.log(to.far) * t);
  out.focus = from.focus + (to.focus - from.focus) * t;
  out.dof = from.dof + (to.dof - from.dof) * t;
  out.desaturate = from.desaturate + (to.desaturate - from.desaturate) * t;
  return out;
}

export function lerpAngle(from: number, to: number, t: number): number {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * t;
}

export const PITCH_LIMIT = 1.35;
