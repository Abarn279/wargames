import type { GroundPoint } from '../../math/heading';
import { damp } from '../../math/scalar';
import type { Updraft } from '../../props/Updraft';
import type { Pose } from '../Pose';
import { FreeState } from './FreeState';
import { PlayerState, type MoveIntent } from './PlayerState';
import { PlungeState } from './PlungeState';

const STEERING_SPEED = 6.4;
const WIND_DRIFT = 2.8;
/** Rising air shelters the kite from most of the crosswind. */
const SHELTERED_DRIFT = 0.4;
const SINK_SPEED = -1.9;
const LIFT_SPEED = 11;

/** Hanging from Pell's kite: slow to fall, pushed by the wind, lifted by updrafts. */
export class GlideState extends PlayerState {
  update(dt: number, intent: MoveIntent): GroundPoint {
    const { game, player } = this;
    const { body } = player;
    body.verticalSpeed = Math.max(body.verticalSpeed - 10 * dt, SINK_SPEED);
    if (intent.isMoving) player.turnTowards(intent.heading, 5, dt);
    player.speed = 5;
    player.travelHeading = player.heading;
    const velocity = this.steer(dt, intent);

    if (player.boathook.isOwned && player.consumeAttack()) {
      player.changeState(new PlungeState(game, player));
    } else if (!game.controls.isHeld('jump') || body.grounded) {
      player.changeState(new FreeState(game, player));
    }
    return velocity;
  }

  pose(): Partial<Pose> {
    const kick = Math.sin(this.game.time * 4) * 0.15;
    return {
      leftArm: -Math.PI + 0.15,
      rightArm: -Math.PI + 0.15,
      leftArmSpread: -0.25,
      rightArmSpread: 0.25,
      leftLeg: -0.3 + kick,
      rightLeg: -0.1 - kick,
      lean: 0.25,
      hasKiteOpen: true,
    };
  }

  private steer(dt: number, intent: MoveIntent): GroundPoint {
    const { game, player } = this;
    const updraft = game.props.updrafts.find((candidate) => candidate.lifts(player.position));
    const drift = updraft ? SHELTERED_DRIFT : WIND_DRIFT;
    const velocity = {
      x: intent.x * STEERING_SPEED + game.wind.x * drift,
      z: intent.z * STEERING_SPEED + game.wind.z * drift,
    };
    if (updraft) this.rise(updraft, velocity, dt, intent);
    return velocity;
  }

  private rise(updraft: Updraft, velocity: GroundPoint, dt: number, intent: MoveIntent): void {
    const { body, position } = this.player;
    body.verticalSpeed = damp(body.verticalSpeed, LIFT_SPEED, 14, dt);
    // Left alone, the kite settles into the middle of the column.
    if (intent.strength >= 0.15) return;
    velocity.x += (updraft.x - position.x) * 1.5;
    velocity.z += (updraft.z - position.z) * 1.5;
  }
}
