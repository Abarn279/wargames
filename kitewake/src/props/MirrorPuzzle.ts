import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { groundDistance, headingTo, type GroundPoint } from '../math/heading';
import { createBeamMaterial, createGlowMaterial } from '../rendering/materials';
import { groupOf } from '../rendering/ModelBuilder';
import type { Brazier } from './Brazier';
import { traceBeam, type BeamSegment } from './LightBeam';
import type { Mirror } from './Mirror';
import { Prop } from './Prop';

const BEAM_HEIGHT = 3.1;
const SEGMENTS = 8;
const VISIBLE_DISTANCE = 220;
/** The lantern shines due east. */
const LANTERN_HEADING = Math.PI / 2;
const EYE_DARK = '#4a5f8c';
const EYE_LIT = '#ffe28a';

export interface MirrorPuzzleOptions {
  lantern: Brazier;
  mirrors: readonly Mirror[];
  /** Where the light has to go. */
  eye: GroundPoint;
  onSolved: () => void;
}

/** Draws the light between the mirrors, and notices when it reaches the eye. */
export class MirrorPuzzle extends Prop {
  private readonly beams = Array.from({ length: SEGMENTS }, createBeam);
  private readonly eye: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>;

  constructor(
    game: GameContext,
    private readonly options: MirrorPuzzleOptions,
  ) {
    super(game);
    const { x, z } = options.eye;
    this.eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), createGlowMaterial(EYE_DARK));
    this.eye.position.set(x, BEAM_HEIGHT, z);
    game.scene.add(this.eye, ...this.beams);
  }

  private get isSolved(): boolean {
    return this.game.progress.has('mirrorgate');
  }

  override update(): void {
    const { lantern, mirrors, eye } = this.options;
    const { player, time } = this.game;
    const isNear = groundDistance(player.position, eye) < VISIBLE_DISTANCE;
    if (!lantern.isLit || !isNear) {
      this.draw([]);
      return;
    }
    const { segments, hitsTarget } = traceBeam(lantern.position, LANTERN_HEADING, mirrors, eye);
    this.draw(segments);
    this.eye.rotation.y = time;
    this.eye.material.color.set(hitsTarget || this.isSolved ? EYE_LIT : EYE_DARK);
    if (hitsTarget && !this.isSolved) this.solve();
  }

  private draw(segments: readonly BeamSegment[]): void {
    this.beams.forEach((beam, i) => {
      const segment = segments[i];
      beam.visible = segment !== undefined;
      if (!segment) return;
      const { from, direction, length } = segment;
      beam.position.set(from.x, BEAM_HEIGHT, from.z);
      beam.rotation.y = headingTo({ x: 0, z: 0 }, direction);
      beam.scale.z = length;
    });
  }

  private solve(): void {
    const { progress, audio, impact, particles } = this.game;
    progress.set('mirrorgate');
    audio.play('chest');
    impact.shake(0.3);
    particles.burst(this.eye.position.toArray(), 40, [EYE_LIT, '#bfe9ee'], 9);
    this.options.onSolved();
    this.game.save();
  }
}

/** A bright core in a soft sleeve, one metre long and pointing south. */
function createBeam(): THREE.Group {
  const tube = (radius: number, sides: number): THREE.CylinderGeometry =>
    new THREE.CylinderGeometry(radius, radius, 1, sides).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const beam = groupOf(
    new THREE.Mesh(tube(0.09, 8), createGlowMaterial('#fffbe0')),
    new THREE.Mesh(tube(0.26, 10), createBeamMaterial('#ffd98a', 0.3)),
  );
  beam.visible = false;
  return beam;
}
