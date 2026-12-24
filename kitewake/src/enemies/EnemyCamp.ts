import type { GameContext } from '../game/GameContext';
import type { StoryFlag } from '../game/Progress';
import { groundDistance, type GroundPoint } from '../math/heading';
import type { Enemy } from './Enemy';

const SLEEP_MARGIN = 45;
const RETURN_SECONDS = 90;

export interface EnemyCampOptions {
  centre: GroundPoint;
  /** The camp wakes when the player comes this close. */
  radius: number;
  spawn: () => Enemy[];
  /** Once cleared, a flagged camp never comes back. */
  flag?: StoryFlag;
  isActive?: () => boolean;
  onCleared?: () => void;
  /** Called when the player leaves or falls before clearing the camp. */
  onAbandoned?: () => void;
}

/** A group of enemies that exists only while the player is about. */
export class EnemyCamp {
  private enemies: Enemy[] | null = null;
  private returnsAt = 0;

  constructor(
    private readonly game: GameContext,
    private readonly options: EnemyCampOptions,
  ) {}

  update(): void {
    const distance = groundDistance(this.game.player.position, this.options.centre);
    if (!this.enemies) {
      if (distance < this.options.radius && this.mayWake()) this.wake();
    } else if (this.enemies.every((enemy) => enemy.isDead)) {
      this.markCleared();
    } else if (distance > this.options.radius + SLEEP_MARGIN) {
      this.sleep();
    }
  }

  sleep(): void {
    if (!this.enemies) return;
    for (const enemy of this.enemies) if (!enemy.isDead) enemy.remove();
    this.enemies = null;
    this.options.onAbandoned?.();
  }

  private mayWake(): boolean {
    const { flag, isActive } = this.options;
    if (flag && this.game.progress.has(flag)) return false;
    return this.game.time >= this.returnsAt && (isActive?.() ?? true);
  }

  private wake(): void {
    this.enemies = this.options.spawn();
    for (const enemy of this.enemies) {
      const { x, y, z } = enemy.position;
      this.game.enemies.add(enemy);
      this.game.particles.burst([x, y + 0.5, z], 6, ['#2a1a35'], 3);
    }
  }

  private markCleared(): void {
    this.enemies = null;
    this.returnsAt = this.game.time + RETURN_SECONDS;
    if (this.options.flag) this.game.progress.set(this.options.flag);
    this.options.onCleared?.();
    this.game.save();
  }
}
