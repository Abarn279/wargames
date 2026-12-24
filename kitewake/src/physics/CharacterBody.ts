import { Vector3 } from 'three';
import type { GroundPoint } from '../math/heading';
import type { Terrain } from '../world/Terrain';
import { STEP_HEIGHT, type CollisionWorld } from './CollisionWorld';

const STEEPEST_CLIMB = 1.05;
const STRIDE = 0.3;
const HEAD_HEIGHT = 1.4;

/** Position and collision for anything that walks. */
export class CharacterBody {
  readonly position = new Vector3();
  verticalSpeed = 0;
  grounded = true;
  private knockback: GroundPoint = { x: 0, z: 0 };

  constructor(
    private readonly terrain: Terrain,
    private readonly collision: CollisionWorld,
    private readonly radius: number,
  ) {}

  /** Shoves the body in a direction. The shove fades by itself. */
  knock(heading: number, speed: number): void {
    this.knockback = { x: Math.sin(heading) * speed, z: Math.cos(heading) * speed };
  }

  /** Walks at a velocity, sliding along walls and refusing cliffs. */
  move(velocity: GroundPoint, dt: number, knockbackFade: number): void {
    const dx = (velocity.x + this.knockback.x) * dt;
    const dz = (velocity.z + this.knockback.z) * dt;
    const steps = Math.ceil(Math.hypot(dx, dz) / STRIDE) || 1;
    for (let i = 0; i < steps; i++) this.step(dx / steps, dz / steps);
    const fade = Math.exp(-knockbackFade * dt);
    this.knockback.x *= fade;
    this.knockback.z *= fade;
  }

  groundBelow(reach = 0): number {
    const { x, y, z } = this.position;
    return this.collision.groundAt(x, z, y + reach);
  }

  private step(dx: number, dz: number): void {
    const { x, z } = this.position;
    if (this.canEnter(x + dx, z + dz, Math.hypot(dx, dz))) {
      this.position.x += dx;
      this.position.z += dz;
    } else if (this.canEnter(x + dx, z, Math.abs(dx))) {
      this.position.x += dx;
    } else if (this.canEnter(x, z + dz, Math.abs(dz))) {
      this.position.z += dz;
    }
    const feet = this.position.y;
    this.collision.pushOut(
      this.position,
      this.radius,
      feet + STEP_HEIGHT + 0.01,
      feet + HEAD_HEIGHT,
    );
    const buried = this.terrain.heightAt(this.position.x, this.position.z) > feet + STEP_HEIGHT;
    if (buried) {
      this.position.x = x;
      this.position.z = z;
    }
  }

  private canEnter(x: number, z: number, distance: number): boolean {
    const feet = this.position.y;
    const ahead = this.terrain.heightAt(x, z);
    if (!this.grounded) return ahead <= feet + 0.3;
    const here = this.terrain.heightAt(this.position.x, this.position.z);
    const tooSteep = ahead - here > distance * STEEPEST_CLIMB && ahead > feet - 0.05;
    return ahead <= feet + STEP_HEIGHT && !tooSteep;
  }
}
