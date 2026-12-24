import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { directionOf, groundDistance, headingTo } from '../math/heading';
import { clamp, damp } from '../math/scalar';
import { createFlashableMaterial, createGlowMaterial } from '../rendering/materials';
import { groupOf, ModelBuilder } from '../rendering/ModelBuilder';
import { PALETTE } from '../rendering/palette';
import { bellShape } from './bellShape';
import { Enemy } from './Enemy';
import { SilenceWave } from './SilenceWave';
import { SootShroud } from './SootShroud';

const HOVER_HEIGHT = 8;
const BARED_HEIGHT = 3.4;
const ARENA_RADIUS = 14;
const FALL_SPEED = 42;
const BLOWS_PER_FALL = 13;

type Phase =
  /** Hanging still while the introduction plays. */
  | 'waiting'
  /** Following the player overhead. */
  | 'hovering'
  | 'aiming'
  | 'dropping'
  | 'sitting'
  | 'lifting'
  /** Tilted, spitting soot, with its core exposed to flares. */
  | 'bared'
  /** Knocked over and open to the boathook. */
  | 'fallen';

/** The great bell that swallowed the sound of the sea. */
export class Hush extends Enemy {
  override readonly isBoss = true;
  readonly maxHealth: number;

  private readonly tilting: THREE.Group;
  private readonly core: THREE.Mesh;
  private readonly shadow: THREE.Mesh;
  private readonly shroud = new SootShroud();
  private readonly arena: THREE.Vector3;
  private waves: SilenceWave[] = [];

  private phase: Phase = 'waiting';
  private phaseSeconds = 0;
  private slamsDone = 0;
  private blowsTaken = 0;
  private spitCountdown = 0;

