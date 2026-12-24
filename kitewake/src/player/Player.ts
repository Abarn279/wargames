import { Vector3 } from 'three';
import type { Enemy } from '../enemies/Enemy';
import type { GameContext } from '../game/GameContext';
import { dampAngle, groundDistance, headingTo, wrapAngle, type GroundPoint } from '../math/heading';
import { clamp } from '../math/scalar';
import { CharacterBody } from '../physics/CharacterBody';
import { shaderGlobals } from '../rendering/shaderGlobals';
import { isInterior } from '../world/Terrain';
import { Boathook } from './Boathook';
import { PlayerModel } from './PlayerModel';
import { STANDING } from './Pose';
import { CinematicState } from './states/CinematicState';
import { FreeState } from './states/FreeState';
import { GlideState } from './states/GlideState';
import { HurtState } from './states/HurtState';
import type { MoveIntent, PlayerState } from './states/PlayerState';
import { RollState } from './states/RollState';
import { SailState } from './states/SailState';
import { SpinState } from './states/SpinState';
import { SwimState } from './states/SwimState';
import { SwingState } from './states/SwingState';
import { PlungeState } from './states/PlungeState';
import { TargetLock } from './TargetLock';

const STARTING_HEALTH = 6;
const HEALTH_PER_FLAME = 2;

const FALL_GRAVITY = 25;
/** Holding jump makes for a higher leap. */
const LEAP_GRAVITY = 18;
const TERMINAL_SPEED = -30;
/** A jump still counts this long after running off an edge. */
const COYOTE_SECONDS = 0.1;
/** Ledges lower than this are walked down, not fallen from. */
const STEP_DOWN = 0.45;
const SLIDE_STEEPNESS = 1.35;
const SAFE_STEEPNESS = 0.5;
const FLOATING_DEPTH = 0.72;
const PIT_DEPTH = -9;

const ATTACK_BUFFER_SECONDS = 0.22;
const RECOVERY_SECONDS = 1.1;

/** Tansy: health, movement, and whichever state is in charge at the moment. */
export class Player {
  readonly body: CharacterBody;
  readonly boathook: Boathook;
  readonly lock: TargetLock;
  /** The last firm ground stood on. Saves and revivals start from here. */
  readonly safeGround = new Vector3();

  heading = 0;
  /** Ground speed and direction. The direction can differ from `heading` when locked on. */
  speed = 0;
  travelHeading = 0;
  health = STARTING_HEALTH;
  maxHealth = STARTING_HEALTH;

  private readonly model: PlayerModel;
  private state: PlayerState;
  private invulnerableSeconds = 0;
  private flashSeconds = 0;
  private attackBuffer = 0;
  private coyoteSeconds = 0;

  constructor(private readonly game: GameContext) {
    this.body = new CharacterBody(game.terrain, game.collision, 0.4);
    this.boathook = new Boathook(game, this);
    this.lock = new TargetLock(game, this);
    this.model = new PlayerModel(game.scene);
    this.state = new SailState(game, this);
  }

  // ----- what others may ask -----

  get position(): Vector3 {
    return this.body.position;
  }

  /** Where projectiles aim and hit. */
  get chest(): Vector3 {
    const { x, y, z } = this.position;
    return new Vector3(x, y + (this.isSailing ? 0.3 : 0.8), z);
  }

  get isOnFoot(): boolean {
    return this.state.isOnFoot;
  }

  get isSailing(): boolean {
    return this.state instanceof SailState;
  }

  /** On the boat, even if a cutscene has taken the helm. */
  get isAboard(): boolean {
    return this.isSailing || (this.state instanceof CinematicState && this.state.role.isAboard);
  }

  get isSwimming(): boolean {
    return this.state instanceof SwimState;
  }

  get isGliding(): boolean {
    return this.state instanceof GlideState;
  }

  get isRolling(): boolean {
    return this.state instanceof RollState;
  }

  get isSwinging(): boolean {
    const { state } = this;
    return (
      state instanceof SwingState || state instanceof PlungeState || state instanceof SpinState
    );
  }

  get canThrow(): boolean {
    return this.state instanceof FreeState || this.isSailing || this.isGliding;
  }

  get canRingBell(): boolean {
    return this.state instanceof FreeState || this.isSailing || this.isSwimming;
  }

  get canJump(): boolean {
    return this.body.grounded || this.coyoteSeconds > 0;
  }

  isIn(state: PlayerState): boolean {
    return this.state === state;
  }

  /** Height to float at here, or null where the water is too shallow to swim. */
  get waterSurface(): number | null {
    const { terrain, collision, sea } = this.game;
    const { x, y, z } = this.position;
    if (isInterior(this.position) || terrain.heightAt(x, z) >= -0.75) return null;
    if (collision.groundAt(x, z, y) >= -0.7) return null;
    return sea.heightAt(x, z) - FLOATING_DEPTH;
  }

