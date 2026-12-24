import * as THREE from 'three';
import type { EnemyCampOptions } from '../enemies/EnemyCamp';
import type { GameContext } from '../game/GameContext';
import { groundDistance } from '../math/heading';
import { SeededRandom } from '../math/random';
import { lerp, TAU } from '../math/scalar';
import { BoxCollider, PostCollider } from '../physics/colliders';
import { Pot } from '../props/Pot';
import type { ModelBuilder, Triple } from '../rendering/ModelBuilder';
import type { Marker, Objective } from '../story/Objectives';
import { speech } from '../story/dialogue';
import { GrassPatch, type Clearing } from '../world/GrassPatch';
import type { LampIslandId, IslandId } from '../world/islandSpecs';
import type { IslandTerrain } from '../world/IslandTerrain';
import { TREES, type TreeKind } from '../world/trees';
import { Place } from './Place';

const GRASS_DISTANCE = 90;
const TREE_SPACING = 3.4;

/** A position on the island, in metres east and south of its centre. */
export type LocalPoint = readonly [number, number];

interface TreeOptions {
  count: number;
  kind: TreeKind;
  seed: number;
  /** Keeps the middle of the island clear. */
  innerRadius?: number;
}

/** An island, with tools for furnishing it. Subclasses say what goes where. */
export abstract class Island extends Place {
  readonly land: IslandTerrain;
  /** Ground to be left free of trees and grass. Trees add themselves as they are planted. */
  protected readonly clearings: Clearing[] = [];

  private readonly landMesh: THREE.Mesh;
  private sceneryMesh: THREE.Mesh | null = null;
  private grass: GrassPatch | null = null;

  constructor(game: GameContext, id: IslandId) {
    super(game);
    this.land = game.terrain.island(id);
    this.landMesh = this.land.createMesh();
    game.scene.add(this.landMesh);
  }

  /** Puts everything on the island. Call once, after construction. */
  build(): void {
    this.furnish();
    this.sceneryMesh = this.finishScenery();
  }

  /** What the player should do here next, if anything. */
  objective(): Objective | null {
    return null;
  }

  updateVisibility(eye: THREE.Vector3, visibility: number): void {
    const distance = groundDistance(this.land, eye) - this.land.radius;
    const isNear = distance < visibility * 1.3;
    this.landMesh.visible = isNear;
    if (this.sceneryMesh) this.sceneryMesh.visible = isNear;
    this.grass?.setVisible(distance < GRASS_DISTANCE);
  }

  /** Says what goes where. */
  protected abstract furnish(): void;

  // ----- finding places -----

  /** World position of a local point, on the ground. */
  protected at(localX: number, localZ: number, rise = 0): Triple {
    const x = this.land.x + localX;
    const z = this.land.z + localZ;
    return [x, this.game.terrain.heightAt(x, z) + rise, z];
  }

  protected vectorAt(localX: number, localZ: number): THREE.Vector3 {
    return new THREE.Vector3(...this.at(localX, localZ));
  }

  protected marker(localX: number, localZ: number, label: string, rise = 3): Marker {
    const [x, y, z] = this.at(localX, localZ, rise);
    return { x, y, z, label };
  }

  // ----- growing things -----

  protected plantTrees({ count, kind, seed, innerRadius = 0 }: TreeOptions): void {
    const random = new SeededRandom(seed);
    let planted = 0;
    for (let attempt = 0; attempt < count * 30 && planted < count; attempt++) {
      const angle = random.next() * TAU;
      const distance = lerp(innerRadius, this.land.radius * 0.74, Math.sqrt(random.next()));
      const local = [Math.cos(angle) * distance, Math.sin(angle) * distance] as const;
      if (!this.canPlantAt(local)) continue;
      const [x, y, z] = this.at(...local);
      const shape = { size: 0.8 + random.next() * 0.5, variation: random.next() * 6 };
      this.scenery.append(TREES[kind](shape).transform({ at: [x, y - 0.1, z] }));
      this.game.collision.add(new PostCollider(x, z, 0.42, y - 1, y + 5, { seeThrough: true }));
      this.clearings.push([...local, TREE_SPACING]);
      planted++;
    }
  }

  protected scatterRocks(count: number, seed: number, color: string): void {
    const random = new SeededRandom(seed);
    for (let i = 0; i < count; i++) {
      const angle = random.next() * TAU;
      const distance = this.land.radius * (0.62 + random.next() * 0.34);
      const [x, y, z] = this.at(Math.cos(angle) * distance, Math.sin(angle) * distance);
      if (y > 1.6 || y < -5) continue;
      const size = 0.7 + random.next() * 1.7;
      this.scenery.rock(size, color, [x, y + size * 0.2, z], random.next() * 6);
      if (size <= 1) continue;
      this.game.collision.add(new PostCollider(x, z, size * 0.85, y - 2, y + size * 0.8));
    }
  }

  protected growGrass(tufts: number, colors: readonly [string, string], seed: number): void {
    const { scene, props } = this.game;
    const options = { tufts, colors, seed, clearings: this.clearings };
    this.grass = new GrassPatch(scene, this.land, options);
    props.grass.set(this.land.id, this.grass);
  }

  private canPlantAt([localX, localZ]: LocalPoint): boolean {
    const [x, y, z] = this.at(localX, localZ);
    const { terrain } = this.game;
    const unevenness =
      Math.abs(terrain.heightAt(x + 1.5, z) - y) + Math.abs(terrain.heightAt(x, z + 1.5) - y);
    const isClear = this.clearings.every(
      ([cx, cz, radius]) => Math.hypot(localX - cx, localZ - cz) >= radius,
    );
    return y >= 1.9 && unevenness <= 0.7 && isClear;
  }

  // ----- placing things -----

  protected placePots(...points: LocalPoint[]): void {
    for (const point of points) new Pot(this.game, this.at(...point));
  }

  /** Adds a piece of a building, modelled around its own origin. */
  protected addBuilding(model: ModelBuilder, at: Triple, heading = 0): void {
    this.scenery.append(model.transform({ at, turn: [0, heading, 0] }));
  }

  protected addBlock(at: Triple, width: number, height: number, depth: number, heading = 0): void {
    const [x, y, z] = at;
    this.game.collision.add(new BoxCollider(x, y, z, { width, height, depth }, heading));
  }

  /** Something to read. The text is chosen when it is read. */
  protected addSign(at: Triple, title: string, text: () => string[], options = SIGN): void {
    this.game.props.addInteractable({
      position: new THREE.Vector3(...at),
      ...options,
      activate: () => this.game.dialogue.open(speech(title, ...text())),
    });
  }

  protected addCamp(
    [localX, localZ]: LocalPoint,
    radius: number,
    options: Omit<EnemyCampOptions, 'centre' | 'radius'>,
  ): void {
    const centre = { x: this.land.x + localX, z: this.land.z + localZ };
    this.game.enemies.addCamp({ centre, radius, ...options });
  }

  /** The spot in front of a lighthouse where its lamp can be lit. */
  protected addLampSwitch(id: LampIslandId, localX: number, localZ: number): void {
    const { progress, props, story } = this.game;
    const needsEmber = id === 'cinder';
    props.addInteractable({
      position: this.vectorAt(localX, localZ),
      reach: 3,
      label: 'Kindle the lamp',
      activate: () => story.kindleLamp(id),
      isAvailable: () => !progress.isLampLit(id) && (!needsEmber || progress.has('ember')),
    });
  }
}

const SIGN = { label: 'Read the stone', reach: 2.4 };
