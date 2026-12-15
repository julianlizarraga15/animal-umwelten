import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Quaternion,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { colorTexture, mixRgb, randomStream, reliefTexture, rgb, tileableNoise, type Rgb } from '../procedural';
import { createBroadLeaf, createRudbeckiaHead, DISK_HEIGHT } from '../rudbeckia-specimen';
import type { FlyPhase, Species } from '../shared';
import { bindSensoryMaterials, sensoryUniforms } from '../umwelt/spectral';
import { createPolarizationDome, type PolarizationDome } from '../umwelt/sky';
import type { BeeFlightFrame } from '../controllers/flight-replay';
import { createPlanting } from './planting';
import { createActors, type Actors } from './actors';
import { flyPhase } from './timeline';
import { createWeb, WEB_RADIUS, type WebGraph } from './web-physics';
import { windAt, windStrength } from './wind';

export type Collider = { readonly x: number; readonly z: number; readonly radius: number };

export type YardBounds = {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
};

export type FlowerPerch = {
  readonly look: Vector3;
  readonly eye: Vector3;
  readonly contact: Vector3;
  readonly up: Vector3;
};

export type Garden = {
  readonly scene: Scene;
  readonly sun: Vector3;
  readonly colliders: readonly Collider[];
  readonly bounds: YardBounds;
  readonly flowers: readonly Vector3[];
  readonly perches: readonly FlowerPerch[];
  readonly windowPoint: Vector3;
  readonly web: WebGraph;
  readonly actors: Actors;
  readonly uvPetals: boolean;
  readonly dome: PolarizationDome;
  update(time: number, dt: number, reduced: boolean, species: Species, spiderNode: number, showSignals: boolean, camera: PerspectiveCamera, replayBee?: BeeFlightFrame): void;
};

const UP = new Vector3(0, 1, 0);
const A = new Vector3();
const B = new Vector3();
const MID = new Vector3();
const DIR = new Vector3();
const WIND = new Vector3();
const MATRIX = new Matrix4();
const QUAT = new Quaternion();
const SCALE = new Vector3();
const SIGNAL = new Color();

