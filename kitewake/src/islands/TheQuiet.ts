import type { GameContext } from '../game/GameContext';
import { directionOf, wrapAngle } from '../math/heading';
import { hash2D } from '../math/random';
import { TAU } from '../math/scalar';
import { PostCollider } from '../physics/colliders';
import { WallOfSilence } from '../props/WallOfSilence';
import { PALETTE } from '../rendering/palette';
import { Island } from './Island';

const PILLARS = 18;
const PILLAR_CIRCLE = 31;
const FLOOR = 3;

/** The arena in the north where the Hush hangs. */
export class TheQuiet extends Island {
  constructor(game: GameContext) {
    super(game, 'quiet');
  }

  protected furnish(): void {
    const { game, land, scenery } = this;
    this.raisePillars();
    this.scatterRocks(40, 77, '#3d3452');
    const centre = { at: [land.x, FLOOR + 0.02, land.z], turn: [Math.PI / 2, 0, 0] } as const;
    scenery.torus(12, 0.22, PALETTE.darkStone, centre).torus(20, 0.16, PALETTE.darkStone, centre);
    this.placePots([-7, 39], [7, 39], [8.4, 40], [-8, 41]);
    game.props.add(new WallOfSilence(game, land.x, land.z));
  }

  private raisePillars(): void {
    for (let i = 0; i < PILLARS; i++) {
      const angle = (i / PILLARS) * TAU + 0.17;
      const isEntrance = Math.abs(wrapAngle(angle)) < 0.3;
      if (isEntrance) continue;
      const direction = directionOf(angle);
      const x = this.land.x + direction.x * PILLAR_CIRCLE;
      const z = this.land.z + direction.z * PILLAR_CIRCLE;
      const height = 3 + hash2D(i, 2) * 6;
      this.scenery
        .cylinder(0.9, 1.1, height, '#575079', { at: [x, FLOOR + height / 2, z] }, 9)
        .box(2.4, 0.5, 2.4, '#6d6480', { at: [x, FLOOR + 0.1, z], turn: [0, angle, 0] });
      this.game.collision.add(new PostCollider(x, z, 1.1, 1, FLOOR + height));
    }
  }
}
