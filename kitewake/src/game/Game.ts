import * as THREE from 'three';
import { AudioEngine } from '../audio/AudioEngine';
import type { SongName } from '../audio/songs';
import { Boat } from '../boat/Boat';
import { CameraRig } from '../camera/CameraRig';
import { Pickups } from '../combat/Pickups';
import { Projectiles } from '../combat/Projectiles';
import { EnemyRoster } from '../enemies/EnemyRoster';
import { Controls } from '../input/Controls';
import { GamepadDevice } from '../input/GamepadDevice';
import { KeyboardDevice } from '../input/KeyboardDevice';
import { MouseDevice } from '../input/MouseDevice';
import { TouchDevice } from '../input/TouchDevice';
import { Archipelago } from '../islands/Archipelago';
import { groundDistance } from '../math/heading';
import { CollisionWorld } from '../physics/CollisionWorld';
import { ContextActions } from '../player/ContextActions';
import { FlareCaster } from '../player/FlareCaster';
import { Player } from '../player/Player';
import { WeatherBell } from '../player/WeatherBell';
import { PropRegistry } from '../props/PropRegistry';
import { shaderGlobals } from '../rendering/shaderGlobals';
import { BossFight } from '../story/BossFight';
import { Cinematics } from '../story/Cinematics';
import { speech } from '../story/dialogue';
import { Journey } from '../story/Journey';
import { Objectives } from '../story/Objectives';
import { Story } from '../story/Story';
import { BossBar } from '../ui/BossBar';
import { DialogueBox } from '../ui/DialogueBox';
import { find } from '../ui/dom';
import { Hud } from '../ui/Hud';
import { ItemCard } from '../ui/ItemCard';
import { ObjectiveMarkers } from '../ui/ObjectiveMarkers';
import { PauseMenu } from '../ui/PauseMenu';
import { ScreenFade } from '../ui/ScreenFade';
import { SeaChart } from '../ui/SeaChart';
import { TitleScreen } from '../ui/TitleScreen';
import { WindRose } from '../ui/WindRose';
import { Atmosphere } from '../world/Atmosphere';
import { LAMP_ISLANDS } from '../world/islandSpecs';
import { Particles } from '../world/Particles';
import { Sea } from '../world/Sea';
import { Sky } from '../world/Sky';
import { isInterior, Terrain } from '../world/Terrain';
import { Wind } from '../world/Wind';
import { WindSeeds } from '../world/WindSeeds';
import type { GameContext } from './GameContext';
import { ImpactEffects } from './ImpactEffects';
import { Progress, type SaveData } from './Progress';
import { Renderer } from './Renderer';
import { SaveStore } from './SaveStore';

const LONGEST_FRAME = 0.05;
/** Time slows to this while pointing the weather bell. */
const AIMING_TIME_SCALE = 0.12;
const QUIET_RADIUS = 150;
const BATTLE_MUSIC_DISTANCE = 13;

/** Where the title screen's voyage begins. */
const TITLE_MOORING = { x: 66, z: 108 };
const TITLE_BOAT_HEADING = -2.25;
const TITLE_WIND_HEADING = -2.5;

/**
 * The composition root: builds every service, hands itself to them as a
 * `GameContext`, and runs them in order each frame. The rules live in the services.
 */
export class Game implements GameContext {
  time = 0;
  isOnTitleScreen = true;

  private readonly saves = new SaveStore();
  private readonly loadedSave = this.saves.load();
  private readonly fade = new ScreenFade();

  // The order matters: services are built from those above them.
  readonly scene = new THREE.Scene();
  readonly controls = new Controls();
  readonly progress = new Progress(this.loadedSave);
  readonly audio = new AudioEngine(() => this.progress.lampsLit);
  readonly impact = new ImpactEffects();

  readonly terrain = new Terrain();
  readonly collision = new CollisionWorld(this.terrain);
  readonly atmosphere = new Atmosphere(this.scene);
  readonly sea = new Sea(this.scene, this.atmosphere, this.terrain);
  readonly wind = new Wind();
  readonly particles = new Particles(this.scene);

  readonly dialogue = new DialogueBox(this.controls, this.audio);
  readonly hud: Hud = new Hud(this);
  readonly cinematics: Cinematics = new Cinematics(
    this,
    new ItemCard(() => this.controls.tap('use')),
  );
  readonly story: Story = new Story(this);
  readonly journey: Journey = new Journey(this, this.fade);
  readonly bossFight: BossFight = new BossFight(this, new BossBar());

  readonly props = new PropRegistry();
  readonly enemies: EnemyRoster = new EnemyRoster(this);
  readonly projectiles: Projectiles = new Projectiles(this);
  readonly pickups: Pickups = new Pickups(this);
  readonly boat: Boat = new Boat(this);
  readonly player: Player = new Player(this);
  readonly camera: CameraRig = new CameraRig(this);

