import type { GameContext } from '../../game/GameContext';
import { directionOf, type GroundPoint } from '../../math/heading';
import { clamp, TAU } from '../../math/scalar';
import type { Player } from '../Player';
import type { Pose } from '../Pose';
import { FreeState } from './FreeState';
import { PlayerState } from './PlayerState';
import { SwingState } from './SwingState';

const DURATION = 0.44;
const SLIPSTREAM_SECONDS = 0.26;

/** A quick dodge. Being struck early in a roll is a perfect dodge. */
export class RollState extends PlayerState {
  constructor(
    game: GameContext,
    player: Player,
    private readonly rollHeading: number,
  ) {
    super(game, player);
  }

  get isSlipstream(): boolean {
    return this.elapsed < SLIPSTREAM_SECONDS;
  }

  override enter(): void {
    this.game.audio.play('roll');
  }

  update(): GroundPoint {
    const { game, player, elapsed } = this;
    if (elapsed > 0.2 && player.boathook.isOwned && player.consumeAttack()) {
      player.changeState(new SwingState(game, player, 0));
    } else if (elapsed > DURATION) {
      player.speed = 5;
      player.travelHeading = this.rollHeading;
      player.changeState(new FreeState(game, player));
    }
    const speed = elapsed < 0.32 ? 12.5 : 6;
    const { x, z } = directionOf(this.rollHeading);
    return { x: x * speed, z: z * speed };
  }

  pose(): Partial<Pose> {
    return {
      tumble: clamp(this.elapsed / 0.4) * TAU,
      leftLeg: -1.6,
      rightLeg: -1.6,
      leftArm: -1.4,
      rightArm: -1.4,
      lean: 0.5,
      hipHeight: 0.42,
    };
  }
}
