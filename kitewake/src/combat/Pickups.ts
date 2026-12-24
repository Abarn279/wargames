import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { damp, randomBetween } from '../math/scalar';
import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { isInterior } from '../world/Terrain';

const LIFETIME = 14;
const ARMING_SECONDS = 0.4;
const OIL_HEALING = 2;

type PickupKind = 'shell' | 'oil';

interface Pickup {
  kind: PickupKind;
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  remaining: number;
}

/** Shells and lamp oil that bounce out of whatever just broke. */
export class Pickups {
  private pickups: Pickup[] = [];

  constructor(private readonly game: GameContext) {}

  /** Drops oil if the player is hurt and lucky, and a shell otherwise. */
  drop(at: THREE.Vector3): void {
    const { health, maxHealth } = this.game.player;
    const kind = health < maxHealth && Math.random() < 0.45 ? 'oil' : 'shell';
    const mesh = kind === 'oil' ? createOilModel() : createShellModel();
    mesh.position.set(at.x, at.y + 0.6, at.z);
    this.game.scene.add(mesh);
    const velocity = new THREE.Vector3(randomBetween(-2, 2), 5, randomBetween(-2, 2));
    this.pickups.push({ kind, mesh, velocity, remaining: LIFETIME });
  }

  update(dt: number): void {
    for (const pickup of this.pickups) this.updateOne(pickup, dt);
    for (const { mesh, remaining } of this.pickups)
      if (remaining <= 0) this.game.scene.remove(mesh);
    this.pickups = this.pickups.filter(({ remaining }) => remaining > 0);
  }

  private updateOne(pickup: Pickup, dt: number): void {
    pickup.remaining -= dt;
    this.bounce(pickup, dt);
    pickup.mesh.rotation.y += dt * 3;
    // Flicker before vanishing.
    pickup.mesh.visible = pickup.remaining > 3 || Math.floor(pickup.remaining * 8) % 2 === 0;

    const { position } = pickup.mesh;
    const player = this.game.player.position;
    const distance = position.distanceTo(player);
    const isArmed = pickup.remaining < LIFETIME - ARMING_SECONDS;
    if (!isArmed) return;
    if (distance < 2.6) {
      position.x = damp(position.x, player.x, 9, dt);
      position.y = damp(position.y, player.y + 0.7, 9, dt);
      position.z = damp(position.z, player.z, 9, dt);
    }
    if (distance < 1.3) this.collect(pickup);
  }

  private bounce({ mesh: { position }, velocity }: Pickup, dt: number): void {
    velocity.y -= 16 * dt;
    position.addScaledVector(velocity, dt);
    const { collision, sea } = this.game;
    const water = isInterior(position) ? -Infinity : sea.heightAt(position.x, position.z);
    const ground = collision.groundAt(position.x, position.z, position.y + 0.5);
    const floor = Math.max(ground, water) + 0.45;
    if (position.y >= floor) return;
    position.y = floor;
    velocity.y = Math.abs(velocity.y) > 2 ? -velocity.y * 0.45 : 0;
    velocity.x *= 0.6;
    velocity.z *= 0.6;
  }

  private collect(pickup: Pickup): void {
    const { player, progress, audio, hud } = this.game;
    pickup.remaining = 0;
    if (pickup.kind === 'oil') {
      player.heal(OIL_HEALING);
      audio.play('heal');
    } else {
      progress.shells++;
      audio.play('shell');
    }
    hud.refresh();
  }
}

const createShellModel = (): THREE.Mesh =>
  new ModelBuilder()
    .cone(0.26, 0.5, '#ff9db0', { turn: [0, 0, Math.PI / 2] }, 8)
    .sphere(0.2, '#fff0e0', { at: [-0.2, 0, 0], scale: [0.7, 1, 1] })
    .toMesh();

const createOilModel = (): THREE.Mesh =>
  new ModelBuilder()
    .sphere(0.2, PALETTE.ember)
    .cone(0.16, 0.36, PALETTE.flame, { at: [0, 0.24, 0] })
    .toMesh({ material: new THREE.MeshBasicMaterial({ vertexColors: true }) });
