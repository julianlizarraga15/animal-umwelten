import { Vector3 } from 'three';
import type { Echo, FlyPhase } from '../shared';
import type { WebGraph } from '../world/web-physics';
import type { ControlInput } from './input';
import { createPose, PITCH_LIMIT, type Pose } from './pose';

const EYE = new Vector3();

export type SpiderBody = {
  readonly pose: Pose;
  node(): number;
  radial(): number;
  update(input: ControlInput, phase: FlyPhase): Echo | null;
};

export function createSpider(web: WebGraph): SpiderBody {
  const pose = createPose('spider', new Vector3(), -1.15, -0.26);
  let radial = 0;
  let ring = 0;
  const place = (): void => {
    const node = ring === 0 ? web.hub : web.nodeAt(radial, ring);
    web.copyPosition(node, EYE);
    EYE.y += 0.015;
    pose.position.copy(EYE);
  };
  place();
  return {
    pose,
    node(): number {
      return ring === 0 ? web.hub : web.nodeAt(radial, ring);
    },
    radial(): number {
      return ring === 0 ? -1 : radial;
    },
    update(input: ControlInput, phase: FlyPhase): Echo | null {
      const look = input.consumeLook();
      pose.yaw -= look.yaw;
      pose.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pose.pitch - look.pitch));
      input.consumeLand();
      input.consumeCrouchToggle();
      const outward = input.consumeOutPulses();
      const sideways = input.consumeRadialPulses();
      if (sideways !== 0) radial = (radial + Math.sign(sideways) + web.radials) % web.radials;
      if (outward > 0) ring = Math.min(web.rings, ring + outward);
      if (outward < 0) ring = Math.max(0, ring + outward);
      place();
      if (input.consumePluck()) return web.pluck(ring === 0 ? web.hub : web.nodeAt(radial, ring), phase);
      return null;
    },
  };
}
