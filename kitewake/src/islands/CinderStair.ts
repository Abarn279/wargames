import { Vector3 } from 'three';
import { Dumbbell } from '../enemies/Dumbbell';
import { Snuffer } from '../enemies/Snuffer';
import type { GameContext } from '../game/GameContext';
import { SeededRandom } from '../math/random';
import { TAU } from '../math/scalar';
import { PostCollider } from '../physics/colliders';
import { Brazier } from '../props/Brazier';
import { Chest } from '../props/Chest';
import { Lighthouse } from '../props/Lighthouse';
import { ModelBuilder, type Triple } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import type { Objective } from '../story/Objectives';
import { KILN_ENTRANCE } from '../story/places';
import { Island, type LocalPoint } from './Island';

const KILN_DOOR: LocalPoint = [-4, 20];
const RUST = '#b0583f';

/** Steep, volcanic, and hollow: the kiln lies underneath. */
export class CinderStair extends Island {
  constructor(game: GameContext) {
    super(game, 'cinder');
  }

  /** Just outside the kiln's door. */
  get doorstep(): Triple {
    const [x, y, z] = this.at(...KILN_DOOR);
    return [x, y, z + 3];
  }

  /** Beside the lighthouse, where the ember is wanted. */
  get summit(): Triple {
    return this.at(-6, -7);
  }

  override objective(): Objective | null {
    const { progress } = this.game;
    if (progress.isLampLit('cinder')) return null;
    if (progress.has('ember')) {
      const markers = [this.marker(-6, -8, 'Lamp', 4)];
      return { text: 'Carry the ember to the lighthouse', markers };
    }
    return { text: 'Find the kiln', markers: [this.marker(-4, 21, 'Kiln', 5)] };
  }

  protected furnish(): void {
    const { game, scenery } = this;
    game.props.add(
      new Lighthouse(game, scenery, {
        island: 'cinder',
        at: this.at(-6, -13),
        stripe: '#e0683a',
        height: 14,
      }),
    );
    this.addLampSwitch('cinder', -6, -8.2);
    this.clearings.push([-4, 21, 7], [24, 26, 6], [22, 5, 7], [-16, 1, 7], [-6, -10, 11]);
    this.plantTrees({ count: 20, kind: 'ember', seed: 31, innerRadius: 14 });
    this.scatterRocks(34, 8, '#5c4a6b');
    this.growGrass(420, ['#c9683c', '#f2b35e'], 33);
    this.raiseBasaltColumns();
    this.buildKilnDoor();
    this.postEnemies();
    game.props.add(
      new Chest(game, {
        flag: 'c_cinder',
        at: this.at(11, -12),
        heading: -1.2,
        loot: { shells: 20 },
      }),
    );
    this.placePots([-10, 23], [2, 23], [3, 24]);
  }

  private raiseBasaltColumns(): void {
    const random = new SeededRandom(4);
    for (let i = 0; i < 46; i++) {
      const angle = random.next() * TAU;
      const distance = 38 + random.next() * 24;
      const localX = Math.cos(angle) * distance;
      const localZ = Math.sin(angle) * distance;
      const blocksLanding = Math.hypot(localX - 32, localZ - 38) < 12;
      if (blocksLanding) continue;
      const [x, y, z] = this.at(localX, localZ);
      const height = 1 + random.next() * 4;
      if (y < -2) continue;
      const color = random.next() > 0.5 ? '#5c4a6b' : '#6e5a7c';
      const place = {
        at: [x, y + height / 2 - 0.4, z],
        turn: [0, random.next(), 0],
      } as const;
      this.scenery.cylinder(1, 1, height, color, place, 6);
      this.game.collision.add(new PostCollider(x, z, 0.95, y - 2, y + height - 0.4));
    }
  }

  private buildKilnDoor(): void {
    const { game } = this;
    const door = this.at(...KILN_DOOR);
    const [x, y, z] = door;
    const trim = '#8c7480';
    const flame = [
      [0, 0],
      [0.5, 0.1],
      [0.4, 0.6],
      [0.12, 1],
      [0, 1.2],
    ] as const;
    const porch = new ModelBuilder()
      .box(5.4, 5.4, 3, '#6e5a7c', { at: [0, 2.4, -2] })
      .box(3, 3.4, 0.3, '#241828', { at: [0, 1.7, -0.42] })
      .box(0.7, 4, 0.7, trim, { at: [-1.8, 2, -0.4] })
      .box(0.7, 4, 0.7, trim, { at: [1.8, 2, -0.4] })
      .box(4.8, 0.7, 0.9, trim, { at: [0, 4.1, -0.4] })
      .lathe(flame, PALETTE.ember, { at: [0, 4.5, -0.3] });
    this.addBuilding(porch, door);
    this.addBlock([x, y, z - 2], 5.4, 6, 3);
    for (const side of [-3.4, 3.4]) {
      game.props.add(new Brazier(game, { at: [x + side, y, z + 0.6], lit: true }));
    }
    game.props.addInteractable({
      position: new Vector3(x, y, z + 1),
      reach: 2.8,
      label: 'Enter the kiln',
      activate: () => game.journey.travelTo(KILN_ENTRANCE, Math.PI, 'The Old Kiln'),
    });
  }

  private postEnemies(): void {
    const { game } = this;
    this.addCamp([12, 27], 34, {
      spawn: () => [
        new Dumbbell(game, this.at(10, 26), RUST),
        new Dumbbell(game, this.at(15, 22), RUST),
        new Snuffer(game, this.at(4, 30)),
      ],
    });
    this.addCamp([4, 2], 17, {
      spawn: () => [
        new Dumbbell(game, this.at(4, 8), RUST),
        new Dumbbell(game, this.at(-12, 9), RUST),
      ],
    });
  }
}
