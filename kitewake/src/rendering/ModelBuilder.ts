import * as THREE from 'three';
import { inkOutlineMaterial, sharedToonMaterial } from './materials';

export type Triple = readonly [number, number, number];
export type Outline2D = ReadonlyArray<readonly [number, number]>;

/** Where a part sits: scaled, then turned (radians), then moved. */
export interface Placement {
  at?: Triple;
  turn?: Triple;
  scale?: Triple | number;
}

export interface MeshOptions {
  material?: THREE.Material;
  outlined?: boolean;
  castsShadow?: boolean;
}

const MERGED_ATTRIBUTES = ['position', 'normal', 'color', 'smoothNormal'] as const;

/**
 * Assembles a model from coloured primitives and merges them into one mesh.
 * Every model in the game is made this way; there are no model files.
 */
export class ModelBuilder {
  private readonly parts: THREE.BufferGeometry[] = [];

  get isEmpty(): boolean {
    return this.parts.length === 0;
  }

  box(width: number, height: number, depth: number, color: string, place?: Placement): this {
    return this.add(new THREE.BoxGeometry(width, height, depth), color, place);
  }

  cylinder(
    topRadius: number,
    bottomRadius: number,
    height: number,
    color: string,
    place?: Placement,
    sides = 10,
  ): this {
    return this.add(
      new THREE.CylinderGeometry(topRadius, bottomRadius, height, sides),
      color,
      place,
    );
  }

  halfCylinder(radius: number, length: number, color: string, place?: Placement): this {
    const geometry = new THREE.CylinderGeometry(radius, radius, length, 10, 1, false, 0, Math.PI);
    return this.add(geometry, color, place);
  }

  cone(radius: number, height: number, color: string, place?: Placement, sides = 10): this {
    return this.add(new THREE.ConeGeometry(radius, height, sides), color, place);
  }

  sphere(radius: number, color: string, place?: Placement, segments = 12): this {
    const geometry = new THREE.SphereGeometry(radius, segments, Math.ceil(segments * 0.7));
    return this.add(geometry, color, place);
  }

  torus(radius: number, thickness: number, color: string, place?: Placement): this {
    return this.add(new THREE.TorusGeometry(radius, thickness, 6, 18), color, place);
  }

  rock(radius: number, color: string, at: Triple, heading: number): this {
    const place: Placement = { at, turn: [0.3, heading, 0.2], scale: [1, 0.7, 1] };
    return this.add(new THREE.DodecahedronGeometry(radius, 0), color, place);
  }

  /** Spins a [radius, height] profile around the vertical axis. */
  lathe(profile: Outline2D, color: string, place?: Placement, segments = 16): this {
    const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height));
    return this.add(new THREE.LatheGeometry(points, segments), color, place);
  }

  /** Gives thickness to a flat silhouette. */
  extrude(outline: Outline2D, depth: number, color: string, place?: Placement): this {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    return this.add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }), color, place);
  }

  /** Takes the parts of another builder. The other builder must not be used afterwards. */
  append(other: ModelBuilder): this {
    for (const part of other.parts) this.parts.push(part);
    return this;
  }

  /** Moves everything built so far, as one piece. */
  transform(place: Placement): this {
    for (const part of this.parts) applyPlacement(part, place);
    return this;
  }

  toGeometry(): THREE.BufferGeometry {
    const vertexCount = this.parts.reduce(
      (sum, part) => sum + part.getAttribute('position').count,
      0,
    );
    const merged = new THREE.BufferGeometry();
    for (const name of MERGED_ATTRIBUTES) {
      const values = new Float32Array(vertexCount * 3);
      let offset = 0;
      for (const part of this.parts) {
        const { array } = part.getAttribute(name) as THREE.BufferAttribute;
        values.set(array, offset);
        offset += array.length;
      }
      merged.setAttribute(name, new THREE.BufferAttribute(values, 3));
    }
    merged.computeBoundingSphere();
    return merged;
  }

  toMesh(options: MeshOptions = {}): THREE.Mesh {
    const { material = sharedToonMaterial, outlined = true, castsShadow = true } = options;
    const geometry = this.toGeometry();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = castsShadow;
    mesh.receiveShadow = true;
    if (outlined) mesh.add(new THREE.Mesh(geometry, inkOutlineMaterial));
    return mesh;
  }

  private add(source: THREE.BufferGeometry, color: string, place: Placement = {}): this {
    const geometry = source.index ? source.toNonIndexed() : source;
    addSmoothNormals(geometry);
    addVertexColor(geometry, color);
    geometry.deleteAttribute('uv');
    applyPlacement(geometry, place);
    this.parts.push(geometry);
    return this;
  }
}

/** Averages normals at shared corners, so the inflated outline has no gaps at hard edges. */
function addSmoothNormals(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const sums = new Map<string, THREE.Vector3>();
  const corners: THREE.Vector3[] = [];
  for (let i = 0; i < position.count; i++) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)]
      .map((value) => Math.round(value * 500))
      .join();
    let sum = sums.get(key);
    if (!sum) sums.set(key, (sum = new THREE.Vector3()));
    sum.x += normal.getX(i);
    sum.y += normal.getY(i);
    sum.z += normal.getZ(i);
    corners.push(sum);
  }
  sums.forEach((sum) => sum.normalize());
  const smooth = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3);
  corners.forEach((corner, i) => smooth.setXYZ(i, corner.x, corner.y, corner.z));
  geometry.setAttribute('smoothNormal', smooth);
}

function addVertexColor(geometry: THREE.BufferGeometry, hex: string): void {
  const { r, g, b } = new THREE.Color(hex);
  const { count } = geometry.getAttribute('position');
  const colors = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  for (let i = 0; i < count; i++) colors.setXYZ(i, r, g, b);
  geometry.setAttribute('color', colors);
}

function applyPlacement(geometry: THREE.BufferGeometry, place: Placement): void {
  const { at = [0, 0, 0], turn = [0, 0, 0], scale = 1 } = place;
  const size = typeof scale === 'number' ? ([scale, scale, scale] as const) : scale;
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
    new THREE.Vector3(...size),
  );
  geometry.applyMatrix4(matrix);
  const smooth = geometry.getAttribute('smoothNormal') as THREE.BufferAttribute;
  smooth.applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(matrix));
}

export function groupOf(...children: THREE.Object3D[]): THREE.Group {
  const group = new THREE.Group();
  group.add(...children);
  return group;
}

export function placeObject<T extends THREE.Object3D>(object: T, at: Triple, heading = 0): T {
  object.position.set(...at);
  object.rotation.y = heading;
  return object;
}
