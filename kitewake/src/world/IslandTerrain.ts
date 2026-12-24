import * as THREE from 'three';
import { valueNoise } from '../math/random';
import { lerp, smoothstep } from '../math/scalar';
import { createTerrainMaterial } from '../rendering/materials';
import type { IslandId, IslandSpec } from './islandSpecs';
import { TerrainSculptor } from './TerrainSculptor';

const CELL = 1.25;
export const SEABED = -9;

/** One island's heights on a grid. The mesh and the collision both read the same grid. */
export class IslandTerrain {
  readonly id: IslandId;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly radius: number;

  private readonly cells: number;
  private readonly halfSize: number;
  private readonly heights: Float32Array;

  constructor(readonly spec: IslandSpec) {
    ({ id: this.id, name: this.name, x: this.x, z: this.z, radius: this.radius } = spec);
    this.cells = Math.ceil((this.radius * 2.3) / CELL);
    this.halfSize = (this.cells * CELL) / 2;
    this.heights = this.sampleHeights();
  }

  covers(x: number, z: number): boolean {
    return Math.abs(x - this.x) < this.halfSize && Math.abs(z - this.z) < this.halfSize;
  }

  /** Height at a world position, interpolated across the same triangles that are drawn. */
  heightAt(x: number, z: number): number {
    const gridX = (x - this.x + this.halfSize) / CELL;
    const gridZ = (z - this.z + this.halfSize) / CELL;
    const column = Math.min(Math.floor(gridX), this.cells - 1);
    const row = Math.min(Math.floor(gridZ), this.cells - 1);
    const u = gridX - column;
    const v = gridZ - row;
    const stride = this.cells + 1;
    const corner = row * stride + column;
    const northWest = this.heights[corner];
    const northEast = this.heights[corner + 1];
    const southWest = this.heights[corner + stride];
    const southEast = this.heights[corner + stride + 1];
    return u + v < 1
      ? northWest + (northEast - northWest) * u + (southWest - northWest) * v
      : southEast + (southWest - southEast) * (1 - u) + (northEast - southEast) * (1 - v);
  }

  createMesh(): THREE.Mesh {
    const stride = this.cells + 1;
    const positions = new Float32Array(stride * stride * 3);
    const triangles: number[] = [];
    for (let row = 0; row < stride; row++) {
      for (let column = 0; column < stride; column++) {
        const i = row * stride + column;
        const x = column * CELL - this.halfSize;
        const z = row * CELL - this.halfSize;
        positions.set([x, this.heights[i], z], i * 3);
        if (column === this.cells || row === this.cells) continue;
        const corners = [i, i + 1, i + stride, i + stride + 1];
        const aboveSeabed = corners.some((corner) => this.heights[corner] > SEABED + 0.2);
        if (aboveSeabed) {
          triangles.push(i, i + stride, i + 1, i + 1, i + stride, i + stride + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(triangles);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, createTerrainMaterial(this.spec.palette));
    mesh.position.set(this.x, 0, this.z);
    mesh.receiveShadow = mesh.castShadow = true;
    return mesh;
  }

  private sampleHeights(): Float32Array {
    const stride = this.cells + 1;
    const heights = new Float32Array(stride * stride);
    for (let row = 0; row < stride; row++) {
      for (let column = 0; column < stride; column++) {
        const x = column * CELL - this.halfSize;
        const z = row * CELL - this.halfSize;
        heights[row * stride + column] = this.sculptHeight(x, z);
      }
    }
    return heights;
  }

  private sculptHeight(x: number, z: number): number {
    const { radius } = this;
    const angle = Math.atan2(z, x);
    const bulge = valueNoise(Math.cos(angle) * 2.2 + this.x, Math.sin(angle) * 2.2 + this.z) - 0.5;
    const distance = Math.hypot(x, z) + bulge * radius * 0.22;

    let height = lerp(SEABED, -0.2, smoothstep(radius * 1.12, radius * 0.9, distance));
    if (distance < radius * 0.92) {
      height = lerp(height, 1.5, smoothstep(radius * 0.92, radius * 0.66, distance));
    }
    const ground = new TerrainSculptor(x, z, height);
    if (this.spec.isIslet) ground.plateau(0, 0, radius * 0.4, 2.6, 5);
    const dunes = (valueNoise(x * 0.13 + this.x, z * 0.13) - 0.5) * 0.5;
    ground.height += dunes * smoothstep(0, 1, ground.height);
    this.spec.sculpt?.(ground);
    return ground.height;
  }
}
