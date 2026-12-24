import type { GameContext } from '../../game/GameContext';
import type { GroundPoint } from '../../math/heading';
import type { Player } from '../Player';
import type { Pose } from '../Pose';
import { PlayerState, STANDING_STILL } from './PlayerState';

export interface SceneRole {
  /** Holds something up for all to see. */
  armsRaised: boolean;
  /** Goes back to the helm afterwards. */
  isAboard: boolean;
}

/** Holding still while a cutscene plays. */
export class CinematicState extends PlayerState {
  override readonly isOnFoot = false;

  constructor(
    game: GameContext,
    player: Player,
    readonly role: SceneRole,
  ) {
    super(game, player);
  }

  update(): GroundPoint {
    return STANDING_STILL;
  }

  pose(): Partial<Pose> {
    const raised = -Math.PI + 0.3;
    return this.role.armsRaised ? { leftArm: raised, rightArm: raised } : {};
  }
}
