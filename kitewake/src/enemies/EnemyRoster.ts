import type { GameContext } from '../game/GameContext';
import type { Enemy } from './Enemy';
import { EnemyCamp, type EnemyCampOptions } from './EnemyCamp';

/** Every enemy that is currently awake, and the camps they come from. */
export class EnemyRoster {
  private enemies: Enemy[] = [];
  private readonly camps: EnemyCamp[] = [];

  constructor(private readonly game: GameContext) {}

  get living(): Enemy[] {
    return this.enemies.filter((enemy) => !enemy.isDead);
  }

  add(enemy: Enemy): void {
    this.enemies.push(enemy);
  }

  addCamp(options: EnemyCampOptions): void {
    this.camps.push(new EnemyCamp(this.game, options));
  }

  update(dt: number): void {
    for (const camp of this.camps) camp.update();
    this.enemies = this.living;
    for (const enemy of this.enemies) if (!enemy.isDead) enemy.update(dt);
  }

  /** Clears the field as if everyone had been beaten, so that nobody spoils a celebration. */
  scatter(): void {
    for (const enemy of this.living) enemy.remove();
  }

  /** Sends everyone away and puts the camps back to sleep. */
  dismissAll(): void {
    for (const camp of this.camps) camp.sleep();
    for (const enemy of this.living) enemy.remove();
    this.enemies = [];
  }
}
