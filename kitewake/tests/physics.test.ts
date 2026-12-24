import { beforeEach, describe, expect, it } from 'vitest';
import { BoxCollider, PostCollider } from '../src/physics/colliders';
import { CollisionWorld } from '../src/physics/CollisionWorld';
import { Terrain } from '../src/world/Terrain';

const terrain = new Terrain();
/** Out at sea, away from every island. */
const X = 900;
const Z = 900;

describe('CollisionWorld', () => {
  let world: CollisionWorld;

  beforeEach(() => {
    world = new CollisionWorld(terrain);
  });

  it('lets feet stand on a box, but not on one overhead', () => {
    world.add(new BoxCollider(X, 0, Z, { width: 4, height: 2, depth: 4 }));
    expect(world.groundAt(X, Z, 2)).toBe(2);
    expect(world.groundAt(X, Z, -5)).toBeLessThan(0);
  });

  it('pushes a body out of a post', () => {
    world.add(new PostCollider(X, Z, 1, 0, 5));
    const body = { x: X + 0.5, z: Z };
    expect(world.pushOut(body, 0.5, 0, 1.5)).toBe(true);
    expect(body.x - X).toBeCloseTo(1.5);
  });

  it('respects the turn of a box', () => {
    const plank = new BoxCollider(X, 0, Z, { width: 10, height: 2, depth: 1 }, Math.PI / 2);
    expect(plank.covers({ x: X, z: Z + 4 })).toBe(true);
    expect(plank.covers({ x: X + 4, z: Z })).toBe(false);
  });

  it('ignores disabled colliders', () => {
    const gate = world.add(new BoxCollider(X, 0, Z, { width: 4, height: 4, depth: 4 }));
    gate.enabled = false;
    expect(world.pushOut({ x: X, z: Z }, 0.5, 0, 1.5)).toBe(false);
  });
});

describe('Terrain', () => {
  it('has dry land at the village and deep water between islands', () => {
    expect(terrain.heightAt(5, 28)).toBeGreaterThan(2);
    expect(terrain.heightAt(X, Z)).toBeLessThan(-8);
  });

  it('knows which island a point belongs to', () => {
    expect(terrain.islandAt({ x: 5, z: 28 })?.id).toBe('thistle');
    expect(terrain.islandAt({ x: X, z: Z })).toBeNull();
  });
});
