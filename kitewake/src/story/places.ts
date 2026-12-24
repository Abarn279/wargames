import type { Triple } from '../rendering/ModelBuilder';

/** The kiln is built far off to the east, out of sight of the sea. */
export const KILN_ORIGIN = { x: 3000, z: 3000 };

const inKiln = (x: number, y: number, z: number): Triple => [
  KILN_ORIGIN.x + x,
  y,
  KILN_ORIGIN.z + z,
];

export const KILN_ENTRANCE = inKiln(0, 0, 7);
export const KILN_BEFORE_BRIDGE = inKiln(0, 0.1, -13);
export const KILN_BEYOND_BRIDGE = inKiln(0, 0.1, -37);