export function createGarden(software: boolean): Garden {
  const scene = new Scene();
  scene.background = new Color('#e3f1f2');
  scene.fog = new Fog('#f0c09a', 8.5, 26);

  const sun = new Vector3(-5.8, 5.2, 4.2).normalize();
  const hemi = new HemisphereLight('#c5e2ff', '#a89e79', 1.16);
  const key = new DirectionalLight('#ffe0a9', 3.35);
  key.position.set(-5.8, 6.2, 4.2);
  key.target.position.set(0.1, 0.8, -0.8);
  key.castShadow = !software;
  key.shadow.mapSize.set(software ? 512 : 1024, software ? 512 : 1024);
  key.shadow.camera.left = -5.5;
  key.shadow.camera.right = 5.5;
  key.shadow.camera.top = 5.5;
  key.shadow.camera.bottom = -5.5;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 18;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.035;
  scene.add(hemi, key, key.target);

  const plaster = plasterMaterial();
  const trim = surfaceMaterial('#dfc3ae', '#c5a58d', 0.14);
  trim.userData.reflectance = [0.16, 0.24, 0.36];
  const floorTile = tileMaterial();
  const brick = brickMaterial();
  const terracotta = surfaceMaterial('#b96748', '#783d2e', 0.24);
  terracotta.userData.reflectance = [0.05, 0.09, 0.14];
  const soil = surfaceMaterial('#4a3728', '#2a1e16', 0.3);
  soil.userData.reflectance = [0.04, 0.07, 0.10];
  const stemMat = new MeshStandardMaterial({ color: '#586d3e', roughness: 0.84 });
  stemMat.userData.reflectance = [0.10, 0.20, 0.54];
  const salviaMat = new MeshStandardMaterial({ color: '#7a56b8', roughness: 0.72 });
  salviaMat.userData.reflectance = [0.62, 0.86, 0.16];
  salviaMat.userData.floralGuide = 1;
  const yarrowMat = new MeshStandardMaterial({ color: '#f7f1de', roughness: 0.78 });
  yarrowMat.userData.reflectance = [0.42, 0.7, 0.78];
  yarrowMat.userData.floralGuide = 2;

  // Courtyard floor & patterned brick path with curb stones
  const ground = new Mesh(new BoxGeometry(6.4, 0.16, 8.2), floorTile);
  ground.position.set(0, -0.08, -0.55);
  ground.receiveShadow = true;
  const path = new Mesh(new BoxGeometry(1.18, 0.045, 6.8), brick);
  path.position.set(0.02, 0.022, -0.35);
  path.receiveShadow = true;
  const leftCurb = new Mesh(new BoxGeometry(0.08, 0.065, 6.8), trim);
  leftCurb.position.set(-0.6, 0.032, -0.35);
  leftCurb.receiveShadow = true;
  const rightCurb = leftCurb.clone();
  rightCurb.position.x = 0.64;
  scene.add(ground, path, leftCurb, rightCurb);

  // Enclosed warm plaster walls with stone coping
  const back = new Mesh(new BoxGeometry(5.6, 2.55, 0.22), plaster);
  back.position.set(0, 1.275, -4.15);
  back.receiveShadow = true;
  back.castShadow = !software;
  const backCoping = new Mesh(new BoxGeometry(5.7, 0.1, 0.32), trim);
  backCoping.position.set(0, 2.58, -4.15);
  const leftWall = new Mesh(new BoxGeometry(0.22, 2.55, 7.4), plaster);
  leftWall.position.set(-2.7, 1.275, -0.55);
  leftWall.receiveShadow = true;
  const rightWall = leftWall.clone();
  rightWall.position.x = 2.7;
  const frontWall = new Mesh(new BoxGeometry(5.6, 1.15, 0.18), plaster);
  frontWall.position.set(0, 0.58, 3.05);
  scene.add(back, backCoping, leftWall, rightWall, frontWall);

  // Architectural doorway + warm glowing mullioned window inside a plaster arch
  const wood = new MeshStandardMaterial({ color: '#6b4232', roughness: 0.82 });
  wood.userData.reflectance = [0.05, 0.08, 0.12];
  const door = new Mesh(new BoxGeometry(0.84, 1.98, 0.09), wood);
  door.position.set(-0.62, 0.99, -4.02);
  const doorLintel = new Mesh(new BoxGeometry(0.98, 0.1, 0.14), trim);
  doorLintel.position.set(-0.62, 2.02, -4.01);
  scene.add(door, doorLintel);

  const windowGroup = new Group();
  windowGroup.position.set(0.86, 1.38, -4.03);
  const windowGlow = new Mesh(
    new PlaneGeometry(0.76, 0.98),
    new MeshStandardMaterial({ color: '#ffe5b0', emissive: '#ef9f48', emissiveIntensity: 0.72, roughness: 0.35 }),
  );
  windowGlow.material.userData.reflectance = [0.16, 0.24, 0.30];
  windowGroup.add(windowGlow);
  const sill = new Mesh(new BoxGeometry(0.92, 0.08, 0.16), trim);
  sill.position.set(0, -0.52, 0.04);
  const frameTop = new Mesh(new BoxGeometry(0.86, 0.07, 0.1), wood);
  frameTop.position.set(0, 0.5, 0.03);
  const frameLeft = new Mesh(new BoxGeometry(0.06, 1.04, 0.1), wood);
  frameLeft.position.set(-0.4, 0, 0.03);
  const frameRight = frameLeft.clone();
  frameRight.position.x = 0.4;
  const mullionV = new Mesh(new BoxGeometry(0.035, 0.98, 0.06), wood);
  mullionV.position.set(0, 0, 0.025);
  const mullionH1 = new Mesh(new BoxGeometry(0.76, 0.035, 0.06), wood);
  mullionH1.position.set(0, 0.16, 0.025);
  const mullionH2 = mullionH1.clone();
  mullionH2.position.y = -0.18;
  windowGroup.add(sill, frameTop, frameLeft, frameRight, mullionV, mullionH1, mullionH2);
  scene.add(windowGroup);

  // Hero & secondary Rudbeckia pots with multi-bloom heads + grounded basal leaf rosettes
  const leafProto = createBroadLeaf(randomStream('garden-leaf'), 0, { rings: 18, segments: 14 });
  leafProto.castShadow = false;

  const heroBase = new Vector3(-0.74, 0.5, 0.72);
  const secondBase = new Vector3(-1.32, 0, -1.55);
  const heroClump = plantRudbeckiaClump(randomStream('rudbeckia-hero'), heroBase, terracotta, soil, stemMat, leafProto, 1.05, true);
  const secondClump = plantRudbeckiaClump(randomStream('rudbeckia-second'), secondBase, terracotta, soil, stemMat, leafProto, 0.82, true);
  const plinth = new Mesh(new LatheGeometry([
    new Vector2(0.28, 0), new Vector2(0.28, 0.06), new Vector2(0.21, 0.09),
    new Vector2(0.19, 0.41), new Vector2(0.28, 0.45), new Vector2(0.28, 0.5), new Vector2(0, 0.5),
  ], 32), trim);
  plinth.position.set(heroBase.x, 0, heroBase.z);
  scene.add(plinth, heroClump.group, secondClump.group);
  const perches = [perchFrom(heroClump.primaryHead), perchFrom(secondClump.primaryHead)];
  const flowers = perches.map((perch) => perch.look);
  const colliders: Collider[] = [
    { x: heroBase.x, z: heroBase.z, radius: 0.4 },
    { x: secondBase.x, z: secondBase.z, radius: 0.35 },
  ];

  // Companion terracotta pots framing the path & anchoring the spider web and wildflowers
  const webPotPos = new Vector3(1.06, 0, -0.45);
  const webPot = createPot(terracotta, soil, 1.05);
  webPot.position.copy(webPotPos);
  addBasalRosette(webPot, leafProto, 5, 0.95, 0.36);
  scene.add(webPot);
  colliders.push({ x: webPotPos.x, z: webPotPos.z, radius: 0.38 });

  const rightForePos = new Vector3(1.22, 0, 1.38);
  const rightForePot = createPot(terracotta, soil, 1.12);
  rightForePot.position.copy(rightForePos);
  addBasalRosette(rightForePot, leafProto, 6, 1.08, 0.4);
  scene.add(rightForePot);
  colliders.push({ x: rightForePos.x, z: rightForePos.z, radius: 0.4 });

  const leftBackPos = new Vector3(-0.98, 0, -2.95);
  const leftBackPot = createPot(terracotta, soil, 0.88);
  leftBackPot.position.copy(leftBackPos);
  addBasalRosette(leftBackPot, leafProto, 5, 0.9, 0.32);
  scene.add(leftBackPot);
  colliders.push({ x: leftBackPos.x, z: leftBackPos.z, radius: 0.32 });

  // Grounded purple salvia clumps, white yarrow umbels, soft grass tufts, and wall-draped vines
  scene.add(
    createSalviaBeds(randomStream('salvia'), stemMat, salviaMat),
    createYarrowClusters(randomStream('yarrow'), stemMat, yarrowMat),
    createPlanting(),
  );

  // Horizontal spider web suspended between 3 arched stems growing out of webPot
  const webCenter = new Vector3(0.84, 0.92, -0.42);
  const web = createWeb(webCenter);
  scene.add(createWebStems(webCenter, webPotPos, stemMat, leafProto));

  // A crown of leaves beyond the rim gives the silk a dark background.
  const backdrop = randomStream('web-leaves');
  for (let i = 0; i < 13; i++) {
    const root = new Vector3(webPotPos.x - 0.12 + backdrop() * 0.24, 0.35, webPotPos.z);
    const tip = new Vector3(0.47 + i * 0.073, 0.7 + 0.48 * backdrop(), -0.20 + 0.14 * backdrop());
    const stem = new CatmullRomCurve3([root, root.clone().lerp(tip, 0.5).add(new Vector3(0, 0.05, 0.08)), tip]);
    scene.add(new Mesh(new TubeGeometry(stem, 8, 0.0035, 5, false), stemMat));
    const blade = leafProto.clone();
    blade.rotation.set(-0.8 + backdrop(), i % 2 ? 0.12 : 3.1, (backdrop() - 0.5) * 1.2);
    blade.position.copy(tip);
    blade.scale.setScalar(1.2 + backdrop() * 0.6);
    scene.add(blade);
  }

  let threads = 0;
  web.forEachEdge(() => {
    threads += 1;
  });
  const threadMaterial = new MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.9,
  });
  const threadMesh = new InstancedMesh(
    new CylinderGeometry(0.00014, 0.00014, 1, 4),
    threadMaterial,
    threads,
  );
  threadMesh.instanceMatrix.setUsage(35048); // DynamicDrawUsage
  threadMesh.frustumCulled = false;
  const dew = new InstancedMesh(
    new SphereGeometry(1, 12, 8),
    new MeshStandardMaterial({ color: '#bdddd9', roughness: 0.09, metalness: 0.36, transparent: true, opacity: 0.74 }),
    48,
  );
  dew.frustumCulled = false;
  scene.add(dew);
  scene.add(threadMesh);

  const dome = createPolarizationDome(sun);
  scene.add(dome.mesh);
  const actors = createActors();
  scene.add(actors.bee, actors.spider, actors.fly, actors.leaf);
  const windowPoint = new Vector3(0.86, 1.38, -3.72);

  // Sunlit pollen & dust motes drifting in the warm light
  const moteCount = software ? 32 : 84;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let index = 0; index < moteCount; index += 1) moteSeeds[index] = index * 0.73 + 0.2;
  const moteGeometry = new BufferGeometry();
  moteGeometry.setAttribute('position', new BufferAttribute(motePositions, 3));
  const motes = new Points(
    moteGeometry,
    new PointsMaterial({ color: '#ffe6b8', size: 0.006, transparent: true, opacity: 0.52, depthWrite: false }),
  );
  scene.add(motes);

  const shade = reliefTexture({ width: 64, height: 64 }, (x, y) =>
    1 - Math.min(1, Math.hypot(x - 0.5, y - 0.5) * 2) ** 1.3);
  const contact = new MeshBasicMaterial({ color: '#120f0a', alphaMap: shade, transparent: true, opacity: 0.9, depthWrite: false });
  for (const {x, z, radius} of colliders) {
    const shadow = new Mesh(new PlaneGeometry(radius * 3, radius * 2.4), contact);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x + 0.055, 0.002, z - 0.04);
    scene.add(shadow);
  }

  const uvPetals = bindSensoryMaterials(scene);
  const bounds: YardBounds = { minX: -2.3, maxX: 2.3, minZ: -3.75, maxZ: 2.7 };

  return {
    scene,
    sun,
    colliders,
    bounds,
    flowers,
    perches,
    windowPoint,
    web,
    actors,
    uvPetals,
    dome,
    update(time, dt, reduced, species, spiderNode, showSignals, camera, replayBee): void {
      sensoryUniforms.uGardenTime.value = time;
      const phase = flyPhase(time);
      if (!reduced) web.step(dt, time, species === 'spider' ? spiderNode : web.hub, phase, false);
      const flyPoint = web.copyPosition(web.nodeAt(web.flyRadial, web.flyRing), A);
      actors.update(time, species, flowers[0], windowPoint, flyPoint, reduced, replayBee);
      if (species !== 'spider') {
        web.copyPosition(web.hub, actors.spider.position);
        actors.spider.position.y += 0.004;
      }
      windAt(time, flowers[0], WIND);
      const gust = reduced ? 0 : windStrength(time);
      const signals = showSignals || species === 'spider';
      threadMaterial.opacity = signals ? 0.96 : 0.78;
      writeThreads(threadMesh, web, signals, species, phase, time, camera.position);
      dew.visible = species === 'spider';
      if (dew.visible) {
        for (let i = 0; i < dew.count; i++) {
          const node = web.nodeAt((i * 7) % web.radials, 1 + (i * 13 + Math.floor(i / 5)) % web.rings);
          web.copyPosition(node, A);
          const radius = 0.00017 + 0.0003 * Math.sin(i * 7.74) ** 4;
          MATRIX.makeScale(radius, radius * 1.12, radius).setPosition(A);
          dew.setMatrixAt(i, MATRIX);
        }
        dew.instanceMatrix.needsUpdate = true;
      }
      writeMotes(motePositions, moteSeeds, time, gust);
      moteGeometry.attributes.position.needsUpdate = true;

      const fog = scene.fog;
      if (fog instanceof Fog) {
        if (species === 'spider') {
          fog.near = 0.15;
          fog.far = 1.0;
          fog.color.set('#425754');
        } else if (species === 'bee') {
          fog.near = 0.65;
          fog.far = 8.0;
          fog.color.set('#728690');
        } else {
          fog.near = 0.95;
          fog.far = 14.0;
          fog.color.set('#91a69d');
        }
      }
      dome.follow(camera.position, camera.far, sun, species === 'spider');
    },
  };
}

