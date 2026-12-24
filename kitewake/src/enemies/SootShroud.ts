import * as THREE from 'three';
import { damp } from '../math/scalar';
import { createToonMaterial } from '../rendering/materials';
import { ModelBuilder } from '../rendering/ModelBuilder';
import type { Wind } from '../world/Wind';

const PUFFS = 10;

/** The cloud the Hush hides in. It leans on the wind, so a contrary wind tears it away. */
export class SootShroud {
  readonly object = new THREE.Group();
  private gatheredWind: { x: number; z: number } | null = null;

  constructor() {
    const puffs = new ModelBuilder();
    for (let i = 0; i < PUFFS; i++) {
      const angle = i * 0.628;
      const at = [Math.sin(angle) * 4.1, 0.6 + (i % 3) * 1.8, Math.cos(angle) * 4.1] as const;
      puffs.sphere(1.25, '#1c1230', { at, scale: [1.3, 1, 1.3] }, 8);
    }
    const material = createToonMaterial({ transparent: true, opacity: 0.93 });
    this.object.add(puffs.toMesh({ material, castsShadow: false }));
    this.object.position.y = 1;
    this.object.visible = false;
  }

  get isUp(): boolean {
    return this.gatheredWind !== null;
  }

  gather(wind: Wind): void {
    this.gatheredWind = { x: wind.x, z: wind.z };
    this.object.visible = true;
    this.object.scale.setScalar(0.2);
  }

  disperse(): void {
    this.gatheredWind = null;
    this.object.visible = false;
  }

  isOpposedBy(wind: Wind): boolean {
    return this.gatheredWind !== null && wind.alignment(this.gatheredWind) < -0.25;
  }

  update(dt: number): void {
    if (!this.isUp) return;
    this.object.scale.setScalar(damp(this.object.scale.x, 1, 3, dt));
    this.object.rotation.y += dt * 0.8;
  }
}
