import { describe, expect, it } from 'vitest';
import { traceBeam } from '../src/props/LightBeam';

const EAST = Math.PI / 2;
const LANTERN = { x: -24, z: 30 };
const EYE = { x: 8, z: -10 };

/** The Mirror Shoals, with each mirror at a position out of eight. */
const mirrorsAt = (...positions: number[]) =>
  [
    { x: 0, z: 30 },
    { x: 0, z: 6 },
    { x: 24, z: 6 },
    { x: 24, z: 30 },
  ].map((point, i) => ({ ...point, heading: (positions[i] * Math.PI) / 8 }));

describe('traceBeam', () => {
  it('runs straight on when nothing is in the way', () => {
    const { segments, hitsTarget } = traceBeam(LANTERN, EAST, [], EYE);
    expect(segments).toHaveLength(1);
    expect(segments[0].length).toBe(40);
    expect(hitsTarget).toBe(false);
  });

  it('turns a corner at a mirror', () => {
    const { segments } = traceBeam(LANTERN, EAST, mirrorsAt(2, 0, 0, 0), EYE);
    expect(segments[0].length).toBeCloseTo(24);
    expect(Math.abs(segments[1].direction.z)).toBeCloseTo(1);
  });

  it('is solved by the intended arrangement', () => {
    expect(traceBeam(LANTERN, EAST, mirrorsAt(2, 2, 3, 5), EYE).hitsTarget).toBe(true);
  });

  it('is not solved to begin with', () => {
    expect(traceBeam(LANTERN, EAST, mirrorsAt(0, 7, 1, 5), EYE).hitsTarget).toBe(false);
  });

  it('gives up on a beam caught between facing mirrors', () => {
    const facing = [
      { x: 5, z: 0, heading: EAST },
      { x: -5, z: 0, heading: EAST },
    ];
    const { segments } = traceBeam({ x: 0, z: 0 }, EAST, facing, { x: 0, z: 50 });
    expect(segments).toHaveLength(8);
  });
});
