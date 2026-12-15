import { Vector3 } from 'three';
import { MINUTE_SECONDS } from '../world/timeline';
import type { BeeBody } from './bee';
import { createPose, lerpAngle } from './pose';
import type { FlowerPerch } from '../world/garden';

export type ReplayStatus = 'off' | 'playing' | 'ended';

export type BeeFlightFrame = {
  position: Vector3;
  yaw: number;
  pitch: number;
  wingPhase: number;
};

type Sample = BeeFlightFrame & { time: number };
type Take = { samples: Sample[]; perch: FlowerPerch; snapLanding: boolean; landingTime: number };

const WINDOW_SECONDS = 3;
const SAMPLE_INTERVAL = 1 / 60;
const MIN_PLAYBACK_SECONDS = 2.4;
const TOUCHDOWN_SECONDS = 0.2;

export function createFlightReplay() {
  const camera = createPose('human', new Vector3(), 0, 0);
  const actor: BeeFlightFrame = { position: new Vector3(), yaw: 0, pitch: 0, wingPhase: 0 };
  let samples: Sample[] = [];
  let take: Take | null = null;
  let status: ReplayStatus = 'off';
  let time = 0;

  let rate = 1;
  const view = new Vector3();
  const center = new Vector3();

  function sampleAt(current: Take, at: number, reduced: boolean): BeeFlightFrame {
    const samples = current.samples;
    const last = samples[samples.length - 1];
    if (at >= last.time) {
      actor.position.copy(last.position);
      actor.yaw = last.yaw;
      actor.pitch = last.pitch;
      actor.wingPhase = 0;
      return actor;
    }
    let cursor = 0;
    while (samples[cursor + 1].time <= at) cursor++;
    const from = samples[cursor];
    const to = samples[cursor + 1];
    const t = (at - from.time) / (to.time - from.time);
    actor.position.lerpVectors(from.position, to.position, t);
    actor.yaw = lerpAngle(from.yaw, to.yaw, t);
    actor.pitch = from.pitch + (to.pitch - from.pitch) * t;
    actor.wingPhase = reduced ? 0 : (from.wingPhase + t * (to.time - from.time) * 210 * Math.PI * 2);
    return actor;
  }

  function updateActor(current: Take, reduced: boolean): void {
    sampleAt(current, time, reduced);
    if (time >= current.samples[current.samples.length - 1].time) status = 'ended';
  }

  function frameApproach({ samples }: Take, aspect: number): void {
    const last = samples[samples.length - 1];
    const remaining = Math.max(0, last.time - time);
    const t = Math.min(1, remaining / 0.38);
    const wide = t * t * (3 - 2 * t);
    // Let the bee move across the frame during a turn, then settle on the disk.
    center.set(0, 0, 0);
    let weight = 0;
    for (const sample of samples) {
      const w = Math.max(0, 1 - Math.abs(sample.time - time) / 0.18);
      center.addScaledVector(sample.position, w);
      weight += w;
    }
    if (weight) center.multiplyScalar(1 / weight);
    else center.copy(actor.position);
    center.sub(actor.position).clampLength(0, 0.065).multiplyScalar(wide).add(actor.position);
    camera.focus = (0.105 + 0.235 * wide) / Math.max(0.68, Math.min(1, aspect));
    camera.position.copy(center).addScaledVector(view, camera.focus);
  }

  return {
    camera,
    actor,
    get status(): ReplayStatus { return status; },
    get available(): boolean { return take !== null; },

    get flightStart(): number | undefined {
      if (!take || take.snapLanding) return undefined;
      const { samples, landingTime } = take;
      const duration = samples[samples.length - 1].time - samples[0].time;
      return (landingTime - duration + MINUTE_SECONDS) % MINUTE_SECONDS;
    },

    inGarden(minute: number, reduced: boolean): BeeFlightFrame | undefined {
      if (!take) return undefined;
      const { samples, landingTime, snapLanding } = take;
      const end = samples[samples.length - 1].time;
      const duration = snapLanding ? 0 : end - samples[0].time;
      // A flight can begin at 59 s and land after the minute wraps.
      let remaining = landingTime - minute;
      if (remaining < 0 && remaining + MINUTE_SECONDS <= duration) remaining += MINUTE_SECONDS;
      if (remaining > duration) return undefined;
      return sampleAt(take, Math.max(samples[0].time, end - remaining), reduced);
    },

    record(bee: BeeBody, now: number, wasLanded: boolean, reduced: boolean, minute: number): void {
      if (wasLanded && bee.landed) return;
      if (wasLanded) {
        take = null;
        samples = [];
      }
      const perch = bee.perch;
      const last = samples[samples.length - 1];
      if (!perch && last && now - last.time < SAMPLE_INTERVAL) return;
      if (last && now === last.time) samples.pop();
      const { position, yaw, pitch } = bee.pose;
      samples.push({ time: now, position: position.clone(), yaw, pitch, wingPhase: bee.wingPhase });
      while (samples.length > 1 && samples[0].time < now - WINDOW_SECONDS) samples.shift();
      if (!perch) return;
      const clip = samples;
      const touchdown = clip[clip.length - 1];
      const heading = new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      heading.addScaledVector(perch.up, -heading.dot(perch.up)).normalize();
      const contact = perch.contact.clone().addScaledVector(perch.up, 0.0034);
      const eyeOffset = contact.sub(perch.eye);
      const contactYaw = Math.atan2(-heading.x, -heading.z);
      const contactPitch = Math.asin(heading.y);
      for (const sample of clip) {
        const t = reduced && sample !== touchdown ? 0 : Math.max(0, 1 - (now - sample.time) / TOUCHDOWN_SECONDS);
        const settle = t * t * (3 - 2 * t);
        sample.position.addScaledVector(eyeOffset, settle);
        sample.yaw = lerpAngle(sample.yaw, contactYaw, settle);
        sample.pitch += (contactPitch - sample.pitch) * settle;
      }
      take = { samples: clip, perch, snapLanding: reduced, landingTime: minute };
      samples = [];
    },

    start(aspect: number, reduced: boolean): boolean {
      if (!take || status === 'playing') return false;
      const { samples, perch } = take;
      const duration = samples[samples.length - 1].time - samples[0].time;
      rate = Math.min(1, duration / MIN_PLAYBACK_SECONDS);
      view.subVectors(samples[0].position, perch.look).cross(perch.up);
      if (view.lengthSq() < 1e-6) view.set(1, 0, 0);
      view.normalize().addScaledVector(perch.up, 0.8).normalize();
      camera.yaw = Math.atan2(view.x, view.z);
      camera.pitch = -Math.asin(view.y);
      camera.dof = 1.15;
      time = take.samples[0].time;
      status = 'playing';
      if (reduced || take.snapLanding) time = samples[samples.length - 1].time;
      updateActor(take, reduced);
      frameApproach(take, aspect);
      return true;
    },

    step(dt: number, reduced: boolean, aspect: number): void {
      if (!take || status !== 'playing') return;
      time = reduced ? take.samples[take.samples.length - 1].time : time + dt * rate;
      updateActor(take, reduced);
      frameApproach(take, aspect);
    },

    stop(): void {
      status = 'off';
      samples = [];
    },
  };
}
