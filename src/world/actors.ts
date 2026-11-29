import {
  CircleGeometry,
  ConeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Species } from '../shared';
import { flyPhase, LEAF_FALL_START, LEAF_IMPACT } from './timeline';

export type Actors = {
  readonly bee: Group;
  readonly spider: Group;
  readonly fly: Group;
  readonly leaf: Group;
  update(time: number, species: Species, flower: Vector3, windowPoint: Vector3, flyPoint: Vector3, reduced: boolean): void;
  flyAzimuth(origin: Vector3): number;
  copyFly(out: Vector3): Vector3;
  copyLeaf(out: Vector3): Vector3;
};

const FLY_POINT = new Vector3();
const LEAF_START = new Vector3();
const LEAF_END = new Vector3();

export function createActors(): Actors {
  const bee = createBee();
  const spider = createSpider();
  const fly = createFly();
  const leaf = createLeaf();
  bee.userData.seam = 'bee';
  spider.userData.seam = 'spider';
  fly.userData.seam = 'fly';
  return {
    bee,
    spider,
    fly,
    leaf,
    update(time, species, flower, windowPoint, flyPoint, reduced): void {
      const phase = flyPhase(time);
      if (phase === 'waiting') FLY_POINT.copy(windowPoint);
      else if (phase === 'flying') flyingPosition(time, windowPoint, flyPoint, FLY_POINT);
      else FLY_POINT.copy(flyPoint);
      fly.position.copy(FLY_POINT);
      fly.visible = true;
      const flutter = reduced ? 0.4 : Math.sin(time * (species === 'bee' ? 28 : 16));
      const wings = bee.getObjectByName('bee-wings');
      if (wings) wings.rotation.z = flutter * 0.5;
      bee.visible = species !== 'bee';
      if (species !== 'bee') {
        const angle = time * 0.65;
        bee.position.set(flower.x + Math.cos(angle) * 0.16, flower.y + 0.05, flower.z + Math.sin(angle) * 0.14);
        bee.lookAt(flower);
      }
      spider.visible = species !== 'spider';
      leaf.position.copy(leafPosition(time, LEAF_START.copy(windowPoint).add(new Vector3(0.35, 0.9, 0.4)), LEAF_END));
      leaf.rotation.z = Math.sin(time * 0.8) * 0.4;
      leaf.rotation.x = -0.6;
    },
    flyAzimuth(origin: Vector3): number {
      return Math.atan2(FLY_POINT.x - origin.x, -(FLY_POINT.z - origin.z));
    },
    copyFly(out: Vector3): Vector3 {
      return out.copy(fly.position);
    },
    copyLeaf(out: Vector3): Vector3 {
      return out.copy(leaf.position);
    },
  };
}

export function leafRest(nearWeb: Vector3, out: Vector3): Vector3 {
  return out.copy(nearWeb).add(new Vector3(-0.08, 0.02, 0.06));
}

function flyingPosition(time: number, from: Vector3, to: Vector3, out: Vector3): Vector3 {
  const progress = (time - 8) / (36 - 8);
  const angle = progress * Math.PI * 1.7;
  out.set(Math.cos(angle) * 0.95, 1.2 + Math.sin(progress * Math.PI) * 0.35, -0.2 + Math.sin(angle) * 0.8);
  if (progress > 0.72) out.lerp(to, (progress - 0.72) / 0.28);
  else out.lerp(from, 0);
  return out;
}

function leafPosition(time: number, start: Vector3, end: Vector3): Vector3 {
  end.copy(start);
  end.y = 0.86;
  end.x -= 0.45;
  end.z -= 0.55;
  if (time < LEAF_FALL_START) return start;
  if (time >= LEAF_IMPACT) return end;
  const progress = (time - LEAF_FALL_START) / (LEAF_IMPACT - LEAF_FALL_START);
  return start.clone().lerp(end, progress * progress);
}

