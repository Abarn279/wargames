import * as THREE from 'three';
import { randomBetween } from '../math/scalar';
import { createGlowMaterial } from '../rendering/materials';
import { shaderGlobals } from '../rendering/shaderGlobals';
import type { Wind } from './Wind';

const COUNT = 90;
const HALF_AREA = 30;

/** Seeds drifting on the wind around the player, so its direction can always be read. */
export class WindSeeds {
  private readonly mesh: THREE.InstancedMesh;
  private readonly seeds = Array.from({ length: COUNT }, () => ({
    x: randomBetween(-HALF_AREA, HALF_AREA),
    y: randomBetween(0, 12),
    z: randomBetween(-HALF_AREA, HALF_AREA),
    speed: randomBetween(6.3, 12.6),
  }));

  constructor(scene: THREE.Scene) {
    const geometry = new THREE.BoxGeometry(0.05, 0.05, 0.7);
    this.mesh = new THREE.InstancedMesh(geometry, createGlowMaterial('#fff7e0', 0.75), COUNT);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  update(dt: number, centre: THREE.Vector3, wind: Wind, visible: boolean): void {
    this.mesh.visible = visible;
    const matrix = new THREE.Matrix4();
    const base = Math.max(0, centre.y - 3);
    this.seeds.forEach((seed, i) => {
      seed.x = wrapAround(seed.x + wind.x * seed.speed * dt, centre.x);
      seed.z = wrapAround(seed.z + wind.z * seed.speed * dt, centre.z);
      const bob = Math.sin(shaderGlobals.time.value * 1.3 + i) * 0.5;
      matrix.makeRotationY(wind.heading).setPosition(seed.x, base + seed.y + bob, seed.z);
      this.mesh.setMatrixAt(i, matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Keeps a coordinate within reach of the centre by moving it to the opposite edge. */
function wrapAround(value: number, centre: number): number {
  const width = HALF_AREA * 2;
  const offset = (((value - centre + HALF_AREA) % width) + width) % width;
  return offset - HALF_AREA + centre;
}
