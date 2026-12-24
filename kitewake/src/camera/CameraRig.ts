import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { dampAngle, directionOf, wrapAngle } from '../math/heading';
import { clamp, damp, randomBetween } from '../math/scalar';
import { isInterior } from '../world/Terrain';

const RESTING_PITCH = 0.3;
const LOWEST_PITCH = -0.25;
const HIGHEST_PITCH = 1.15;
const TURN_SPEED = 0.0032;
const TILT_SPEED = 0.0026;
/** After the player looks around, the camera leaves them to it for this long. */
const MANUAL_SECONDS = 1.3;
const SIGHT_SAMPLES = 14;
const CLOSEST = 1.3;

/** Follows the player, frames locked targets, and steps aside for cutscenes. */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1600);
  /** Horizontal direction of view. Movement is relative to it. */
  heading = Math.PI;

  private pitch = RESTING_PITCH;
  private distance = 6.8;
  /** Actual distance, shortened by walls. */
  private clearDistance = 6.8;
  private readonly focus = new THREE.Vector3();
  private manualSeconds = 0;
  private lift = 0;
  private shouldSnap = true;

  constructor(private readonly game: GameContext) {}

  private get isPortrait(): boolean {
    return innerWidth < innerHeight;
  }

  resize(width: number, height: number): void {
    this.camera.aspect = width / height;
    this.camera.fov = width < height ? 70 : 55;
    this.camera.updateProjectionMatrix();
  }

  /** Turns to a heading, and is free to follow at once. */
  lookAlong(heading: number): void {
    this.heading = heading;
    this.manualSeconds = 0;
  }

  /** Jumps to the player on the next frame instead of gliding there. */
  snap(): void {
    this.pitch = RESTING_PITCH;
    this.shouldSnap = true;
  }

  update(dt: number): void {
    const look = this.game.controls.takeLook();
    const { currentShot } = this.game.cinematics;
    if (currentShot) this.filmShot(currentShot.from, currentShot.lookAt);
    else if (this.game.isOnTitleScreen) this.filmTitle();
    else this.followPlayer(dt, look);
  }

  private filmShot(from: THREE.Vector3, lookAt: THREE.Vector3): void {
    const { cinematics, terrain } = this.game;
    const { position } = this.camera;
    position.copy(from);
    position.x += Math.sin(cinematics.shotSeconds * 0.5) * 0.6;
    position.y = Math.max(position.y, terrain.heightAt(position.x, position.z) + 1);
    this.camera.lookAt(lookAt);
    this.shouldSnap = true;
  }

  /** Sails ahead of Thimble. On wide screens the boat is kept clear of the title. */
  private filmTitle(): void {
    const { boat, time } = this.game;
    const side = directionOf(boat.heading + 2.5 + Math.sin(time * 0.05) * 0.22);
    const bow = directionOf(boat.heading);
    const { x, z } = boat.position;
    const aside = this.isPortrait ? 0 : 4.5;
    this.camera.position.set(x + side.x * 10.5, 2.7, z + side.z * 10.5);
    this.camera.lookAt(x + bow.z * aside, this.isPortrait ? 5.6 : 4.9, z - bow.x * aside);
  }

  private followPlayer(dt: number, look: { x: number; y: number }): void {
    this.turnByHand(dt, look);
    this.turnByItself(dt);
    this.distance = damp(this.distance, this.chooseDistance(dt), 3, dt);
    this.moveFocus(dt);
    this.shortenPastWalls(dt);
    this.placeCamera(dt);
    this.shake(dt);
    this.camera.lookAt(this.focus);
  }

  private turnByHand(dt: number, look: { x: number; y: number }): void {
    if (this.game.isPlaying || this.game.isAimingWind) {
      this.heading -= look.x * TURN_SPEED;
      this.pitch = clamp(this.pitch + look.y * TILT_SPEED, LOWEST_PITCH, HIGHEST_PITCH);
    }
    this.manualSeconds -= dt;
    if (Math.abs(look.x) + Math.abs(look.y) > 0.5) this.manualSeconds = MANUAL_SECONDS;
  }

  private turnByItself(dt: number): void {
    const { player, boat, controls, isPlaying } = this.game;
    const { target, heading: targetHeading } = player.lock;
    if (target && targetHeading !== null) {
      this.heading = dampAngle(this.heading, targetHeading - 0.16, 4.5, dt);
      this.pitch = damp(this.pitch, target.isBoss ? 0.12 : 0.32, 2, dt);
      return;
    }
    if (this.manualSeconds > 0 || !isPlaying || controls.readStick().length <= 0.2) return;
    const behind = player.isAboard ? boat.heading : player.travelHeading;
    // Running towards the camera should not spin it round.
    const isComingCloser = Math.abs(wrapAngle(behind - this.heading)) >= 2.3;
    const rate = player.isAboard ? 1.5 : 0.85;
    if (!isComingCloser) this.heading = dampAngle(this.heading, behind, rate, dt);
    if (player.isAboard) this.pitch = damp(this.pitch, 0.22, 1, dt);
  }

  private chooseDistance(dt: number): number {
    const { player, bossFight, cinematics } = this.game;
    let distance = 6.6;
    if (player.isGliding) distance = 9;
    else if (player.isAboard) distance = 12.5;
    else if (bossFight.isActive) distance = 11;
    else if (isInterior(player.position)) distance = 7.4;
    if (cinematics.isPresentingItem) {
      // Round to the front, a little to one side, to see what is held up.
      distance = 3.6;
      this.heading = dampAngle(this.heading, player.heading + Math.PI - 1.3, 5, dt);
      this.pitch = damp(this.pitch, 0.12, 4, dt);
    }
    return this.isPortrait ? distance * 1.12 : distance;
  }

  private moveFocus(dt: number): void {
    const { player } = this.game;
    const { x, y, z } = player.position;
    const height = y + (player.isAboard ? 2.6 : 1.35);
    const { focus } = this;
    const isFarAway = Math.hypot(focus.x - x, focus.z - z) > 30;
    if (this.shouldSnap || isFarAway) {
      focus.set(x, height, z);
      this.shouldSnap = false;
      return;
    }
    focus.x = damp(focus.x, x, 16, dt);
    focus.z = damp(focus.z, z, 16, dt);
    focus.y = damp(focus.y, height, 9, dt);
  }

  /** Unit vector from the focus back to the camera. */
  private get backwards(): THREE.Vector3 {
    const { x, z } = directionOf(this.heading);
    const flat = Math.cos(this.pitch);
    return new THREE.Vector3(-x * flat, Math.sin(this.pitch), -z * flat);
  }

  private shortenPastWalls(dt: number): void {
    const { collision } = this.game;
    const { backwards } = this;
    const point = new THREE.Vector3();
    let clear = this.distance;
    for (let i = 1; i <= SIGHT_SAMPLES; i++) {
      const along = (i / SIGHT_SAMPLES) * this.distance;
      point.copy(this.focus).addScaledVector(backwards, along);
      if (!collision.blocksSight(point.x, point.y, point.z)) continue;
      clear = Math.max(CLOSEST, along - 0.6);
      break;
    }
    // Pull in at once, but ease back out.
    const isCloser = clear < this.clearDistance;
    this.clearDistance = isCloser ? clear : damp(this.clearDistance, clear, 4, dt);
  }

  private placeCamera(dt: number): void {
    const { position } = this.camera;
    position.copy(this.focus).addScaledVector(this.backwards, this.clearDistance);
    if (isInterior(this.game.player.position)) return;
    const { terrain, sea } = this.game;
    const { x, z } = position;
    const lowest = Math.max(terrain.heightAt(x, z) + 0.6, sea.heightAt(x, z) + 0.5);
    this.lift = damp(this.lift, Math.max(0, lowest - position.y), 8, dt);
    position.y = Math.max(position.y + this.lift, lowest - 0.3);
  }

  private shake(dt: number): void {
    const { impact } = this.game;
    const strength = impact.shakeStrength;
    impact.settleShake(dt);
    this.camera.position.x += randomBetween(-strength, strength);
    this.camera.position.y += randomBetween(-strength, strength);
  }
}
