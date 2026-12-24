import { Vector3 } from 'three';
import type { GameContext } from '../game/GameContext';
import { directionOf, groundDistance, headingTo, wrapAngle } from '../math/heading';
import type { Player } from './Player';

const RELOAD_SECONDS = 0.55;
/** Targets further off-centre than this are not aimed at. */
const WIDEST_AIM = 0.62;
/** Off-centre angle that one metre of distance is worth. */
const DISTANCE_PENALTY = 0.008;
/** Targets in the middle of the view count, but slightly less than those straight ahead. */
const VIEW_PENALTY = 0.1;

const ON_FOOT = { range: 26, speed: 24, muzzleHeight: 1 };
const ABOARD = { range: 55, speed: 38, muzzleHeight: 1.6 };

/** Throws flares, helping with the aim. */
export class FlareCaster {
  private reloadSeconds = 0;

  constructor(
    private readonly game: GameContext,
    private readonly player: Player,
  ) {}

  update(realDt: number): void {
    this.reloadSeconds -= realDt;
    if (this.reloadSeconds > 0 || !this.game.controls.consume('flare')) return;
    if (this.game.progress.has('flare') && this.player.canThrow) this.throwFlare();
  }

  private get stance(): typeof ON_FOOT {
    return this.player.isSailing ? ABOARD : ON_FOOT;
  }

  private get aimHeading(): number {
    return this.player.isSailing ? this.game.camera.heading : this.player.heading;
  }

  private throwFlare(): void {
    this.reloadSeconds = RELOAD_SECONDS;
    const { player, projectiles, audio } = this.game;
    const muzzle = player.position.clone();
    muzzle.y += this.stance.muzzleHeight;

    const found = player.lock.target?.centre ?? this.findTarget();
    if (found && !player.isSailing) player.heading = headingTo(player.position, found);
    const target = found ?? this.straightAhead(muzzle);
    const direction = directionOf(headingTo(player.position, target));
    muzzle.x += direction.x * 0.6;
    muzzle.z += direction.z * 0.6;
    projectiles.throwFlare(muzzle, target, this.stance.speed);
    audio.play('flare');
  }

  private straightAhead(from: Vector3): Vector3 {
    const { x, z } = directionOf(this.aimHeading);
    return new Vector3(from.x + x * 20, from.y + 0.5, from.z + z * 20);
  }

  /** Whatever fits the view best: enemies, and braziers still to be lit. */
  private findTarget(): Vector3 | null {
    const { enemies, props } = this.game;
    const unlit = props.braziers.filter((brazier) => !brazier.isLit);
    const candidates = [
      ...enemies.living.map((enemy) => enemy.centre),
      ...unlit.map((brazier) => brazier.position),
    ];
    let best: Vector3 | null = null;
    let bestScore = WIDEST_AIM;
    for (const candidate of candidates) {
      const distance = groundDistance(this.player.position, candidate);
      if (distance > this.stance.range || distance < 0.4) continue;
      const score = this.offCentre(candidate) + distance * DISTANCE_PENALTY;
      if (score >= bestScore) continue;
      best = candidate;
      bestScore = score;
    }
    return best;
  }

  private offCentre(target: Vector3): number {
    const heading = headingTo(this.player.position, target);
    const fromAim = Math.abs(wrapAngle(heading - this.aimHeading));
    const fromView = Math.abs(wrapAngle(heading - this.game.camera.heading)) + VIEW_PENALTY;
    return Math.min(fromAim, fromView);
  }
}
