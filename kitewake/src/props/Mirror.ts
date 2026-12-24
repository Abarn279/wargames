import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import type { StoryFlag } from '../game/Progress';
import { PostCollider } from '../physics/colliders';
import { ModelBuilder, placeObject } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import type { Reflector } from './LightBeam';
import { Prop, type Smashable } from './Prop';

const POSITIONS = 8;
const TURN = Math.PI / POSITIONS;
const GLASS = '#bfe9ee';

/** A standing mirror that turns an eighth of a half-circle each time it is struck. */
export class Mirror extends Prop implements Smashable, Reflector {
  readonly position: THREE.Vector3;
  readonly hitRadius = 1;
  readonly isGone = false;

  private readonly glass: THREE.Mesh;

  constructor(
    game: GameContext,
    readonly x: number,
    readonly z: number,
    private setting: number,
    private readonly flag: StoryFlag,
  ) {
    super(game);
    this.position = new THREE.Vector3(x, 1.6, z);
    this.glass = placeObject(createGlass(), [x, 1.75, z], this.heading);
    game.scene.add(this.glass, placeObject(createStand(), [x, 1.5, z]));
    game.collision.add(new PostCollider(x, z, 0.95, 1, 4.6, { seeThrough: true }));
    game.props.smashables.push(this);
  }

  get heading(): number {
    return this.setting * TURN;
  }

  smash(): void {
    this.setting = (this.setting + 1) % POSITIONS;
    this.game.progress.set(this.flag, this.setting);
    this.game.audio.play('mirror');
    this.game.particles.burst([this.x, 3, this.z], 6, [GLASS, '#fff'], 4);
  }

  override update(dt: number): void {
    // Both faces are alike, so take the shorter way to either.
    const difference = this.heading - this.glass.rotation.y;
    const halfTurn = Math.PI;
    const shortest = (((difference % halfTurn) + halfTurn * 1.5) % halfTurn) - halfTurn / 2;
    this.glass.rotation.y += shortest * (1 - Math.exp(-12 * dt));
  }
}

const createGlass = (): THREE.Mesh =>
  new ModelBuilder()
    .box(2.3, 2.5, 0.16, GLASS, { at: [0, 1.5, 0] })
    .box(2.6, 0.2, 0.34, PALETTE.gold, { at: [0, 2.8, 0] })
    .box(2.6, 0.2, 0.34, PALETTE.gold, { at: [0, 0.2, 0] })
    .box(0.2, 2.8, 0.34, PALETTE.gold, { at: [1.25, 1.5, 0] })
    .box(0.2, 2.8, 0.34, PALETTE.gold, { at: [-1.25, 1.5, 0] })
    .box(0.2, 1.9, 0.2, '#ffffff', { at: [-0.5, 1.5, 0], turn: [0, 0, -0.5] })
    .toMesh();

const createStand = (): THREE.Mesh =>
  new ModelBuilder()
    .cylinder(1.1, 1.3, 0.5, PALETTE.darkStone, { at: [0, 0.1, 0] })
    .torus(1.1, 0.07, PALETTE.gold, { at: [0, 0.34, 0], turn: [Math.PI / 2, 0, 0] })
    .toMesh();
