import type { GroundPoint } from '../../math/heading';
import { TAU } from '../../math/scalar';
import type { Pose } from '../Pose';
import { FreeState } from './FreeState';
import { PlayerState, type MoveIntent } from './PlayerState';

const SPIN_SOUND = 3;
const DURATION = 0.5;

/** The gathered strike, which hits everything around. */
export class SpinState extends PlayerState {
  override enter(): void {
    const { x, y, z } = this.player.position;
    this.player.boathook.beginSwing(SPIN_SOUND);
    this.game.particles.ring([x, y + 0.6, z], 3.8, '#fff3c4', 0.35);
  }

  update(_dt: number, intent: MoveIntent): GroundPoint {
    const { game, player } = this;
    player.boathook.strike({ range: 3.6, halfArc: 4, damage: 2 });
    if (this.elapsed > DURATION) {
      player.speed = 0;
      player.changeState(new FreeState(game, player));
    }
    return { x: intent.x * 2, z: intent.z * 2 };
  }

  pose(): Partial<Pose> {
    const progress = this.elapsed / DURATION;
    return {
      isSnappy: true,
      hook: 'level',
      rightArm: -1.5,
      rightArmSpread: -0.6,
      twist: progress * TAU * 1.5,
      slash: progress < 1 ? { progress, turn: this.elapsed * 19 } : null,
    };
  }
}
