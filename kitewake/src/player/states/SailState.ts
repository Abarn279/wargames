import { directionOf, type GroundPoint } from '../../math/heading';
import type { Pose } from '../Pose';
import { PlayerState, STANDING_STILL } from './PlayerState';

/** Standing at the stern, going wherever Thimble goes. */
export class SailState extends PlayerState {
  override readonly isOnFoot = false;

  update(): GroundPoint {
    const { boat } = this.game;
    const { body } = this.player;
    const bow = directionOf(boat.heading);
    const { x, y, z } = boat.position;
    body.position.set(x - bow.x * 1.1, y + 0.7, z - bow.z * 1.1);
    body.grounded = true;
    this.player.heading = boat.heading;
    return STANDING_STILL;
  }

  pose(): Partial<Pose> {
    return {
      leftArm: -1.2,
      rightArm: -1.1,
      leftArmSpread: -0.1,
      rightArmSpread: 0.1,
      leftLeg: -0.15,
      rightLeg: 0.2,
      lean: -this.game.boat.kiteHeight * 0.2,
    };
  }
}
