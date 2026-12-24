import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { dampAngle, groundDistance, headingTo } from '../math/heading';
import { PostCollider } from '../physics/colliders';
import { Prop } from '../props/Prop';
import { placeObject, type Triple } from '../rendering/ModelBuilder';
import { speech, type Line } from '../story/dialogue';
import { PersonModel, type PersonLook } from './PersonModel';

const NOTICE_DISTANCE = 6;

/** Stands about, turns to face visitors, and talks. Subclasses know what to say. */
export abstract class Villager extends Prop {
  private readonly model: PersonModel;
  private readonly position: THREE.Vector3;

  constructor(
    game: GameContext,
    private readonly name: string,
    look: PersonLook,
    at: Triple,
    private readonly restingHeading: number,
  ) {
    super(game);
    const [x, y, z] = at;
    this.position = new THREE.Vector3(x, y, z);
    this.model = new PersonModel(look);
    this.model.leftArm.rotation.z = 0.16;
    this.model.rightArm.rotation.z = -0.16;
    game.scene.add(placeObject(this.model.root, at, restingHeading));
    game.collision.add(new PostCollider(x, z, 0.45, y, y + 1.6, { seeThrough: true }));
    game.props.addInteractable({
      position: this.position,
      reach: 2.6,
      label: `Talk to ${name}`,
      activate: () => game.dialogue.open(this.conversation()),
    });
  }

  override update(dt: number): void {
    const { player, time } = this.game;
    const hasVisitor = groundDistance(this.position, player.position) < NOTICE_DISTANCE;
    const facing = hasVisitor ? headingTo(this.position, player.position) : this.restingHeading;
    const { root, torso, head } = this.model;
    root.rotation.y = dampAngle(root.rotation.y, facing, 4, dt);
    torso.scale.y = 1 + Math.sin(time * 2 + this.position.x) * 0.025;
    head.rotation.z = Math.sin(time * 1.1 + this.position.x) * 0.06;
  }

  /** Chosen afresh each time, so people keep up with events. */
  protected abstract conversation(): Line[];

  protected says(...texts: string[]): Line[] {
    return speech(this.name, ...texts);
  }
}
