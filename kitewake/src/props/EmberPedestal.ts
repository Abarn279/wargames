import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { createGlowMaterial } from '../rendering/materials';
import { ModelBuilder, placeObject, type Triple } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { createFlameGeometry } from './Brazier';
import { Prop } from './Prop';

/** Holds the lamp ember, once the warden is beaten. */
export class EmberPedestal extends Prop {
  private readonly pedestal: THREE.Mesh;
  private readonly ember: THREE.Mesh;

  constructor(
    game: GameContext,
    private readonly at: Triple,
    onTaken: () => void,
  ) {
    super(game);
    this.pedestal = new ModelBuilder()
      .cylinder(0.8, 1.1, 0.5, '#b07a6c', { at: [0, 0.25, 0] })
      .cylinder(0.4, 0.6, 0.8, '#9b6e7a', { at: [0, 0.8, 0] })
      .torus(0.42, 0.06, PALETTE.gold, { at: [0, 1.2, 0], turn: [Math.PI / 2, 0, 0] })
      .toMesh();
    this.ember = new THREE.Mesh(createFlameGeometry(), createGlowMaterial('#ffb04a'));
    this.pedestal.add(this.ember);
    this.pedestal.visible = game.progress.has('k3');
    game.scene.add(placeObject(this.pedestal, at));
    game.props.addInteractable({
      position: new THREE.Vector3(...at),
      reach: 2.6,
      label: 'Take the ember',
      activate: () => {
        game.progress.set('ember');
        onTaken();
      },
      isAvailable: () => game.progress.has('k3') && !game.progress.has('ember'),
    });
  }

  reveal(): void {
    const [x, y, z] = this.at;
    this.pedestal.visible = true;
    this.game.audio.play('chest');
    this.game.particles.burst([x, y + 1, z], 40, [PALETTE.ember, PALETTE.flame], 8);
  }

  override update(): void {
    const { time, progress } = this.game;
    this.ember.rotation.y = time;
    this.ember.position.y = 1.9 + Math.sin(time * 2) * 0.12;
    this.ember.visible = !progress.has('ember');
  }
}
