import { dampAngle, type GroundPoint } from '../math/heading';
import { shaderGlobals } from '../rendering/shaderGlobals';

/** Which way the wind blows. It swings round smoothly when the weather bell is rung. */
export class Wind {
  /** Unit vector the wind blows towards. Shared with the shaders, where y means z. */
  private readonly vector = shaderGlobals.wind.value;
  private target = 0;

  get x(): number {
    return this.vector.x;
  }

  get z(): number {
    return this.vector.y;
  }

  get heading(): number {
    return Math.atan2(this.x, this.z);
  }

  /** Where it is turning to. */
  get targetHeading(): number {
    return this.target;
  }

  /** 1 when blowing along the direction, -1 when blowing against it. */
  alignment(direction: GroundPoint): number {
    return this.x * direction.x + this.z * direction.z;
  }

  turnTo(heading: number): void {
    this.target = heading;
  }

  setImmediately(heading: number): void {
    this.target = heading;
    this.vector.set(Math.sin(heading), Math.cos(heading));
  }

  update(dt: number): void {
    const heading = dampAngle(this.heading, this.target, 2.2, dt);
    this.vector.set(Math.sin(heading), Math.cos(heading));
  }
}
