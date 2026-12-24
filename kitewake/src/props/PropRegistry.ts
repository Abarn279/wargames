import type { Vector3 } from 'three';
import type { IslandId } from '../world/islandSpecs';
import type { GrassPatch } from '../world/GrassPatch';
import type { Brazier } from './Brazier';
import type { Lighthouse } from './Lighthouse';
import type { Interactable, Prop, Smashable } from './Prop';
import type { Updraft } from './Updraft';

const VERTICAL_REACH = 2.5;

/** Every prop in the world, along with indexes of those that other systems look for. */
export class PropRegistry {
  readonly braziers: Brazier[] = [];
  readonly smashables: Smashable[] = [];
  readonly updrafts: Updraft[] = [];
  readonly lighthouses = new Map<IslandId, Lighthouse>();
  readonly grass = new Map<IslandId, GrassPatch>();

  private readonly props: Prop[] = [];
  private readonly interactables: Interactable[] = [];

  add<T extends Prop>(prop: T): T {
    this.props.push(prop);
    return prop;
  }

  addInteractable(interactable: Interactable): void {
    this.interactables.push(interactable);
  }

  lighthouse(id: IslandId): Lighthouse {
    const lighthouse = this.lighthouses.get(id);
    if (!lighthouse) throw new Error(`No lighthouse on ${id}`);
    return lighthouse;
  }

  /** The closest thing the player could use from here. */
  nearestInteractable(from: Vector3): Interactable | null {
    let nearest: Interactable | null = null;
    let nearestDistance = Infinity;
    for (const candidate of this.interactables) {
      const { position, reach } = candidate;
      const distance = Math.hypot(position.x - from.x, position.z - from.z);
      const isInReach = distance < reach && Math.abs(position.y - from.y) < VERTICAL_REACH;
      if (!isInReach || distance >= nearestDistance) continue;
      if (candidate.isAvailable && !candidate.isAvailable()) continue;
      nearest = candidate;
      nearestDistance = distance;
    }
    return nearest;
  }

  update(dt: number): void {
    for (const prop of this.props) prop.update(dt);
  }
}
