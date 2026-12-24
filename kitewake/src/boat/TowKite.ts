import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { directionOf } from '../math/heading';
import { damp, lerp } from '../math/scalar';
import { sharedDoubleSidedToonMaterial } from '../rendering/materials';
import { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { createKiteModel } from './kiteModel';

const TAIL_BOWS = 7;
const LINE_POINTS = 9;
const LONGEST_LINE = 40;

/** The kite that tows Thimble. It flies downwind, so it points to where the speed is. */
export class TowKite {
  /** 0 stowed on deck, 1 flying. */
  private raised = 0;
  private readonly position = new THREE.Vector3(0, 8, 0);
  private readonly canopy = createKiteModel(1.9);
  private readonly tail: THREE.Mesh[] = [];
  private readonly line: THREE.Line;
  private readonly linePoints = new THREE.BufferAttribute(new Float32Array(LINE_POINTS * 3), 3);

  constructor(private readonly game: GameContext) {
    for (let i = 0; i < TAIL_BOWS; i++)
      this.tail.push(createBow(i % 2 ? PALETTE.gold : PALETTE.teal));
    const geometry = new THREE.BufferGeometry().setAttribute('position', this.linePoints);
    this.line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: PALETTE.ink }));
    this.line.frustumCulled = false;
    game.scene.add(this.canopy, this.line, ...this.tail);
  }

  get height(): number {
    return this.raised;
  }

  update(dt: number, boat: THREE.Vector3, boatHeading: number, isTowing: boolean): void {
    this.raised = damp(this.raised, isTowing ? 1 : 0, 3, dt);
    this.fly(dt, boat, boatHeading);
    this.trailTail();
    this.stretchLine(boat, boatHeading);
  }

  private fly(dt: number, boat: THREE.Vector3, boatHeading: number): void {
    const { wind, time } = this.game;
    const bow = directionOf(boatHeading);
    const forward = lerp(-0.6, 2.5, this.raised);
    const target = new THREE.Vector3(
      boat.x + wind.x * 8 * this.raised + bow.x * forward,
      boat.y + lerp(1, 7.4 + Math.sin(time * 1.7) * 0.5, this.raised),
      boat.z + wind.z * 8 * this.raised + bow.z * forward,
    );
    const { position } = this;
    position.set(
      damp(position.x, target.x, 7, dt),
      damp(position.y, target.y, 5, dt),
      damp(position.z, target.z, 7, dt),
    );
    // The boat has been moved elsewhere, so catch up at once.
    if (position.distanceTo(boat) > LONGEST_LINE) position.copy(target);
    this.canopy.position.copy(position);
    this.canopy.scale.setScalar(lerp(0.45, 1, this.raised));
    const sway = Math.sin(time * 1.3) * 0.22 * this.raised;
    this.canopy.rotation.set(-0.3 * this.raised, wind.heading, sway, 'YXZ');
  }

  private trailTail(): void {
    const { wind, time } = this.game;
    this.tail.forEach((bow, i) => {
      const distance = (i + 1) * 0.75;
      const wave = Math.sin(time * 4 - i * 0.8) * 0.1 * distance;
      bow.visible = this.raised > 0.3;
      bow.position.set(
        this.position.x + wind.x * distance * 0.9 - wind.z * wave,
        this.position.y - distance * 0.42 + Math.sin(time * 3 - i) * 0.15,
        this.position.z + wind.z * distance * 0.9 + wind.x * wave,
      );
      bow.rotation.y = wind.heading + Math.sin(time * 5 - i) * 0.5;
    });
  }

  private stretchLine(boat: THREE.Vector3, boatHeading: number): void {
    const bow = directionOf(boatHeading);
    const cleat = new THREE.Vector3(boat.x + bow.x * 1.6, boat.y + 1.7, boat.z + bow.z * 1.6);
    const point = new THREE.Vector3();
    for (let i = 0; i < LINE_POINTS; i++) {
      const along = i / (LINE_POINTS - 1);
      point.lerpVectors(cleat, this.position, along);
      const sag = Math.sin(along * Math.PI) * 0.7 * this.raised;
      this.linePoints.setXYZ(i, point.x, point.y - sag, point.z);
    }
    this.linePoints.needsUpdate = true;
    this.line.visible = this.raised > 0.15;
  }
}

function createBow(color: string): THREE.Mesh {
  const bow = new ModelBuilder();
  for (const side of [1, -1]) {
    const outline = [
      [0, 0],
      [side * 0.4, 0.2],
      [side * 0.4, -0.2],
    ] as const;
    bow.extrude(outline, 0.03, color);
  }
  return bow.toMesh({ material: sharedDoubleSidedToonMaterial });
}
