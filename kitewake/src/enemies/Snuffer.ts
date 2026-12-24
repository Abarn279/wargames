import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import type { GroundPoint } from '../math/heading';
import { damp, randomBetween, TAU } from '../math/scalar';
import { createFlashableMaterial } from '../rendering/materials';
import { groupOf, ModelBuilder, type Outline2D, type Triple } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { Enemy } from './Enemy';

const SOOT_SPEED = 9.5;
const SWOOP_LIMIT_SECONDS = 1.6;

export interface SnufferOptions {
  altitude?: number;
  /** Seaborne snuffers see further, circle wider and never swoop. */
  isSeaborne?: boolean;
}

/** A flying candle-snuffer. It circles out of reach and spits soot. One flare finishes it. */
export class Snuffer extends Enemy {
  override readonly isSeaborne: boolean;

  private readonly leftWing: THREE.Mesh;
  private readonly rightWing: THREE.Mesh;
  private readonly home: THREE.Vector3;
  private readonly altitude: number;
  private readonly drift: GroundPoint = { x: 0, z: 0 };
  private isSwooping = false;
  private attackCountdown = randomBetween(1, 3);
  private orbitAngle = randomBetween(0, TAU);

  constructor(game: GameContext, at: Triple, options: SnufferOptions = {}) {
    const material = createFlashableMaterial();
    const [leftWing, rightWing] = ([1, -1] as const).map((side) => {
      const wing = createWing(side).toMesh({ material });
      wing.position.set(side * 0.2, 0.55, -0.1);
      return wing;
    });
    const body = createBody().toMesh({ material });
    const traits = { health: 2, radius: 0.6, centreHeight: 0.5 };
    super(game, groupOf(body, leftWing, rightWing), material, at, traits);
    this.leftWing = leftWing;
    this.rightWing = rightWing;
    this.home = new THREE.Vector3(...at);
    this.altitude = options.altitude ?? 2.7;
    this.isSeaborne = options.isSeaborne ?? false;
  }

  override takeFlare(): void {
    this.die();
  }

  protected override knock(heading: number, speed: number): void {
    this.drift.x = Math.sin(heading) * speed;
    this.drift.z = Math.cos(heading) * speed;
  }

  protected think(dt: number): void {
    this.attackCountdown -= dt;
    this.orbitAngle += dt * 0.7;
    const canSeePlayer = this.distanceToPlayer < (this.isSeaborne ? 45 : 17);
    if (canSeePlayer) this.facePlayer(dt, 5);
    const target = canSeePlayer ? this.hunt() : this.orbit(this.home, 3, this.altitude);
    this.flyTowards(target, dt);
    this.flap();
  }

  /** Attacks when ready, and returns where to fly next. */
  private hunt(): THREE.Vector3 {
    const player = this.game.player.position;
    if (this.isSwooping) return this.swoop(player);
    if (this.attackCountdown <= 0) {
      if (!this.isSeaborne && Math.random() < 0.45) {
        this.isSwooping = true;
        this.attackCountdown = 0;
      } else {
        this.spitSoot();
      }
    }
    return this.orbit(player, this.isSeaborne ? 9 : 5.5, this.altitude);
  }

  private swoop(player: THREE.Vector3): THREE.Vector3 {
    const isTouching = this.distanceToPlayer < 1.1;
    if (isTouching) this.game.player.hurt(1, this.position);
    if (isTouching || this.attackCountdown < -SWOOP_LIMIT_SECONDS) {
      this.isSwooping = false;
      this.attackCountdown = 2.5;
    }
    return new THREE.Vector3(player.x, player.y + 0.3, player.z);
  }

  private spitSoot(): void {
    const { player, projectiles } = this.game;
    const mouth = this.position.clone().setY(this.position.y + 0.4);
    const target = player.position.clone().setY(player.position.y + 0.8);
    projectiles.spitSoot(mouth, target, SOOT_SPEED);
    this.attackCountdown = randomBetween(2.2, 3.4);
  }

  private orbit(centre: THREE.Vector3, radius: number, altitude: number): THREE.Vector3 {
    return new THREE.Vector3(
      centre.x + Math.cos(this.orbitAngle) * radius,
      centre.y + altitude,
      centre.z + Math.sin(this.orbitAngle) * radius,
    );
  }

  private flyTowards(target: THREE.Vector3, dt: number): void {
    const rate = this.isSwooping ? 2 : 1.3;
    const bob = Math.sin(this.game.time * 2.6 + this.orbitAngle) * 0.3;
    const { position, drift } = this;
    position.x = damp(position.x, target.x, rate, dt) + drift.x * dt;
    position.y = damp(position.y, target.y + bob, 2.4, dt);
    position.z = damp(position.z, target.z, rate, dt) + drift.z * dt;
    const fade = Math.exp(-5 * dt);
    drift.x *= fade;
    drift.z *= fade;
  }

  private flap(): void {
    const beat = Math.sin(this.game.time * 15 + this.orbitAngle) * 0.6;
    this.leftWing.rotation.z = beat;
    this.rightWing.rotation.z = -beat;
  }
}

function createWing(side: 1 | -1): ModelBuilder {
  const outline: Outline2D = [
    [0, 0],
    [side, 0.5],
    [side * 1.15, 0],
    [side * 0.8, -0.2],
    [side * 0.55, -0.05],
    [side * 0.3, -0.28],
  ];
  return new ModelBuilder().extrude(outline, 0.04, '#b04a8c');
}

const createBody = (): ModelBuilder =>
  new ModelBuilder()
    .cone(0.42, 0.95, '#4b3d6b', { at: [0, 0.55, 0] })
    .torus(0.4, 0.06, PALETTE.gold, { at: [0, 0.1, 0], turn: [Math.PI / 2, 0, 0] })
    .sphere(0.13, PALETTE.flame, { at: [0, 0.32, 0.33], scale: [1, 1, 0.5] })
    .sphere(0.06, PALETTE.ink, { at: [0, 0.32, 0.41], scale: [1, 1.3, 0.5] })
    .cylinder(0.03, 0.03, 0.7, PALETTE.gold, { at: [0, 0.95, -0.3], turn: [-1.1, 0, 0] });
