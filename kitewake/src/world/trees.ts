import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';

export type TreeKind = 'pine' | 'ember' | 'coral';

interface TreeShape {
  size: number;
  /** 0..6: turns the tree and picks between variations. */
  variation: number;
}

/** Umbrella pine with three tiers of foliage. */
function pine({ size, variation }: TreeShape): ModelBuilder {
  const lean = variation % 6.28;
  const lightFirst = (variation * 7) % 1 > 0.5;
  const tree = new ModelBuilder().cylinder(0.16 * size, 0.3 * size, 3.6 * size, PALETTE.wood, {
    at: [0, 1.8 * size, 0],
    turn: [0.05, lean, 0.06],
  });
  const tiers = [
    [1.9, 3.3],
    [1.4, 4.2],
    [0.8, 5],
  ] as const;
  tiers.forEach(([radius, height], i) => {
    const profile = [
      [0, -0.1],
      [radius * 0.8, -0.18],
      [radius, 0.06],
      [radius * 0.55, 0.5],
      [0, 0.72],
    ] as const;
    const isDark = (i % 2 === 1) !== lightFirst;
    const at = [Math.sin(lean + i) * 0.25, height * size, Math.cos(lean + i) * 0.25] as const;
    tree.lathe(profile, isDark ? PALETTE.leaf : PALETTE.lightLeaf, { at, turn: [0, lean, 0] }, 9);
  });
  return tree;
}

function ember({ size, variation }: TreeShape): ModelBuilder {
  const flattened = [1, 0.7, 1] as const;
  return new ModelBuilder()
    .cylinder(0.14 * size, 0.32 * size, 3 * size, '#3b2c42', {
      at: [0, 1.5 * size, 0],
      turn: [0.1, variation, 0.12],
    })
    .sphere(1.25 * size, '#c9483c', { at: [0, 3.5 * size, 0], scale: flattened }, 8)
    .sphere(0.85 * size, '#ee7a43', { at: [0.6 * size, 4.1 * size, 0.2], scale: flattened }, 8);
}

function coral({ size, variation }: TreeShape): ModelBuilder {
  const tree = new ModelBuilder().cylinder(0.12 * size, 0.26 * size, 2.4 * size, '#e8788a', {
    at: [0, 1.2 * size, 0],
  });
  for (let i = 0; i < 4; i++) {
    const angle = variation + i * 1.57;
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const place = {
      at: [sin * 0.5 * size, 2.5 * size, cos * 0.5 * size],
      turn: [cos * 0.6, 0, -sin * 0.6],
    } as const;
    const color = i % 2 ? '#f394a0' : '#e8788a';
    tree.cylinder(0.07 * size, 0.15 * size, 1.8 * size, color, place, 6);
  }
  return tree;
}

export const TREES: Record<TreeKind, (shape: TreeShape) => ModelBuilder> = { pine, ember, coral };
