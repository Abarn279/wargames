import { Dumbbell } from '../enemies/Dumbbell';
import { Snuffer } from '../enemies/Snuffer';
import type { GameContext } from '../game/GameContext';
import type { StoryFlag } from '../game/Progress';
import { Chest } from '../props/Chest';
import { Lighthouse } from '../props/Lighthouse';
import { Updraft } from '../props/Updraft';
import { Windmill } from '../props/Windmill';
import { PALETTE } from '../rendering/palette';
import type { Objective } from '../story/Objectives';
import { Island, type LocalPoint } from './Island';

interface MillPlan {
  flag: StoryFlag;
  at: LocalPoint;
  windHeading: number;
  windName: string;
  color: string;
}

const MILLS: readonly MillPlan[] = [
  { flag: 'm0', at: [-42, 10], windHeading: Math.PI / 2, windName: 'east', color: PALETTE.red },
  { flag: 'm1', at: [30, -42], windHeading: Math.PI, windName: 'north', color: PALETTE.gold },
  { flag: 'm2', at: [-20, 46], windHeading: -Math.PI / 2, windName: 'west', color: '#5b6fc4' },
];
const KITE_CHEST: LocalPoint = [41, 19];
const SEAFOAM = '#5fae92';

/** Three mills, three winds, and one very tall rock. */
export class MillReach extends Island {
  private updraft: Updraft | null = null;

  constructor(game: GameContext) {
    super(game, 'mills');
  }

  override objective(): Objective | null {
    const { progress } = this.game;
    if (progress.isLampLit('mills')) return null;
    const markers = MILLS.filter(({ flag }) => !progress.has(flag)).map(({ at }) =>
      this.marker(...at, 'Mill', 11),
    );
    const hasKite = progress.has('kite');
    if (!hasKite) markers.push(this.marker(...KITE_CHEST, 'Chest', 2));
    if (markers.length === 0) {
      const text = 'Ride the rising air to the lighthouse';
      return { text, markers: [this.marker(0, 13, 'Updraft')] };
    }
    const text = hasKite ? 'Wake the three mills' : 'Wake the mills, find the kite';
    return { text, markers };
  }

  protected furnish(): void {
    const { game, scenery } = this;
    game.props.add(
      new Lighthouse(game, scenery, {
        island: 'mills',
        at: this.at(0, -15),
        stripe: PALETTE.teal,
        height: 14,
      }),
    );
    this.addLampSwitch('mills', 0, -10.4);
    this.clearings.push([0, 13, 7], [-42, 10, 8], [30, -42, 8], [-20, 46, 8]);
    this.clearings.push([30, 31, 8], [40, 20, 9], [0, -10, 18]);
    this.plantTrees({ count: 30, kind: 'pine', seed: 41 });
    this.scatterRocks(30, 9, '#d3906f');
    this.growGrass(1000, ['#4f9f8a', '#a9d9a2'], 43);
    this.placePots([20, 34], [24, 41], [-38, 16], [26, -38], [-15, 43]);
    this.placeChests();
    this.buildMills();
    this.postEnemies();
  }

  private placeChests(): void {
    const { game } = this;
    const kite = { flag: 'kite', at: this.at(...KITE_CHEST), heading: -0.8, loot: 'kite' } as const;
    const oil = { flag: 'c_mills', at: this.at(-8, -8), heading: 0.7, loot: 'flask' } as const;
    game.props.add(new Chest(game, kite));
    game.props.add(new Chest(game, oil));
  }

  private get millsTurning(): number {
    return MILLS.filter(({ flag }) => this.game.progress.has(flag)).length;
  }

  private buildMills(): void {
    const { game, scenery } = this;
    this.updraft = game.props.add(
      new Updraft(game, scenery, {
        x: this.land.x,
        z: this.land.z + 13,
        radius: 3.2,
        top: 34,
        isBlowing: this.millsTurning === MILLS.length,
      }),
    );
    for (const plan of MILLS) {
      const options = { ...plan, at: this.at(...plan.at), onCaught: () => this.celebrateMill() };
      game.props.add(new Windmill(game, scenery, options));
    }
  }

  private celebrateMill(): void {
    const { hud, audio, impact } = this.game;
    if (this.millsTurning < MILLS.length) {
      hud.toast(`The mill catches. ${this.millsTurning} of 3 turning.`);
      return;
    }
    hud.toast('All three mills turn. Air roars up beside the great rock.');
    if (this.updraft) this.updraft.isBlowing = true;
    audio.play('gust');
    impact.shake(0.4);
  }

  private postEnemies(): void {
    const { game } = this;
    this.addCamp([36, 26], 26, {
      flag: 'cm1',
      spawn: () => [
        new Snuffer(game, this.at(38, 22)),
        new Snuffer(game, this.at(33, 30)),
        new Dumbbell(game, this.at(24, 34)),
      ],
    });
    const meadows: LocalPoint[] = [
      [-30, 14],
      [-14, 34],
      [22, -30],
    ];
    for (const [x, z] of meadows) {
      this.addCamp([x, z], 20, {
        spawn: () => [
          new Dumbbell(game, this.at(x, z), SEAFOAM),
          new Dumbbell(game, this.at(x + 3, z - 3), SEAFOAM),
        ],
      });
    }
  }
}
