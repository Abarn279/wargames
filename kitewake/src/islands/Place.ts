import type * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { ModelBuilder } from '../rendering/ModelBuilder';

/** Somewhere built out of static scenery, which is merged into a single mesh. */
export abstract class Place {
  /** Parts are added here in world coordinates while the place is being built. */
  protected readonly scenery = new ModelBuilder();

  constructor(protected readonly game: GameContext) {}

  /** Call once everything has been added. */
  protected finishScenery(): THREE.Mesh {
    const mesh = this.scenery.toMesh();
    this.game.scene.add(mesh);
    return mesh;
  }
}
