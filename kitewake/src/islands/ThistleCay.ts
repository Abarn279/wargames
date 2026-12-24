import { Dumbbell } from '../enemies/Dumbbell';
import type { GameContext } from '../game/GameContext';
import { lerp } from '../math/scalar';
import { PostCollider } from '../physics/colliders';
import { Chest } from '../props/Chest';
import { Lighthouse } from '../props/Lighthouse';
import { ModelBuilder, type Outline2D } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import type { Objective } from '../story/Objectives';
import { createHouse, HOUSE_WALL_HEIGHT, type HouseOptions } from './house';
import { Island, type LocalPoint } from './Island';
import { Brine, Maro, Oddo, Pell } from './thistleVillagers';

const TERRACE: LocalPoint = [16, -26];
const BELL_CHEST: LocalPoint = [-13, -14];
const MARO: LocalPoint = [5, 21];
const DOCK_X = 5;

const SMALL_KITE: Outline2D = [
  [0, 0.1],
  [0.34, -0.3],
  [0, -0.95],
  [-0.34, -0.3],
];

/** Home: a village, a dock, and a dark lighthouse. */
export class ThistleCay extends Island {
  constructor(game: GameContext) {
    super(game, 'thistle');
  }

  /** The steps before anyone can sail. They come first, wherever the player is. */
  prologue(): Objective | null {
    const { progress } = this.game;
    if (!progress.has('hook')) {
      return { text: 'Talk to Maro', markers: [this.marker(...MARO, 'Maro', 2.4)] };
    }
    if (!progress.has('camp0')) {
      return { text: 'Clear the terrace', markers: [this.marker(...TERRACE, 'Terrace')] };
    }
    if (!progress.has('bell')) {
      const markers = [this.marker(...BELL_CHEST, 'Chime', 2)];
      return { text: 'Find the weather bell', markers };
    }
    return null;
  }

  override objective(): Objective {
    const { x, z } = this.game.boat.position;
    return { text: 'Board Thimble at the dock', markers: [{ x, y: 3, z, label: 'Thimble' }] };
  }

  protected furnish(): void {
    this.clearings.push([5, 30, 6], [5, 18, 7], [-18, -22, 9], [18, -8, 4], [14, -2, 4]);
    this.clearings.push([3, -28, 5], [5, 42, 6], [16, -26, 6]);
    this.buildVillage();
    this.buildDock();
    this.hangKites([-6, 26], [6, 13]);
    this.hangKites([18, 17], [13, 32]);
    this.addStreetLamp(-3, 9);
    this.addStreetLamp(16, 33);
    this.addStreetLamp(27, 30);

    this.plantTrees({ count: 26, kind: 'pine', seed: 11, innerRadius: 10 });
    this.scatterRocks(30, 5, '#a9718a');
    this.growGrass(900, ['#5d9a55', '#a7cf6a'], 21);
    this.placePots([-8, 16], [-8.8, 17], [19, 27], [20, 28.2]);
    this.placePots([14.5, 9], [16, -31], [22, -24], [-26, -14]);

    this.guardTheBell();
    this.settleVillagers();
  }

  private buildVillage(): void {
    const { game, scenery } = this;
    game.props.add(
      new Lighthouse(game, scenery, {
        island: 'thistle',
        at: this.at(-20, -24),
        stripe: PALETTE.red,
        height: 16,
      }),
    );
    this.addHouse([-13, 20], 1.2, { width: 6, depth: 5, wall: '#f7e6c8', roof: PALETTE.teal });
    this.addHouse([23, 22], -1.3, { width: 6.5, depth: 5, wall: '#f4cdb0', roof: PALETTE.red });
    this.addHouse([10, 6], 0, { width: 5.5, depth: 4.6, wall: '#dfe6d2', roof: PALETTE.navy });
    this.clearings.push([-13, 20, 7], [23, 22, 7], [10, 6, 6]);
  }

  private addHouse([x, z]: LocalPoint, heading: number, options: HouseOptions): void {
    const at = this.at(x, z, -0.1);
    const { width, depth } = options;
    this.addBuilding(createHouse(options), at, heading);
    this.addBlock(at, width, HOUSE_WALL_HEIGHT + depth * 0.6, depth, heading);
  }

