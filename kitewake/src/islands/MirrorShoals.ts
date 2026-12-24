import { Dumbbell } from '../enemies/Dumbbell';
import { Snuffer } from '../enemies/Snuffer';
import { Warden } from '../enemies/Warden';
import type { GameContext } from '../game/GameContext';
import type { StoryFlag } from '../game/Progress';
import { directionOf } from '../math/heading';
import { TAU } from '../math/scalar';
import { PostCollider } from '../physics/colliders';
import { Brazier } from '../props/Brazier';
import { Chest } from '../props/Chest';
import { Gate } from '../props/Gate';
import { Lighthouse } from '../props/Lighthouse';
import { Mirror } from '../props/Mirror';
import { MirrorPuzzle } from '../props/MirrorPuzzle';
import { PALETTE } from '../rendering/palette';
import type { Objective } from '../story/Objectives';
import { Island, type LocalPoint } from './Island';

const LANTERN: LocalPoint = [-24, 30];
const EYE: LocalPoint = [8, -10];
const COURTYARD_RADIUS = 33;
const COLUMNS = 26;

interface MirrorPlan {
  at: LocalPoint;
  flag: StoryFlag;
  /** Out of eight positions. */
  start: number;
  solution: number;
}

const MIRRORS: readonly MirrorPlan[] = [
  { at: [0, 30], flag: 'mir0', start: 0, solution: 2 },
  { at: [0, 6], flag: 'mir1', start: 7, solution: 2 },
  { at: [24, 6], flag: 'mir2', start: 1, solution: 3 },
  { at: [24, 30], flag: 'mir3', start: 5, solution: 5 },
];

/** A flooded courtyard where one beam of light has to be bent to the blue eye. */
export class MirrorShoals extends Island {
  constructor(game: GameContext) {
    super(game, 'mirror');
  }

  override objective(): Objective | null {
    const { progress } = this.game;
    if (progress.isLampLit('mirror')) return null;
    if (progress.has('mirrorgate')) {
      const markers = [this.marker(0, -36, 'Lamp', 4)];
      return { text: 'Climb to the lighthouse', markers };
    }
    if (progress.has('beam')) {
      return { text: 'Bend the light to the blue eye', markers: [this.marker(...EYE, 'Eye')] };
    }
    const text = progress.has('flare')
      ? 'Light the stone lantern with a flare'
      : 'You need fire. Try the Cinder Stair.';
    return { text, markers: [this.marker(...LANTERN, 'Lantern')] };
  }

  protected furnish(): void {
    const { game, scenery } = this;
    game.props.add(
      new Lighthouse(game, scenery, {
        island: 'mirror',
        at: this.at(0, -41),
        stripe: '#5b6fc4',
        height: 14,
      }),
    );
    this.addLampSwitch('mirror', 0, -36.2);
    this.clearings.push([-24, 30, 5], [0, 30, 5], [24, 30, 5], [0, 6, 5], [24, 6, 5]);
    this.clearings.push([8, -10, 5], [1, -20, 7], [0, -36, 9], [-12, 30, 5], [0, 18, 5]);
    this.clearings.push([12, 6, 5], [16, -2, 5]);
    this.plantTrees({ count: 26, kind: 'coral', seed: 51 });
    this.scatterRocks(40, 12, '#6f8fb0');
    this.growGrass(380, ['#a86a9c', '#e3b0d0'], 53);
    this.buildCourtyard();
    this.setUpPuzzle();
    this.postEnemies();
    const oil = { flag: 'c_mirror', at: this.at(-9, -33), heading: 0.5, loot: 'flask' } as const;
    game.props.add(new Chest(game, oil));
    this.placePots([-10, 36], [-12, 37], [28, 20], [-26, 4]);
  }

