import type { GameContext } from '../game/GameContext';
import type { WindRose } from '../ui/WindRose';
import { isInterior } from '../world/Terrain';
import type { Player } from './Player';

/** Choosing a wind: ring to begin, point, and ring again. Time slows while pointing. */
export class WeatherBell {
  private aiming = false;
  /** Letting go of the touch stick rings the bell, but only once it has been pushed. */
  private hasPointed = false;
  private heading = 0;

  constructor(
    private readonly game: GameContext,
    private readonly player: Player,
    private readonly rose: WindRose,
  ) {}

  get isAiming(): boolean {
    return this.aiming;
  }

  /** Starts aiming if the bell was just rung. Returns whether it did. */
  tryBegin(): boolean {
    const { controls, progress, hud, wind } = this.game;
    if (!controls.consume('bell') || !progress.has('bell') || !this.player.canRingBell)
      return false;
    if (isInterior(this.player.position)) {
      hud.toast('No wind reaches down here.');
      return false;
    }
    this.aiming = true;
    this.hasPointed = false;
    this.heading = wind.targetHeading;
    controls.forgetPresses();
    this.rose.show(controls.usingTouch);
    return true;
  }

  updateAim(): void {
    const { controls, camera } = this.game;
    const stick = controls.readStick();
    if (stick.length > 0.5) {
      this.heading = camera.heading + Math.atan2(-stick.x, stick.y);
      this.hasPointed = true;
    }
    this.rose.point(this.heading - camera.heading);
    const letGo = controls.consume('stickReleased') && this.hasPointed;
    if (controls.consumeAny('roll', 'pause')) this.stopAiming();
    else if (controls.consumeAny('bell', 'attack', 'use', 'jump') || letGo) this.ring();
  }

  private stopAiming(): void {
    this.aiming = false;
    this.rose.hide();
  }

  private ring(): void {
    this.stopAiming();
    const { wind, audio, particles } = this.game;
    wind.turnTo(this.heading);
    audio.play('bell');
    setTimeout(() => audio.play('gust'), 300);
    const { x, y, z } = this.player.position;
    particles.ring([x, y + 0.5, z], 9, '#fff3c4', 0.8);
    particles.ring([x, y + 0.5, z], 5, '#f2b03d', 0.6);
    this.player.standStill();
  }
}
