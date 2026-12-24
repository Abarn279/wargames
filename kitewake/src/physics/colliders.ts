import { clamp } from '../math/scalar';
import type { GroundPoint } from '../math/heading';

export interface ColliderOptions {
  /** The camera ignores see-through colliders, such as trees and railings. */
  seeThrough?: boolean;
}

/** A solid with vertical sides and a flat top that can be stood on. */
export abstract class Collider {
  enabled = true;
  readonly seeThrough: boolean;

  constructor(
    readonly x: number,
    readonly z: number,
    public bottom: number,
    public top: number,
    private readonly boundingRadius: number,
    { seeThrough = false }: ColliderOptions = {},
  ) {
    this.seeThrough = seeThrough;
  }

  isNear(point: GroundPoint, margin = 0): boolean {
    const reach = this.boundingRadius + margin;
    return Math.abs(this.x - point.x) <= reach && Math.abs(this.z - point.z) <= reach;
  }

  /** Whether a ground position lies within the footprint. */
  abstract covers(point: GroundPoint): boolean;

  /** Moves a circle out of the footprint. Returns whether it was touching. */
  abstract pushOut(point: GroundPoint, radius: number): boolean;
}

export class PostCollider extends Collider {
  constructor(
    x: number,
    z: number,
    private readonly radius: number,
    bottom: number,
    top: number,
    options?: ColliderOptions,
  ) {
    super(x, z, bottom, top, radius, options);
  }

  covers(point: GroundPoint): boolean {
    return Math.hypot(point.x - this.x, point.z - this.z) < this.radius;
  }

  pushOut(point: GroundPoint, radius: number): boolean {
    const dx = point.x - this.x;
    const dz = point.z - this.z;
    const distance = Math.hypot(dx, dz) || 0.01;
    const clearance = this.radius + radius;
    if (distance >= clearance) return false;
    point.x = this.x + (dx / distance) * clearance;
    point.z = this.z + (dz / distance) * clearance;
    return true;
  }
}

export interface BoxSize {
  width: number;
  height: number;
  depth: number;
}

export class BoxCollider extends Collider {
  private readonly halfWidth: number;
  private readonly halfDepth: number;
  private readonly cos: number;
  private readonly sin: number;

  constructor(
    x: number,
    bottom: number,
    z: number,
    { width, height, depth }: BoxSize,
    heading = 0,
    options?: ColliderOptions,
  ) {
    super(x, z, bottom, bottom + height, Math.hypot(width, depth) / 2, options);
    this.halfWidth = width / 2;
    this.halfDepth = depth / 2;
    this.cos = Math.cos(heading);
    this.sin = Math.sin(heading);
  }

  covers(point: GroundPoint): boolean {
    const local = this.toLocal(point);
    return Math.abs(local.x) <= this.halfWidth && Math.abs(local.z) <= this.halfDepth;
  }

  pushOut(point: GroundPoint, radius: number): boolean {
    const local = this.toLocal(point);
    let outX = local.x - clamp(local.x, -this.halfWidth, this.halfWidth);
    let outZ = local.z - clamp(local.z, -this.halfDepth, this.halfDepth);
    let distance = Math.hypot(outX, outZ);
    if (distance >= radius) return false;

    if (distance > 1e-4) {
      outX /= distance;
      outZ /= distance;
    } else {
      // The centre is inside the box, so leave through the nearest side.
      const depthX = this.halfWidth - Math.abs(local.x);
      const depthZ = this.halfDepth - Math.abs(local.z);
      const leaveSideways = depthX < depthZ;
      outX = leaveSideways ? Math.sign(local.x) || 1 : 0;
      outZ = leaveSideways ? 0 : Math.sign(local.z) || 1;
      distance = -Math.min(depthX, depthZ);
    }
    const shift = radius - distance;
    point.x += (outX * this.cos + outZ * this.sin) * shift;
    point.z += (outZ * this.cos - outX * this.sin) * shift;
    return true;
  }

  private toLocal(point: GroundPoint): GroundPoint {
    const dx = point.x - this.x;
    const dz = point.z - this.z;
    return { x: dx * this.cos - dz * this.sin, z: dx * this.sin + dz * this.cos };
  }
}
