/** Camera shake, hit-stop and slow motion: the things that make a blow feel heavy. */
export class ImpactEffects {
  private shakeTime = 0;
  private freezeTime = 0;
  private slowTime = 0;

  get shakeStrength(): number {
    return Math.max(0, this.shakeTime) * 0.55;
  }

  /** Never weakens a stronger shake already under way. */
  shake(seconds: number): void {
    this.shakeTime = Math.max(this.shakeTime, seconds);
  }

  freeze(seconds: number): void {
    this.freezeTime = seconds;
  }

  slowMotion(seconds: number): void {
    this.slowTime = seconds;
  }

  /** Turns real time into game time. */
  scaleTime(realDt: number): number {
    if (this.freezeTime > 0) {
      this.freezeTime -= realDt;
      return 0;
    }
    if (this.slowTime > 0) {
      this.slowTime -= realDt;
      return realDt * 0.35;
    }
    return realDt;
  }

  settleShake(realDt: number): void {
    this.shakeTime -= realDt;
  }
}
