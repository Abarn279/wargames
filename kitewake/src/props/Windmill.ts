import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import type { StoryFlag } from '../game/Progress';
import { directionOf, groundDistance } from '../math/heading';
import { damp } from '../math/scalar';
import { PostCollider } from '../physics/colliders';
import { sharedDoubleSidedToonMaterial } from '../rendering/materials';
import { groupOf, ModelBuilder, placeObject, type Triple } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { speech } from '../story/dialogue';
import { Prop } from './Prop';

const HEARING_DISTANCE = 30;
const SECONDS_TO_CATCH = 1.8;
const MINIMUM_ALIGNMENT = 0.82;

export interface WindmillOptions {
  flag: StoryFlag;
  at: Triple;
  /** The heading the wind must blow towards. */
  windHeading: number;
  windName: string;
  color: string;
  onCaught: () => void;
}

/** Catches for good once the right wind has blown on it, with the player nearby. */
export class Windmill extends Prop {
  private readonly position: THREE.Vector3;
  private readonly rotor = new THREE.Group();
  private spinSpeed = 0;
  private windHeldFor = 0;

  constructor(
    game: GameContext,
    scenery: ModelBuilder,
    private readonly options: WindmillOptions,
  ) {
    super(game);
    const { at, windHeading } = options;
    const [x, y, z] = at;
    const facing = directionOf(windHeading);
    this.position = new THREE.Vector3(...at);
    scenery.append(this.createTower().transform({ at, turn: [0, windHeading, 0] }));
    game.collision.add(new PostCollider(x, z, 2.2, y - 1, y + 9));

    this.rotor.add(this.createSails());
    const hub: Triple = [x - facing.x * 2.3, y + 6.6, z - facing.z * 2.3];
    game.scene.add(placeObject(groupOf(this.rotor), hub, windHeading + Math.PI));
    game.scene.add(placeObject(this.createWindArrow(), [x, y + 9.6, z], windHeading));
    game.props.addInteractable({
      position: new THREE.Vector3(x + facing.x * 2.6, y, z + facing.z * 2.6),
      reach: 2.4,
      label: 'Read the plaque',
      activate: () => this.readPlaque(),
    });
  }

  private get isCaught(): boolean {
    return this.game.progress.has(this.options.flag);
  }

  override update(dt: number): void {
    const isNear = groundDistance(this.game.player.position, this.position) < HEARING_DISTANCE;
    const wanted = directionOf(this.options.windHeading);
    const windIsRight = this.game.wind.alignment(wanted) > MINIMUM_ALIGNMENT;
    const targetSpeed = this.isCaught ? 2.6 : windIsRight && isNear ? 3.4 : 0;
    this.spinSpeed = damp(this.spinSpeed, targetSpeed, 0.9, dt);
    this.rotor.rotation.z += this.spinSpeed * dt;

    if (!isNear || this.isCaught) return;
    if (this.game.progress.has('bell')) {
      this.game.hud.hint(
        'mill',
        'The arrow on the mill shows the wind it wants. Ring your bell to send the wind that way.',
      );
    }
    this.windHeldFor = windIsRight ? this.windHeldFor + dt : 0;
    if (this.windHeldFor > SECONDS_TO_CATCH) this.catchWind();
  }

  private catchWind(): void {
    const { flag, color, onCaught } = this.options;
    const { x, y, z } = this.position;
    this.game.progress.set(flag);
    this.game.audio.play('chest');
    this.game.particles.burst([x, y + 6, z], 40, [color, PALETTE.white, PALETTE.gold], 10, 1.6);
    onCaught();
    this.game.save();
  }

  private readPlaque(): void {
    const remark = this.isCaught
      ? 'The mill hums contentedly.'
      : 'The gold arrow on the roof points the same way.';
    const inscription = `\u201cTurn me with a wind that blows ${this.options.windName}.\u201d`;
    this.game.dialogue.open(speech('Mill plaque', `${inscription} ${remark}`));
  }

  private createTower(): ModelBuilder {
    const { color } = this.options;
    const roof = [
      [1.9, 0],
      [1.4, 1],
      [0.4, 1.8],
      [0, 1.9],
    ] as const;
    return new ModelBuilder()
      .cylinder(1.5, 2.3, 7, PALETTE.cream, { at: [0, 3.5, 0] }, 12)
      .torus(1.95, 0.12, color, { at: [0, 3.3, 0], turn: [Math.PI / 2, 0, 0] })
      .lathe(roof, color, { at: [0, 7, 0] })
      .box(1.1, 1.9, 0.3, PALETTE.dark, { at: [0, 0.95, 2.1] });
  }

  private createSails(): THREE.Mesh {
    const sails = new ModelBuilder()
      .cylinder(0.3, 0.3, 0.7, PALETTE.wood, { turn: [Math.PI / 2, 0, 0] })
      .sphere(0.36, PALETTE.gold, { at: [0, 0, 0.4] });
    const cloth = [
      [0, 1],
      [1.3, 1.5],
      [1.1, 4.1],
      [0, 4.4],
    ] as const;
    for (let i = 0; i < 4; i++) {
      const sail = new ModelBuilder()
        .box(0.12, 4.4, 0.12, PALETTE.wood, { at: [0, 2.2, 0] })
        .extrude(cloth, 0.06, i % 2 ? this.options.color : PALETTE.white)
        .transform({ turn: [0, 0, (i * Math.PI) / 2] });
      sails.append(sail);
    }
    return sails.toMesh({ material: sharedDoubleSidedToonMaterial });
  }

  private createWindArrow(): THREE.Mesh {
    const tail = [
      [0, -0.6],
      [1, -0.9],
      [1, 0.9],
      [0, 0.6],
    ] as const;
    return new ModelBuilder()
      .box(0.3, 0.3, 2.6, PALETTE.gold)
      .cone(0.6, 1.1, PALETTE.gold, { at: [0, 0, 1.8], turn: [Math.PI / 2, 0, 0] }, 4)
      .extrude(tail, 0.1, PALETTE.red, { at: [0.05, 0, -0.7], turn: [0, Math.PI / 2, 0] })
      .toMesh();
  }
}
