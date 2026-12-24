import type { Vector3 } from 'three';
import type { GameContext } from '../game/GameContext';
import type { IslandId } from '../world/islandSpecs';
import { CinderStair } from './CinderStair';
import type { Island } from './Island';
import { GullsThumb, NeedleRock, OldMolar, TreasureIslet, TwoMatches } from './islets';
import { Kiln } from './Kiln';
import { MillReach } from './MillReach';
import { MirrorShoals } from './MirrorShoals';
import { OpenSea } from './OpenSea';
import { TheQuiet } from './TheQuiet';
import { ThistleCay } from './ThistleCay';

/** Builds every place in the game. */
export class Archipelago {
  readonly thistle: ThistleCay;
  readonly kiln: Kiln;
  private readonly islands: readonly Island[];

  constructor(game: GameContext) {
    this.thistle = new ThistleCay(game);
    const cinderStair = new CinderStair(game);
    this.kiln = new Kiln(game, cinderStair);
    this.islands = [
      this.thistle,
      cinderStair,
      new MillReach(game),
      new MirrorShoals(game),
      new TheQuiet(game),
      new GullsThumb(game, 'i1'),
      new TwoMatches(game, 'i2'),
      new TreasureIslet(game, 'i3'),
      new NeedleRock(game, 'i4'),
      new TreasureIslet(game, 'i5'),
      new OldMolar(game, 'i6'),
    ];
    for (const island of this.islands) island.build();
    new OpenSea(game);
  }

  find(id: IslandId): Island {
    const island = this.islands.find(({ land }) => land.id === id);
    if (!island) throw new Error(`Unknown island: ${id}`);
    return island;
  }

  /** Hides islands lost in the haze, and grass too far off to see. */
  updateVisibility(eye: Vector3, visibility: number): void {
    for (const island of this.islands) island.updateVisibility(eye, visibility);
  }
}
