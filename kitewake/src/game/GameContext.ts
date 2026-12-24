import type * as THREE from 'three';
import type { AudioEngine } from '../audio/AudioEngine';
import type { Boat } from '../boat/Boat';
import type { CameraRig } from '../camera/CameraRig';
import type { Pickups } from '../combat/Pickups';
import type { Projectiles } from '../combat/Projectiles';
import type { EnemyRoster } from '../enemies/EnemyRoster';
import type { Controls } from '../input/Controls';
import type { CollisionWorld } from '../physics/CollisionWorld';
import type { Player } from '../player/Player';
import type { PropRegistry } from '../props/PropRegistry';
import type { BossFight } from '../story/BossFight';
import type { Cinematics } from '../story/Cinematics';
import type { Journey } from '../story/Journey';
import type { Story } from '../story/Story';
import type { DialogueBox } from '../ui/DialogueBox';
import type { Hud } from '../ui/Hud';
import type { Atmosphere } from '../world/Atmosphere';
import type { Particles } from '../world/Particles';
import type { Sea } from '../world/Sea';
import type { Terrain } from '../world/Terrain';
import type { Wind } from '../world/Wind';
import type { ImpactEffects } from './ImpactEffects';
import type { Progress } from './Progress';

/**
 * The services that make up a running game. Objects in the world are handed this
 * interface, so they never depend on the `Game` class that wires it together.
 */
export interface GameContext {
  readonly scene: THREE.Scene;
  readonly controls: Controls;
  readonly audio: AudioEngine;
  readonly progress: Progress;
  readonly impact: ImpactEffects;

  readonly terrain: Terrain;
  readonly collision: CollisionWorld;
  readonly atmosphere: Atmosphere;
  readonly sea: Sea;
  readonly wind: Wind;
  readonly particles: Particles;

  readonly props: PropRegistry;
  readonly enemies: EnemyRoster;
  readonly projectiles: Projectiles;
  readonly pickups: Pickups;
  readonly player: Player;
  readonly boat: Boat;
  readonly camera: CameraRig;

  readonly dialogue: DialogueBox;
  readonly hud: Hud;
  readonly cinematics: Cinematics;
  readonly story: Story;
  readonly journey: Journey;
  readonly bossFight: BossFight;

  /** Seconds of game time since the page opened. */
  readonly time: number;
  readonly isOnTitleScreen: boolean;
  /** True while the player is free to act: no dialogue, cutscene, menu or fade. */
  readonly isPlaying: boolean;
  /** True while the player is choosing a direction for the weather bell. */
  readonly isAimingWind: boolean;

  save(): void;
}
