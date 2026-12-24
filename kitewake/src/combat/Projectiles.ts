import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { randomBetween } from '../math/scalar';
import { createGlowMaterial } from '../rendering/materials';
import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { isInterior } from '../world/Terrain';

const FLARE_COLOUR = '#ffd45e';
const FLARE_SPARKS = [PALETTE.ember, PALETTE.flame];
const SOOT_SPARKS = [PALETTE.ink, '#6b4a78'];

/** Anything that flies in a straight line until it hits something. */
abstract class Projectile {
  protected abstract readonly sparks: readonly string[];
  protected isSpent = false;

  constructor(
    protected readonly game: GameContext,
    protected readonly mesh: THREE.Object3D,
    protected readonly velocity: THREE.Vector3,
    private remaining: number,
  ) {
    game.scene.add(mesh);
  }

  get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  get isFinished(): boolean {
    return this.isSpent;
  }

  update(dt: number): void {
    this.remaining -= dt;
    this.position.addScaledVector(this.velocity, dt);
    this.checkTargets();
    if (this.remaining <= 0 || this.hasHitScenery()) this.isSpent = true;
  }

  destroy(): void {
    this.game.particles.burst(this.position.toArray(), 8, this.sparks, 4);
    this.game.scene.remove(this.mesh);
  }

  protected abstract checkTargets(): void;

  private hasHitScenery(): boolean {
    const { x, y, z } = this.position;
    const { terrain, collision } = this.game;
    const isUnderground = isInterior(this.position)
      ? y < -20
      : y < terrain.heightAt(x, z) || y < -0.5;
    return isUnderground || collision.blocksSight(x, y, z);
  }
}

/** Thrown by the player. Lights braziers and dazzles enemies. */
class Flare extends Projectile {
  protected readonly sparks = FLARE_SPARKS;

  constructor(game: GameContext, at: THREE.Vector3, velocity: THREE.Vector3, seconds = 1.5) {
    const ball = new THREE.SphereGeometry(0.2, 8, 6);
    super(game, new THREE.Mesh(ball, createGlowMaterial(FLARE_COLOUR)), velocity, seconds);
    this.position.copy(at);
  }

  override update(dt: number): void {
    super.update(dt);
    this.game.particles.emit(this.position.toArray(), {
      velocity: [randomBetween(-1, 1), randomBetween(0, 1), randomBetween(-1, 1)],
      color: FLARE_SPARKS[Math.random() < 0.5 ? 0 : 1],
      seconds: 0.35,
      size: 1,
      gravity: 2,
    });
  }

  protected checkTargets(): void {
    const enemy = this.game.enemies.living.find(
      (candidate) => candidate.centre.distanceTo(this.position) < candidate.radius + 0.55,
    );
    if (enemy) {
      enemy.takeFlare();
      this.isSpent = true;
    }
    for (const brazier of this.game.props.braziers) {
      if (brazier.position.distanceTo(this.position) >= brazier.hitRadius) continue;
      brazier.light();
      this.isSpent = true;
    }
  }
}

/** Spat at the player, who can knock it back with a well-timed swing. */
class SootBall extends Projectile {
  protected readonly sparks = SOOT_SPARKS;

  constructor(game: GameContext, at: THREE.Vector3, velocity: THREE.Vector3) {
    const model = new ModelBuilder()
      .sphere(0.34, PALETTE.ink, {}, 7)
      .sphere(0.14, '#b04a8c', { at: [0.16, 0.16, 0.1] });
    super(game, model.toMesh(), velocity, 4);
    this.position.copy(at);
  }

  protected checkTargets(): void {
    const { player, audio, projectiles } = this.game;
    if (player.chest.distanceTo(this.position) >= 0.8) return;
    if (player.isSwinging) {
      audio.play('clang');
      projectiles.add(
        new Flare(this.game, this.position, this.velocity.clone().multiplyScalar(-1.6), 2),
      );
      this.isSpent = true;
      return;
    }
    const origin = this.position.clone().sub(this.velocity);
    const wasHurt = player.hurt(1, origin);
    if (wasHurt || !player.isRolling) this.isSpent = true;
  }
}

export class Projectiles {
  private active: Projectile[] = [];

  constructor(private readonly game: GameContext) {}

  add(projectile: Projectile): void {
    this.active.push(projectile);
  }

  throwFlare(from: THREE.Vector3, target: THREE.Vector3, speed: number): void {
    this.add(new Flare(this.game, from, velocityTowards(from, target, speed)));
  }

  spitSoot(from: THREE.Vector3, target: THREE.Vector3, speed: number): void {
    this.add(new SootBall(this.game, from, velocityTowards(from, target, speed)));
  }

  update(dt: number): void {
    // Copied, because a deflected soot ball adds a flare while we loop.
    for (const projectile of [...this.active]) {
      projectile.update(dt);
      if (projectile.isFinished) projectile.destroy();
    }
    this.active = this.active.filter((projectile) => !projectile.isFinished);
  }

  clear(): void {
    for (const projectile of this.active) projectile.destroy();
    this.active = [];
  }
}

const velocityTowards = (from: THREE.Vector3, to: THREE.Vector3, speed: number): THREE.Vector3 =>
  to.clone().sub(from).normalize().multiplyScalar(speed);
