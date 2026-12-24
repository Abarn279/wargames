import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { PostCollider } from '../physics/colliders';
import { createGlowMaterial } from '../rendering/materials';
import { groupOf, ModelBuilder, placeObject, type Triple } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { Prop } from './Prop';

export interface BrazierOptions {
  at: Triple;
  lit?: boolean;
  /** Goes out again after this long. Burns for ever when omitted. */
  burnSeconds?: number;
  /** How close a flare must pass to light it. */
  hitRadius?: number;
  onLit?: () => void;
}

export function createFlameGeometry(): THREE.BufferGeometry {
  const profile = [
    [0, -0.4],
    [0.3, -0.12],
    [0.26, 0.18],
    [0.1, 0.55],
    [0, 0.85],
  ] as const;
  return new ModelBuilder().lathe(profile, '#fff', {}, 8).toGeometry();
}

/** A fire bowl on a stand, lit by flares. */
export class Brazier extends Prop {
  readonly position: THREE.Vector3;
  readonly hitRadius: number;

  private readonly flame: THREE.Group;
  private burnSeconds: number;
  private remaining = 0;
  private lit = false;

  constructor(
    game: GameContext,
    private readonly options: BrazierOptions,
  ) {
    super(game);
    const [x, y, z] = options.at;
    this.position = new THREE.Vector3(x, y + 1.5, z);
    this.hitRadius = options.hitRadius ?? 1.1;
    this.burnSeconds = options.burnSeconds ?? Infinity;
    this.flame = this.createFlame();
    const stand = this.createStand();
    stand.add(this.flame);
    game.scene.add(placeObject(stand, options.at));
    game.collision.add(new PostCollider(x, z, 0.42, y, y + 1.4, { seeThrough: true }));
    game.props.braziers.push(this);
    if (options.lit) this.kindle();
  }

  get isLit(): boolean {
    return this.lit;
  }

  light(): void {
    const wasLit = this.lit;
    this.kindle();
    if (wasLit) return;
    const { x, y, z } = this.position;
    this.game.audio.play('burn');
    this.game.particles.burst([x, y + 0.1, z], 12, [PALETTE.ember, PALETTE.flame], 4);
    this.options.onLit?.();
  }

  /** Cancels the timer, so a solved puzzle stays solved. */
  burnForEver(): void {
    this.burnSeconds = this.remaining = Infinity;
  }

  override update(dt: number): void {
    if (!this.lit) return;
    const { time } = this.game;
    this.flame.scale.set(
      1 + 0.1 * Math.sin(time * 13 + this.position.x),
      1 + 0.18 * Math.sin(time * 17 + this.position.z),
      1 + 0.1 * Math.sin(time * 11),
    );
    this.remaining -= dt;
    if (this.remaining <= 0) this.setLit(false);
  }

  private kindle(): void {
    this.remaining = this.burnSeconds;
    this.setLit(true);
  }

  private setLit(lit: boolean): void {
    this.lit = lit;
    this.flame.visible = lit;
  }

  private createStand(): THREE.Mesh {
    return new ModelBuilder()
      .cylinder(0.5, 0.25, 0.45, PALETTE.iron, { at: [0, 1.1, 0] })
      .cylinder(0.12, 0.2, 1, PALETTE.iron, { at: [0, 0.5, 0] })
      .cylinder(0.4, 0.5, 0.15, '#6b5a78', { at: [0, 0.08, 0] })
      .torus(0.5, 0.06, PALETTE.gold, { at: [0, 1.32, 0], turn: [Math.PI / 2, 0, 0] })
      .toMesh();
  }

  private createFlame(): THREE.Group {
    const geometry = createFlameGeometry();
    const outer = new THREE.Mesh(geometry, createGlowMaterial(PALETTE.ember));
    const inner = new THREE.Mesh(geometry, createGlowMaterial(PALETTE.flame));
    inner.scale.set(0.6, 0.6, 1.12);
    inner.position.y = -0.08;
    inner.renderOrder = 2;
    const flame = groupOf(outer, inner);
    flame.position.y = 1.75;
    flame.visible = false;
    return flame;
  }
}
