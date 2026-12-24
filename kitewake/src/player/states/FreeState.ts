import { directionOf, type GroundPoint } from '../../math/heading';
import { clamp, damp, randomBetween } from '../../math/scalar';
import type { Pose } from '../Pose';
import { GlideState } from './GlideState';
import { PlayerState, type MoveIntent } from './PlayerState';
import { PlungeState } from './PlungeState';
import { RollState } from './RollState';
import { SpinState } from './SpinState';
import { SwingState } from './SwingState';

const RUN_SPEED = 6.6;
const JUMP_SPEED = 8.6;
const SPIN_CHARGE_SECONDS = 0.55;
const VISIBLE_CHARGE_SECONDS = 0.3;

/** Standing, running, jumping and falling. Every other action starts from here. */
export class FreeState extends PlayerState {
  private stride = 0;
  private spinCharge = 0;

  update(dt: number, intent: MoveIntent): GroundPoint {
    this.run(dt, intent);
    this.chooseAction(intent);
    this.gatherSpin(dt);
    this.stepAlong(dt);
    const speed = this.player.speed * (this.isSpinReady ? 0.5 : 1);
    const { x, z } = directionOf(this.player.travelHeading);
    return { x: x * speed, z: z * speed };
  }

  pose(): Partial<Pose> {
    const { player } = this;
    const pose = player.body.grounded ? this.runningPose() : FALLING;
    if (this.spinCharge <= VISIBLE_CHARGE_SECONDS) return pose;
    return { ...pose, hook: 'level', rightArm: -0.6, rightArmSpread: -1.1, twist: -0.7 };
  }

  private get isSpinReady(): boolean {
    return this.spinCharge > SPIN_CHARGE_SECONDS;
  }

  private run(dt: number, intent: MoveIntent): void {
    const { player } = this;
    const wanted = intent.strength * RUN_SPEED;
    player.speed = damp(player.speed, wanted, wanted > player.speed ? 11 : 14, dt);
    if (intent.isMoving) player.travelHeading = intent.heading;
    if (player.lock.target) player.faceTarget(dt);
    else if (intent.isMoving) player.turnTowards(intent.heading, 13, dt);
  }

  private chooseAction(intent: MoveIntent): void {
    const { game, player } = this;
    const { body } = player;
    if (!game.isPlaying) return;
    if (game.controls.consume('jump') && player.canJump) {
      player.jump(JUMP_SPEED);
      game.audio.play('jump');
    }
    if (body.grounded && game.controls.consume('roll')) {
      player.changeState(new RollState(game, player, this.chooseRollHeading(intent)));
    } else if (player.boathook.isOwned && player.consumeAttack()) {
      const swing = body.grounded ? new SwingState(game, player, 0) : new PlungeState(game, player);
      player.changeState(swing);
    } else if (this.wantsToGlide) {
      player.changeState(new GlideState(game, player));
      game.audio.play('kite');
    }
  }

  private get wantsToGlide(): boolean {
    const { body } = this.player;
    const isFalling = !body.grounded && body.verticalSpeed < 1;
    return isFalling && this.game.progress.has('kite') && this.game.controls.isHeld('jump');
  }

  /** Rolls where the stick points. Without it, forwards, or backwards away from a target. */
  private chooseRollHeading(intent: MoveIntent): number {
    const { player } = this;
    if (!intent.isMoving) return player.heading + (player.lock.target ? Math.PI : 0);
    if (!player.lock.target) player.heading = intent.heading;
    return intent.heading;
  }

  /** Holding attack gathers a spin, and letting go releases it. */
  private gatherSpin(dt: number): void {
    const { game, player } = this;
    if (!player.isIn(this) || !player.boathook.isOwned) return;
    const { grounded, position } = player.body;
    const isHolding = game.isPlaying && game.controls.isHeld('attack');
    if (isHolding && grounded) {
      const wasReady = this.isSpinReady;
      this.spinCharge += dt;
      if (this.isSpinReady && !wasReady) {
        game.audio.play('select');
        game.particles.ring(position.toArray(), 1.6, '#ffe28a');
      }
    } else if (this.isSpinReady && grounded) {
      player.changeState(new SpinState(game, player));
    } else if (!isHolding) {
      this.spinCharge = 0;
    }
    if (this.isSpinReady && Math.random() < 0.4) this.sparkle();
  }

  private sparkle(): void {
    const { x, y, z } = this.player.position;
    this.game.particles.emit(
      [x + randomBetween(-0.6, 0.6), y + randomBetween(0, 1.2), z + randomBetween(-0.6, 0.6)],
      { velocity: [0, 2, 0], color: '#ffe28a', seconds: 0.35, size: 0.7, gravity: 0 },
    );
  }

  private stepAlong(dt: number): void {
    const { player, game } = this;
    if (!player.body.grounded || player.speed <= 2) return;
    const stepsBefore = Math.floor(this.stride / Math.PI);
    this.stride += dt * player.speed * 1.75;
    if (Math.floor(this.stride / Math.PI) === stepsBefore) return;
    game.audio.play('footstep');
    if (player.speed <= 5) return;
    const { x, y, z } = player.position;
    game.particles.emit([x, y + 0.1, z], {
      velocity: [0, 1, 0],
      color: '#f7ead0',
      seconds: 0.3,
      size: 0.9,
      gravity: 0,
    });
  }

  private runningPose(): Partial<Pose> {
    const effort = clamp(this.player.speed / RUN_SPEED);
    const swing = Math.sin(this.stride) * effort;
    return {
      leftArm: -swing * 0.9,
      rightArm: swing * 0.9,
      leftLeg: swing * 0.95,
      rightLeg: -swing * 0.95,
      lean: 0.22 * effort,
      hipHeight: 0.47 + Math.abs(Math.cos(this.stride)) * 0.06 * effort,
    };
  }
}

const FALLING: Partial<Pose> = {
  leftArmSpread: 1.5,
  rightArmSpread: -1.5,
  leftLeg: 0.5,
  rightLeg: -0.4,
};