  private buildCourtyard(): void {
    const centre = { x: this.land.x, z: this.land.z + 12 };
    const floor = { at: [centre.x, 1.5, centre.z] } as const;
    this.scenery.cylinder(COURTYARD_RADIUS, 33.4, 0.3, '#b9a2b4', floor, 40);
    for (let i = 0; i < COLUMNS; i++) {
      const isDoorway = i % 13 <= 1;
      if (isDoorway) continue;
      const { x, z } = directionOf((i / COLUMNS) * TAU);
      const [columnX, columnZ] = [centre.x + x * COURTYARD_RADIUS, centre.z + z * COURTYARD_RADIUS];
      const isBroken = i % 3 !== 0;
      const shaft = { at: [columnX, isBroken ? 2.4 : 3.2, columnZ] } as const;
      const capital = { at: [columnX, isBroken ? 3.4 : 5, columnZ] } as const;
      this.scenery
        .cylinder(0.4, 0.5, isBroken ? 2 : 3.6, '#c9bcd0', shaft, 8)
        .box(1.1, 0.3, 1.1, '#efe2dc', capital);
    }
  }

  private setUpPuzzle(): void {
    const { game, land } = this;
    const { progress, props } = game;
    const isSolved = progress.has('mirrorgate');
    const lantern = props.add(
      new Brazier(game, {
        at: [land.x + LANTERN[0], 1.65, land.z + LANTERN[1]],
        hitRadius: 1.4,
        lit: progress.has('beam'),
        onLit: () => this.lightLantern(),
      }),
    );
    const mirrors = MIRRORS.map(({ at: [x, z], flag, start, solution }) => {
      const setting = isSolved ? solution : (progress.value(flag) ?? start);
      return props.add(new Mirror(game, land.x + x, land.z + z, setting, flag));
    });
    const gate = props.add(
      new Gate(game, { at: this.at(1.5, -21, -0.3), width: 11, height: 5, open: isSolved }),
    );
    const eye = { x: land.x + EYE[0], z: land.z + EYE[1] };
    this.buildEyeStand(eye.x, eye.z);
    props.add(
      new MirrorPuzzle(game, {
        lantern,
        mirrors,
        eye,
        onSolved: () => {
          gate.open();
          game.hud.toast('The light finds its place. The lighthouse gate opens.');
        },
      }),
    );
    this.addPlaque();
  }

  private lightLantern(): void {
    const { progress, audio, hud } = this.game;
    progress.set('beam');
    audio.play('mirror');
    hud.toast('Light pours from the old lantern. Strike the mirrors to turn them.');
  }

  private buildEyeStand(x: number, z: number): void {
    this.scenery
      .cylinder(0.35, 0.6, 1.2, PALETTE.darkStone, { at: [x, 2.1, z] })
      .torus(0.75, 0.08, PALETTE.gold, { at: [x, 3.1, z], turn: [0, Math.PI / 4, 0] });
    this.game.collision.add(new PostCollider(x, z, 0.6, 1, 3.6, { seeThrough: true }));
  }

  private addPlaque(): void {
    const { land, game } = this;
    const at = [land.x - 24, 1.6, land.z + 32] as const;
    const text = (): string[] => [
      '\u201cLight the lantern. Carry its light, mirror to mirror, to the blue eye. Glass turns when it is struck.\u201d',
      game.progress.has('flare')
        ? 'The lantern bowl is too high to reach, but not for a flare.'
        : 'The lantern bowl is too high to reach. Something that throws fire would do it.',
    ];
    this.addSign(at, 'Worn plaque', text, { label: 'Read the plaque', reach: 3 });
  }

  private postEnemies(): void {
    const { game } = this;
    this.addCamp([-8, 14], 26, {
      flag: 'cw1',
      spawn: () => [
        new Warden(game, this.at(-8, 14)),
        new Dumbbell(game, this.at(-15, 8), '#6f8fb0'),
      ],
    });
    this.addCamp([14, -4], 15, {
      spawn: () => [new Snuffer(game, this.at(14, -4)), new Snuffer(game, this.at(19, 0))],
    });
  }
}
