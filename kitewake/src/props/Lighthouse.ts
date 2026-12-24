import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { lerp, TAU } from '../math/scalar';
import { PostCollider } from '../physics/colliders';
import { createBeamMaterial, createGlowMaterial } from '../rendering/materials';
import { ModelBuilder, type Triple } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import type { IslandId } from '../world/islandSpecs';
import { Prop } from './Prop';

const UNLIT = '#4a3d5e';
const LIT = '#fff0b8';
const TOWER_SIDES = 14;
const STRIPES = 5;

export interface LighthouseOptions {
  island: IslandId;
  at: Triple;
  stripe: string;
  height: number;
}

export class Lighthouse extends Prop {
  /** Centre of the lamp room. */
  readonly lampPosition: THREE.Vector3;
  private readonly lamp: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private readonly beams = new THREE.Group();

  constructor(game: GameContext, scenery: ModelBuilder, options: LighthouseOptions) {
    super(game);
    const { island, stripe, height } = options;
    const [x, groundY, z] = options.at;
    const baseY = groundY - 0.2;
    scenery.append(this.createTower(stripe, height).transform({ at: [x, baseY, z] }));
    game.collision.add(new PostCollider(x, z, 3.1, baseY - 1, baseY + height + 6));

    this.lampPosition = new THREE.Vector3(x, baseY + height + 2.6, z);
    this.lamp = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8), createGlowMaterial(UNLIT));
    this.lamp.position.copy(this.lampPosition);
    this.createBeams();
    game.scene.add(this.lamp, this.beams);
    game.props.lighthouses.set(island, this);
  }

  get isLit(): boolean {
    return this.beams.visible;
  }

  setLit(lit: boolean): void {
    this.beams.visible = lit;
    this.lamp.material.color.set(lit ? LIT : UNLIT);
  }

  override update(): void {
    this.beams.rotation.y = this.game.time * 0.45;
  }

  /** Two long cones of light pointing in opposite directions. */
  private createBeams(): void {
    const cone = new THREE.ConeGeometry(9, 150, 20, 1, true);
    cone.translate(0, -75, 0);
    cone.rotateX(-Math.PI / 2);
    for (const heading of [0, Math.PI]) {
      const beam = new THREE.Mesh(cone, createBeamMaterial('#ffdf9a', 0.16));
      beam.rotation.y = heading;
      this.beams.add(beam);
    }
    this.beams.position.copy(this.lampPosition);
    this.beams.visible = false;
  }

  private createTower(stripe: string, height: number): ModelBuilder {
    const { darkStone, dark, gold, white } = PALETTE;
    const flat = [Math.PI / 2, 0, 0] as const;
    const tower = new ModelBuilder();
    tower.cylinder(3.4, 3.7, 1, darkStone, { at: [0, 0.5, 0] }, TOWER_SIDES);
    for (let i = 0; i < STRIPES; i++) {
      const lower = lerp(2.6, 1.6, i / STRIPES);
      const upper = lerp(2.6, 1.6, (i + 1) / STRIPES);
      const at = [0, 1 + (height / STRIPES) * (i + 0.5), 0] as const;
      const color = i % 2 ? stripe : white;
      tower.cylinder(upper, lower, height / STRIPES, color, { at }, TOWER_SIDES);
    }
    tower
      .cylinder(2.4, 1.9, 0.5, dark, { at: [0, height + 1.2, 0] }, TOWER_SIDES)
      .torus(2.3, 0.07, gold, { at: [0, height + 2.1, 0], turn: flat })
      .cone(2.3, 1.9, stripe, { at: [0, height + 4.7, 0] }, TOWER_SIDES)
      .sphere(0.25, gold, { at: [0, height + 5.8, 0] })
      .box(1.5, 2.3, 0.4, dark, { at: [0, 2, 2.45] })
      .box(1.9, 0.3, 0.6, gold, { at: [0, 3.25, 2.45] });
    for (let i = 0; i < 6; i++) {
      const post = (i * TAU) / 6;
      const rail = post + 0.5;
      tower.cylinder(0.07, 0.07, 2.4, dark, {
        at: [Math.sin(post) * 1.5, height + 2.6, Math.cos(post) * 1.5],
      });
      tower.cylinder(0.05, 0.05, 0.9, gold, {
        at: [Math.sin(rail) * 2.3, height + 1.75, Math.cos(rail) * 2.3],
      });
    }
    return tower;
  }
}
