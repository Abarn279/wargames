import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { groundDistance } from '../math/heading';
import { createGlowMaterial } from '../rendering/materials';

const SPEED = 11;
const MAX_RADIUS = 34;

/** The ring the Hush sends across the floor when it lands. Jump over it. */
export class SilenceWave {
  private readonly mesh: THREE.Mesh;
  private radius = 3;

  constructor(
    private readonly game: GameContext,
    centre: THREE.Vector3,
    private readonly floor: number,
  ) {
    const geometry = new THREE.TorusGeometry(1, 0.035, 5, 60);
    this.mesh = new THREE.Mesh(geometry, createGlowMaterial('#ffb3d0'));
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.set(centre.x, floor + 0.3, centre.z);
    game.scene.add(this.mesh);
  }

  get isSpent(): boolean {
    return this.radius > MAX_RADIUS;
  }

  update(dt: number): void {
    this.radius += SPEED * dt;
    this.mesh.scale.set(this.radius, this.radius, 8);
    const { player } = this.game;
    const distance = groundDistance(player.position, this.mesh.position);
    const isOnTheGround = player.position.y < this.floor + 0.55;
    if (Math.abs(distance - this.radius) < 0.6 && isOnTheGround) {
      player.hurt(1, this.mesh.position);
    }
  }

  remove(): void {
    this.game.scene.remove(this.mesh);
  }
}
