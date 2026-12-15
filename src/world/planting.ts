import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';
import { randomStream } from '../procedural';
import { sensoryUniforms } from '../umwelt/spectral';

const UP = new Vector3(0, 1, 0);
const OLIVE = ['#586642', '#727e56', '#899065', '#74865c'];
const BAY = ['#264832', '#365b39', '#426641', '#567a45', '#6a844c'];
const IVY = ['#233e29', '#2c4e33', '#395b37', '#4b6a3e', '#607543'];
const GRASS = ['#625931', '#9d8853', '#a29663', '#7b8250', '#637545'];
const PURPLE = ['#88799e', '#9b80aa', '#aa8fb6', '#756490', '#b49fbd'];
const ROSE = ['#a56570', '#c6818a', '#d79aa0', '#9f5d76'];
const BARK = ['#4e3c2a', '#63513a', '#756043', '#766646'];
const STEM = ['#586747', '#68764e', '#7f8057'];

type Point = readonly [number, number, number];
type Shape = readonly (readonly [distance: number, width: number, lift: number])[];

function material(reflectance: number[], roughness: number): MeshStandardMaterial {
  const result = new MeshStandardMaterial({ side: DoubleSide, roughness, vertexColors: true });
  result.userData.reflectance = reflectance;
  return result;
}

// A curved midrib gives each leaf a lit ridge, with lighter tips and darker margins.
function blade(shape: Shape): BufferGeometry {
  const vertices: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row < shape.length; row += 1) {
    const [y, halfWidth, lift] = shape[row];
    for (const side of [-1, 0, 1]) {
      vertices.push(side * halfWidth, y, lift - Math.abs(side) * halfWidth * 0.32);
      const tint = (0.65 + y * 0.30) * (side === 0 ? 1 : 0.81);
      colors.push(tint * (0.95 + y * 0.05), tint, tint * (1.06 - y * 0.11));
    }
    if (row === 0) continue;
    for (const col of [0, 1]) {
      const i = (row - 1) * 3 + col;
      if (shape[row - 1][1] > 0) indices.push(i, i + 1, i + 3);
      if (halfWidth > 0) indices.push(i + 1, i + 4, i + 3);
    }
  }
  const result = new BufferGeometry();
  result.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  result.setAttribute('color', new Float32BufferAttribute(colors, 3));
  result.setIndex(indices);
  result.computeVertexNormals();
  return result;
}

class PlantBatch {
  private readonly matrices: Matrix4[] = [];
  private readonly colors: Color[] = [];
  private readonly xAxis = new Vector3();
  private readonly yAxis = new Vector3();
  private readonly zAxis = new Vector3();
  private readonly basis = new Matrix4();
  private readonly rotation = new Quaternion();
  private readonly scale = new Vector3();

  constructor(private readonly geometry: BufferGeometry, private readonly surface: MeshStandardMaterial) {}

  add(at: Vector3, axis: Vector3, facing: Vector3, width: number, length: number, depth: number, color: string): void {
    this.yAxis.copy(axis).normalize();
    this.xAxis.crossVectors(this.yAxis, facing);
    if (this.xAxis.lengthSq() < 0.0001) this.xAxis.crossVectors(this.yAxis, new Vector3(0, 0, 1));
    this.xAxis.normalize();
    this.zAxis.crossVectors(this.xAxis, this.yAxis);
    this.rotation.setFromRotationMatrix(this.basis.makeBasis(this.xAxis, this.yAxis, this.zAxis));
    this.scale.set(width, length, depth);
    this.matrices.push(new Matrix4().compose(at, this.rotation, this.scale));
    this.colors.push(new Color(color));
  }

  join(a: Vector3, b: Vector3, radius: number, color: string): void {
    const axis = b.clone().sub(a);
    this.add(a.clone().lerp(b, 0.5), axis, new Vector3(0, 0, 1), radius, axis.length() * 1.07, radius, color);
  }

