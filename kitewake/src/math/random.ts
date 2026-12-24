import { lerp, smoothstep } from './scalar';

/** Small deterministic generator (mulberry32), so scenery lands in the same place every time. */
export class SeededRandom {
  constructor(private seed: number) {}

  next(): number {
    this.seed = (this.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

/** Repeatable pseudo-random value in 0..1 for a grid cell. */
export function hash2D(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth value noise in 0..1. */
export function valueNoise(x: number, y: number): number {
  const cellX = Math.floor(x);
  const cellY = Math.floor(y);
  const u = smoothstep(0, 1, x - cellX);
  const v = smoothstep(0, 1, y - cellY);
  const top = lerp(hash2D(cellX, cellY), hash2D(cellX + 1, cellY), u);
  const bottom = lerp(hash2D(cellX, cellY + 1), hash2D(cellX + 1, cellY + 1), u);
  return lerp(top, bottom, v);
}
