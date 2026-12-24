import type * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { damp } from '../math/scalar';
import { BoxCollider } from '../physics/colliders';
import { ModelBuilder, placeObject, type Triple } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { Prop } from './Prop';

export interface GateOptions {
  at: Triple;
  width: number;
  height?: number;
  open?: boolean;
}

/** An iron portcullis that sinks into the ground. */
export class Gate extends Prop {
  private readonly mesh: THREE.Mesh;
  private readonly collider: BoxCollider;
  private readonly raisedY: number;
  private readonly sunkenY: number;
  private isOpen = false;

  constructor(game: GameContext, { at, width, height = 4.5, open = false }: GateOptions) {
    super(game);
    const [x, y, z] = at;
    this.raisedY = y;
    this.sunkenY = y - height - 1.2;
    this.mesh = placeObject(this.createBars(width, height), at);
    game.scene.add(this.mesh);
    const size = { width, height: height + 5, depth: 0.7 };
    this.collider = game.collision.add(new BoxCollider(x, y - 2, z, size, 0, { seeThrough: true }));
    if (open) {
      this.setOpen(true);
      this.mesh.position.y = this.sunkenY;
    }
  }

  open(): void {
    this.slide(true);
  }

  close(): void {
    this.slide(false);
  }

  override update(dt: number): void {
    const { position } = this.mesh;
    position.y = damp(position.y, this.isOpen ? this.sunkenY : this.raisedY, 4, dt);
    this.mesh.visible = position.y > this.sunkenY + 0.4;
  }

  private slide(open: boolean): void {
    if (this.isOpen === open) return;
    this.setOpen(open);
    this.game.audio.play('gate');
  }

  private setOpen(open: boolean): void {
    this.isOpen = open;
    this.collider.enabled = !open;
  }

  private createBars(width: number, height: number): THREE.Mesh {
    const bars = new ModelBuilder();
    const count = Math.round(width / 0.8);
    for (let i = 0; i <= count; i++) {
      const x = -width / 2 + (i * width) / count;
      bars.cylinder(0.13, 0.13, height, PALETTE.iron, { at: [x, height / 2, 0] }, 6);
      bars.cone(0.2, 0.4, PALETTE.gold, { at: [x, height + 0.15, 0] }, 6);
    }
    for (const y of [0.8, height * 0.75]) {
      bars.box(width, 0.22, 0.22, PALETTE.gold, { at: [0, y, 0] });
    }
    return bars.toMesh();
  }
}