  // ----- changes of state -----

  changeState(next: PlayerState): void {
    this.state = next;
    next.enter();
  }

  beginScene({ armsRaised }: { armsRaised: boolean }): void {
    this.changeState(new CinematicState(this.game, this, { armsRaised, isAboard: this.isAboard }));
  }

  endScene(): void {
    const StateAfter = this.isAboard ? SailState : FreeState;
    this.changeState(new StateAfter(this.game, this));
  }

  board(): void {
    this.lock.release();
    this.changeState(new SailState(this.game, this));
  }

  disembark(x: number, y: number, z: number): void {
    this.placeAt(x, y, z);
    this.body.verticalSpeed = 3;
    this.body.grounded = false;
    this.protect(0.3);
  }

  /** Puts the player on foot somewhere else, dropping whatever was going on. */
  placeAt(x: number, y: number, z: number): void {
    this.position.set(x, y, z);
    this.body.verticalSpeed = 0;
    this.speed = 0;
    this.changeState(new FreeState(this.game, this));
  }

  // ----- health -----

  /** Returns whether it hurt. Rolls avoid all damage, and early ones are rewarded. */
  hurt(amount: number, from: GroundPoint): boolean {
    const { game, state } = this;
    if (state instanceof CinematicState || !game.isPlaying) return false;
    if (this.invulnerableSeconds > 0 || this.health <= 0) return false;
    if (state instanceof RollState) {
      if (state.isSlipstream) this.slipstream();
      return false;
    }
    this.protect(RECOVERY_SECONDS);
    this.flashSeconds = 0.25;
    game.impact.shake(0.35);
    if (state.isOnFoot) {
      this.body.knock(headingTo(from, this.position), 9);
      this.changeState(new HurtState(game, this));
    }
    this.loseHealth(amount);
    return true;
  }

  loseHealth(amount: number): void {
    this.health = Math.max(0, this.health - amount);
    this.game.audio.play('hurt');
    this.game.hud.refresh();
    if (this.health === 0) this.game.journey.faint();
  }

  heal(amount = Infinity): void {
    this.health = Math.min(this.maxHealth, this.health + amount);
    this.game.hud.refresh();
  }

  addFlame(): void {
    this.maxHealth += HEALTH_PER_FLAME;
    this.heal();
  }

  restoreMaxHealth(maxHealth: number): void {
    this.maxHealth = this.health = maxHealth || STARTING_HEALTH;
  }

  /** Nothing can hurt the player for a while. */
  protect(seconds: number): void {
    this.invulnerableSeconds = seconds;
  }

  private slipstream(): void {
    this.protect(0.5);
    this.boathook.prepareRiposte();
    this.game.impact.slowMotion(0.55);
    this.game.audio.play('dodge');
    this.game.hud.toast('Slipstream! Your next strike hits triple.');
  }

  // ----- helpers for the states -----

  jump(speed: number): void {
    this.body.verticalSpeed = speed;
    this.body.grounded = false;
    this.coyoteSeconds = 0;
  }

  standStill(): void {
    if (this.state instanceof FreeState) this.speed = 0;
  }

  /** True if attack was pressed a moment ago. Presses are remembered briefly, so combos flow. */
  consumeAttack(): boolean {
    const wasPressed = this.attackBuffer > 0;
    this.attackBuffer = 0;
    return wasPressed;
  }

  turnTowards(heading: number, rate: number, dt: number): void {
    this.heading = dampAngle(this.heading, heading, rate, dt);
  }

  faceTarget(dt: number): void {
    const { heading } = this.lock;
    if (heading !== null) this.turnTowards(heading, 14, dt);
  }

  /** Swings turn towards anything close and roughly ahead, unless already locked on. */
  faceNearestEnemy(): void {
    if (this.lock.target) return;
    let nearest: Enemy | null = null;
    let nearestDistance = 3.6;
    for (const enemy of this.game.enemies.living) {
      const distance = groundDistance(enemy.position, this.position) - enemy.radius;
      const turn = wrapAngle(headingTo(this.position, enemy.position) - this.heading);
      if (distance >= nearestDistance || Math.abs(turn) >= 1.3) continue;
      nearest = enemy;
      nearestDistance = distance;
    }
    if (nearest) this.heading = headingTo(this.position, nearest.position);
  }

  // ----- every frame -----

  update(dt: number): void {
    this.countDown(dt);
    this.lock.update();
    const { state } = this;
    state.elapsed += dt;
    const velocity = state.update(dt, this.readIntent());
    if (state.isOnFoot) this.travel(velocity, dt);
    this.updateModel(dt);
  }

