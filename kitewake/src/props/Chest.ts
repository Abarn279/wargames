import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import type { StoryFlag } from '../game/Progress';
import { damp } from '../math/scalar';
import { BoxCollider } from '../physics/colliders';
import { groupOf, ModelBuilder, placeObject, type Triple } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import type { Loot } from '../story/loot';
import { Prop } from './Prop';

const LID_OPEN_ANGLE = -1.7;

export interface ChestOptions {
  /** Remembers that the chest has been opened. */
  flag: StoryFlag;
  at: Triple;
  heading?: number;
  loot: Loot;
  /** Stays out of sight until `reveal` is called. */
  hidden?: boolean;
}

export class Chest extends Prop {
  private readonly model: THREE.Group;
  private readonly lid: THREE.Mesh;
  private readonly collider: BoxCollider;
  private readonly position: THREE.Vector3;
  private isRevealed: boolean;

  constructor(
    game: GameContext,
    private readonly options: ChestOptions,
  ) {
    super(game);
    const { at, heading = 0, hidden = false } = options;
    this.position = new THREE.Vector3(...at);
    this.lid = this.createLid();
    this.model = placeObject(groupOf(this.createBase(), this.lid), at, heading);
    game.scene.add(this.model);
    const size = { width: 1.4, height: 1.1, depth: 1 };
    this.collider = new BoxCollider(at[0], at[1], at[2], size, heading, { seeThrough: true });
    game.collision.add(this.collider);

    this.isRevealed = !hidden || this.isOpened;
    this.model.visible = this.collider.enabled = this.isRevealed;
    if (this.isOpened) this.lid.rotation.x = LID_OPEN_ANGLE;
    game.props.addInteractable({
      position: this.position,
      reach: 2.3,
      label: 'Open',
      activate: () => this.open(),
      isAvailable: () => this.isRevealed && !this.isOpened,
    });
  }

  private get isOpened(): boolean {
    return this.game.progress.has(this.options.flag);
  }

  reveal(): void {
    if (this.isRevealed) return;
    this.isRevealed = this.model.visible = this.collider.enabled = true;
    const { x, y, z } = this.position;
    this.game.particles.burst([x, y + 1, z], 26, [PALETTE.flame, '#fff', PALETTE.teal], 6);
    this.game.audio.play('chest');
  }

  override update(dt: number): void {
    this.lid.rotation.x = damp(this.lid.rotation.x, this.isOpened ? LID_OPEN_ANGLE : 0, 6, dt);
  }

  private open(): void {
    this.game.progress.set(this.options.flag);
    this.game.audio.play('chest');
    this.game.story.giveLoot(this.options.loot);
  }

  private createBase(): THREE.Mesh {
    return new ModelBuilder()
      .box(1.3, 0.7, 0.9, PALETTE.teal, { at: [0, 0.4, 0] })
      .box(1.38, 0.14, 0.98, PALETTE.gold, { at: [0, 0.12, 0] })
      .box(1.38, 0.1, 0.98, PALETTE.gold, { at: [0, 0.72, 0] })
      .box(0.26, 0.36, 0.1, PALETTE.gold, { at: [0, 0.66, 0.48] })
      .toMesh();
  }

  private createLid(): THREE.Mesh {
    const lid = new ModelBuilder()
      .halfCylinder(0.47, 1.3, PALETTE.teal, { at: [0, 0, 0.45], turn: [0, 0, Math.PI / 2] })
      .box(0.16, 0.5, 1, PALETTE.gold, { at: [-0.4, 0.2, 0.45] })
      .box(0.16, 0.5, 1, PALETTE.gold, { at: [0.4, 0.2, 0.45] })
      .toMesh();
    lid.position.set(0, 0.77, -0.45);
    return lid;
  }
}
