import type { Species } from '../shared';

export type BodyScale = {
  readonly fov: number;
  readonly near: number;
  readonly far: number;
  readonly focus: number;
  readonly dof: number;
  readonly desaturate: number;
};

/** Camera clip ranges follow body scale so a 1.65 m walk and an 8 mm perch do not share one near plane. */
export const BODY_SCALE = {
  human: { fov: 48, near: 0.03, far: 32, focus: 0.5, dof: 0.92, desaturate: 0 },
  bee: { fov: 78, near: 0.0022, far: 7.5, focus: 0.2, dof: 0.85, desaturate: 0.04 },
  spider: { fov: 76, near: 0.00085, far: 2.8, focus: 0.042, dof: 0.68, desaturate: 0.45 },
} as const satisfies Record<Species, BodyScale>;

export const HUMAN_EYE = 1.65;
export const HUMAN_CROUCH = 0.9;
export const TRANSITION_SECONDS = 1.35;
