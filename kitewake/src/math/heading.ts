import { TAU } from './scalar';

/** A point or direction on the ground plane. x is east, z is south. */
export interface GroundPoint {
  x: number;
  z: number;
}

/** Wraps an angle into the range -PI..PI. */
export function wrapAngle(angle: number): number {
  let wrapped = (angle + Math.PI) % TAU;
  if (wrapped < 0) wrapped += TAU;
  return wrapped - Math.PI;
}

/** Eases one heading towards another by the shortest way round. */
export const dampAngle = (current: number, target: number, rate: number, dt: number): number =>
  current + wrapAngle(target - current) * (1 - Math.exp(-rate * dt));

/** Unit vector for a heading. Heading 0 faces south (+z). */
export const directionOf = (heading: number): GroundPoint => ({
  x: Math.sin(heading),
  z: Math.cos(heading),
});

export const headingTo = (from: GroundPoint, to: GroundPoint): number =>
  Math.atan2(to.x - from.x, to.z - from.z);

export const groundDistance = (a: GroundPoint, b: GroundPoint): number =>
  Math.hypot(a.x - b.x, a.z - b.z);
