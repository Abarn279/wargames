import type { GameContext } from '../../game/GameContext';
import { directionOf, type GroundPoint } from '../../math/heading';
import { clamp, lerp } from '../../math/scalar';
import type { Strike } from '../Boathook';
import type { Player } from '../Player';
import type { Pose } from '../Pose';
import { FreeState } from './FreeState';
import { PlayerState, type MoveIntent } from './PlayerState';
import { RollState } from './RollState';

interface ComboStep {
  duration: number;
  strike: Strike;
}

/** Left, right, then an overhead smash. */
const COMBO: readonly ComboStep[] = [
  { duration: 0.3, strike: { range: 2.7, halfArc: 1.4, damage: 1 } },
  { duration: 0.3, strike: { range: 2.7, halfArc: 1.4, damage: 1 } },
  { duration: 0.46, strike: { range: 3, halfArc: 1, damage: 2 } },
];
const FINISHER = COMBO.length - 1;
const SLASH_SECONDS = 0.24;

/** One step of the three-hit combo. */
export class SwingState extends PlayerState {
  constructor(
    game: GameContext,
    player: Player,
    private readonly step: number,
  ) {
    super(game, player);
  }

  override enter(): void {
    this.player.boathook.beginSwing(this.step);
    this.player.faceNearestEnemy();
  }

  update(dt: number, intent: MoveIntent): GroundPoint {
    const { player, elapsed } = this;
    const { strike, duration } = COMBO[this.step];
    player.faceTarget(dt);
    if (elapsed > 0.06 && elapsed < 0.2) player.boathook.strike(strike);
    if (elapsed > duration) this.finish(intent);
    else this.tryRollingOut(intent);

    const lunge = elapsed < 0.12 ? 6 : 1;
    const { x, z } = directionOf(player.heading);
    return { x: x * lunge, z: z * lunge };
  }

  pose(): Partial<Pose> {
    const { elapsed, step } = this;
    const progress = elapsed / SLASH_SECONDS;
    if (step === FINISHER) {
      return {
        isSnappy: true,
        hook: 'raised',
        rightArm: lerp(-3, 0.2, clamp(elapsed / 0.16)),
        lean: 0.35,
        slash: progress < 1 ? { progress, overhead: true } : null,
      };
    }
    const direction = step === 0 ? -1 : 1;
    return {
      isSnappy: true,
      hook: 'level',
      rightArm: -1.4,
      twist: direction * lerp(1.1, -1.1, clamp(elapsed / 0.17)),
      lean: 0.15,
      slash: progress < 1 ? { progress, direction } : null,
    };
  }

  private finish(intent: MoveIntent): void {
    const { game, player } = this;
    if (this.step < FINISHER && player.consumeAttack()) {
      if (intent.isMoving && !player.lock.target) player.heading = intent.heading;
      player.changeState(new SwingState(game, player, this.step + 1));
      return;
    }
    player.speed = 0;
    player.changeState(new FreeState(game, player));
  }

  private tryRollingOut(intent: MoveIntent): void {
    const { game, player } = this;
    if (this.elapsed <= 0.12 || !player.body.grounded || !game.controls.consume('roll')) return;
    const heading = intent.isMoving ? intent.heading : player.heading;
    player.changeState(new RollState(game, player, heading));
  }
}