  constructor(
    game: GameContext,
    arena: THREE.Vector3,
    private readonly onDefeated: () => void,
  ) {
    const material = createFlashableMaterial();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 14, 10),
      createGlowMaterial('#ff9a4a'),
    );
    core.position.y = 0.35;
    const tilting = groupOf(createShell().toMesh({ material }), core);
    const model = groupOf(tilting);
    const traits = { health: 36, radius: 3.1, centreHeight: 2, isHeavy: true };
    super(game, model, material, [arena.x, arena.y + 9, arena.z], traits);
    this.maxHealth = traits.health;
    this.arena = arena.clone();
    this.core = core;
    this.tilting = tilting;
    model.add(this.shroud.object);
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 30),
      createGlowMaterial('#120b1f', 0.45),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    game.scene.add(this.shadow);
  }

  override get markerHeight(): number {
    return 7.6;
  }

  get phaseName(): string {
    return this.phase;
  }

  get isShrouded(): boolean {
    return this.shroud.isUp;
  }

  private get vigour(): number {
    return this.health / this.maxHealth;
  }

  private get isDesperate(): boolean {
    return this.vigour < 0.5;
  }

  /** Sways in place during the introduction, when enemies are not otherwise updated. */
  idle(): void {
    this.position.y = this.arena.y + 9 + Math.sin(this.game.time) * 0.4;
    this.model.position.copy(this.position);
  }

  beginFight(): void {
    this.enter('hovering', 2.2);
  }

  override takeFlare(): void {
    const { audio, hud, impact, particles } = this.game;
    if (this.shroud.isUp) {
      audio.play('burn');
      hud.hint(
        'veil',
        'The soot swallows your flare. Turn the wind around with your bell and blow the shroud away!',
      );
      return;
    }
    if (this.phase !== 'bared') {
      audio.play('clang');
      return;
    }
    this.enter('fallen', 5.2);
    this.blowsTaken = 0;
    audio.play('slam');
    impact.shake(0.6);
    const sparks = [PALETTE.ember, PALETTE.flame, '#fff'];
    particles.burst(this.position.toArray(), 40, sparks, 11, 2);
  }

  override remove(): void {
    super.remove();
    this.waves.forEach((wave) => wave.remove());
    this.waves = [];
    this.game.scene.remove(this.shadow);
  }

  override die(): void {
    super.die();
    this.onDefeated();
  }

  protected override leaveSpoils(): void {}

  protected override deflects(): boolean {
    if (this.phase === 'fallen') return false;
    this.game.audio.play('clang');
    this.game.hud.hint(
      'hush',
      'The shell is too thick. When it tilts and shows its burning core, put a flare in it.',
    );
    return true;
  }

  protected override onHurt(): void {
    this.blowsTaken++;
  }

  protected think(dt: number): void {
    this.phaseSeconds -= dt;
    this.act(dt);
    this.updateShroud(dt);
    this.keepPlayerOutside();
    this.updateWaves(dt);
    this.animate(dt);
  }

  private enter(phase: Phase, seconds = 0): void {
    this.phase = phase;
    this.phaseSeconds = seconds;
    this.centreHeight = phase === 'fallen' ? 1.5 : phase === 'bared' ? 0.6 : 2;
  }

  private act(dt: number): void {
    switch (this.phase) {
      case 'waiting':
        return;
      case 'hovering':
        return this.hover(dt);
      case 'aiming':
        return this.aim();
      case 'dropping':
        return this.drop(dt);
      case 'sitting':
        return this.sit();
      case 'lifting':
        return this.lift(dt);
      case 'bared':
        return this.bare(dt);
      case 'fallen':
        return this.lieFallen(dt);
    }
  }

  private hover(dt: number): void {
    const { player } = this.game;
    const rate = this.isDesperate ? 2 : 1.35;
    this.position.x = damp(this.position.x, player.position.x, rate, dt);
    this.position.z = damp(this.position.z, player.position.z, rate, dt);
    this.riseTo(HOVER_HEIGHT, 3, dt);
    this.facePlayer(dt, 3);
    if (this.phaseSeconds <= 0) this.enter('aiming', 0.55);
  }

  private aim(): void {
    this.tilting.position.x = Math.sin(this.game.time * 60) * 0.12;
    if (this.phaseSeconds > 0) return;
    this.tilting.position.x = 0;
    this.enter('dropping');
  }

  private drop(dt: number): void {
    this.position.y -= FALL_SPEED * dt;
    if (this.position.y > this.arena.y) return;
    this.position.y = this.arena.y;
    const { audio, impact, particles, player } = this.game;
    const { x, y, z } = this.position;
    audio.play('slam');
    audio.play('toll');
    impact.shake(0.8);
    particles.burst([x, y + 0.3, z], 30, ['#6d6480', '#b8a6b4'], 11, 1.8);
    this.waves.push(new SilenceWave(this.game, this.position, this.arena.y));
    if (this.distanceToPlayer < 3.9) player.hurt(2, this.position);
    this.slamsDone++;
    this.enter('sitting', 0.8);
  }

  private sit(): void {
    if (this.phaseSeconds > 0) return;
    if (this.slamsDone < (this.isDesperate ? 3 : 2)) {
      this.enter('hovering', this.isDesperate ? 1.1 : 1.7);
      return;
    }
    this.slamsDone = 0;
    this.enter('lifting', 1);
    if (this.vigour >= 0.72) return;
    this.shroud.gather(this.game.wind);
    this.game.hud.hint('veil0', 'It pulls the soot around itself. The shroud leans on the wind.');
  }

  private lift(dt: number): void {
    this.riseTo(BARED_HEIGHT, 3, dt);
    if (groundDistance(this.position, this.arena) > ARENA_RADIUS) {
      this.position.x = damp(this.position.x, this.arena.x, 1, dt);
      this.position.z = damp(this.position.z, this.arena.z, 1, dt);
    }
    if (this.phaseSeconds > 0) return;
    this.enter('bared', this.shroud.isUp ? 13 : 6.5);
    this.spitCountdown = 0.9;
  }

  private bare(dt: number): void {
    this.facePlayer(dt, 3);
    this.riseTo(BARED_HEIGHT + Math.sin(this.game.time * 2) * 0.3, 3, dt);
    this.spitCountdown -= dt;
    if (this.spitCountdown <= 0) {
      this.spitCountdown = this.isDesperate ? 0.95 : 1.4;
      this.spitSoot();
    }
    if (this.phaseSeconds > 0) return;
    this.shroud.disperse();
    this.enter('hovering', 2);
  }

  private spitSoot(): void {
    const { player, projectiles } = this.game;
    const facing = directionOf(this.heading);
    const { x, y, z } = this.position;
    const mouth = new THREE.Vector3(x + facing.x * 2.4, y + 0.8, z + facing.z * 2.4);
    const target = player.position.clone().setY(player.position.y + 0.7);
    projectiles.spitSoot(mouth, target, 11);
  }

  private lieFallen(dt: number): void {
    this.riseTo(0.2, 9, dt);
    if (this.phaseSeconds > 0 && this.blowsTaken < BLOWS_PER_FALL) return;
    this.enter('hovering', 1.8);
    const { particles, player } = this.game;
    particles.ring([this.position.x, this.arena.y, this.position.z], 8, '#ffb3d0');
    if (this.distanceToPlayer < 5) player.body.knock(headingTo(this.position, player.position), 16);
  }

  private riseTo(height: number, rate: number, dt: number): void {
    this.position.y = damp(this.position.y, this.arena.y + height, rate, dt);
  }

  private updateShroud(dt: number): void {
    this.shroud.update(dt);
    if (!this.shroud.isOpposedBy(this.game.wind)) return;
    this.shroud.disperse();
    const { x, y, z } = this.position;
    this.game.audio.play('gust');
    this.game.particles.burst([x, y + 2, z], 60, ['#1c1230', '#6b4a78'], 16, 3);
    this.game.hud.toast('The shroud tears away!');
    this.phaseSeconds = Math.max(this.phaseSeconds, 6);
  }

  private keepPlayerOutside(): void {
    const isLow = this.position.y < this.arena.y + 1.5;
    if (!isLow || this.phase === 'fallen' || this.distanceToPlayer >= 3.3) return;
    const { position } = this.game.player;
    const away = directionOf(headingTo(this.position, position));
    position.x = this.position.x + away.x * 3.35;
    position.z = this.position.z + away.z * 3.35;
  }

  private updateWaves(dt: number): void {
    for (const wave of this.waves) {
      wave.update(dt);
      if (wave.isSpent) wave.remove();
    }
    this.waves = this.waves.filter((wave) => !wave.isSpent);
  }

  private animate(dt: number): void {
    const { rotation } = this.tilting;
    const tilt = this.phase === 'bared' ? -0.75 : this.phase === 'fallen' ? -1.5 : 0;
    rotation.x = damp(rotation.x, tilt, 5, dt);
    this.core.scale.setScalar(1 + 0.12 * Math.sin(this.game.time * 9));
    this.core.visible = ['lifting', 'bared', 'fallen'].includes(this.phase);
    const altitude = this.position.y - this.arena.y;
    this.shadow.position.set(this.position.x, this.arena.y + 0.08, this.position.z);
    this.shadow.visible = altitude > 1;
    this.shadow.scale.setScalar(clamp(1.25 - altitude / 16, 0.4, 1));
  }
}

function createShell(): ModelBuilder {
  const flat = [Math.PI / 2, 0, 0] as const;
  const crack = [
    [0, 2],
    [0.5, 0.7],
    [0.1, 0.2],
    [0.6, -1.4],
    [-0.2, 0],
    [0.15, 0.6],
  ] as const;
  const shell = bellShape(3.6, 6.2, '#3d3466')
    .torus(3.05, 0.16, PALETTE.gold, { at: [0, 0.9, 0], turn: flat })
    .torus(2.1, 0.14, PALETTE.gold, { at: [0, 4.7, 0], turn: flat })
    .extrude(crack, 0.1, '#120b1f', { at: [0.9, 3, 2.25], turn: [-0.12, 0.35, 0] });
  for (const side of [-1, 1]) {
    shell
      .sphere(0.62, '#f3e9ff', { at: [side * 0.95, 2.9, 2.15], scale: [1, 1.25, 0.45] })
      .sphere(0.24, '#120b1f', { at: [side * 0.85, 2.85, 2.42], scale: [1, 1.5, 0.4] })
      .box(1.3, 0.22, 0.3, '#241b40', { at: [side * 0.95, 3.72, 2.15], turn: [0, 0, side * 0.32] });
  }
  return shell;
}
