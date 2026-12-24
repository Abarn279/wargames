import { directionOf, type GroundPoint } from '../math/heading';

const LONGEST_REACH = 40;
const MIRROR_HALF_WIDTH = 0.6;
const TARGET_RADIUS = 0.7;
const MOST_BOUNCES = 8;
/** Anything nearer than this is where the light has just come from. */
const NEAREST = 0.5;

export interface Reflector extends GroundPoint {
  /** The way the glass faces. Both sides reflect. */
  readonly heading: number;
}

export interface BeamSegment {
  from: GroundPoint;
  direction: GroundPoint;
  length: number;
}

export interface TracedBeam {
  segments: BeamSegment[];
  hitsTarget: boolean;
}

interface Crossing {
  /** Distance along the ray to the point nearest the object. */
  along: number;
  /** How far the ray misses the object's centre by. */
  miss: number;
}

function crossing(from: GroundPoint, direction: GroundPoint, object: GroundPoint): Crossing {
  const dx = object.x - from.x;
  const dz = object.z - from.z;
  return {
    along: dx * direction.x + dz * direction.z,
    miss: Math.abs(dx * direction.z - dz * direction.x),
  };
}

function reflect(direction: GroundPoint, heading: number): GroundPoint {
  const normal = directionOf(heading);
  const into = direction.x * normal.x + direction.z * normal.z;
  return { x: direction.x - 2 * into * normal.x, z: direction.z - 2 * into * normal.z };
}

/** Follows a ray of light from mirror to mirror until it reaches the target or gets away. */
export function traceBeam(
  source: GroundPoint,
  heading: number,
  mirrors: readonly Reflector[],
  target: GroundPoint,
): TracedBeam {
  const segments: BeamSegment[] = [];
  let from = { x: source.x, z: source.z };
  let direction = directionOf(heading);
  let lastMirror: Reflector | null = null;

  while (segments.length < MOST_BOUNCES) {
    let length = LONGEST_REACH;
    let nextMirror: Reflector | null = null;
    for (const mirror of mirrors) {
      const { along, miss } = crossing(from, direction, mirror);
      if (mirror === lastMirror || along <= NEAREST || along >= length) continue;
      if (miss >= MIRROR_HALF_WIDTH) continue;
      length = along;
      nextMirror = mirror;
    }
    const toTarget = crossing(from, direction, target);
    const hitsTarget =
      toTarget.along > NEAREST && toTarget.along < length && toTarget.miss < TARGET_RADIUS;
    if (hitsTarget) length = toTarget.along;

    segments.push({ from, direction, length });
    if (hitsTarget) return { segments, hitsTarget };
    if (!nextMirror) break;

    from = { x: from.x + direction.x * length, z: from.z + direction.z * length };
    direction = reflect(direction, nextMirror.heading);
    lastMirror = nextMirror;
  }
  return { segments, hitsTarget: false };
}
