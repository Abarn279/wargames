import type { GroundPoint } from '../math/heading';
import type { Terrain } from '../world/Terrain';
import type { Collider } from './colliders';

/** Ledges up to this high are climbed without jumping. */
export const STEP_HEIGHT = 0.55;

/** Answers every "what is here?" question, from terrain and colliders together. */
export class CollisionWorld {
  private readonly colliders: Collider[] = [];

  constructor(private readonly terrain: Terrain) {}

  add<T extends Collider>(collider: T): T {
    this.colliders.push(collider);
    return collider;
  }

  /** Highest surface that someone whose feet are at `feetHeight` could stand on. */
  groundAt(x: number, z: number, feetHeight: number): number {
    const point = { x, z };
    let ground = this.terrain.heightAt(x, z);
    for (const collider of this.colliders) {
      if (!collider.enabled || collider.top > feetHeight + STEP_HEIGHT || collider.top <= ground) {
        continue;
      }
      if (collider.isNear(point) && collider.covers(point)) ground = collider.top;
    }
    return ground;
  }

  /** Slides an upright capsule out of every wall it overlaps. */
  pushOut(point: GroundPoint, radius: number, bottom: number, top: number): boolean {
    let touched = false;
    for (const collider of this.colliders) {
      if (!collider.enabled || collider.bottom >= top || collider.top <= bottom) continue;
      if (collider.isNear(point, radius) && collider.pushOut(point, radius)) touched = true;
    }
    return touched;
  }

  /** Whether a point is inside something that blocks sight. */
  blocksSight(x: number, y: number, z: number): boolean {
    const point = { x, z };
    return this.colliders.some(
      (collider) =>
        collider.enabled &&
        !collider.seeThrough &&
        y >= collider.bottom &&
        y <= collider.top &&
        collider.isNear(point) &&
        collider.covers(point),
    );
  }
}