  private countDown(dt: number): void {
    this.invulnerableSeconds -= dt;
    this.flashSeconds -= dt;
    this.attackBuffer -= dt;
    this.boathook.update(dt);
    const { game } = this;
    if (this.isOnFoot && game.isPlaying && game.controls.consume('attack')) {
      this.attackBuffer = ATTACK_BUFFER_SECONDS;
    }
  }

  private readIntent(): MoveIntent {
    const { isPlaying, controls, camera } = this.game;
    if (!isPlaying) return { x: 0, z: 0, strength: 0, heading: this.heading, isMoving: false };
    const stick = controls.readStick();
    const heading = camera.heading + Math.atan2(-stick.x, stick.y);
    return {
      x: Math.sin(heading) * stick.length,
      z: Math.cos(heading) * stick.length,
      strength: stick.length,
      heading,
      isMoving: stick.length > 0.1,
    };
  }

  private travel(velocity: GroundPoint, dt: number): void {
    this.body.move(velocity, dt, 7);
    if (this.state.feelsGravity) {
      this.fall(dt);
      this.enterWater();
      if (isInterior(this.position) && this.position.y < PIT_DEPTH) {
        this.game.journey.climbOutOfPit();
      }
    }
    const { x, z } = this.position;
    shaderGlobals.ripple.value.set(x, this.isSwimming ? 1.4 : 0, z);
  }

  private fall(dt: number): void {
    const { body } = this;
    const wasGrounded = body.grounded;
    this.coyoteSeconds = wasGrounded ? COYOTE_SECONDS : this.coyoteSeconds - dt;
    const isLeaping = body.verticalSpeed > 0 && this.game.controls.isHeld('jump');
    const gravity = isLeaping ? LEAP_GRAVITY : FALL_GRAVITY;
    body.verticalSpeed = Math.max(body.verticalSpeed - gravity * dt, TERMINAL_SPEED);
    body.position.y += body.verticalSpeed * dt;

    // Look up by as much as we just fell, so that fast falls cannot pass through a floor.
    const ground = body.groundBelow(Math.max(0, -body.verticalSpeed * dt));
    const height = body.position.y - ground;
    const stepsDown = wasGrounded && body.verticalSpeed <= 0 && height < STEP_DOWN;
    body.grounded = height <= 0 || stepsDown;
    if (body.grounded) this.land(ground, wasGrounded, dt);
  }

  private land(ground: number, wasGrounded: boolean, dt: number): void {
    const { body, game } = this;
    const { position } = body;
    if (!wasGrounded && body.verticalSpeed < -6) {
      game.audio.play('land');
      game.particles.burst([position.x, ground + 0.1, position.z], 5, ['#f3d9a4'], 2.5);
    }
    position.y = ground;
    body.verticalSpeed = 0;
    if (this.isGliding) this.changeState(new FreeState(game, this));

    const terrainHeight = game.terrain.heightAt(position.x, position.z);
    const isOnBareGround = Math.abs(ground - terrainHeight) < 0.02;
    if (!isOnBareGround) return;
    const slope = game.terrain.slopeAt(position.x, position.z);
    if (slope.steepness > SLIDE_STEEPNESS) {
      position.x -= (slope.x / slope.steepness) * 7 * dt;
      position.z -= (slope.z / slope.steepness) * 7 * dt;
    } else if (slope.steepness < SAFE_STEEPNESS && terrainHeight > 0.3) {
      if (this.state instanceof FreeState) this.safeGround.copy(position);
    }
  }

  private enterWater(): void {
    const surface = this.waterSurface;
    if (surface === null || this.body.verticalSpeed > 0) return;
    if (this.position.y < surface + 0.1) this.changeState(new SwimState(this.game, this));
  }

  private updateModel(dt: number): void {
    const { game, lock, body } = this;
    const pose = { ...STANDING, ...this.state.pose() };
    const headTurn = lock.heading === null ? 0 : wrapAngle(lock.heading - this.heading);
    const airSpeed = this.isSailing
      ? game.boat.speed * 0.6
      : this.speed * (body.grounded ? 1 : 1.5);
    this.model.update(dt, pose, {
      position: this.position,
      heading: this.heading,
      time: game.time,
      airSpeed,
      headTurn: clamp(headTurn, -1, 1),
      hasHook: this.boathook.isOwned,
      isFlashing: this.flashSeconds > 0,
      isVisible: !this.isBlinkedOut,
      isRiposteReady: this.boathook.isRiposteReady,
    });
  }

  /** Flickers while recovering from a blow. */
  private get isBlinkedOut(): boolean {
    const seconds = this.invulnerableSeconds;
    const isRecovering = seconds > 0 && seconds < 1 && !this.isRolling;
    return isRecovering && Math.floor(seconds * 14) % 2 === 1;
  }
}
