import type { GroundPoint } from '../math/heading';
import { ISLAND_SPECS, type IslandId } from './islandSpecs';
import { IslandTerrain, SEABED } from './IslandTerrain';

/** Interiors are built far to the east, past the edge of the sea. */
const INTERIOR_X = 1500;
const VOID_DEPTH = -60;

export const isInterior = (point: { x: number }): boolean => point.x > INTERIOR_X;

/** The ground everywhere: islands, and the seabed between them. */
export class Terrain {
  readonly islands: readonly IslandTerrain[] = ISLAND_SPECS.map((spec) => new IslandTerrain(spec));

  island(id: IslandId): IslandTerrain {
    const island = this.islands.find((candidate) => candidate.id === id);
    if (!island) throw new Error(`Unknown island: ${id}`);
    return island;
  }

  islandAt({ x, z }: GroundPoint): IslandTerrain | null {
    return this.islands.find((island) => island.covers(x, z)) ?? null;
  }

  heightAt(x: number, z: number): number {
    if (x > INTERIOR_X) return VOID_DEPTH;
    return this.islandAt({ x, z })?.heightAt(x, z) ?? SEABED;
  }

  /** Rise per metre to the east and south, measured across one metre. */
  slopeAt(x: number, z: number): GroundPoint & { steepness: number } {
    const east = this.heightAt(x + 0.5, z) - this.heightAt(x - 0.5, z);
    const south = this.heightAt(x, z + 0.5) - this.heightAt(x, z - 0.5);
    return { x: east, z: south, steepness: Math.hypot(east, south) };
  }
}