function createBee(): Group {
  const group = new Group();
  group.name = 'bee-actor';
  const body = new MeshStandardMaterial({ color: '#2b2418', roughness: 0.62 });
  body.userData.reflectance = [0.08, 0.12, 0.16];
  const stripe = new MeshStandardMaterial({ color: '#e2b12a', roughness: 0.55 });
  stripe.userData.reflectance = [0.12, 0.28, 0.55];
  const abdomen = new Mesh(new SphereGeometry(0.0042, 12, 10), stripe);
  abdomen.scale.set(0.8, 0.8, 1.35);
  abdomen.position.z = 0.004;
  const thorax = new Mesh(new SphereGeometry(0.0034, 12, 10), body);
  const head = new Mesh(new SphereGeometry(0.0024, 10, 8), body);
  head.position.z = -0.0045;
  const wings = new Group();
  wings.name = 'bee-wings';
  const wingMaterial = new MeshStandardMaterial({
    color: '#f4efe4',
    roughness: 0.4,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  wingMaterial.userData.reflectance = [0.2, 0.35, 0.4];
  const wing = new Mesh(new CircleGeometry(0.007, 10), wingMaterial);
  wing.rotation.x = -Math.PI / 2;
  wing.position.set(0.004, 0.002, -0.001);
  const wingB = wing.clone();
  wingB.position.x = -0.004;
  wings.add(wing, wingB);
  group.add(abdomen, thorax, head, wings);
  return group;
}

function createSpider(): Group {
  const group = new Group();
  group.name = 'spider-actor';
  const material = new MeshStandardMaterial({ color: '#3a2e28', roughness: 0.7 });
  material.userData.reflectance = [0.06, 0.08, 0.1];
  const abdomen = new Mesh(new SphereGeometry(0.0036, 12, 10), material);
  abdomen.scale.set(0.85, 0.7, 1.15);
  abdomen.position.z = 0.003;
  const cephalothorax = new Mesh(new SphereGeometry(0.0022, 10, 8), material);
  cephalothorax.position.z = -0.0022;
  group.add(abdomen, cephalothorax);
  for (let index = 0; index < 8; index += 1) {
    const side = index < 4 ? 1 : -1;
    const along = (index % 4) - 1.5;
    const leg = new Mesh(new ConeGeometry(0.00035, 0.008, 4), material);
    leg.position.set(side * 0.0035, -0.0004, along * 0.0014);
    leg.rotation.z = side * 1.15;
    leg.rotation.x = along * 0.2;
    group.add(leg);
  }
  return group;
}

function createFly(): Group {
  const group = new Group();
  group.name = 'fly-actor';
  const material = new MeshStandardMaterial({ color: '#2f3430', roughness: 0.55 });
  material.userData.reflectance = [0.1, 0.16, 0.22];
  const body = new Mesh(new SphereGeometry(0.0032, 10, 8), material);
  body.scale.set(0.7, 0.7, 1.2);
  const wingMaterial = new MeshStandardMaterial({ color: '#e7eee8', transparent: true, opacity: 0.55, depthWrite: false });
  wingMaterial.userData.reflectance = [0.25, 0.4, 0.45];
  const wing = new Mesh(new CircleGeometry(0.004, 8), wingMaterial);
  wing.rotation.x = -Math.PI / 2;
  wing.position.set(0.002, 0.001, 0);
  const wingB = wing.clone();
  wingB.position.x = -0.002;
  group.add(body, wing, wingB);
  return group;
}

function createLeaf(): Group {
  const group = new Group();
  group.name = 'falling-leaf';
  const material = new MeshStandardMaterial({ color: '#8c6a32', roughness: 0.85, side: 2 });
  material.userData.reflectance = [0.1, 0.16, 0.32];
  const blade = new Mesh(new SphereGeometry(0.045, 8, 6), material);
  blade.scale.set(1.6, 0.12, 0.7);
  group.add(blade);
  return group;
}
