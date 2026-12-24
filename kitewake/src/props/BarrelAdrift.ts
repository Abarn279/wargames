import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { groundDistance } from '../math/heading';
import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { Prop } from './Prop';

const VISIBLE_DISTANCE = 260;
const RESPAWN_SECONDS = 240;
const SHELLS_INSIDE = 4;

/** A flagged barrel bobbing at sea. Sail through it for the shells. */
export class BarrelAdrift extends Prop {
  private readonly mesh: THREE.Mesh;
  private secondsUntilReturn = 0;

  constructor(
    game: GameContext,
    x: number,
    z: number,
    private readonly heading: number,
  ) {
    super(game);
    this.mesh = this.createModel();
    this.mesh.position.set(x, 0, z);
    game.scene.add(this.mesh);
  }

  override update(dt: number): void {
    if (this.secondsUntilReturn > 0) {
      this.secondsUntilReturn -= dt;
      return;
    }
    const { position, rotation } = this.mesh;
    const { player, boat, sea, time } = this.game;
    this.mesh.visible = groundDistance(position, player.position) < VISIBLE_DISTANCE;
    if (!this.mesh.visible) return;
    position.y = sea.heightAt(position.x, position.z);
    rotation.set(
      Math.sin(time + this.heading) * 0.2,
      this.heading,
      Math.cos(time * 1.2 + this.heading) * 0.2,
    );
    if (player.isSailing && groundDistance(position, boat.position) < 2.6) this.shatter();
  }

  private shatter(): void {
    const { audio, particles, hud, progress } = this.game;
    this.secondsUntilReturn = RESPAWN_SECONDS;
    this.mesh.visible = false;
    audio.play('hit', 1);
    audio.play('splash');
    const { x, z } = this.mesh.position;
    particles.burst([x, 0.6, z], 24, ['#c08a5c', PALETTE.foam], 7, 1.6);
    progress.shells += SHELLS_INSIDE;
    hud.toast(`+${SHELLS_INSIDE} shells`);
    hud.refresh();
  }

  private createModel(): THREE.Mesh {
    const flat = [Math.PI / 2, 0, 0] as const;
    const flag = [
      [0, 0],
      [0.7, -0.2],
      [0, -0.45],
    ] as const;
    return new ModelBuilder()
      .cylinder(0.55, 0.55, 1.3, '#c08a5c')
      .torus(0.57, 0.06, PALETTE.dark, { at: [0, 0.35, 0], turn: flat })
      .torus(0.57, 0.06, PALETTE.dark, { at: [0, -0.35, 0], turn: flat })
      .cylinder(0.02, 0.02, 1.6, PALETTE.wood, { at: [0, 1.3, 0] })
      .extrude(flag, 0.03, PALETTE.red, { at: [0, 2.05, 0] })
      .toMesh();
  }
}
