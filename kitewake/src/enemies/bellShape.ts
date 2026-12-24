import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';

/** The clapperless bell that nearly all of the Hush's servants are built around. */
export function bellShape(radius: number, height: number, color: string): ModelBuilder {
  const profile = [
    [0, height],
    [radius * 0.3, height * 0.98],
    [radius * 0.55, height * 0.8],
    [radius * 0.66, height * 0.4],
    [radius * 0.82, height * 0.15],
    [radius, 0],
    [radius * 0.9, -0.03],
    [radius * 0.5, 0.12],
    [0, 0.16],
  ] as const;
  return new ModelBuilder()
    .lathe(profile, color)
    .torus(radius * 0.7, radius * 0.055, PALETTE.gold, {
      at: [0, height * 0.33, 0],
      turn: [Math.PI / 2, 0, 0],
    })
    .torus(radius * 0.17, radius * 0.06, PALETTE.gold, { at: [0, height * 1.05, 0] });
}