  private readonly sky = new Sky(this.scene, this.atmosphere);
  private readonly seeds = new WindSeeds(this.scene);
  private readonly archipelago = new Archipelago(this);
  private readonly bell = new WeatherBell(this, this.player, new WindRose());
  private readonly flareCaster = new FlareCaster(this, this.player);
  private readonly contextActions = new ContextActions(this);
  private readonly markers = new ObjectiveMarkers(this, new Objectives(this, this.archipelago));
  private readonly chart = new SeaChart(this);
  private readonly menu = new PauseMenu(this);
  private readonly title: TitleScreen;
  private readonly gamepad = new GamepadDevice(this.controls);
  private readonly renderer: Renderer;

  private frameRequest = 0;
  private lastFrameAt = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new Renderer(canvas, this.scene, this.camera, this.atmosphere);
    this.connectDevices(canvas);
    this.title = new TitleScreen({
      hasSave: this.loadedSave !== null,
      onContinue: () => this.begin(),
      onNewGame: () => this.startAfresh(),
    });
    this.boat.moorAt(TITLE_MOORING, TITLE_BOAT_HEADING);
    this.wind.setImmediately(TITLE_WIND_HEADING);
    this.hud.refresh();
    document.addEventListener('visibilitychange', () => this.onVisibilityChange());
  }

  get isPlaying(): boolean {
    const isInterrupted =
      this.dialogue.isOpen ||
      this.cinematics.isActive ||
      this.fade.isActive ||
      this.isPaused ||
      this.isAimingWind;
    return !this.isOnTitleScreen && !isInterrupted && this.player.health > 0;
  }

  get isAimingWind(): boolean {
    return this.bell.isAiming;
  }

  private get isPaused(): boolean {
    return this.chart.isOpen || this.menu.isOpen;
  }

  // ----- running -----

  start(): void {
    this.lastFrameAt = performance.now();
    const onFrame = (now: number): void => {
      this.frameRequest = requestAnimationFrame(onFrame);
      const dt = Math.min(LONGEST_FRAME, (now - this.lastFrameAt) / 1000);
      this.lastFrameAt = now;
      this.update(dt);
      this.renderer.render(dt);
    };
    this.frameRequest = requestAnimationFrame(onFrame);
  }

  /** Halts the loop. `update` and `render` can then be called by hand, as the tests do. */
  stop(): void {
    cancelAnimationFrame(this.frameRequest);
  }

  render(): void {
    this.renderer.render(0);
  }

  /** Advances the whole game by some real time, in seconds. */
  update(realDt: number): void {
    this.gamepad.poll();
    if (this.isPaused) {
      this.waitInMenu();
      return;
    }
    const dt = this.impact.scaleTime(realDt) * (this.isAimingWind ? AIMING_TIME_SCALE : 1);
    this.time += dt;
    shaderGlobals.time.value = this.time;

    if (this.dialogue.isOpen) this.dialogue.update(realDt);
    else this.cinematics.update(realDt);
    this.updateChoices(realDt);
    this.wind.update(realDt);
    this.sea.driftWith(this.wind, dt);
    if (dt > 0) this.updateWorld(dt);
    this.updateView(realDt);
    this.updateInterface(realDt);
  }

  private waitInMenu(): void {
    if (this.controls.consumeAny('pause', 'chart', 'roll')) {
      this.chart.close();
      this.menu.close();
    }
    this.controls.forgetPresses();
    this.controls.takeLook();
  }

  /** What the player decides, other than how to move. */
  private updateChoices(realDt: number): void {
    if (this.isAimingWind) {
      this.bell.updateAim();
      return;
    }
    if (!this.isPlaying || this.bell.tryBegin()) return;
    if (this.controls.consume('lock')) this.player.lock.toggle();
    this.flareCaster.update(realDt);
    this.contextActions.update();
    if (this.controls.consume('chart')) {
      this.chart.open();
      this.audio.play('select');
    }
    if (this.controls.consume('pause')) this.menu.open();
    this.announceArrivals();
    this.bossFight.update();
    this.audio.setMusic(this.chooseSong());
  }

  private updateWorld(dt: number): void {
    this.boat.update(dt);
    // Walking stops while the screen is dark, so that nobody wanders off unseen.
    if (!this.fade.isActive || !this.player.isOnFoot) this.player.update(dt);
    if (this.isStoryPaused) this.bossFight.idle();
    else this.enemies.update(dt);
    this.projectiles.update(dt);
    this.pickups.update(dt);
    this.particles.update(dt);
    this.seeds.update(dt, this.player.position, this.wind, !this.isIndoors);
    this.props.update(dt);
  }

  /** Enemies stand still while anything is being said or shown. */
  private get isStoryPaused(): boolean {
    const isShowing = this.dialogue.isOpen || this.cinematics.isActive;
    return this.isOnTitleScreen || this.fade.isActive || isShowing;
  }

  private updateView(realDt: number): void {
    this.camera.update(realDt);
    const eye = this.camera.camera.position;
    const { atmosphere, isIndoors, isInTheQuiet: quiet } = this;
    const { lampsLit } = this.progress;
    atmosphere.approach({ interior: isIndoors, quiet, lampsLit }, realDt);
    atmosphere.followWithShadows(this.cinematics.currentShot?.lookAt ?? this.player.position);
    this.sky.update(eye, !isIndoors, quiet ? 0.25 : 1);
    this.sea.update(eye, !isIndoors, atmosphere.visibility);
    this.archipelago.updateVisibility(eye, atmosphere.visibility);
  }

  private updateInterface(realDt: number): void {
    this.hud.update(realDt);
    this.markers.update(realDt);
    this.player.lock.updateMarker(realDt);
    if (this.isOnTitleScreen) this.hud.setMode('title');
    else this.hud.setMode(this.cinematics.isActive ? 'cinematic' : 'play');
  }

  // ----- where are we -----

  private get isIndoors(): boolean {
    return isInterior(this.player.position);
  }

  private get isInTheQuiet(): boolean {
    const distance = groundDistance(this.player.position, this.terrain.island('quiet'));
    return distance < QUIET_RADIUS && !this.progress.isFinished;
  }

  private announceArrivals(): void {
    if (this.isIndoors) return;
    const { position, isSailing } = this.player;
    const island = this.terrain.islandAt(position);
    const isOffshore = !island || this.terrain.heightAt(position.x, position.z) < -8;
    if (island && !isSailing) this.hud.announcePlace(island.name);
    else if (isSailing && isOffshore) this.hud.forgetPlace();
  }

  private chooseSong(): SongName {
    if (this.bossFight.isActive) return 'boss';
    const isInBattle = this.enemies.living.some(
      ({ isSeaborne, position }) =>
        !isSeaborne && position.distanceTo(this.player.position) < BATTLE_MUSIC_DISTANCE,
    );
    if (isInBattle) return 'fight';
    if (this.isIndoors) return 'shrine';
    if (this.progress.isFinished) return 'end';
    return this.player.isSailing ? 'sea' : 'isle';
  }

  // ----- starting and saving -----

  save(): void {
    const { progress, player, terrain } = this;
    const island = this.isIndoors ? terrain.island('cinder') : terrain.islandAt(player.safeGround);
    const at = island?.id ?? 'thistle';
    // Indoors, and in the arena, a return starts from the shore instead.
    const startsFromShore = this.isIndoors || at === 'quiet';
    const data: SaveData = {
      v: 1,
      flags: progress.exportFlags(),
      shells: progress.shells,
      maxHp: player.maxHealth,
      at,
      p: startsFromShore ? null : player.safeGround.toArray(),
      hints: [...progress.hintsSeen],
    };
    this.saves.write(data);
  }

  private startAfresh(): void {
    this.saves.clear();
    location.reload();
  }

  private begin(): void {
    if (!this.isOnTitleScreen || this.fade.isActive) return;
    this.audio.unlock();
    this.fade.through(() => {
      this.isOnTitleScreen = false;
      this.title.hide();
      this.journey.resume(this.loadedSave);
      this.player.protect(1);
      for (const id of LAMP_ISLANDS) {
        this.props.lighthouse(id).setLit(this.progress.isLampLit(id));
      }
      this.props.lighthouse('thistle').setLit(this.progress.isFinished);
      this.hud.refresh();
      if (!this.loadedSave) this.introduce();
    }, 600);
  }

  private introduce(): void {
    const opening = speech(
      'Kitewake',
      'The sea used to be the loudest thing in the world.',
      'This morning it made no sound at all.',
    );
    this.dialogue.open(opening, () =>
      this.hud.toast(
        this.controls.wording(
          'WASD to move, mouse to look, E to talk.',
          'Left thumb moves, right thumb looks.',
        ),
      ),
    );
  }

  private onVisibilityChange(): void {
    this.audio.setSuspended(document.hidden);
    if (document.hidden && !this.isOnTitleScreen) this.save();
  }

  private connectDevices(canvas: HTMLCanvasElement): void {
    const { controls } = this;
    new KeyboardDevice(controls);
    new MouseDevice(controls, canvas, () => this.isPlaying);
    const buttons = document.querySelectorAll<HTMLElement>('button[data-action]');
    new TouchDevice(controls, canvas, find('#stick'), find('#stick i'), buttons);
  }
}
