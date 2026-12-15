import { Vector3 } from 'three';
import type { Echo, FlyPhase } from '../shared';

export type PluckVoice = {
  echo: Echo;
  delay: number;
  frequency: number;
  sharpness: number;
};
import { LEAF_IMPACT } from './timeline';
import { windAt } from './wind';

export const WEB_RADIALS = 18;
export const WEB_RINGS = 12;
export const WEB_RADIUS = 0.125;

const HUB = 0;

export type WebGraph = {
  readonly hub: number;
  readonly radials: number;
  readonly rings: number;
  readonly flyRadial: number;
  readonly flyRing: number;
  readonly leafRadial: number;
  nodeAt(radial: number, ring: number): number;
  neighbors(node: number): readonly number[];
  radialOf(node: number): number;
  copyPosition(node: number, out: Vector3): Vector3;
  step(dt: number, time: number, spiderNode: number, phase: FlyPhase, reduced: boolean): void;
  reset(time: number, phase: FlyPhase): void;
  pluck(node: number, phase: FlyPhase): PluckVoice;
  echo(): Echo;
  pulse(node: number): number;
  displacement(node: number): number;
  forEachEdge(visit: (a: number, b: number, index: number) => void): void;
};

export function createWeb(center: Vector3): WebGraph {
  const radials = WEB_RADIALS;
  const rings = WEB_RINGS;
  const count = 1 + radials * rings;
  const rest = new Float32Array(count * 3);
  const position = new Float32Array(count * 3);
  const previous = new Float32Array(count * 3);
  const inverseMass = new Float32Array(count);
  const neighbors: number[][] = Array.from({ length: count }, () => []);
  const edges: number[] = [];
  const flyRadial = 4;
  const flyRing = 7;
  const leafRadial = 12;
  const leafRing = 10;
  const source = new Vector3();
  let pulseAge = 1;
  let echo: Echo = 'none';
  let flyPhase: FlyPhase = 'waiting';
  let leafDown = false;

  const nodeAt = (radial: number, ring: number): number => {
    if (ring <= 0) return HUB;
    return 1 + radial * rings + (ring - 1);
  };

  const write = (node: number, x: number, y: number, z: number): void => {
    const offset = node * 3;
    rest[offset] = x;
    rest[offset + 1] = y;
    rest[offset + 2] = z;
  };

  write(HUB, center.x, center.y, center.z);
  for (let radial = 0; radial < radials; radial += 1) {
    const angle = (radial / radials) * Math.PI * 2;
    for (let ring = 1; ring <= rings; ring += 1) {
      const radius = WEB_RADIUS * (ring / rings);
      const spiral = 0.018 * ring + 0.014 * Math.sin(radial * 31 + ring);
      write(
        nodeAt(radial, ring),
        center.x + Math.cos(angle + spiral) * radius,
        center.y,
        center.z + Math.sin(angle + spiral) * radius,
      );
    }
  }

  const link = (a: number, b: number): void => {
    if (a === b || neighbors[a].includes(b)) return;
    neighbors[a].push(b);
    neighbors[b].push(a);
    edges.push(a, b);
  };

  for (let radial = 0; radial < radials; radial += 1) {
    link(HUB, nodeAt(radial, 1));
    for (let ring = 1; ring < rings; ring += 1) link(nodeAt(radial, ring), nodeAt(radial, ring + 1));
    for (let ring = 1; ring <= rings; ring += 1) {
      link(nodeAt(radial, ring), nodeAt((radial + 1) % radials, ring));
    }
  }

  const restLength = new Float32Array(edges.length / 2);
  for (let index = 0; index < restLength.length; index += 1) {
    restLength[index] = distance(rest, edges[index * 2], edges[index * 2 + 1]);
  }

  const flyNode = nodeAt(flyRadial, flyRing);
  const leafNode = nodeAt(leafRadial, leafRing);

  const assignMass = (phase: FlyPhase): void => {
    inverseMass.fill(1);
    for (let radial = 0; radial < radials; radial += 1) inverseMass[nodeAt(radial, rings)] = 0;
    if (phase === 'caught' || phase === 'still') inverseMass[flyNode] = 1 / 6;
    if (flyPhase === 'waiting' || flyPhase === 'flying') {
      /* leaf mass is applied separately from the minute clock */
    }
  };

  const copyRest = (): void => {
    position.set(rest);
    previous.set(rest);
  };

  const relax = (): void => {
    for (let iteration = 0; iteration < 8; iteration += 1) {
      for (let index = 0; index < restLength.length; index += 1) {
        const a = edges[index * 2];
        const b = edges[index * 2 + 1];
        const invA = inverseMass[a];
        const invB = inverseMass[b];
        const weight = invA + invB;
        if (weight === 0) continue;
        const ax = position[a * 3];
        const ay = position[a * 3 + 1];
        const az = position[a * 3 + 2];
        const bx = position[b * 3];
        const by = position[b * 3 + 1];
        const bz = position[b * 3 + 2];
        const dx = bx - ax;
        const dy = by - ay;
        const dz = bz - az;
        const length = Math.hypot(dx, dy, dz) || 1e-6;
        const correction = (length - restLength[index]) / length;
        const scaleA = invA / weight * correction;
        const scaleB = invB / weight * correction;
        position[a * 3] += dx * scaleA;
        position[a * 3 + 1] += dy * scaleA;
        position[a * 3 + 2] += dz * scaleA;
        position[b * 3] -= dx * scaleB;
        position[b * 3 + 1] -= dy * scaleB;
        position[b * 3 + 2] -= dz * scaleB;
      }
    }
  };

  const integrate = (dt: number, time: number, spiderNode: number, phase: FlyPhase): void => {
    const wind = windAt(time, center, new Vector3());
    const h = Math.min(dt, 1 / 30);
    for (let node = 0; node < count; node += 1) {
      if (inverseMass[node] === 0) continue;
      const offset = node * 3;
      let vx = (position[offset] - previous[offset]) * 0.985;
      let vy = (position[offset + 1] - previous[offset + 1]) * 0.985;
      let vz = (position[offset + 2] - previous[offset + 2]) * 0.985;
      let ax = wind.x * 0.055;
      // Tension toward the support plane limits sag between the rim anchors.
      let ay = -0.42 + wind.y * 0.2 + (center.y - position[offset + 1]) * 85;
      let az = wind.z * 0.055;
      if (node === spiderNode) ay -= 2.4;
      if ((phase === 'caught') && node === flyNode) {
        ax += Math.sin(time * 170) * 9;
        ay += Math.sin(time * 130) * 6;
        az += Math.cos(time * 150) * 9;
      }
      if (time >= LEAF_IMPACT && node === leafNode) ay -= 3.2;
      const inv = inverseMass[node];
      previous[offset] = position[offset];
      previous[offset + 1] = position[offset + 1];
      previous[offset + 2] = position[offset + 2];
      position[offset] += vx + ax * h * h * inv;
      position[offset + 1] += vy + ay * h * h * inv;
      position[offset + 2] += vz + az * h * h * inv;
    }
    relax();
  };

  copyRest();
  assignMass('waiting');
  for (let step = 0; step < 24; step += 1) integrate(1 / 60, 0, HUB, 'waiting');
  rest.set(position);
  for (let index = 0; index < restLength.length; index += 1) {
    restLength[index] = distance(rest, edges[index * 2], edges[index * 2 + 1]);
  }
  copyRest();

  return {
    hub: HUB,
    radials,
    rings,
    flyRadial,
    flyRing,
    leafRadial,
    nodeAt,
    neighbors(node: number): readonly number[] {
      return neighbors[node] ?? [];
    },
    radialOf(node: number): number {
      if (node <= HUB) return -1;
      return Math.floor((node - 1) / rings);
    },
    copyPosition(node: number, out: Vector3): Vector3 {
      const offset = node * 3;
      return out.set(position[offset], position[offset + 1], position[offset + 2]);
    },
    step(dt: number, time: number, spiderNode: number, phase: FlyPhase, reduced: boolean): void {
      flyPhase = phase;
      pulseAge += dt;
      leafDown = time >= LEAF_IMPACT;
      assignMass(phase);
      if (reduced) return;
      const substeps = 2;
      for (let index = 0; index < substeps; index += 1) integrate(dt / substeps, time, spiderNode, phase);
    },
    reset(time: number, phase: FlyPhase): void {
      flyPhase = phase;
      leafDown = time >= LEAF_IMPACT;
      pulseAge = 1;
      echo = 'none';
      copyRest();
      assignMass(phase);
      if (time >= LEAF_IMPACT) position[leafNode * 3 + 1] -= 0.01;
      if (phase === 'caught') {
        position[flyNode * 3] += Math.sin(time * 90) * 0.0015;
        position[flyNode * 3 + 2] += Math.cos(time * 70) * 0.0015;
      }
      previous.set(position);
    },
    pluck(node: number, phase: FlyPhase): PluckVoice {
      const radial = node <= HUB ? -1 : Math.floor((node - 1) / rings);
      const loaded = phase === 'caught' || phase === 'still';
      const voice = voiceFor(radial, loaded, leafDown, flyRadial, leafRadial);
      pulseAge = 0;
      source.fromArray(position, node * 3);
      echo = voice.echo;
      const kick = voice.echo === 'strong' ? 0.006 : voice.frequency < 160 ? 0.0045 : 0.0035;
      const offset = node * 3;
      position[offset + 1] += kick;
      for (const neighbor of neighbors[node] ?? []) {
        position[neighbor * 3 + 1] += kick * 0.45;
      }
      previous.set(position);
      return voice;
    },
    pulse(node: number): number {
      if (pulseAge >= 0.8 || pulseAge === 0) return 0;
      const i = node * 3;
      const distance = Math.hypot(position[i] - source.x, position[i + 2] - source.z);
      return Math.max(0, 1 - Math.abs(distance - pulseAge * 0.34) / 0.018);
    },
    echo(): Echo {
      return echo;
    },
    displacement(node: number): number {
      const offset = node * 3;
      return Math.hypot(
        position[offset] - rest[offset],
        position[offset + 1] - rest[offset + 1],
        position[offset + 2] - rest[offset + 2],
      );
    },
    forEachEdge(visit: (a: number, b: number, index: number) => void): void {
      for (let index = 0; index < restLength.length; index += 1) visit(edges[index * 2], edges[index * 2 + 1], index);
    },
  };
}

function voiceFor(radial: number, loaded: boolean, leafDown: boolean, flyRadial: number, leafRadial: number): PluckVoice {
  if (loaded && (radial === -1 || radial === flyRadial)) {
    return { echo: 'strong', delay: radial === -1 ? 0.24 : 0.14, frequency: 640, sharpness: 16 };
  }
  if (leafDown && radial === leafRadial) {
    return { echo: 'weak', delay: 0.2, frequency: 120, sharpness: 1.7 };
  }
  return { echo: 'weak', delay: 0.08, frequency: 210, sharpness: 3.4 };
}

function distance(buffer: Float32Array, a: number, b: number): number {
  const ao = a * 3;
  const bo = b * 3;
  return Math.hypot(buffer[ao] - buffer[bo], buffer[ao + 1] - buffer[bo + 1], buffer[ao + 2] - buffer[bo + 2]);
}
