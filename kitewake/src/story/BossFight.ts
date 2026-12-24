import { Vector3 } from 'three';
import { Hush } from '../enemies/Hush';
import type { GameContext } from '../game/GameContext';
import { groundDistance, headingTo } from '../math/heading';
import type { BossBar } from '../ui/BossBar';

const TRIGGER_DISTANCE = 21;
const ARENA_HEIGHT = 3;

/** The Hush: its entrance, its health bar, and what happens when it finally rings. */
export class BossFight {
  private hush: Hush | null = null;
  private readonly arena: Vector3;

  constructor(
    private readonly game: GameContext,
    private readonly bar: BossBar,
  ) {
    const { x, z } = game.terrain.island('quiet');
    this.arena = new Vector3(x, ARENA_HEIGHT, z);
  }

  get isActive(): boolean {
    return this.hush !== null;
  }

  get boss(): Hush | null {
    return this.hush;
  }

  update(): void {
    if (this.hush) this.bar.update(this.hush.health / this.hush.maxHealth);
    else if (this.isPlayerInArena) this.begin();
  }

  /** Keeps the Hush swaying while a cutscene holds everyone else still. */
  idle(): void {
    this.hush?.idle();
  }

  abandon(): void {
    this.hush?.remove();
    this.hush = null;
    this.bar.hide();
  }

  private get isPlayerInArena(): boolean {
    const { progress, player } = this.game;
    const isDue = progress.allLampsLit && !progress.isFinished && !player.isSailing;
    return isDue && groundDistance(player.position, this.arena) < TRIGGER_DISTANCE;
  }

  private begin(): void {
    const { player, enemies, audio, cinematics, camera } = this.game;
    const { x, y, z } = this.arena;
    const hush = new Hush(this.game, this.arena, () => this.win());
    this.hush = hush;
    enemies.add(hush);
    player.heading = headingTo(player.position, this.arena);
    audio.play('toll');
    const shots = [
      {
        from: new Vector3(x + player.position.x * 0.4, y + 2, z + 19),
        lookAt: new Vector3(x, y + 13, z),
        seconds: 2.6,
      },
      {
        from: new Vector3(x + 9, y + 5, z + 14),
        lookAt: new Vector3(x, y + 11, z),
        seconds: 2.2,
      },
    ];
    cinematics.play(shots, { armsRaised: false }, () => {
      hush.beginFight();
      camera.heading = headingTo(player.position, this.arena);
      player.lock.set(hush);
      this.bar.show();
    });
  }

  private win(): void {
    const { player, progress, impact, audio, projectiles, particles, cinematics, props } =
      this.game;
    const { x, y, z } = this.arena;
    this.hush = null;
    this.bar.hide();
    player.lock.release();
    progress.set('done');
    impact.freeze(0.3);
    impact.shake(1);
    audio.setMusic('end');
    audio.play('lamp');
    projectiles.clear();
    particles.burst([x, y + 3, z], 160, ['#ffe28a', '#fff', '#ff9db0', '#8fe0c0'], 24, 3);

    const home = props.lighthouse('thistle');
    const lamp = home.lampPosition;
    const lightHome = (): void => {
      home.setLit(true);
      audio.play('lamp');
      particles.burst(lamp.toArray(), 90, ['#ffe28a', '#fff'], 18, 2.8);
    };
    const { position } = player;
    const shots = [
      {
        from: position.clone().add(new Vector3(6, 3, 8)),
        lookAt: position.clone().add(new Vector3(0, 1.5, 0)),
        seconds: 3,
      },
      {
        from: lamp.clone().add(new Vector3(34, 4, 40)),
        lookAt: lamp,
        seconds: 4.5,
        onStart: lightHome,
      },
      { from: new Vector3(70, 34, 130), lookAt: new Vector3(0, 12, 0), seconds: 5 },
    ];
    cinematics.play(shots, { armsRaised: true }, () => this.epilogue());
  }

  private epilogue(): void {
    this.game.player.heal();
    this.game.save();
    this.game.cinematics.presentItem(
      'The Hush rings',
      'All it ever wanted was a clapper. Tansy left hers inside, and somewhere under the waves a very large bell is learning to be loud. The home lamp is lit. The sea is awake. Thank you for playing Kitewake.',
    );
  }
}
