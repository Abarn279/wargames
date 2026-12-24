import { Dumbbell } from '../enemies/Dumbbell';
import type { Enemy } from '../enemies/Enemy';
import { Snuffer } from '../enemies/Snuffer';
import { Warden } from '../enemies/Warden';
import type { GameContext } from '../game/GameContext';
import { Brazier } from '../props/Brazier';
import { Chest } from '../props/Chest';
import { Updraft } from '../props/Updraft';
import { PALETTE } from '../rendering/palette';
import type { Loot } from '../story/loot';
import type { IsletId } from '../world/islandSpecs';
import { Island, type LocalPoint } from './Island';

const FLARE_BURN_SECONDS = 4;

/** Any small island. Each has a chest, and some reason why it is not simply lying open. */
export abstract class Islet extends Island {
  constructor(game: GameContext, id: IsletId) {
    super(game, id);
  }

  protected get trees(): number {
    return 5;
  }

  /** Position among the islets, which seeds the scenery. */
  protected get index(): number {
    return Number(this.land.id.slice(1)) - 1;
  }

  protected furnish(): void {
    this.scatterRocks(10, 60 + this.index, '#a9718a');
    this.clearings.push([0, 0, 5], [0, 9, 5], [-7, 0, 3], [7, 0, 3], [0, -4, 9]);
    this.plantTrees({ count: this.trees, kind: 'pine', seed: 70 + this.index, innerRadius: 3 });
    this.clearings.splice(0, this.clearings.length, [0, 0, 2.5]);
    this.growGrass(130, ['#5d9a55', '#a7cf6a'], 80 + this.index);
    this.hideTreasure();
  }

  protected abstract hideTreasure(): void;

  protected addChest(
    loot: Loot,
    options: { at?: LocalPoint; heading?: number; hidden?: boolean } = {},
  ): Chest {
    const { at = [0, 0], heading = 0, hidden } = options;
    const chest = { flag: `c_${this.land.id}`, at: this.at(...at), heading, loot, hidden } as const;
    return this.game.props.add(new Chest(this.game, chest));
  }

  protected addStone([x, z]: LocalPoint, turn: number, text: string): void {
    this.scenery.box(1, 1.5, 0.4, PALETTE.stone, { at: this.at(x, z), turn: [0.2, turn, 0] });
    this.addSign(this.at(x, z), 'Leaning stone', () => [text]);
  }
}

/** A chest in the open, for the first to sail by. */
export class TreasureIslet extends Islet {
  protected hideTreasure(): void {
    this.addChest({ shells: 15 + this.index * 2 }, { heading: this.index });
  }
}

/** A chest that appears once its guards are beaten. */
abstract class GuardedIslet extends Islet {
  protected abstract readonly loot: Loot;

  protected hideTreasure(): void {
    const { game } = this;
    const flag = `f_${this.land.id}` as const;
    const chest = this.addChest(this.loot, { hidden: !game.progress.has(flag) });
    this.addCamp([0, 0], 22, {
      flag,
      spawn: () => this.spawnGuards(),
      onCleared: () => chest.reveal(),
    });
  }

  protected abstract spawnGuards(): Enemy[];
}

export class GullsThumb extends GuardedIslet {
  protected get loot(): Loot {
    return { shells: 25 };
  }

  protected spawnGuards(): Enemy[] {
    const posts: LocalPoint[] = [
      [4, 2],
      [-4, 2],
      [0, -5],
    ];
    return posts.map((post) => new Dumbbell(this.game, this.at(...post)));
  }
}

export class OldMolar extends GuardedIslet {
  protected get loot(): Loot {
    return 'flask';
  }

  protected spawnGuards(): Enemy[] {
    const { game } = this;
    return [new Warden(game, this.at(0, -3)), new Snuffer(game, this.at(5, 3))];
  }
}

/** Two braziers that have to burn at the same time. */
export class TwoMatches extends Islet {
  protected hideTreasure(): void {
    const { game } = this;
    const chest = this.addChest('flask', { hidden: true });
    const braziers: Brazier[] = [];
    const checkBoth = (): void => {
      if (!braziers.every((brazier) => brazier.isLit)) return;
      braziers.forEach((brazier) => brazier.burnForEver());
      chest.reveal();
    };
    for (const x of [-7, 7]) {
      const options = { at: this.at(x, 0), burnSeconds: FLARE_BURN_SECONDS, onLit: checkBoth };
      braziers.push(game.props.add(new Brazier(game, options)));
    }
    this.addStone([0, 5], 0.3, '\u201cTwo matches, struck as one.\u201d');
  }
}

/** A chest on top of a rock, and rising air to reach it by. */
export class NeedleRock extends Islet {
  protected override get trees(): number {
    return 2;
  }

  protected hideTreasure(): void {
    const { game, scenery, land } = this;
    this.addChest('flask', { at: [0, -5] });
    const updraft = { x: land.x, z: land.z + 7, radius: 2.6, top: 24 };
    game.props.add(new Updraft(game, scenery, updraft));
    this.addStone(
      [4, 8],
      -0.3,
      '\u201cJump, open your kite over the gold rings, and hold on.\u201d',
    );
  }
}
