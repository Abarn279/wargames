import { Vector3 } from 'three';
import { Dumbbell } from '../enemies/Dumbbell';
import { Warden } from '../enemies/Warden';
import type { GameContext } from '../game/GameContext';
import { BoxCollider } from '../physics/colliders';
import { Brazier } from '../props/Brazier';
import { Bridge } from '../props/Bridge';
import { Chest } from '../props/Chest';
import { EmberPedestal } from '../props/EmberPedestal';
import { Gate } from '../props/Gate';
import type { Triple } from '../rendering/ModelBuilder';
import type { Objective } from '../story/Objectives';
import { KILN_ORIGIN } from '../story/places';
import type { CinderStair } from './CinderStair';
import { Place } from './Place';

const FLOOR_THICKNESS = 14;
const TILE = 4;
const RUST = '#b0583f';

/**
 * The dungeon under the Cinder Stair, running north from its door: a guard room,
 * a pit crossed by lighting three braziers, and the warden's hall.
 */
export class Kiln extends Place {
  private readonly firstGate: Gate;
  private readonly secondGate: Gate;
  private readonly bridge: Bridge;
  private readonly ember: EmberPedestal;
  private readonly puzzleBraziers: Brazier[];

  constructor(
    game: GameContext,
    private readonly cinderStair: CinderStair,
  ) {
    super(game);
    const { props, progress } = game;
    const isSolved = progress.has('k2');
    this.buildRooms();
    this.firstGate = props.add(
      new Gate(game, { at: this.at(0, -10), width: 5, open: progress.has('k1') }),
    );
    this.secondGate = props.add(new Gate(game, { at: this.at(0, -42), width: 5, open: isSolved }));
    const [bridgeX, , bridgeZ] = this.at(0, -26);
    this.bridge = props.add(new Bridge(game, bridgeX, bridgeZ, isSolved));
    this.puzzleBraziers = [this.at(6, -13), this.at(-8, -25), this.at(8, -29)].map((at) =>
      props.add(new Brazier(game, { at, lit: isSolved, onLit: () => this.checkBraziers() })),
    );
    this.ember = props.add(
      new EmberPedestal(game, this.at(0, -63), () => this.carryEmberOutside()),
    );
    props.add(
      new Chest(game, {
        flag: 'flare',
        at: this.at(-6, -14),
        heading: Math.PI / 2,
        loot: 'flare',
      }),
    );
    this.postEnemies();
    this.finishScenery();
  }

  objective(): Objective {
    const { progress } = this.game;
    let text = 'Take the ember';
    if (!progress.has('k1')) text = 'Clear the room';
    else if (!progress.has('flare')) text = 'Search the kiln';
    else if (!progress.has('k2')) text = 'Light all three braziers';
    else if (!progress.has('k3')) text = 'Defeat the kiln warden';
    return { text, markers: [] };
  }

  private at(localX: number, localZ: number, y = 0): Triple {
    return [KILN_ORIGIN.x + localX, y, KILN_ORIGIN.z + localZ];
  }

  // ----- architecture -----

  private buildRooms(): void {
    // Guard room, near bank, far bank, warden's hall, and two ledges in the pit.
    this.layFloor(0, 0, 20, 20);
    this.layFloor(0, -14, 20, 8);
    this.layFloor(0, -38, 20, 8);
    this.layFloor(0, -56, 28, 28);
    this.layFloor(-8, -25, 3, 3);
    this.layFloor(8, -29, 3, 3);

    this.raiseWall(-10.5, -16, 1, 54);
    this.raiseWall(10.5, -16, 1, 54);
    this.raiseWall(0, 10.5, 22, 1);
    for (const doorway of [-10, -42]) {
      this.raiseWall(-6.5, doorway, 8, 1);
      this.raiseWall(6.5, doorway, 8, 1);
    }
    this.raiseWall(-14.5, -56, 1, 29);
    this.raiseWall(14.5, -56, 1, 29);
    this.raiseWall(0, -70.5, 30, 1);
    this.raiseWall(-12, -42, 5, 1);
    this.raiseWall(12, -42, 5, 1);

    this.lightCorners();
    this.addExit();
  }

