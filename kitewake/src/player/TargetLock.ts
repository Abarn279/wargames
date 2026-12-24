import type * as THREE from 'three';
import type { Enemy } from '../enemies/Enemy';
import type { GameContext } from '../game/GameContext';
import { headingTo, wrapAngle } from '../math/heading';
import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import type { Player } from './Player';

const ACQUIRE_RANGE = 19;
const LOSE_RANGE = 24;
/** Bosses are preferred, as if they were this much closer. */
const BOSS_PRIORITY = 12;

/** The enemy being circled, and the gold marker above it. */
export class TargetLock {
  private enemy: Enemy | null = null;
  private readonly marker: THREE.Mesh;

  constructor(
    private readonly game: GameContext,
    private readonly player: Player,
  ) {
    this.marker = new ModelBuilder()
      .cone(0.22, 0.45, PALETTE.gold, { turn: [Math.PI, 0, 0] })
      .toMesh();
    this.marker.visible = false;
    game.scene.add(this.marker);
  }

  get target(): Enemy | null {
    return this.enemy;
  }

  /** Heading from the player to the target, if there is one. */
  get heading(): number | null {
    return this.enemy && headingTo(this.player.position, this.enemy.position);
  }

  set(enemy: Enemy): void {
    this.enemy = enemy;
  }

  release(): void {
    this.enemy = null;
  }

  /** Locks on to the best target in view. With nothing about, looks where the player is facing. */
  toggle(): void {
    if (this.enemy) {
      this.release();
      return;
    }
    this.enemy = this.findBest();
    if (!this.enemy) this.game.camera.heading = this.player.heading;
    this.game.audio.play('select');
  }

  update(): void {
    if (!this.enemy) return;
    const distance = this.enemy.position.distanceTo(this.player.position);
    if (this.enemy.isDead || distance > LOSE_RANGE) this.release();
  }

  updateMarker(realDt: number): void {
    this.marker.visible = this.enemy !== null && this.game.isPlaying;
    if (!this.enemy) return;
    const { x, y, z } = this.enemy.position;
    const bob = Math.sin(this.game.time * 6) * 0.1;
    this.marker.position.set(x, y + this.enemy.markerHeight + bob, z);
    this.marker.rotation.y += realDt * 4;
  }

  private findBest(): Enemy | null {
    let best: Enemy | null = null;
    let bestScore = ACQUIRE_RANGE;
    for (const enemy of this.game.enemies.living) {
      const distance = enemy.position.distanceTo(this.player.position);
      const heading = headingTo(this.player.position, enemy.position);
      const offCentre = Math.abs(wrapAngle(heading - this.game.camera.heading));
      const score = distance - (enemy.isBoss ? BOSS_PRIORITY : 0) + offCentre * 3;
      if (score >= bestScore) continue;
      best = enemy;
      bestScore = score;
    }
    return best;
  }
}
