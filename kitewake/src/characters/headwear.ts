import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import type { PersonLook } from './PersonModel';

/** Tansy's bob, with a lantern pin. */
export const lanternPinBob = ({ hair }: PersonLook): ModelBuilder =>
  new ModelBuilder()
    .sphere(0.33, hair, { at: [0, 0.27, -0.05], scale: [1, 0.95, 0.95] })
    .sphere(0.16, hair, { at: [0.2, 0.07, -0.14] })
    .sphere(0.16, hair, { at: [-0.2, 0.07, -0.14] })
    .sphere(0.17, hair, { at: [0, 0.05, -0.2] })
    .cone(0.13, 0.3, hair, { at: [0.06, 0.42, 0.2], turn: [1.9, 0, 0.5] }, 7)
    .cone(0.11, 0.26, hair, { at: [-0.1, 0.43, 0.18], turn: [1.9, 0, -0.5] }, 7)
    .sphere(0.07, PALETTE.gold, { at: [0.27, 0.38, 0.08] })
    .torus(0.09, 0.02, PALETTE.white, { at: [0.28, 0.38, 0.08], turn: [0, 1.3, 0] });

export const pinnedBun = ({ hair }: PersonLook): ModelBuilder =>
  new ModelBuilder()
    .sphere(0.33, hair, { at: [0, 0.25, -0.05] })
    .sphere(0.17, hair, { at: [0, 0.58, -0.08] })
    .cylinder(0.02, 0.02, 0.5, PALETTE.gold, { at: [0, 0.58, -0.08], turn: [0, 0, 1.2] });

export const captainsCap = ({ hair, trim }: PersonLook): ModelBuilder =>
  new ModelBuilder()
    .cylinder(0.36, 0.3, 0.16, trim, { at: [0, 0.45, 0] })
    .cylinder(0.38, 0.38, 0.05, PALETTE.dark, { at: [0, 0.37, 0.04] })
    .sphere(0.2, hair, { at: [0, 0.1, -0.16] });

export const pigtails = ({ hair }: PersonLook): ModelBuilder =>
  new ModelBuilder()
    .sphere(0.32, hair, { at: [0, 0.27, -0.04] })
    .cone(0.1, 0.3, hair, { at: [0.22, 0.5, -0.05], turn: [0, 0, -0.7] })
    .cone(0.1, 0.3, hair, { at: [-0.22, 0.5, -0.05], turn: [0, 0, 0.7] });

const BRIM = [
  [0, 0.22],
  [0.2, 0.2],
  [0.26, 0.04],
  [0.52, 0],
  [0.5, -0.03],
  [0, -0.02],
] as const;

export const widebrimHat = ({ hair, trim }: PersonLook): ModelBuilder =>
  new ModelBuilder()
    .sphere(0.31, hair, { at: [0, 0.24, -0.05] })
    .lathe(BRIM, trim, { at: [0, 0.4, 0] });
