import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';

export const HOUSE_WALL_HEIGHT = 3;

export interface HouseOptions {
  width: number;
  depth: number;
  wall: string;
  roof: string;
}

/** A cottage with an upturned hull for a roof. The village is built from old boats. */
export function createHouse({ width, depth, wall, roof }: HouseOptions): ModelBuilder {
  const { darkStone, wood, dark, gold, stone } = PALETTE;
  const height = HOUSE_WALL_HEIGHT;
  const front = depth / 2;
  const roofRadius = depth * 0.66;
  const house = new ModelBuilder()
    .box(width, height, depth, wall, { at: [0, height / 2, 0] })
    .box(width + 0.12, 0.5, depth + 0.12, darkStone, { at: [0, 0.2, 0] })
    .box(width + 0.1, 0.14, depth + 0.1, wood, { at: [0, 2.2, 0] })
    .halfCylinder(roofRadius, width + 1.2, roof, {
      at: [0, height - 0.12, 0],
      turn: [0, 0, Math.PI / 2],
    })
    .box(width + 1.6, 0.22, 0.3, wood, { at: [0, height + roofRadius - 0.1, 0] })
    .box(1.1, 1.9, 0.14, dark, { at: [0, 1.05, front + 0.02] })
    .sphere(0.07, gold, { at: [0.36, 1.05, front + 0.13] })
    .cylinder(0.22, 0.26, 1.4, stone, { at: [width * 0.3, height + depth * 0.7, -0.3] });
  for (const side of [-1, 1]) {
    const x = side * width * 0.33;
    house
      .box(0.9, 0.8, 0.12, gold, { at: [x, 1.6, front + 0.02] })
      .box(1.1, 0.12, 0.2, wood, { at: [x, 1.14, front + 0.06] })
      .box(0.08, 0.8, 0.16, wood, { at: [x, 1.6, front + 0.03] });
  }
  return house;
}