  private layFloor(x: number, z: number, width: number, depth: number): void {
    const top = -0.02;
    this.scenery.box(width, FLOOR_THICKNESS, depth, '#7a5268', {
      at: this.at(x, z, top - FLOOR_THICKNESS / 2),
    });
    const columns = Math.round(width / TILE);
    const rows = Math.round(depth / TILE);
    const [tileWidth, tileDepth] = [width / columns, depth / rows];
    for (let column = 0; column < columns; column++) {
      for (let row = 0; row < rows; row++) {
        const color = (column + row) % 2 ? '#8d6272' : '#9b6e7a';
        const tileX = x - width / 2 + (column + 0.5) * tileWidth;
        const tileZ = z - depth / 2 + (row + 0.5) * tileDepth;
        const at = this.at(tileX, tileZ, -0.13);
        this.scenery.box(tileWidth - 0.12, 0.3, tileDepth - 0.12, color, { at });
      }
    }
    this.addBlock(x, z, width, FLOOR_THICKNESS, depth, -FLOOR_THICKNESS);
  }

  private raiseWall(x: number, z: number, width: number, depth: number): void {
    const trim = '#b07a6c';
    this.scenery
      .box(width, 20, depth, '#6b4660', { at: this.at(x, z, -3) })
      .box(width + 0.3, 0.6, depth + 0.3, trim, { at: this.at(x, z, 7.1) })
      .box(width + 0.2, 0.4, depth + 0.2, trim, { at: this.at(x, z, 0.9) });
    this.addBlock(x, z, width, 40, depth, -FLOOR_THICKNESS);
  }

  private addBlock(
    x: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    bottom: number,
  ): void {
    const [worldX, , worldZ] = this.at(x, z);
    this.game.collision.add(new BoxCollider(worldX, bottom, worldZ, { width, height, depth }));
  }

  private lightCorners(): void {
    const { game } = this;
    const corners = [
      [8.6, 8],
      [8.6, -8],
      [12.5, -44],
      [12.5, -68],
    ];
    for (const [x, z] of corners) {
      game.props.add(new Brazier(game, { at: this.at(-x, z), lit: true }));
      game.props.add(new Brazier(game, { at: this.at(x, z), lit: true }));
    }
  }

  private addExit(): void {
    const { props, journey } = this.game;
    this.scenery.box(3.2, 3.8, 0.3, '#241828', { at: this.at(0, 9.95, 1.9) });
    props.addInteractable({
      position: new Vector3(...this.at(0, 9)),
      reach: 2,
      label: 'Leave the kiln',
      activate: () => journey.travelTo(this.cinderStair.doorstep, 0),
    });
  }

  // ----- events -----

  private postEnemies(): void {
    const { game } = this;
    const [x, , z] = this.at(0, 0);
    game.enemies.addCamp({
      centre: { x, z },
      radius: 13,
      flag: 'k1',
      spawn: () => [
        new Dumbbell(game, this.at(-5, -5), RUST),
        new Dumbbell(game, this.at(5, -5), RUST),
        new Dumbbell(game, this.at(0, -7), RUST),
      ],
      onCleared: () => this.firstGate.open(),
    });
    game.enemies.addCamp({
      centre: { x, z: z - 56 },
      radius: 11,
      flag: 'k3',
      spawn: () => {
        this.secondGate.close();
        game.hud.toast('The kiln warden wakes.');
        return [new Warden(game, this.at(0, -62))];
      },
      onCleared: () => {
        this.ember.reveal();
        this.secondGate.open();
      },
      onAbandoned: () => this.secondGate.open(),
    });
  }

  private checkBraziers(): void {
    const { progress, impact, audio, hud } = this.game;
    if (progress.has('k2') || !this.puzzleBraziers.every((brazier) => brazier.isLit)) return;
    progress.set('k2');
    this.bridge.raise();
    this.secondGate.open();
    impact.shake(0.5);
    audio.play('gate');
    hud.toast('The kiln remembers how to breathe. A bridge rises.');
  }

  private carryEmberOutside(): void {
    this.game.save();
    this.game.journey.travelTo(this.cinderStair.summit, Math.PI, this.cinderStair.land.name);
  }
}
