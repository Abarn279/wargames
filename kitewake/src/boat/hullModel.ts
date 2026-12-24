import type * as THREE from 'three';
import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';

function hull(offsetX: number, halfWidth: number, halfLength: number, color: string): ModelBuilder {
  const profile = [
    [0, -halfLength],
    [halfWidth * 0.55, -halfLength * 0.72],
    [halfWidth, -halfLength * 0.2],
    [halfWidth, halfLength * 0.25],
    [halfWidth * 0.5, halfLength * 0.8],
    [0, halfLength],
  ] as const;
  return new ModelBuilder()
    .lathe(profile, color, { at: [offsetX, 0.1, 0], turn: [Math.PI / 2, 0, 0] }, 10)
    .transform({ scale: [1, 0.62, 1] });
}

function deck(): ModelBuilder {
  const { wood } = PALETTE;
  return new ModelBuilder()
    .box(3.6, 0.13, 0.3, wood, { at: [0, 0.5, 0.6] })
    .box(3.6, 0.13, 0.3, wood, { at: [0, 0.5, -0.7] })
    .box(1.15, 0.14, 3.4, '#d9a066', { at: [0, 0.56, -0.1] })
    .box(1.5, 0.12, 0.5, wood, { at: [0, 0.74, -1.2] })
    .torus(0.24, 0.06, '#fff0c8', { at: [0.48, 0.72, -1.9], turn: [Math.PI / 2, 0, 0] })
    .cylinder(0.05, 0.05, 1.4, wood, { at: [0.1, 0.8, -2.5], turn: [0.9, 0, 0] });
}

function lanternPost(): ModelBuilder {
  const { wood, flame, red, gold } = PALETTE;
  return new ModelBuilder()
    .cylinder(0.06, 0.08, 1.3, wood, { at: [0, 1.1, 1.7] })
    .cylinder(0.03, 0.03, 0.55, wood, { at: [0, 1.72, 1.92], turn: [1.3, 0, 0] })
    .cylinder(0.17, 0.17, 0.34, flame, { at: [0, 1.42, 2.16] })
    .cone(0.24, 0.2, red, { at: [0, 1.68, 2.16] })
    .cylinder(0.2, 0.2, 0.06, gold, { at: [0, 1.24, 2.16] });
}

function paintedEyes(): ModelBuilder {
  const eyes = new ModelBuilder();
  for (const side of [-1, 1]) {
    eyes
      .sphere(0.12, PALETTE.white, { at: [side * 0.5, 0.45, 1.75] })
      .sphere(0.055, PALETTE.ink, { at: [side * 0.57, 0.46, 1.83] });
  }
  return eyes;
}

/** Thimble: a teal skiff with a single red outrigger. */
export const createHullModel = (): THREE.Mesh =>
  hull(0, 0.95, 2.9, PALETTE.teal)
    .append(hull(1.75, 0.32, 1.7, PALETTE.red))
    .append(deck())
    .append(lanternPost())
    .append(paintedEyes())
    .toMesh();
