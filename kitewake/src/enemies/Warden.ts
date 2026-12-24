import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import {
  directionOf,
  groundDistance,
  headingTo,
  wrapAngle,
  type GroundPoint,
} from '../math/heading';
import { damp } from '../math/scalar';
import { createFlashableMaterial } from '../rendering/materials';
import { groupOf, ModelBuilder, type Outline2D, type Triple } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { bellShape } from './bellShape';
import { Enemy } from './Enemy';

const SIGHT = 18;
const SHIELD_HALF_ARC = 1.25;
const SLAM_RADIUS = 2.5;

type Phase = 'advancing' | 'raising' | 'recovering';

/** A bell in armour with a door for a shield. Beat it from behind, after a slam, or dazzled. */
export class Warden extends Enemy {
  private readonly torso: THREE.Mesh;
  private readonly shield: THREE.Mesh;
  private readonly hammer = new THREE.Group();
  private phase: Phase = 'advancing';
  private phaseSeconds = 0;

  constructor(game: GameContext, at: Triple) {
    const material = createFlashableMaterial();
    const torso = createTorso().toMesh({ material });
    const shield = createShield().toMesh({ material });
    const hammerMesh = createHammer().toMesh({ material });
    const model = groupOf(torso, shield);
    const traits = { health: 12, radius: 1.05, centreHeight: 1.2, isHeavy: true };
    super(game, model, material, at, traits);
    this.torso = torso;
    this.shield = shield;
    this.hammer.add(hammerMesh);
    shield.position.set(0.55, 1.15, 0.85);
    this.hammer.position.set(-1.05, 1.2, 0.1);
    model.add(this.hammer);
  }

  private get isExposed(): boolean {
    return this.isStunned || this.phase === 'recovering';
  }

  override takeFlare(): void {
    this.stunSeconds = 3;
    this.flashSeconds = 0.2;
    this.enter('advancing', 0.4);
    this.game.audio.play('clang');
  }

  protected override deflects(from: GroundPoint): boolean {
    const angle = Math.abs(wrapAngle(headingTo(this.position, from) - this.heading));
    if (this.isExposed || angle > SHIELD_HALF_ARC) return false;
    const { x, y, z } = this.position;
    const facing = directionOf(this.heading);
    this.game.audio.play('clang');
    this.game.particles.burst([x + facing.x, y + 1.2, z + facing.z], 8, [PALETTE.flame], 6);
    this.game.player.body.knock(this.heading, 6);
    this.game.hud.hint(
      'warden',
      'Its shield covers the front. Roll around behind, wait for the slam, or dazzle it with a flare.',
    );
    return true;
  }

  protected think(dt: number): void {
    this.phaseSeconds -= dt;
    const speed = this.isStunned ? 0 : this.act(dt);
    const { x, z } = directionOf(this.heading);
    this.walk({ x: x * speed, z: z * speed }, dt);
    this.animate(dt, speed > 0);
  }

  private enter(phase: Phase, seconds: number): void {
    this.phase = phase;
    this.phaseSeconds = seconds;
  }

  /** Runs the current phase, and returns the walking speed. */
  private act(dt: number): number {
    switch (this.phase) {
      case 'advancing':
        return this.advance(dt);
      case 'raising':
        this.facePlayer(dt, 1.2);
        if (this.phaseSeconds <= 0) this.slam();
        return 0;
      case 'recovering':
        if (this.phaseSeconds <= 0) this.enter('advancing', 0.8);
        return 0;
    }
  }

  private advance(dt: number): number {
    const distance = this.distanceToPlayer;
    if (distance >= SIGHT) return 0;
    this.facePlayer(dt, 2.1);
    if (distance < 3.2 && this.phaseSeconds <= 0) this.enter('raising', 0.75);
    return distance > 2.6 ? 2.7 : 0;
  }

  private slam(): void {
    this.enter('recovering', 1.7);
    const { audio, impact, particles, player } = this.game;
    const facing = directionOf(this.heading);
    const { y } = this.position;
    const target = { x: this.position.x + facing.x * 2, z: this.position.z + facing.z * 2 };
    audio.play('slam');
    impact.shake(0.4);
    particles.ring([target.x, y, target.z], 3.2, '#ffcf9a');
    particles.burst([target.x, y + 0.2, target.z], 16, ['#8f7f96', '#f3d9a4'], 6);
    const isCaught = groundDistance(player.position, target) < SLAM_RADIUS;
    if (isCaught && player.position.y < y + 1) player.hurt(2, this.position);
  }

  private animate(dt: number, isWalking: boolean): void {
    const { time } = this.game;
    this.torso.rotation.z = this.isStunned
      ? Math.sin(time * 9) * 0.16
      : isWalking
        ? Math.sin(time * 6) * 0.06
        : 0;
    const hammerAngle = { advancing: -0.1, raising: -1.4, recovering: 1.75 }[this.phase];
    const hammerRate = this.phase === 'recovering' ? 26 : 8;
    this.hammer.rotation.x = damp(this.hammer.rotation.x, hammerAngle, hammerRate, dt);
    const { position, rotation } = this.shield;
    position.x = damp(position.x, this.isExposed ? 1.2 : 0.35, 7, dt);
    rotation.y = damp(rotation.y, this.isExposed ? 1.1 : 0, 7, dt);
  }
}

const createTorso = (): ModelBuilder =>
  bellShape(1.05, 1.9, '#4a5f8c')
    .transform({ at: [0, 0.55, 0] })
    .box(1.0, 0.2, 0.3, '#1c1226', { at: [0, 1.62, 0.55] })
    .sphere(0.09, '#ff7a5c', { at: [-0.2, 1.62, 0.7] })
    .sphere(0.09, '#ff7a5c', { at: [0.2, 1.62, 0.7] })
    .cylinder(0.22, 0.26, 0.7, PALETTE.navy, { at: [-0.4, 0.35, 0] })
    .cylinder(0.22, 0.26, 0.7, PALETTE.navy, { at: [0.4, 0.35, 0] })
    .cone(0.16, 0.8, PALETTE.red, { at: [0, 2.85, -0.1], turn: [-0.4, 0, 0] });

function createShield(): ModelBuilder {
  const board: Outline2D = [
    [-0.62, 0.95],
    [0.62, 0.95],
    [0.68, -0.3],
    [0, -1.05],
    [-0.68, -0.3],
  ];
  const panel: Outline2D = [
    [-0.5, 0.8],
    [0.5, 0.8],
    [0.55, -0.22],
    [0, -0.84],
    [-0.55, -0.22],
  ];
  return new ModelBuilder()
    .extrude(board, 0.16, PALETTE.wood)
    .extrude(panel, 0.2, PALETTE.red)
    .sphere(0.2, PALETTE.gold, { at: [0, 0.1, 0.2], scale: [1, 1, 0.6] });
}

const createHammer = (): ModelBuilder =>
  new ModelBuilder()
    .cylinder(0.06, 0.07, 1.9, PALETTE.wood, { at: [0, 0.5, 0] })
    .cylinder(0.38, 0.38, 0.9, PALETTE.darkStone, { at: [0, 1.45, 0], turn: [Math.PI / 2, 0, 0] })
    .torus(0.38, 0.06, PALETTE.gold, { at: [0, 1.45, 0.4] })
    .torus(0.38, 0.06, PALETTE.gold, { at: [0, 1.45, -0.4] });
