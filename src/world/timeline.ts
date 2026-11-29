import type { FlyPhase } from '../shared';

export const MINUTE_SECONDS = 60;
export const FLY_LAUNCH = 8;
export const FLY_IMPACT = 36;
export const FLY_STILL = 50;
export const LEAF_FALL_START = 12;
export const LEAF_IMPACT = 18;

export type Timeline = {
  time: number;
  advance(seconds: number): boolean;
  scrub(time: number): void;
  rewind(): void;
};

export function createTimeline(): Timeline {
  return {
    time: 0,
    advance(seconds: number): boolean {
      if (seconds <= 0) return false;
      const next = this.time + seconds;
      const wrapped = next >= MINUTE_SECONDS;
      this.time = wrapped ? next % MINUTE_SECONDS : next;
      return wrapped;
    },
    scrub(time: number): void {
      this.time = Math.min(MINUTE_SECONDS, Math.max(0, time));
      if (this.time === MINUTE_SECONDS) this.time = 0;
    },
    rewind(): void {
      this.time = 0;
    },
  };
}

export function leafEnergy(time: number): number {
  const t = time % MINUTE_SECONDS;
  if (t < LEAF_FALL_START) return 0;
  if (t < LEAF_IMPACT) return 0.35 + 0.65 * ((t - LEAF_FALL_START) / (LEAF_IMPACT - LEAF_FALL_START));
  const settle = t - LEAF_IMPACT;
  if (settle < 1.4) return 1 - settle / 1.4;
  return 0;
}

export function flyPhase(time: number): FlyPhase {
  const t = time % MINUTE_SECONDS;
  if (t < FLY_LAUNCH) return 'waiting';
  if (t < FLY_IMPACT) return 'flying';
  if (t < FLY_STILL) return 'caught';
  return 'still';
}
