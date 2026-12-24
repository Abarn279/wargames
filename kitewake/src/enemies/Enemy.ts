import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { dampAngle, groundDistance, headingTo, type GroundPoint } from '../math/heading';
import { randomBetween, TAU } from '../math/scalar';
import { CharacterBody } from '../physics/CharacterBody';
import type { Triple } from '../rendering/ModelBuilder';
import { isInterior } from '../world/Terrain';

const GRAVITY = 24;
const FLASH_SECONDS = 0.14;

export interface EnemyTraits {
  health: number;
  radius: number;
  /** Height of the middle of the body: where blows land and flares are aimed. */
  centreHeight: number;
  /** Heavy enemies barely budge when hit. */
  isHeavy?: boolean;
}

/** One of the Hush's servants. Subclasses decide how it behaves and what can hurt it. */
export abstract class Enemy {
  readonly body: CharacterBody;
  readonly radius: number;
  readonly isBoss: boolean = false;
  /** Enemies out at sea do not trigger the battle music. */
  readonly isSeaborne: boolean = false;
  heading = randomBetween(0, TAU);
  health: number;

  protected centreHeight: number;
  protected stunSeconds = 0;
  protected flashSeconds = 0;
  private readonly isHeavy: boolean;
  private dead = false;

  protected constructor(
    protected readonly game: GameContext,
    protected readonly model: THREE.Object3D,
    private readonly material: THREE.MeshToonMaterial,
    at: Triple,
    traits: EnemyTraits,
  ) {
    this.health = traits.health;
    this.radius = traits.radius;
    this.centreHeight = traits.centreHeight;
    this.isHeavy = traits.isHeavy ?? false;
    this.body = new CharacterBody(game.terrain, game.collision, traits.radius * 0.8);
    this.body.position.set(...at);
    model.position.set(...at);
    game.scene.add(model);
  }

  get position(): THREE.Vector3 {
    return this.body.position;
  }

  get centre(): THREE.Vector3 {
    const { x, y, z } = this.position;
    return new THREE.Vector3(x, y + this.centreHeight, z);
  }

  /** Where the lock-on marker floats, above the feet. */
  get markerHeight(): number {
    return this.centreHeight * 2 + 0.9;
  }

  get isDead(): boolean {
    return this.dead;
  }

  /** Returns whether the blow landed. */
  hit(damage: number, from: GroundPoint): boolean {
    if (this.deflects(from)) return false;
    this.health -= damage;
    this.flashSeconds = FLASH_SECONDS;
    this.knock(headingTo(from, this.position), this.isHeavy ? 3 : 9);
    this.onHurt();
    if (this.health <= 0) this.die();
    return true;
  }

  takeFlare(): void {
    this.hit(1, this.game.player.position);
  }

  update(dt: number): void {
    this.flashSeconds -= dt;
    this.stunSeconds -= dt;
    this.think(dt);
    this.model.position.copy(this.position);
    this.model.rotation.y = this.heading;
    this.material.emissiveIntensity = this.flashSeconds > 0 ? 0.9 : 0;
  }

  /** Dies with a pop, leaving something behind. */
  die(): void {
    if (this.dead) return;
    this.remove();
    const { x, y, z } = this.position;
    this.game.audio.play('pop');
    const colours = ['#2a1a35', '#6b4a78', '#f3d9a4'];
    this.game.particles.burst([x, y + this.centreHeight, z], 26, colours, 7, 1.5);
    this.game.particles.ring([x, y + 0.1, z], 2.6, '#fff');
    this.leaveSpoils();
  }

  /** Vanishes without ceremony, as when the player goes away. */
  remove(): void {
    this.dead = true;
    this.game.scene.remove(this.model);
  }

  /** Decides what to do next, and does it. */
  protected abstract think(dt: number): void;

  protected deflects(_from: GroundPoint): boolean {
    return false;
  }

  protected onHurt(): void {}

  protected knock(heading: number, speed: number): void {
    this.body.knock(heading, speed);
  }

  protected leaveSpoils(): void {
    this.game.pickups.drop(this.position);
    if (Math.random() < 0.5) this.game.pickups.drop(this.position);
  }

  protected get isStunned(): boolean {
    return this.stunSeconds > 0;
  }

  protected get distanceToPlayer(): number {
    return groundDistance(this.position, this.game.player.position);
  }

  protected facePlayer(dt: number, rate: number): void {
    const wanted = headingTo(this.position, this.game.player.position);
    this.heading = dampAngle(this.heading, wanted, rate, dt);
  }

  /** Walks and falls. Anything that drops into the sea or a pit dies. */
  protected walk(velocity: GroundPoint, dt: number): void {
    const { body } = this;
    body.move(velocity, dt, 6);
    body.verticalSpeed -= GRAVITY * dt;
    body.position.y += body.verticalSpeed * dt;
    const ground = body.groundBelow();
    if (body.position.y <= ground) {
      body.position.y = ground;
      body.verticalSpeed = 0;
      body.grounded = true;
    } else if (body.position.y > ground + 0.1) {
      body.grounded = false;
    }
    if (body.position.y < (isInterior(body.position) ? -8 : -1.2)) this.die();
  }

  protected leap(speed: number): void {
    this.body.verticalSpeed = speed;
    this.body.grounded = false;
  }
}
