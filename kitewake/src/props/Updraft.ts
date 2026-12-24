import type { GameContext } from '../game/GameContext';
import { groundDistance, type GroundPoint } from '../math/heading';
import { randomBetween, TAU } from '../math/scalar';
import type { ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { Prop } from './Prop';

const VISIBLE_DISTANCE = 90;

export interface UpdraftOptions {
  x: number;
  z: number;
  radius: number;
  /** Height at which the lift gives out. */
  top: number;
  isBlowing?: boolean;
}

/** A column of rising air above two rings set in the ground. */
export class Updraft extends Prop implements GroundPoint {
  readonly x: number;
  readonly z: number;
  isBlowing: boolean;

  private readonly radius: number;
  private readonly top: number;
  private readonly groundY: number;

  constructor(game: GameContext, scenery: ModelBuilder, options: UpdraftOptions) {
    super(game);
    ({ x: this.x, z: this.z, radius: this.radius, top: this.top } = options);
    this.isBlowing = options.isBlowing ?? true;
    this.groundY = game.terrain.heightAt(this.x, this.z);
    const at = [this.x, this.groundY + 0.1, this.z] as const;
    const turn = [Math.PI / 2, 0, 0] as const;
    scenery.torus(this.radius * 0.8, 0.25, PALETTE.gold, { at, turn });
    scenery.torus(this.radius * 0.45, 0.16, PALETTE.stone, { at, turn });
    game.props.updrafts.push(this);
  }

  lifts({ x, y, z }: { x: number; y: number; z: number }): boolean {
    const isInColumn = y > -1 && y < this.top && groundDistance(this, { x, z }) < this.radius;
    return this.isBlowing && isInColumn;
  }

  override update(): void {
    if (!this.isBlowing || Math.random() > 0.5) return;
    if (groundDistance(this, this.game.player.position) > VISIBLE_DISTANCE) return;
    const angle = randomBetween(0, TAU);
    const distance = randomBetween(0, this.radius);
    this.game.particles.emit(
      [
        this.x + Math.sin(angle) * distance,
        this.groundY + 0.3,
        this.z + Math.cos(angle) * distance,
      ],
      {
        velocity: [0, randomBetween(10, 15), 0],
        color: '#fffbe0',
        seconds: 1.6,
        size: 1.1,
        gravity: 0,
      },
    );
  }
}
