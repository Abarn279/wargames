import type { Vector3 } from 'three';
import type { Enemy } from '../enemies/Enemy';
import type { GameContext } from '../game/GameContext';
import { directionOf } from '../math/heading';
import { clamp } from '../math/scalar';
import { isInterior } from '../world/Terrain';
import type { Player } from './Player';

const VERTICAL_REACH = 2.4;
/** Anything this close is hit whichever way we face. */
const POINT_BLANK = 0.9;
const RIPOSTE_SECONDS = 1.6;
const RIPOSTE_MULTIPLIER = 3;

export interface Strike {
  range: number;
  halfArc: number;
  damage: number;
}

/** Decides what a swing touches. Each swing hits any one thing at most once. */
export class Boathook {
  private readonly alreadyHit = new Set<unknown>();
  private riposteSeconds = 0;
  private hitSound = 0;

  constructor(
    private readonly game: GameContext,
    private readonly player: Player,
  ) {}

  get isOwned(): boolean {
    return this.game.progress.has('hook');
  }

  get isRiposteReady(): boolean {
    return this.riposteSeconds > 0;
  }

  update(dt: number): void {
    this.riposteSeconds -= dt;
  }

  prepareRiposte(): void {
    this.riposteSeconds = RIPOSTE_SECONDS;
  }

  beginSwing(sound: number): void {
    this.alreadyHit.clear();
    this.hitSound = sound;
    this.game.audio.play('swing', sound);
  }

  strike(strike: Strike): void {
    this.strikeEnemies(strike);
    this.strikeScenery(strike);
    this.cutGrass(strike);
  }

  private strikeEnemies(strike: Strike): void {
    for (const enemy of this.game.enemies.living) {
      const target = enemy.centre.setY(enemy.centre.y - 0.6);
      if (this.alreadyHit.has(enemy) || !this.reaches(target, strike, enemy.radius)) continue;
      this.alreadyHit.add(enemy);
      this.strikeEnemy(enemy, strike.damage);
    }
  }

  private strikeEnemy(enemy: Enemy, baseDamage: number): void {
    const { progress, impact, audio, particles } = this.game;
    const multiplier = this.isRiposteReady ? RIPOSTE_MULTIPLIER : 1;
    const damage = (baseDamage + (progress.has('brass') ? 1 : 0)) * multiplier;
    if (!enemy.hit(damage, this.player.position)) return;
    this.riposteSeconds = 0;
    impact.freeze(multiplier > 1 ? 0.13 : 0.055);
    impact.shake(0.12 * multiplier);
    audio.play('hit', this.hitSound);
    const contact = this.player.position.clone().lerp(enemy.centre, 0.7).setY(enemy.centre.y);
    particles.burst(contact.toArray(), 9 * multiplier, ['#fff', '#ffe28a'], 7);
  }

  private strikeScenery(strike: Strike): void {
    for (const target of this.game.props.smashables) {
      if (target.isGone || this.alreadyHit.has(target)) continue;
      if (!this.reaches(target.position, strike, target.hitRadius)) continue;
      this.alreadyHit.add(target);
      target.smash();
    }
  }

  private cutGrass(strike: Strike): void {
    const { terrain, props, particles, pickups } = this.game;
    if (isInterior(this.player.position)) return;
    const island = terrain.islandAt(this.player.position);
    const grass = island && props.grass.get(island.id);
    if (!grass) return;
    const cut = grass.cut((position) => this.reaches(position, strike));
    for (const { x, y, z } of cut.slice(0, 5)) {
      particles.burst([x, y + 0.5, z], 3, [grass.color, '#dff0a0'], 3, 0.8);
    }
    for (const position of cut) if (Math.random() < 0.07) pickups.drop(position);
  }

  private reaches(target: Vector3, { range, halfArc }: Strike, targetRadius = 0): boolean {
    const from = this.player.position;
    const dx = target.x - from.x;
    const dz = target.z - from.z;
    const distance = Math.hypot(dx, dz);
    if (distance >= range + targetRadius || Math.abs(target.y - from.y) >= VERTICAL_REACH) {
      return false;
    }
    if (distance < POINT_BLANK) return true;
    const facing = directionOf(this.player.heading);
    const cosine = (dx * facing.x + dz * facing.z) / distance;
    return Math.acos(clamp(cosine, -1, 1)) < halfArc;
  }
}
