import { directionOf, type GroundPoint } from '../../math/heading';
import type { Pose } from '../Pose';
import { FreeState } from './FreeState';
import { PlayerState, type MoveIntent } from './PlayerState';
import { RollState } from './RollState';

const PLUNGE_SOUND = 4;
const RECOVERY_SECONDS = 0.2;
/** Too soon after take-off to count as a landing. */
const EARLIEST_LANDING = 0.15;

/** A diving strike from the air that shakes the ground where it lands. */
export class PlungeState extends PlayerState {
  private landedAt: number | null = null;

  override enter(): void {
    const { body, boathook } = this.player;
    boathook.beginSwing(PLUNGE_SOUND);
    body.verticalSpeed = Math.max(body.verticalSpeed, 2);
    this.player.faceNearestEnemy();
  }

  update(dt: number, intent: MoveIntent): GroundPoint {
    const { game, player, elapsed } = this;
    player.faceTarget(dt);
    if (this.landedAt === null) {
      if (elapsed < 0.6) player.boathook.strike({ range: 2.7, halfArc: 1.4, damage: 2 });
      if (player.body.grounded && elapsed > EARLIEST_LANDING) this.land();
    } else if (game.controls.consume('roll')) {
      const heading = intent.isMoving ? intent.heading : player.heading;
      player.changeState(new RollState(game, player, heading));
    } else if (elapsed - this.landedAt > RECOVERY_SECONDS) {
      player.speed = 0;
      player.changeState(new FreeState(game, player));
    }
    const { x, z } = directionOf(player.heading);
    return { x: x * 5, z: z * 5 };
  }

  pose(): Partial<Pose> {
    const hasLanded = this.landedAt !== null;
    return {
      isSnappy: true,
      hook: 'raised',
      rightArm: hasLanded ? 0.1 : -2.8,
      lean: hasLanded ? 0.6 : 0.1,
      leftLeg: -0.9,
      rightLeg: 0.6,
    };
  }

  private land(): void {
    this.landedAt = this.elapsed;
    const { audio, impact, particles } = this.game;
    particles.ring(this.player.position.toArray(), 2.6, '#fff');
    audio.play('land');
    impact.shake(0.15);
    this.player.boathook.strike({ range: 2.8, halfArc: 3.2, damage: 2 });
  }
}