  mount(group: Group): void {
    const mesh = new InstancedMesh(this.geometry, this.surface, this.matrices.length);
    for (let i = 0; i < this.matrices.length; i += 1) {
      mesh.setMatrixAt(i, this.matrices[i]);
      mesh.setColorAt(i, this.colors[i]);
    }
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

export function createPlanting(): Group {
  const garden = new Group();
  garden.name = 'Courtyard planting';
  const random = randomStream('courtyard-planting');
  const between = (low: number, high: number) => low + (high - low) * random();
  const pick = (palette: readonly string[]) => palette[Math.floor(random() * palette.length)];
  const foliage = material([0.10, 0.22, 0.55], 0.79);
  const grassSurface = material([0.12, 0.21, 0.48], 0.9);
  const barkSurface = material([0.06, 0.10, 0.16], 0.95);
  const flowerSurface = material([0.36, 0.54, 0.26], 0.77);
  const soilSurface = material([0.05, 0.08, 0.12], 0.99);
  const petals = new IcosahedronGeometry(1, 0);
  const stems = new CylinderGeometry(0.70, 1, 1, 3, 1, true);
  // These geometries use only instance color.
  barkSurface.vertexColors = false;
  flowerSurface.vertexColors = false;

  grassSurface.onBeforeCompile = (shader) => {
    shader.uniforms.uPlantTime = sensoryUniforms.uGardenTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uPlantTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 tuft = instanceMatrix[3].xyz;
        float wave = sin(uPlantTime * 1.9 + tuft.x * 3.9 + tuft.z * 2.3);
        transformed.z += wave * position.y * position.y * 0.12;`);
  };

  const ivy = new PlantBatch(blade([
    [0, 0, 0], [0.19, 0.32, 0.08], [0.43, 0.55, 0.18],
    [0.55, 0.32, 0.24], [0.72, 0.35, 0.28], [1, 0, 0.23],
  ]), foliage);
  const bay = new PlantBatch(blade([
    [0, 0, 0], [0.22, 0.27, 0.12], [0.51, 0.36, 0.26],
    [0.77, 0.24, 0.28], [1, 0, 0.12],
  ]), foliage);
  const olive = new PlantBatch(blade([
    [0, 0, 0], [0.24, 0.14, 0.10], [0.53, 0.17, 0.17],
    [0.80, 0.11, 0.13], [1, 0, 0.02],
  ]), foliage);
  const grass = new PlantBatch(blade([
    [0, 0.09, 0], [0.20, 0.15, 0.03], [0.46, 0.13, 0.18],
    [0.70, 0.09, 0.42], [0.78, 0.04, 0.69], [0.68, 0, 0.93],
  ]), grassSurface);
  const wood = new PlantBatch(stems, barkSurface);
  const blooms = new PlantBatch(petals, flowerSurface);
  const point = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const curve = (points: readonly Point[]) => new CatmullRomCurve3(points.map(([x, y, z]) => point(x, y, z)));

  function runner(spine: CatmullRomCurve3, steps: number, rootRadius: number, tipRadius: number, colors = BARK): void {
    let start = spine.getPoint(0);
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const end = spine.getPoint(t);
      wood.join(start, end, rootRadius * (1 - t) + tipRadius * t, pick(colors));
      start = end;
    }
  }

  function vine(spine: CatmullRomCurve3, outward: Vector3, sprays: number, spread: number): void {
    runner(spine, sprays + 2, 0.013, 0.004);
    for (let i = 0; i < sprays; i += 1) {
      const t = (i + between(0.25, 0.85)) / sprays;
      const anchor = spine.getPoint(t);
      const across = spine.getTangent(t).cross(outward).normalize().multiplyScalar(i % 2 === 0 ? 1 : -1);
      const fan = curve([
        [anchor.x, anchor.y, anchor.z],
        anchor.clone().addScaledVector(across, spread * 0.4).addScaledVector(outward, 0.09).toArray(),
        anchor.clone().addScaledVector(across, between(0.64, 1.20) * spread)
          .addScaledVector(outward, between(0.035, 0.13)).addScaledVector(UP, -spread * 0.36).toArray(),
      ]);
      runner(fan, 3, 0.004, 0.0017);
      for (let j = 0; j < 6; j += 1) {
        const node = fan.getPoint(j / 6);
        const side = fan.getTangent(j / 6).cross(outward).normalize().multiplyScalar(j % 2 === 0 ? 1 : -1);
        const axis = side.addScaledVector(UP, between(-0.65, 0.40)).addScaledVector(outward, between(0.0, 0.65));
        const face = outward.clone().add(point(between(-0.4, 0.4), between(-0.2, 0.65), between(-0.3, 0.3)));
        const size = between(0.075, 0.16) * (1 - j / 28);
        ivy.add(node, axis, face, size, size * 1.07, size, pick(IVY));
      }
    }
  }

  const back = point(0, 0, 1);
  const left = point(1, 0, 0);
  const right = point(-1, 0, 0);
  vine(curve([[-2.43, 0.04, -3.96], [-2.38, 1.10, -3.95], [-2.12, 2.06, -3.95], [-1.10, 2.49, -3.95], [0.28, 2.46, -3.95], [1.85, 2.43, -3.96]]), back, 52, 0.26);
  vine(curve([[-1.71, 0.10, -3.97], [-1.79, 1.08, -3.92], [-1.51, 1.75, -3.92], [-1.20, 2.35, -3.94]]), back, 28, 0.24);
  vine(curve([[2.42, 0.01, -3.97], [2.23, 1.2, -3.95], [2.02, 1.90, -3.95], [1.46, 2.41, -3.96]]), back, 27, 0.37);
  vine(curve([[0.22, 2.48, -3.91], [0.19, 2.15, -3.91], [0.17, 1.84, -3.91], [0.24, 1.65, -3.97]]), back, 9, 0.18);
  vine(curve([[-2.49, 0.03, -2.8], [-2.49, 1.12, -2.52], [-2.49, 2.29, -1.98], [-2.49, 2.48, -0.95], [-2.49, 2.38, 0.20], [-2.49, 2.43, 1.18]]), left, 52, 0.31);
  vine(curve([[-2.49, 2.45, -3.91], [-2.49, 2.37, -3.13], [-2.49, 2.23, -2.57], [-2.49, 1.54, -2.13], [-2.49, 0.61, -1.73]]), left, 35, 0.41);
  vine(curve([[-2.49, 2.52, 1.48], [-2.49, 2.12, 1.17], [-2.49, 1.48, 1.05], [-2.49, 0.53, 1.30]]), left, 25, 0.30);
  vine(curve([[2.49, 0.03, -3.26], [2.49, 1.56, -3.22], [2.49, 2.39, -2.62], [2.49, 2.36, -1.64], [2.49, 2.16, -0.58], [2.49, 1.43, -0.20]]), right, 52, 0.37);
  vine(curve([[2.49, 2.35, -1.75], [2.49, 1.71, -1.63], [2.49, 1.38, -1.28], [2.49, 0.99, -1.19]]), right, 16, 0.23);
  vine(curve([[2.49, 0.02, 2.05], [2.49, 1.2, 1.79], [2.49, 2.08, 1.33], [2.49, 2.57, 0.23]]), right, 28, 0.27);

  function shrub(x: number, z: number, size: number, pale = false, heightScale = 1): void {
    for (let branch = 0; branch < 12; branch += 1) {
      const angle = branch * 2.39996;
      const radius = size * between(0.22, 0.88);
      const reach = point(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      const height = size * between(0.61, 1.18) * heightScale;
      const spindle = curve([
        [x + reach.x * 0.07, 0.01, z + reach.z * 0.07],
        [x + reach.x * 0.42, height * 0.58, z + reach.z * 0.42],
        [x + reach.x, height, z + reach.z],
      ]);
      runner(spindle, 4, size * 0.021, size * 0.004, STEM);
      for (let k = 0; k < 11; k += 1) {
        const t = 0.26 + 0.73 * (k / 10);
        const a = angle + k * 2.4;
        const axis = point(Math.cos(a), between(-0.34, 0.83), Math.sin(a));
        const length = size * between(0.16, 0.38) * (1 - t * 0.36);
        const fan = pale ? olive : bay;
        fan.add(spindle.getPoint(t), axis, UP, length, length, length, pick(pale ? OLIVE : BAY));
      }
    }
  }
  shrub(-2.19, -3.59, 0.78);
  shrub(-1.65, -3.51, 0.48, true);
  shrub(-2.16, -2.10, 0.60);
  shrub(-2.19, -1.18, 0.51, true);
  shrub(-2.26, -0.01, 0.68, false, 1.85);
  shrub(-2.25, -0.72, 0.65, true, 2.35);
  shrub(-2.28, -1.66, 0.69, false, 1.98);
  shrub(-2.18, 0.93, 0.55);
  shrub(-2.15, 2.23, 0.75, true);
  shrub(2.18, -3.48, 0.72);
  shrub(2.20, -2.59, 0.53);
  shrub(2.17, -1.55, 0.66, true);
  shrub(2.23, -0.32, 0.54);
  shrub(2.23, 0.79, 0.63, true);
  shrub(2.08, 2.19, 0.78);
  shrub(-1.73, 2.30, 0.42);
  shrub(1.04, -3.35, 0.30, true);
  shrub(0.25, -3.69, 0.35);

  function tuft(x: number, z: number, size: number): void {
    for (let i = 0; i < 21; i += 1) {
      const a = i * 2.39996;
      const front = point(Math.cos(a), 0, Math.sin(a));
      const start = point(x, 0.019, z).addScaledVector(front, between(0.01, 0.15) * size);
      const axis = UP.clone().addScaledVector(front, between(0.02, 0.55));
      grass.add(start, axis, front, size * between(0.12, 0.28), size * between(0.55, 1.20), size * between(0.30, 0.74), pick(GRASS));
    }
  }

  for (const side of [-1, 1]) {
    for (let j = 0; j < 12; j += 1) {
      tuft(side * between(1.80, 2.24), -3.8 + j * 0.55 + between(-0.1, 0.1), between(0.21, 0.41));
    }
  }
  tuft(-1.35, 1.44, 0.29);
  tuft(-1.04, -2.22, 0.26);
  tuft(1.32, -2.67, 0.25);
  tuft(1.02, 1.98, 0.29);

  function spikes(x: number, z: number, size: number, palette: readonly string[]): void {
    for (let i = 0; i < 12; i += 1) {
      const angle = i * 2.39996 + between(-0.25, 0.25);
      const r = between(0.03, 0.21);
      const h = size * between(0.66, 1.24);
      const dx = Math.cos(angle) * r;
      const dz = Math.sin(angle) * r;
      const stem = curve([
        [x + dx * 0.4, 0.01, z + dz * 0.4],
        [x + dx * 0.78, h * 0.52, z + dz * 0.78],
        [x + dx * 1.67, h, z + dz * 1.67],
      ]);
      runner(stem, 4, 0.0045, 0.0017, STEM);
      for (let j = 0; j < 5; j += 1) {
        const a = angle + j * 2.4;
        const axis = point(Math.cos(a), between(0.30, 1), Math.sin(a));
        const leafLength = size * between(0.13, 0.24);
        olive.add(stem.getPoint(0.05 + j * 0.092), axis, UP, leafLength, leafLength, leafLength, pick(OLIVE));
      }
      for (let j = 0; j < 7; j += 1) {
        const t = 0.62 + j * 0.061;
        const a = angle + j * 2.4;
        const outward = point(Math.cos(a), 0, Math.sin(a));
        const axis = outward.clone().addScaledVector(UP, 0.55);
        const radius = between(0.012, 0.021) * (1 - (j / 7) * 0.53);
        const node = stem.getPoint(t).addScaledVector(outward, radius * 0.78);
        blooms.add(node, axis, UP, radius * 0.76, radius * 1.45, radius, pick(palette));
      }
    }
  }
  spikes(-1.79, 0.92, 0.57, PURPLE);
  spikes(-1.86, -0.45, 0.68, PURPLE);
  spikes(-1.91, -2.70, 0.65, ROSE);
  spikes(-1.80, 1.80, 0.58, ROSE);
  spikes(1.88, -2.96, 0.75, PURPLE);
  spikes(1.89, -1.90, 0.49, PURPLE);
  spikes(1.91, -0.66, 0.55, ROSE);
  spikes(1.77, 1.66, 0.59, PURPLE);

  function bough(branch: CatmullRomCurve3, width: number, sprays: number): void {
    runner(branch, 11, width, 0.005);
    for (let i = 0; i < sprays; i += 1) {
      const t = 0.30 + 0.68 * i / sprays;
      const root = branch.getPoint(t);
      const tangent = branch.getTangent(t);
      const lateral = tangent.clone().cross(UP).normalize().multiplyScalar(i % 2 === 0 ? 1 : -1);
      const end = root.clone().addScaledVector(lateral, between(0.21, 0.71))
        .addScaledVector(tangent, between(0.13, 0.38)).addScaledVector(UP, between(-0.21, 0.32));
      const sprig = curve([
        root.toArray(), root.clone().lerp(end, 0.49).addScaledVector(UP, 0.12).toArray(), end.toArray(),
      ]);
      runner(sprig, 4, 0.009, 0.002);
      for (let j = 0; j < 16; j += 1) {
        const s = 0.07 + j * 0.057;
        const origin = sprig.getPoint(s);
        const axis = sprig.getTangent(s).cross(UP).multiplyScalar(j % 2 === 0 ? 1 : -1)
          .addScaledVector(tangent, between(0.12, 0.9)).addScaledVector(UP, between(-0.71, 0.53));
        const length = between(0.11, 0.22);
        const face = point(between(-0.65, 0.65), 1, between(-0.60, 0.60));
        olive.add(origin, axis, face, length, length, length, pick(OLIVE));
      }
    }
  }
  const trunk = curve([[-2.46, 0, -2.89], [-2.41, 1.23, -2.94], [-2.28, 2.29, -3.04], [-1.98, 2.94, -2.88], [-1.39, 3.33, -2.91]]);
  runner(trunk, 18, 0.086, 0.020);
  bough(curve([[-2.26, 2.39, -3.02], [-1.76, 2.84, -2.96], [-1.03, 2.98, -2.92], [-0.44, 2.90, -2.77], [0.03, 2.70, -2.67]]), 0.041, 17);
  bough(curve([[-2.06, 2.84, -2.89], [-1.69, 3.05, -2.39], [-1.47, 3.01, -1.80], [-1.19, 2.84, -1.35]]), 0.030, 13);
  bough(curve([[-2.04, 2.79, -2.91], [-1.91, 3.24, -3.32], [-1.35, 3.36, -3.70], [-0.70, 3.32, -3.77]]), 0.031, 12);
  bough(curve([[2.51, 1.73, -3.68], [2.24, 2.64, -3.65], [1.73, 3.02, -3.58], [1.21, 3.03, -3.53], [0.67, 2.83, -3.37]]), 0.038, 15);

  const soilVertices: number[] = [];
  const soilColors: number[] = [];
  const soilIndices: number[] = [];
  const soilTint = new Color();
  for (const side of [-1, 1]) {
    const offset = soilVertices.length / 3;
    for (let i = 0; i <= 34; i += 1) {
      const z = -3.99 + i * 0.196;
      const width = 0.68 + 0.10 * Math.sin(z * 2.4) + 0.08 * Math.cos(z * 4.3 + side);
      for (let j = 0; j < 5; j += 1) {
        const t = j / 4;
        const y = 0.004 + 0.053 * Math.sin(t * Math.PI * 0.93);
        soilVertices.push(side * (2.57 - width * (1 - t)), y, z);
        soilTint.set(pick(['#46372a', '#534130', '#604932', '#664e39']));
        soilColors.push(soilTint.r, soilTint.g, soilTint.b);
        if (i === 0 || j === 0) continue;
        const n = offset + i * 5 + j;
        if (side > 0) soilIndices.push(n, n - 5, n - 6, n, n - 6, n - 1);
        else soilIndices.push(n, n - 6, n - 5, n, n - 1, n - 6);
      }
    }
  }
  const soilGeometry = new BufferGeometry();
  soilGeometry.setAttribute('position', new Float32BufferAttribute(soilVertices, 3));
  soilGeometry.setAttribute('color', new Float32BufferAttribute(soilColors, 3));
  soilGeometry.setIndex(soilIndices);
  soilGeometry.computeVertexNormals();
  const soils = new Mesh(soilGeometry, soilSurface);
  soils.receiveShadow = true;
  garden.add(soils);

  for (const batch of [ivy, bay, olive, grass, wood, blooms]) batch.mount(garden);
  return garden;
}
