import { describe, expect, it } from 'vitest';
import { dampAngle, directionOf, headingTo, wrapAngle } from '../src/math/heading';
import { SeededRandom } from '../src/math/random';
import { damp, smoothstep } from '../src/math/scalar';

describe('headings', () => {
  it('wraps to within half a turn either way', () => {
    expect(wrapAngle(Math.PI * 2.5)).toBeCloseTo(Math.PI / 2);
    expect(wrapAngle(-Math.PI * 2.5)).toBeCloseTo(-Math.PI / 2);
  });

  it('faces south at zero and east at a quarter turn', () => {
    expect(directionOf(0)).toEqual({ x: 0, z: 1 });
    expect(headingTo({ x: 0, z: 0 }, { x: 5, z: 0 })).toBeCloseTo(Math.PI / 2);
  });

  it('turns the short way round', () => {
    const next = dampAngle(3, -3, 5, 0.1);
    expect(next).toBeGreaterThan(3);
  });
});

describe('easing', () => {
  it('gives the same result in one step or many', () => {
    let stepped = 0;
    for (let i = 0; i < 10; i++) stepped = damp(stepped, 1, 4, 0.01);
    expect(stepped).toBeCloseTo(damp(0, 1, 4, 0.1));
  });

  it('accepts descending edges', () => {
    expect(smoothstep(10, 0, 2)).toBeCloseTo(1 - smoothstep(0, 10, 2));
  });
});

describe('SeededRandom', () => {
  it('repeats itself for the same seed', () => {
    const [a, b] = [new SeededRandom(7), new SeededRandom(7)];
    const draw = (random: SeededRandom): number[] => [random.next(), random.next(), random.next()];
    expect(draw(a)).toEqual(draw(b));
  });
});