function writeThreads(
  mesh: InstancedMesh,
  web: WebGraph,
  signals: boolean,
  species: Species,
  phase: FlyPhase,
  time: number,
  eye: Vector3,
): void {
  const echo = web.echo();
  const baseRadiusScale = signals ? 3.8 : 2.1;
  const ripplePulse = 0.5 + 0.5 * Math.sin(time * 9.5);
  web.forEachEdge((a, b, index) => {
    web.copyPosition(a, A);
    web.copyPosition(b, B);
    DIR.subVectors(B, A);
    const length = Math.max(0.0004, DIR.length());
    MID.addVectors(A, B).multiplyScalar(0.5);
    DIR.multiplyScalar(1 / length);
    QUAT.setFromUnitVectors(UP, DIR);
    const wave = Math.max(web.displacement(a), web.displacement(b));
    const radial = web.radialOf(a);
    const isFlyRadial = radial === web.flyRadial || web.radialOf(b) === web.flyRadial;
    const waveBoost = signals ? 1 + Math.min(1.35, wave * 145) : 1;
    const scale = species === 'spider' ? 0.46 + Math.min(1.25, MID.distanceTo(eye) * 12) : baseRadiusScale;
    const thickness = scale * waveBoost;
    SCALE.set(thickness, length, thickness);
    MATRIX.compose(MID, QUAT, SCALE);
    mesh.setMatrixAt(index, MATRIX);

    const pulse = signals ? web.pulse(a) : 0;
    if (pulse > 0.1) {
      SIGNAL.set('#62fbf5').multiplyScalar(0.65 + pulse);
    } else if (signals && echo === 'strong' && (isFlyRadial || radial < 0)) {
      SIGNAL.set('#ffae38');
    } else if (signals && (phase === 'caught' || phase === 'still') && isFlyRadial) {
      SIGNAL.set(phase === 'caught' ? (ripplePulse > 0.4 ? '#ffbe48' : '#42f5d8') : '#f2c46d');
    } else if (signals && wave > 0.00055) {
      SIGNAL.set('#3cf2d6');
    } else if (signals) {
      SIGNAL.set('#b8ddd7').multiplyScalar(0.74 + 0.23 * Math.sin(index * 34.1));
    } else {
      SIGNAL.set('#fff5e2');
    }
    mesh.setColorAt(index, SIGNAL);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
}

function writeMotes(positions: Float32Array, seeds: Float32Array, time: number, gust: number): void {
  for (let index = 0; index < seeds.length; index += 1) {
    const seed = seeds[index];
    const drift = time * (0.12 + gust * 0.2);
    positions[index * 3] = Math.sin(seed * 3.1 + drift) * 1.55;
    positions[index * 3 + 1] = 0.42 + (seed % 1.65);
    positions[index * 3 + 2] = Math.cos(seed * 2.3 + drift * 0.8) * 1.9 - 0.5;
  }
}

function plantRudbeckiaClump(
  random: () => number,
  base: Vector3,
  terracotta: MeshStandardMaterial,
  soil: MeshStandardMaterial,
  stemMat: MeshStandardMaterial,
  leafProto: Object3D,
  scale: number,
  guided: boolean,
): { readonly group: Group; readonly primaryHead: Object3D } {
  const group = createPot(terracotta, soil, scale);
  group.position.copy(base);
  addBasalRosette(group, leafProto, 6, scale * 1.15, 0.36 * scale);

  const specs = [
    { offset: new Vector3(0.02, 0.58 * scale + 0.36 * scale, 0.04), tiltX: 0.42, tiltZ: -0.18, headScale: scale * 1.15 },
    { offset: new Vector3(-0.16 * scale, 0.44 * scale + 0.36 * scale, -0.08 * scale), tiltX: 0.34, tiltZ: 0.26, headScale: scale * 0.82 },
    { offset: new Vector3(0.14 * scale, 0.36 * scale + 0.36 * scale, -0.1 * scale), tiltX: 0.5, tiltZ: -0.32, headScale: scale * 0.72 },
  ] as const;

  let primaryHead: Object3D | null = null;
  for (const spec of specs) {
    const head = createRudbeckiaHead(random, guided, primaryHead !== null);
    if (!primaryHead) primaryHead = head.root;
    head.root.position.copy(spec.offset);
    head.root.scale.setScalar(spec.headScale);
    head.root.rotation.set(spec.tiltX, random() * 0.6 - 0.3, spec.tiltZ);
    const stemCurve = new CatmullRomCurve3([
      new Vector3(spec.offset.x * 0.15, 0.34 * scale, spec.offset.z * 0.15),
      new Vector3(spec.offset.x * 0.55, 0.34 * scale + (spec.offset.y - 0.34 * scale) * 0.55, spec.offset.z * 0.45),
      spec.offset.clone().add(new Vector3(0, -0.02, 0)),
    ]);
    const stem = new Mesh(new TubeGeometry(stemCurve, 10, 0.0042 * scale, 8, false), stemMat);
    stem.castShadow = true;
    group.add(stem, head.root);
    for (let i = 0; i < 3; i++) {
      const leaf = leafProto.clone();
      leaf.position.copy(stemCurve.getPoint(0.32 + 0.18 * i));
      leaf.rotation.set(-Math.PI / 2, 0, 0);
      leaf.rotateOnWorldAxis(UP, i * 2.4 + spec.offset.x * 9);
      leaf.rotateY(-0.32 - i * 0.1);
      leaf.scale.setScalar(scale * (1.02 - 0.15 * i));
      group.add(leaf);
    }
  }

  if (!primaryHead) throw new Error('A rudbeckia clump needs a primary head');
  group.updateWorldMatrix(true, true);
  return { group, primaryHead };
}

const PERCH_CLEARANCE = 0.077;

function perchFrom(head: Object3D): FlowerPerch {
  head.updateWorldMatrix(true, false);
  const look = new Vector3();
  const up = new Vector3(0, 1, 0);
  head.getWorldPosition(look);
  up.transformDirection(head.matrixWorld).normalize();
  const contact = head.localToWorld(new Vector3(0, DISK_HEIGHT, 0));
  return { look, eye: look.clone().addScaledVector(up, PERCH_CLEARANCE), contact, up };
}

function addBasalRosette(parent: Group, leafProto: Object3D, count: number, scale: number, y: number): void {
  for (let index = 0; index < count; index += 1) {
    const angle = (index / count) * Math.PI * 2 + 0.35;
    const leaf = leafProto.clone();
    leaf.position.set(Math.cos(angle) * 0.06 * scale, y, Math.sin(angle) * 0.06 * scale);
    leaf.rotation.set(-0.42 - (index % 2) * 0.18, angle, 0.12);
    leaf.scale.setScalar(scale * (1.2 + (index % 3) * 0.18));
    parent.add(leaf);
  }
}

function createPot(terracotta: MeshStandardMaterial, soil: MeshStandardMaterial, scale = 1): Group {
  const group = new Group();
  const profile = [
    new Vector2(0.15 * scale, 0),
    new Vector2(0.19 * scale, 0.05 * scale),
    new Vector2(0.26 * scale, 0.29 * scale),
    new Vector2(0.30 * scale, 0.32 * scale),
    new Vector2(0.30 * scale, 0.38 * scale),
    new Vector2(0.25 * scale, 0.39 * scale),
    new Vector2(0.23 * scale, 0.34 * scale),
  ];
  const shell = new Mesh(new LatheGeometry(profile, 22), terracotta);
  shell.castShadow = true;
  shell.receiveShadow = true;
  const dirt = new Mesh(new CylinderGeometry(0.23 * scale, 0.22 * scale, 0.04 * scale, 14), soil);
  dirt.position.y = 0.35 * scale;
  group.add(shell, dirt);
  return group;
}

function createWebStems(webCenter: Vector3, potBase: Vector3, stemMat: MeshStandardMaterial, leafProto: Object3D): Group {
  const group = new Group();
  const anchors = [0.25, Math.PI * 0.85, Math.PI * 1.48];
  for (const angle of anchors) {
    const rim = new Vector3(
      webCenter.x + Math.cos(angle) * (WEB_RADIUS + 0.03),
      webCenter.y + 0.04,
      webCenter.z + Math.sin(angle) * (WEB_RADIUS + 0.03),
    );
    const root = new Vector3(potBase.x + Math.cos(angle) * 0.09, 0.34, potBase.z + Math.sin(angle) * 0.09);
    const mid = root.clone().lerp(rim, 0.55).add(new Vector3(Math.cos(angle) * 0.08, 0.06, Math.sin(angle) * 0.08));
    const curve = new CatmullRomCurve3([root, mid, rim]);
    const stem = new Mesh(new TubeGeometry(curve, 12, 0.008, 6, false), stemMat);
    stem.castShadow = true;
    group.add(stem);
    const leaf = leafProto.clone();
    leaf.position.copy(mid);
    leaf.rotation.set(-0.55, angle + 0.6, 0.15);
    leaf.scale.setScalar(0.95);
    group.add(leaf);
  }
  return group;
}

function createSalviaBeds(random: () => number, stemMat: MeshStandardMaterial, salviaMat: MeshStandardMaterial): Group {
  const group = new Group();
  const centers: ReadonlyArray<readonly [number, number, number]> = [
    [-1.48, 0, 0.55],
    [-1.65, 0, -0.35],
    [-1.58, 0, -2.35],
    [1.62, 0, -2.45],
  ];
  const stemCount = centers.length * 9;
  const blossomCount = stemCount * 7;
  const stems = new InstancedMesh(new CylinderGeometry(0.004, 0.007, 0.52, 5), stemMat, stemCount);
  const blossoms = new InstancedMesh(new IcosahedronGeometry(0.024, 1), salviaMat, blossomCount);
  let sIdx = 0;
  let bIdx = 0;
  for (const [cx, cy, cz] of centers) {
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2 + random() * 0.5;
      const r = 0.06 + random() * 0.18;
      const h = 0.44 + random() * 0.34;
      const bx = cx + Math.cos(a) * r;
      const bz = cz + Math.sin(a) * r;
      const tiltX = (random() - 0.5) * 0.28;
      const tiltZ = (random() - 0.5) * 0.28;
      QUAT.setFromAxisAngle(UP, a);
      const tiltQ = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), tiltX);
      const tiltZQuat = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), tiltZ);
      QUAT.multiply(tiltQ).multiply(tiltZQuat);
      MID.set(bx, cy + h * 0.5, bz);
      SCALE.set(1, h / 0.52, 1);
      MATRIX.compose(MID, QUAT, SCALE);
      stems.setMatrixAt(sIdx++, MATRIX);

      for (let w = 0; w < 7; w += 1) {
        const frac = 0.52 + (w / 6) * 0.46;
        const size = 1.15 - (w / 6) * 0.55;
        MID.set(bx + tiltZ * frac * h * 0.4, cy + h * frac, bz - tiltX * frac * h * 0.4);
        SCALE.set(size * 0.9, size * 1.35, size * 0.9);
        MATRIX.compose(MID, QUAT, SCALE);
        blossoms.setMatrixAt(bIdx++, MATRIX);
      }
    }
  }
  group.add(stems, blossoms);
  return group;
}

