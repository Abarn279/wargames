import { Vector3 } from 'three';
import type { GameContext } from '../game/GameContext';
import { directionOf, headingTo } from '../math/heading';
import { PALETTE } from '../rendering/palette';
import type { LampIslandId } from '../world/islandSpecs';
import { speech } from './dialogue';
import { TREASURE_CARDS, type Loot, type Treasure } from './loot';

const LAMP_LIT_TEXT: Record<number, string> = {
  1: 'Some of the sea\u2019s colour comes back, and a low note under the waves. Two lamps to go. Your lantern gains a flame.',
  2: 'There is a pulse in the water again. One lamp to go. Your lantern gains a flame.',
  3: 'Three lamps burn, and the sea remembers its whole song. To the north, the wall of silence comes down. Your lantern gains a flame.',
};

/** Events that move the story along: finding things, buying things, lighting lamps. */
export class Story {
  constructor(private readonly game: GameContext) {}

  giveLoot(loot: Loot): void {
    if (typeof loot === 'string') this.giveTreasure(loot);
    else this.giveShells(loot.shells);
    this.game.hud.refresh();
    this.game.save();
  }

  buy(price: number, goods: 'flask' | 'sail' | 'brass'): void {
    const { progress, dialogue } = this.game;
    if (progress.shells < price) {
      const refusal =
        'You are a few shells short. Try the grass, the barrels, or anything that explodes when struck.';
      dialogue.open(speech('Oddo', refusal));
      return;
    }
    progress.shells -= price;
    if (goods === 'flask') progress.set('oilshop');
    this.giveLoot(goods);
  }

  /** Lights an island's lamp, with some ceremony. */
  kindleLamp(id: LampIslandId): void {
    const { player, progress, enemies, props, particles, audio, impact, cinematics } = this.game;
    const lighthouse = props.lighthouse(id);
    const lamp = lighthouse.lampPosition;
    const { x, y, z } = player.position;
    const bearing = headingTo(lamp, player.position);
    player.heading = headingTo(player.position, lamp);
    enemies.scatter();
    progress.set(`lamp_${id}`);

    const around = (centre: Vector3, turn: number, distance: number, rise: number): Vector3 => {
      const direction = directionOf(bearing + turn);
      return new Vector3(
        centre.x + direction.x * distance,
        centre.y + rise,
        centre.z + direction.z * distance,
      );
    };
    const lightUp = (): void => {
      lighthouse.setLit(true);
      audio.play('lamp');
      impact.shake(0.3);
      particles.burst(lamp.toArray(), 70, [PALETTE.flame, PALETTE.ember, '#fff'], 16, 2.6);
    };
    const shots = [
      {
        from: around(player.position, 0.9, 5, 1.6),
        lookAt: new Vector3(x, y + 1.2, z),
        seconds: 1.6,
      },
      { from: around(lamp, 0.5, 24, 1), lookAt: lamp, seconds: 2.6, onStart: lightUp },
      { from: around(lamp, 1.3, 62, 14), lookAt: lamp, seconds: 4.4 },
    ];
    cinematics.play(shots, { armsRaised: true }, () => this.celebrateLamp(id));
  }

  private celebrateLamp(id: LampIslandId): void {
    const { player, cinematics, terrain, progress } = this.game;
    player.addFlame();
    this.game.save();
    const title = `${terrain.island(id).name} is lit`;
    cinematics.presentItem(title, LAMP_LIT_TEXT[progress.lampsLit]);
  }

  private giveShells(count: number): void {
    this.game.progress.shells += count;
    this.game.hud.toast(`+${count} shells`);
  }

  private giveTreasure(treasure: Treasure): void {
    const { player, progress, audio, cinematics } = this.game;
    if (treasure === 'flask') player.addFlame();
    else progress.set(treasure);
    audio.play('chest');
    const { title, text } = TREASURE_CARDS[treasure];
    cinematics.presentItem(title, text);
  }
}
