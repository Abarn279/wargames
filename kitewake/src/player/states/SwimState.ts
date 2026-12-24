import type { GroundPoint } from '../../math/heading';
import { damp } from '../../math/scalar';
import type { Pose } from '../Pose';
import { FreeState } from './FreeState';
import { PlayerState, type MoveIntent } from './PlayerState';

const SWIM_SPEED = 3.4;

/** Afloat, more or less. Ends where the water gets shallow. */
export class SwimState extends PlayerState {
  override readonly feelsGravity = false;

  override enter(): void {
    const { audio, particles } = this.game;
    const { x, z } = this.player.position;
    this.player.body.grounded = false;
    audio.play('splash');
    particles.burst([x, 0.2, z], 18, ['#fffaf0', '#a5ead0'], 5, 1.4);
  }

  update(dt: number, intent: MoveIntent): GroundPoint {
    const { game, player } = this;
    const { controls, hud } = game;
    const { body } = player;
    hud.hint(
      'swim',
      'Tansy swims like a dropped anvil. Press E for Thimble when it is out of reach.',
    );
    controls.consume('jump');
    const surface = player.waterSurface;
    if (surface === null) {
      body.grounded = false;
      body.verticalSpeed = game.isPlaying && controls.isHeld('jump') ? 5 : 1;
      player.changeState(new FreeState(game, player));
    } else {
      body.position.y = damp(body.position.y, surface, 8, dt);
      body.verticalSpeed = 0;
      if (intent.isMoving) player.turnTowards(intent.heading, 7, dt);
    }
    return { x: intent.x * SWIM_SPEED, z: intent.z * SWIM_SPEED };
  }

  pose(): Partial<Pose> {
    const { time } = this.game;
    const stroke = Math.sin(time * 6) * 0.6;
    return {
      leftArm: -1.4 + stroke,
      rightArm: -1.4 - stroke,
      lean: 0.5,
      hipHeight: 0.4 + Math.sin(time * 3) * 0.05,
    };
  }
}
