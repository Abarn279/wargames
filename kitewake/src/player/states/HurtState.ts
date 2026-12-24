import type { GroundPoint } from '../../math/heading';
import type { Pose } from '../Pose';
import { FreeState } from './FreeState';
import { PlayerState, STANDING_STILL } from './PlayerState';

/** Reeling from a blow. The knockback does the moving. */
export class HurtState extends PlayerState {
  update(): GroundPoint {
    this.player.speed = 0;
    if (this.elapsed > 0.32) this.player.changeState(new FreeState(this.game, this.player));
    return STANDING_STILL;
  }

  pose(): Partial<Pose> {
    return { lean: -0.5, leftArm: -1, rightArm: -1 };
  }
}