  private buildDock(): void {
    for (let i = 0; i < 12; i++) {
      const color = i % 2 ? '#c08a5c' : '#b07a50';
      this.scenery.box(3.4, 0.16, 1.55, color, { at: [DOCK_X, 1.02, 51 + i * 1.7] });
    }
    for (let i = 0; i < 6; i++) {
      for (const side of [-1, 1]) {
        const [x, z] = [DOCK_X + side * 1.6, 52 + i * 3.5];
        this.scenery
          .cylinder(0.16, 0.16, 5, PALETTE.wood, { at: [x, -0.9, z] })
          .sphere(0.19, PALETTE.cream, { at: [x, 1.62, z] });
      }
    }
    this.addBlock([DOCK_X, -0.2, 60.3], 3.4, 1.3, 20.4);
  }

  /** A washing line strung with Pell's smaller kites. */
  private hangKites([x1, z1]: LocalPoint, [x2, z2]: LocalPoint): void {
    const { scenery, game } = this;
    const ground = 2.6;
    for (const [x, z] of [
      [x1, z1],
      [x2, z2],
    ]) {
      scenery.cylinder(0.08, 0.11, 4, PALETTE.wood, { at: [x, ground + 2, z] });
      const post = new PostCollider(x, z, 0.15, ground, ground + 4, { seeThrough: true });
      game.collision.add(post);
    }
    const length = Math.hypot(x2 - x1, z2 - z1);
    const heading = Math.atan2(x2 - x1, z2 - z1);
    const rope = {
      at: [(x1 + x2) / 2, ground + 3.8, (z1 + z2) / 2],
      turn: [Math.PI / 2, 0, -heading],
    } as const;
    scenery.cylinder(0.025, 0.025, length, PALETTE.dark, rope, 4);
    const colours = [PALETTE.red, PALETTE.gold, PALETTE.teal];
    for (let i = 1; i < 7; i++) {
      scenery.extrude(SMALL_KITE, 0.04, colours[i % 3], {
        at: [lerp(x1, x2, i / 7), ground + 3.75, lerp(z1, z2, i / 7)],
        turn: [0, heading + Math.PI / 2, 0],
      });
    }
  }

  private addStreetLamp(x: number, z: number): void {
    const lamp = new ModelBuilder()
      .cylinder(0.07, 0.1, 2.6, PALETTE.dark, { at: [0, 1.3, 0] })
      .box(0.7, 0.08, 0.08, PALETTE.dark, { at: [0.3, 2.5, 0] })
      .cylinder(0.16, 0.16, 0.32, PALETTE.flame, { at: [0.6, 2.2, 0] })
      .cone(0.22, 0.18, PALETTE.red, { at: [0.6, 2.46, 0] });
    this.addBuilding(lamp, this.at(x, z));
  }

  /** Beating the dumbbells on the terrace reveals Maro's weather bell. */
  private guardTheBell(): void {
    const { game } = this;
    const bellChest = game.props.add(
      new Chest(game, {
        flag: 'bell',
        at: this.at(...BELL_CHEST),
        heading: 0.6,
        loot: 'bell',
        hidden: !game.progress.has('camp0'),
      }),
    );
    const posts: LocalPoint[] = [
      [13, -24],
      [20, -27],
      [15, -31],
    ];
    this.addCamp(TERRACE, 24, {
      flag: 'camp0',
      isActive: () => game.progress.has('hook'),
      spawn: () => posts.map((post) => new Dumbbell(game, this.at(...post))),
      onCleared: () => {
        bellChest.reveal();
        game.hud.toast('Something chimed, up by the lighthouse.');
      },
    });
  }

  private settleVillagers(): void {
    const { game } = this;
    game.props.add(new Maro(game, this.at(...MARO), 0));
    game.props.add(new Oddo(game, this.at(18, 25), -1.9));
    game.props.add(new Pell(game, this.at(-4, 28), 0.8));
    game.props.add(new Brine(game, this.at(5.6, 56), 2.6));
  }
}
