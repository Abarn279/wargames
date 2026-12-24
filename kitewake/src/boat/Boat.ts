import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { directionOf, groundDistance, wrapAngle, type GroundPoint } from '../math/heading';
import { clamp, damp, lerp, randomBetween } from '../math/scalar';
import { PALETTE } from '../rendering/palette';
import { createHullModel } from './hullModel';
import { TowKite } from './TowKite';

const EDGE_OF_CHART = 670;
const WALL_OF_SILENCE_RADIUS = 112;
const DRAUGHT = -0.6;
const SILK_KITE_BONUS = 1.4;
const TITLE_SCREEN_SPEED = 3.2;
const REVERSE_SPEED = -2.5;

/** How the sailor is steering this frame. */
interface Helm {
  speed: number;
  turn: number;
}

/** Thimble, the skiff. Her speed depends on how closely she follows the wind. */
export class Boat {
  readonly position = new THREE.Vector3();
  heading = Math.PI;
  speed = 0;

  private readonly hull = createHullModel();
  private readonly kite: TowKite;
  private roll = 0;

  constructor(private readonly game: GameContext) {
    this.kite = new TowKite(game);
    game.scene.add(this.hull);
  }

  /** 0 when the kite is stowed, 1 when it is pulling. */
  get kiteHeight(): number {
    return this.kite.height;
  }

  moorAt(point: GroundPoint, heading: number): void {
    this.position.set(point.x, 0, point.z);
    this.heading = heading;
    this.speed = 0;
  }

  update(dt: number): void {
    const helm = this.readHelm();
    this.speed = damp(this.speed, helm.speed, helm.speed > this.speed ? 0.9 : 1.1, dt);
    this.heading += helm.turn * dt * clamp(0.35 + Math.abs(this.speed) / 14);
    this.advance(dt);
    this.stayWithinTheChart();
    this.rideTheWaves(dt, helm.turn);
    this.kite.update(dt, this.position, this.heading, this.game.player.isSailing && helm.speed > 0);
    this.throwSpray(dt);
    this.game.audio.setSurfLoudness(0.06 + clamp(this.speed / 20) * 0.1);
  }

  private readHelm(): Helm {
    const { player, controls, camera } = this.game;
    if (this.game.isOnTitleScreen) return { speed: TITLE_SCREEN_SPEED, turn: 0 };
    if (!player.isSailing || !this.game.isPlaying) return { speed: 0, turn: 0 };
    const stick = controls.readStick();
    if (stick.length <= 0.15) return { speed: 0, turn: 0 };
    const course = camera.heading + Math.atan2(-stick.x, stick.y);
    const correction = wrapAngle(course - this.heading);
    if (Math.abs(correction) > 2.5) return { speed: REVERSE_SPEED, turn: 0 };
    return {
      speed: this.speedUnderKite() * stick.length,
      turn: clamp(correction * 1.8, -1.15, 1.15),
    };
  }

  private speedUnderKite(): number {
    const alignment = this.game.wind.alignment(directionOf(this.heading));
    if (alignment < -0.5) {
      this.game.hud.hint(
        'tack',
        'You are sailing into the wind. Ring your bell to turn it behind you.',
      );
    }
    let speed = 5.5;
    if (alignment > 0.5) speed = lerp(15, 21, (alignment - 0.5) * 2);
    else if (alignment > -0.4) speed = lerp(8, 15, (alignment + 0.4) / 0.9);
    return speed * (this.game.progress.has('sail') ? SILK_KITE_BONUS : 1);
  }

  private advance(dt: number): void {
    const { terrain, collision, impact, audio } = this.game;
    const bow = directionOf(this.heading);
    const next = {
      x: this.position.x + bow.x * this.speed * dt,
      z: this.position.z + bow.z * this.speed * dt,
    };
    const scraped = collision.pushOut(next, 1.5, -0.5, 0.8);
    const reach = 2.4 * (Math.sign(this.speed) || 1);
    const depthAhead = terrain.heightAt(next.x + bow.x * reach, next.z + bow.z * reach);
    if (depthAhead > -0.5 || terrain.heightAt(next.x, next.z) > DRAUGHT) {
      if (Math.abs(this.speed) > 6) {
        impact.shake(0.2);
        audio.play('land');
      }
      this.speed *= -0.25;
    } else {
      this.position.x = next.x;
      this.position.z = next.z;
    }
    if (scraped) this.speed *= 0.9;
    this.floatOffTheBeach(dt);
  }

  private floatOffTheBeach(dt: number): void {
    const { terrain } = this.game;
    if (terrain.heightAt(this.position.x, this.position.z) <= DRAUGHT) return;
    const island = terrain.islandAt(this.position);
    if (!island) return;
    const distance = groundDistance(island, this.position) || 1;
    this.position.x += ((this.position.x - island.x) / distance) * 3 * dt;
    this.position.z += ((this.position.z - island.z) / distance) * 3 * dt;
  }

  private stayWithinTheChart(): void {
    const { hud, progress, terrain } = this.game;
    const fromHome = Math.hypot(this.position.x, this.position.z);
    if (fromHome > EDGE_OF_CHART) {
      this.position.x *= EDGE_OF_CHART / fromHome;
      this.position.z *= EDGE_OF_CHART / fromHome;
      hud.hint('edge', 'Past here the charts are blank. Better turn back.');
    }
    if (progress.allLampsLit) return;
    const quiet = terrain.island('quiet');
    const distance = groundDistance(quiet, this.position);
    if (distance >= WALL_OF_SILENCE_RADIUS) return;
    const outwards = WALL_OF_SILENCE_RADIUS / (distance || 1);
    this.position.x = quiet.x + (this.position.x - quiet.x) * outwards;
    this.position.z = quiet.z + (this.position.z - quiet.z) * outwards;
    this.speed *= 0.9;
    hud.hint(
      'wall',
      'A wall of silence. The kite falls slack against it. Three lamps would cut through.',
    );
  }

  private rideTheWaves(dt: number, turn: number): void {
    const { sea } = this.game;
    const { x, z } = this.position;
    const bow = directionOf(this.heading);
    const here = sea.heightAt(x, z);
    const atBow = sea.heightAt(x + bow.x * 2, z + bow.z * 2);
    const abeam = sea.heightAt(x - bow.z * 1.6, z + bow.x * 1.6);
    this.position.y = damp(this.position.y, here + 0.1, 9, dt);
    this.roll = damp(this.roll, -turn * 0.16 * clamp(this.speed / 12), 4, dt);
    this.hull.position.copy(this.position);
    this.hull.rotation.set(
      -Math.atan2(atBow - here, 2) * 0.8 - clamp(this.speed / 20) * 0.07,
      this.heading,
      Math.atan2(here - abeam, 1.6) * 0.6 + this.roll,
      'YXZ',
    );
  }

  private throwSpray(dt: number): void {
    if (this.speed <= 3 || Math.random() >= dt * this.speed * 2.4) return;
    const { x, y, z } = this.position;
    const bow = directionOf(this.heading);
    for (const side of [-1, 1]) {
      const across = { x: -bow.z * side, z: bow.x * side };
      this.game.particles.emit(
        [x + bow.x * 2 + across.x * 0.7, y + 0.25, z + bow.z * 2 + across.z * 0.7],
        {
          velocity: [
            across.x * 3 + randomBetween(-1, 1),
            (randomBetween(1, 3) * this.speed) / 14,
            across.z * 3 + randomBetween(-1, 1),
          ],
          color: PALETTE.foam,
          seconds: 0.6,
          size: 1.4,
          gravity: 9,
        },
      );
    }
  }
}