function createYarrowClusters(random: () => number, stemMat: MeshStandardMaterial, yarrowMat: MeshStandardMaterial): Group {
  const group = new Group();
  const centers: ReadonlyArray<readonly [number, number, number]> = [
    [1.18, 0.36, 1.32],
    [1.48, 0, 0.42],
    [1.35, 0, -1.35],
  ];
  const stemCount = centers.length * 7;
  const umbelCount = stemCount * 5;
  const stems = new InstancedMesh(new CylinderGeometry(0.0035, 0.0055, 0.44, 5), stemMat, stemCount);
  const florets = new InstancedMesh(new SphereGeometry(0.022, 7, 6), yarrowMat, umbelCount);
  let sIdx = 0;
  let fIdx = 0;
  for (const [cx, cy, cz] of centers) {
    for (let i = 0; i < 7; i += 1) {
      const a = random() * Math.PI * 2;
      const r = 0.03 + random() * 0.14;
      const h = 0.32 + random() * 0.24;
      const bx = cx + Math.cos(a) * r;
      const bz = cz + Math.sin(a) * r;
      QUAT.identity();
      MID.set(bx, cy + h * 0.5, bz);
      SCALE.set(1, h / 0.44, 1);
      MATRIX.compose(MID, QUAT, SCALE);
      stems.setMatrixAt(sIdx++, MATRIX);

      for (let f = 0; f < 5; f += 1) {
        const fa = (f / 5) * Math.PI * 2;
        const fr = f === 0 ? 0 : 0.026;
        MID.set(bx + Math.cos(fa) * fr, cy + h + (f === 0 ? 0.01 : 0), bz + Math.sin(fa) * fr);
        SCALE.set(1.2, 0.55, 1.2);
        MATRIX.compose(MID, QUAT, SCALE);
        florets.setMatrixAt(fIdx++, MATRIX);
      }
    }
  }
  group.add(stems, florets);
  return group;
}

