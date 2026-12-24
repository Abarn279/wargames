import type * as THREE from 'three';
import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';

const CANOPY = [
  [0, 1.25],
  [1.6, 0.1],
  [0.95, -0.55],
  [0, -0.2],
  [-0.95, -0.55],
  [-1.6, 0.1],
] as const;
const PANEL = [
  [0, 1.25],
  [0.5, 0.85],
  [0, -0.2],
  [-0.5, 0.85],
] as const;

/** Pell's kite at any size: one tows the boat, a smaller one carries Tansy. */
export const createKiteModel = (scale: number): THREE.Mesh =>
  new ModelBuilder()
    .extrude(CANOPY, 0.05, PALETTE.red)
    .extrude(PANEL, 0.07, '#fff0c8', { at: [0, 0, -0.01] })
    .sphere(0.2, PALETTE.gold, { at: [0, 0.55, 0.05], scale: [1, 1, 0.3] })
    .cylinder(0.03, 0.03, 3, PALETTE.wood, { at: [0, 0.1, 0.06], turn: [0, 0, Math.PI / 2] }, 5)
    .transform({ turn: [-1.1, 0, 0], scale })
    .toMesh();
