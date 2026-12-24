import type * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { damp } from '../math/scalar';
import { BoxCollider } from '../physics/colliders';
import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { Prop } from './Prop';

const SUNKEN = -9;
const THICKNESS = 1;
const WIDTH = 5;
const LENGTH = 16;

/** The kiln's bridge, which rises out of the pit. */
export class Bridge extends Prop {
  private readonly mesh: THREE.Mesh;
  private readonly collider: BoxCollider;

  constructor(
    game: GameContext,
    x: number,
    z: number,
    private isRaised: boolean,
  ) {
    super(game);
    const model = new ModelBuilder().box(WIDTH, THICKNESS, LENGTH, '#9b6e7a', {
      at: [0, -0.5, 0],
    });
    for (const offset of [-6, -2, 2, 6]) {
      model.box(WIDTH + 0.2, 0.2, 0.5, PALETTE.gold, { at: [0, -0.02, offset] });
    }
    this.mesh = model.toMesh();
    this.mesh.position.set(x, SUNKEN, z);
    game.scene.add(this.mesh);
    const size = { width: WIDTH, height: THICKNESS, depth: LENGTH };
    this.collider = game.collision.add(new BoxCollider(x, SUNKEN - THICKNESS, z, size));
  }

  raise(): void {
    this.isRaised = true;
  }

  override update(dt: number): void {
    const { position } = this.mesh;
    position.y = damp(position.y, this.isRaised ? 0 : SUNKEN, 1.6, dt);
    // The last few centimetres would take for ever, and make a step to trip on.
    const isLevel = this.isRaised && position.y > -0.06;
    this.collider.top = isLevel ? 0 : position.y;
    this.collider.bottom = position.y - THICKNESS;
  }
}
