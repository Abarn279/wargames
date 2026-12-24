import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { PostCollider } from '../physics/colliders';
import { ModelBuilder, placeObject, type Triple } from '../rendering/ModelBuilder';
import { Prop, type Smashable } from './Prop';

const CLAY = '#c9784f';
const GLAZE = '#fff0c8';
const PROFILE = [
  [0, 0],
  [0.28, 0],
  [0.42, 0.3],
  [0.36, 0.62],
  [0.22, 0.74],
  [0.27, 0.84],
  [0, 0.84],
] as const;

/** Breaks when hit, and drops something useful. */
export class Pot extends Prop implements Smashable {
  readonly position: THREE.Vector3;
  readonly hitRadius = 0.4;
  isGone = false;

  private readonly mesh: THREE.Mesh;
  private readonly collider: PostCollider;

  constructor(game: GameContext, at: Triple) {
    super(game);
    const [x, y, z] = at;
    this.position = new THREE.Vector3(x, y, z);
    const model = new ModelBuilder()
      .lathe(PROFILE, CLAY, {}, 10)
      .torus(0.4, 0.04, GLAZE, { at: [0, 0.36, 0], turn: [Math.PI / 2, 0, 0] });
    this.mesh = placeObject(model.toMesh(), at);
    game.scene.add(this.mesh);
    this.collider = new PostCollider(x, z, 0.38, y, y + 0.8, { seeThrough: true });
    game.collision.add(this.collider);
    game.props.smashables.push(this);
  }

  smash(): void {
    this.isGone = true;
    this.collider.enabled = false;
    this.game.scene.remove(this.mesh);
    const { x, y, z } = this.position;
    this.game.particles.burst([x, y + 0.4, z], 14, [CLAY, GLAZE], 5, 1.3);
    this.game.audio.play('hit');
    this.game.pickups.drop(this.position);
    if (Math.random() < 0.4) this.game.pickups.drop(this.position);
  }
}
