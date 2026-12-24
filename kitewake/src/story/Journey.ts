import type { GameContext } from '../game/GameContext';
import type { SaveData } from '../game/Progress';
import { headingTo } from '../math/heading';
import { TAU } from '../math/scalar';
import type { Triple } from '../rendering/ModelBuilder';
import type { ScreenFade } from '../ui/ScreenFade';
import type { IslandId } from '../world/islandSpecs';
import { isInterior } from '../world/Terrain';
import { KILN_BEFORE_BRIDGE, KILN_BEYOND_BRIDGE, KILN_ENTRANCE } from './places';

const MOORING_DEPTH = -2.2;
const MOORING_SEARCH = 110;
/** Where Thimble lies at the village dock. */
const HOME_MOORING = { x: 8.7, z: 71 };

/** Getting from place to place other than on foot: doors, falls, faints and saved games. */
export class Journey {
  private isFalling = false;

  constructor(
    private readonly game: GameContext,
    private readonly fade: ScreenFade,
  ) {}

  /** Goes through a door, or anywhere else that needs a fade. */
  travelTo(position: Triple, heading: number, placeName?: string): void {
    const { player, camera, hud, enemies } = this.game;
    this.fade.through(() => {
      player.placeAt(...position);
      player.heading = heading;
      player.lock.release();
      player.safeGround.copy(player.position);
      camera.heading = heading;
      this.settle();
      enemies.dismissAll();
      if (placeName) hud.announcePlace(placeName);
      if (!isInterior(player.position)) this.summonBoat();
    });
  }

  /** Sets the player down at an island's landing place, with the boat close by. */
  arriveAt(id: IslandId): void {
    const { player, terrain, camera, boat } = this.game;
    const island = terrain.island(id);
    const [localX, localZ] = island.spec.arrival;
    const x = island.x + localX;
    const z = island.z + localZ;
    player.placeAt(x, Math.max(terrain.heightAt(x, z), 0.3), z);
    player.safeGround.copy(player.position);
    player.heading = camera.heading = headingTo(player.position, island);
    if (id === 'thistle') boat.moorAt(HOME_MOORING, 0);
    else this.summonBoat();
  }

  returnHome(): void {
    this.fade.through(() => {
      this.arriveAt('thistle');
      this.game.camera.snap();
    });
  }

  resume(save: SaveData | null): void {
    const { player } = this.game;
    this.arriveAt(save?.at ?? 'thistle');
    if (save) player.restoreMaxHealth(save.maxHp);
    if (save?.p) {
      player.placeAt(...save.p);
      player.safeGround.copy(player.position);
      if (save.at !== 'thistle') this.summonBoat();
    }
    this.settle();
  }

  /** Brings Thimble to the nearest open water. Returns false if there is none. */
  summonBoat(): boolean {
    const { player, terrain, collision, boat } = this.game;
    const { x, z } = player.position;
    for (let radius = 4; radius < MOORING_SEARCH; radius += 4) {
      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * TAU;
        const spot = { x: x + Math.sin(angle) * radius, z: z + Math.cos(angle) * radius };
        if (terrain.heightAt(spot.x, spot.z) >= MOORING_DEPTH) continue;
        if (collision.pushOut({ ...spot }, 1.8, -0.5, 0.8)) continue;
        boat.moorAt(spot, headingTo(player.position, spot));
        return true;
      }
    }
    return false;
  }

  /** A fall in the kiln costs a little health, and goes back to the last landing. */
  climbOutOfPit(): void {
    if (this.isFalling) return;
    const { player, progress, camera } = this.game;
    this.isFalling = true;
    player.loseHealth(1);
    if (player.health === 0) {
      this.isFalling = false;
      return;
    }
    this.fade.through(() => {
      const wasFarSide = player.position.z < KILN_ENTRANCE[2] - 37 && progress.has('k2');
      player.placeAt(...(wasFarSide ? KILN_BEYOND_BRIDGE : KILN_BEFORE_BRIDGE));
      player.protect(1);
      camera.snap();
      this.isFalling = false;
    }, 300);
  }

  /** The lantern goes out, and is lit again somewhere safe. */
  faint(): void {
    const { player, audio, hud } = this.game;
    player.beginScene({ armsRaised: false });
    audio.play('toll');
    hud.toast('The lantern gutters\u2026');
    setTimeout(() => this.fade.through(() => this.revive(), 700), 1300);
  }

  private revive(): void {
    const { player, bossFight, enemies, projectiles, terrain, camera } = this.game;
    bossFight.abandon();
    enemies.dismissAll();
    projectiles.clear();
    if (isInterior(player.position)) {
      player.placeAt(...KILN_ENTRANCE);
    } else {
      const island = terrain.islandAt(player.position) ?? terrain.islandAt(player.safeGround);
      this.arriveAt(island?.id ?? 'thistle');
    }
    player.heal();
    camera.snap();
  }

  /** Camera and light belong to the new place at once. */
  private settle(): void {
    const { camera, atmosphere, player, progress } = this.game;
    camera.snap();
    atmosphere.approach(
      { interior: isInterior(player.position), quiet: false, lampsLit: progress.lampsLit },
      null,
    );
  }
}
