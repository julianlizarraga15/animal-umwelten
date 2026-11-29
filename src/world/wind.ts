import { Vector3 } from 'three';

/** Deterministic gusts for the shared minute. Direction is mostly along +X, with a softer lift. */
export function windAt(time: number, position: Vector3, out: Vector3): Vector3 {
  const gust = 0.45 + 0.55 * Math.sin(time * 0.37) ** 2;
  const sway = Math.sin(time * 0.11 + position.z * 0.35);
  out.set(
    0.82 + 0.22 * sway + 0.08 * Math.sin(position.x * 1.7 + time * 0.8),
    0.06 * Math.sin(time * 1.6 + position.x),
    0.22 * Math.cos(time * 0.23 + position.x * 0.4),
  );
  return out.multiplyScalar(gust);
}

export function windStrength(time: number): number {
  return 0.45 + 0.55 * Math.sin(time * 0.37) ** 2;
}
