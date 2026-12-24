import type { Vector3 } from 'three';
import type { GameContext } from '../game/GameContext';

/** Anything placed in the world that is not a character. */
export abstract class Prop {
  constructor(protected readonly game: GameContext) {}

  /** Called every frame of game time. Most props only stand there. */
  update(_dt: number): void {}
}

/** Something the player can walk up to and use. */
export interface Interactable {
  position: Vector3;
  reach: number;
  label: string;
  activate(): void;
  /** Always available when omitted. */
  isAvailable?(): boolean;
}

/** Something the boathook can hit that is not an enemy. */
export interface Smashable {
  readonly position: Vector3;
  readonly hitRadius: number;
  readonly isGone: boolean;
  smash(): void;
}