function plasterMaterial(): MeshStandardMaterial {
  const random = randomStream('plaster-warm');
  const fine = tileableNoise(random, 12);
  const broad = tileableNoise(random, 4);
  const peach = rgb('#bdba9f');
  const warm = rgb('#ece4c9');
  const shade = rgb('#918b6a');
  const albedo = colorTexture({ width: 192, height: 192 }, (s, t) => {
    const blot = broad(s, t);
    const base = mixRgb(peach, blot > 0.58 ? warm : shade, Math.abs(blot - 0.5) * 0.9);
    return mixRgb(base, warm, fine(s, t) * 0.24);
  });
  const relief = reliefTexture({ width: 192, height: 192 }, (s, t) => 0.38 + fine(s, t) * 0.34 + broad(s, t) * 0.22);
  const mat = new MeshStandardMaterial({ map: albedo, bumpMap: relief, bumpScale: 0.045, roughness: 0.94 });
  mat.userData.reflectance = [0.16, 0.24, 0.38];
  return mat;
}

function tileMaterial(): MeshStandardMaterial {
  const random = randomStream('courtyard-tile');
  const noise = tileableNoise(random, 14);
  const warmNoise = tileableNoise(random, 5);
  const grout = rgb('#656459');
  const clay = rgb('#a99f89');
  const aged = rgb('#68695e');
  const albedo = colorTexture({ width: 256, height: 256 }, (s, t) => {
    const edge = Math.min(s % 0.25, t % 0.25, 0.25 - (s % 0.25), 0.25 - (t % 0.25));
    if (edge < 0.008) return grout;
    return mixRgb(clay, aged, noise(s, t) * 0.32 + warmNoise(s, t) * 0.22);
  });
  const relief = reliefTexture({ width: 256, height: 256 }, (s, t) => {
    const edge = Math.min(s % 0.25, t % 0.25, 0.25 - (s % 0.25), 0.25 - (t % 0.25));
    return edge < 0.008 ? 0.2 : 0.65;
  });
  for (const tex of [albedo, relief]) {
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.repeat.set(4, 5);
  }
  const mat = new MeshStandardMaterial({ map: albedo, bumpMap: relief, bumpScale: 0.04, roughness: 0.94 });
  mat.userData.reflectance = [0.14, 0.20, 0.30];
  return mat;
}

