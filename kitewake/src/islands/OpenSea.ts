import { Snuffer } from '../enemies/Snuffer';
import type { GameContext } from '../game/GameContext';
import { SeededRandom } from '../math/random';
import { BarrelAdrift } from '../props/BarrelAdrift';

const BARRELS = 34;
const BARREL_AREA = 1050;
const BARREL_DEPTH = -7;

/** [x, z] of the waters that snuffers hunt over. */
const HUNTING_GROUNDS = [
  [215, -90],
  [-190, -160],
  [60, 230],
  [-160, 120],
] as const;

/** What there is to find between the islands. */
export class OpenSea {
  constructor(private readonly game: GameContext) {
    this.setBarrelsAdrift();
    this.releaseSnuffers();
  }

  private setBarrelsAdrift(): void {
    const { props, terrain } = this.game;
    const random = new SeededRandom(99);
    const coordinate = (): number => (random.next() - 0.5) * BARREL_AREA;
    for (let i = 0; i < BARRELS; i++) {
      let [x, z] = [coordinate(), coordinate()];
      for (let attempt = 0; attempt < 40 && terrain.heightAt(x, z) > BARREL_DEPTH; attempt++) {
        [x, z] = [coordinate(), coordinate()];
      }
      props.add(new BarrelAdrift(this.game, x, z, i));
    }
  }

  private releaseSnuffers(): void {
    const { game } = this;
    for (const [x, z] of HUNTING_GROUNDS) {
      game.enemies.addCamp({
        centre: { x, z },
        radius: 75,
        isActive: () => game.progress.has('flare') && game.player.isSailing,
        spawn: () => [
          new Snuffer(game, [x, 0, z], { isSeaborne: true, altitude: 4 }),
          new Snuffer(game, [x + 10, 0, z + 6], { isSeaborne: true, altitude: 5 }),
        ],
      });
    }
  }
}
