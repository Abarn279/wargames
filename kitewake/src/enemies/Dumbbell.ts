import type * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { directionOf, groundDistance, headingTo, type GroundPoint } from '../math/heading';
import { damp, randomBetween, TAU } from '../math/scalar';
import { createFlashableMaterial } from '../rendering/materials';
import { groupOf, ModelBuilder, type Triple } from '../rendering/ModelBuilder';
import { bellShape } from './bellShape';
import { Enemy } from './Enemy';

const SIGHT = 14;
const LEAP_RANGE = 4.2;
const WANDER_RANGE = 5;
const STANDING_STILL: GroundPoint = { x: 0, z: 0 };

type Phase = 'waiting' | 'hopping' | 'crouching' | 'leaping';

/** A bell that cannot ring. It hops closer, crouches, then belly-flops. */
export class Dumbbell extends Enemy {
  private readonly bell: THREE.Mesh;
  private readonly home: GroundPoint;
  private phase: Phase = 'waiting';
  private phaseSeconds = randomBetween(0, 2);

  constructor(game: GameContext, at: Triple, color = '#7a6aa8') {
    const material = createFlashableMaterial();
    const bell = createBell(color).toMesh({ material });
    bell.position.y = 0.16;
    const feet = createFeet().toMesh({ material });
    const traits = { health: 3, radius: 0.62, centreHeight: 0.65 };
    super(game, groupOf(bell, feet), material, at, traits);
    this.bell = bell;
    this.home = { x: at[0], z: at[2] };
  }

  override takeFlare(): void {
    super.takeFlare();
    this.stunSeconds = 1.4;
  }

  protected override onHurt(): void {
    this.enter('waiting', 0.55);
  }

  protected think(dt: number): void {
    this.phaseSeconds -= dt;
    const velocity = this.isStunned ? STANDING_STILL : this.act(dt);
    this.walk(velocity, dt);
    this.animate(dt);
  }

  private get canSeePlayer(): boolean {
    const { player } = this.game;
    const isLevel = Math.abs(player.position.y - this.position.y) < 4;
    return this.distanceToPlayer < SIGHT && isLevel && !player.isSailing;
  }

  private enter(phase: Phase, seconds = 0): void {
    this.phase = phase;
    this.phaseSeconds = seconds;
  }

  /** Runs the current phase, and returns how fast to move. */
  private act(dt: number): GroundPoint {
    switch (this.phase) {
      case 'waiting':
        return this.wait(dt);
      case 'hopping':
        return this.hop();
      case 'crouching':
        return this.crouch(dt);
      case 'leaping':
        return this.bellyFlop();
    }
  }

  private wait(dt: number): GroundPoint {
    const seesPlayer = this.canSeePlayer;
    if (seesPlayer) this.facePlayer(dt, 6);
    if (this.phaseSeconds > 0 || !this.body.grounded) return STANDING_STILL;
    if (seesPlayer && this.distanceToPlayer < LEAP_RANGE) {
      this.enter('crouching', 0.5);
      return STANDING_STILL;
    }
    if (!seesPlayer) this.heading = this.chooseWanderHeading();
    this.enter('hopping');
    this.leap(5.2);
    return STANDING_STILL;
  }

  private hop(): GroundPoint {
    if (this.body.grounded)
      this.enter('waiting', this.canSeePlayer ? 0.22 : randomBetween(0.8, 2.2));
    return this.forwards(4);
  }

  private crouch(dt: number): GroundPoint {
    this.facePlayer(dt, 9);
    if (this.phaseSeconds <= 0) {
      this.enter('leaping');
      this.leap(6.5);
    }
    return STANDING_STILL;
  }

  private bellyFlop(): GroundPoint {
    const { player, particles, audio } = this.game;
    const isLevel = Math.abs(player.position.y - this.position.y) < 1.3;
    if (this.distanceToPlayer < 1.15 && isLevel) player.hurt(1, this.position);
    if (this.body.grounded) {
      this.enter('waiting', 1);
      particles.ring(this.position.toArray(), 1.8, '#f3d9a4');
      audio.play('land');
    }
    return this.forwards(7.5);
  }

  private forwards(speed: number): GroundPoint {
    const { x, z } = directionOf(this.heading);
    return { x: x * speed, z: z * speed };
  }

  private chooseWanderHeading(): number {
    const hasStrayed = groundDistance(this.position, this.home) > WANDER_RANGE;
    return hasStrayed ? headingTo(this.position, this.home) : randomBetween(0, TAU);
  }

  private animate(dt: number): void {
    const { time } = this.game;
    const { scale, rotation } = this.bell;
    let stretch = 1.13;
    if (this.phase === 'crouching') stretch = 0.66 + 0.04 * Math.sin(time * 50);
    else if (this.body.grounded) stretch = 1 + Math.sin(time * 4 + this.home.x) * 0.03;
    scale.y = damp(scale.y, stretch, 16, dt);
    scale.x = scale.z = 1 / Math.sqrt(scale.y);
    rotation.z = this.isStunned ? Math.sin(time * 20) * 0.2 : 0;
  }
}

function createBell(color: string): ModelBuilder {
  const crack = [
    [0, 0.3],
    [0.07, 0.1],
    [-0.02, 0.02],
    [0.06, -0.18],
    [-0.05, 0],
    [0.02, 0.1],
  ] as const;
  const ink = '#2a1a35';
  const bell = bellShape(0.62, 1.05, color).extrude(crack, 0.02, ink, {
    at: [0.28, 0.6, 0.4],
    turn: [-0.2, 0.5, 0],
  });
  for (const side of [-1, 1]) {
    bell
      .sphere(0.1, '#fff7e8', { at: [side * 0.17, 0.5, 0.4], scale: [1, 1.2, 0.5] })
      .sphere(0.05, ink, { at: [side * 0.15, 0.5, 0.45], scale: [1, 1.4, 0.5] })
      .box(0.2, 0.05, 0.04, ink, { at: [side * 0.17, 0.64, 0.41], turn: [0, 0, side * 0.35] });
  }
  return bell;
}

function createFeet(): ModelBuilder {
  const feet = new ModelBuilder();
  for (const x of [-0.24, 0.24]) {
    feet.sphere(0.17, '#3d3452', { at: [x, 0.1, 0.06], scale: [1, 0.7, 1.4] });
  }
  return feet;
}
