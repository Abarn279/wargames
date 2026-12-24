import type { GameContext } from '../../game/GameContext';
import type { GroundPoint } from '../../math/heading';
import type { Player } from '../Player';
import type { Pose } from '../Pose';

/** What the stick is asking for, in world terms. */
export interface MoveIntent {
  /** Direction scaled by how far the stick is pushed. */
  x: number;
  z: number;
  strength: number;
  heading: number;
  isMoving: boolean;
}

export const STANDING_STILL: Readonly<GroundPoint> = { x: 0, z: 0 };

/**
 * One thing the player can be in the middle of doing. A state decides how fast to
 * move, how to look, and which state comes next. A new instance is made each time.
 */
export abstract class PlayerState {
  /** Seconds since this state began. */
  elapsed = 0;
  /** False when something else moves the player: a boat, or a cutscene. */
  readonly isOnFoot: boolean = true;
  /** False while floating. */
  readonly feelsGravity: boolean = true;

  constructor(
    protected readonly game: GameContext,
    protected readonly player: Player,
  ) {}

  enter(): void {}

  /** Advances the state, and returns the ground velocity to move at. */
  abstract update(dt: number, intent: MoveIntent): GroundPoint;

  /** Joints that differ from standing still. */
  abstract pose(): Partial<Pose>;
}
