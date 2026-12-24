import { clamp, lerp, smoothstep } from '../math/scalar';

type HeightPoint = readonly [x: number, z: number, height: number];

/** Shapes the ground height at one point. Islands chain these calls to describe themselves. */
export class TerrainSculptor {
  constructor(
    readonly x: number,
    readonly z: number,
    public height: number,
  ) {}

  /** Raises a flat top whose sides fall away over `edge` metres. Never lowers the ground. */
  plateau(centreX: number, centreZ: number, radius: number, height: number, edge: number): this {
    if (height <= this.height) return this;
    const distance = Math.hypot(this.x - centreX, this.z - centreZ);
    this.height = lerp(this.height, height, smoothstep(radius + edge, radius, distance));
    return this;
  }

  /** Lays a path that climbs steadily from one point to another. */
  ramp(
    [ax, az, startHeight]: HeightPoint,
    [bx, bz, endHeight]: HeightPoint,
    halfWidth: number,
  ): this {
    const dx = bx - ax;
    const dz = bz - az;
    const along = clamp(((this.x - ax) * dx + (this.z - az) * dz) / (dx * dx + dz * dz));
    const distance = Math.hypot(this.x - ax - dx * along, this.z - az - dz * along);
    const pathHeight = lerp(startHeight, endHeight, along);
    this.height = lerp(this.height, pathHeight, smoothstep(halfWidth + 1.6, halfWidth, distance));
    return this;
  }

  /** Lowers the ground wherever it stands above `ceiling`. */
  cap(ceiling: number): this {
    this.height = Math.min(this.height, ceiling);
    return this;
  }
}