function brickMaterial(): MeshStandardMaterial {
  const random = randomStream('brick-path');
  const noise = tileableNoise(random, 8);
  const wear = tileableNoise(random, 4);
  const clay = rgb('#9c8371');
  const worn = rgb('#684b42');
  const grout = rgb('#554e41');
  const albedo = colorTexture({ width: 256, height: 512 }, (s, t) => {
    const row = t + (Math.floor(s * 2) % 2) * 0.09;
    const brickEdge = Math.min(s % 0.5, 0.5 - (s % 0.5), row % 0.18, 0.18 - (row % 0.18));
    if (brickEdge < 0.016) return grout;
    const chip = wear(s * 1.6, t * 1.3);
    return mixRgb(mixRgb(clay, worn, noise(s, t) * 0.55 + chip * 0.4), grout, chip > 0.86 ? 0.32 : 0);
  });
  const relief = reliefTexture({ width: 256, height: 512 }, (s, t) => {
    const row = t + (Math.floor(s * 2) % 2) * 0.09;
    const brickEdge = Math.min(s % 0.5, 0.5 - (s % 0.5), row % 0.18, 0.18 - (row % 0.18));
    return (brickEdge < 0.016 ? 0.18 : 0.62) + noise(s, t) * 0.2;
  });
  for (const tex of [albedo, relief]) {
    tex.wrapS = RepeatWrapping;
    tex.wrapT = RepeatWrapping;
    tex.repeat.set(2.2, 9);
  }
  const mat = new MeshStandardMaterial({ map: albedo, bumpMap: relief, bumpScale: 0.05, roughness: 0.95 });
  mat.userData.reflectance = [0.05, 0.08, 0.14];
  return mat;
}

function surfaceMaterial(base: string, shade: string, amount: number): MeshStandardMaterial {
  const random = randomStream(base);
  const noise = tileableNoise(random, 8);
  const from = rgb(base);
  const to = rgb(shade);
  const albedo = colorTexture({ width: 128, height: 128 }, (s, t) => {
    const mix = noise(s, t);
    const scale = 0.86 + mix * amount;
    return [
      (from[0] * (1 - mix) + to[0] * mix) * scale,
      (from[1] * (1 - mix) + to[1] * mix) * scale,
      (from[2] * (1 - mix) + to[2] * mix) * scale,
    ] as Rgb;
  });
  const relief = reliefTexture({ width: 128, height: 128 }, (s, t) => 0.35 + noise(s, t) * 0.5);
  const material = new MeshStandardMaterial({ map: albedo, bumpMap: relief, bumpScale: 0.04, roughness: 0.92 });
  material.userData.reflectance = [0.12, 0.18, 0.3];
  return material;
}
