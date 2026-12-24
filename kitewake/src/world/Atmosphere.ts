import * as THREE from 'three';
import { damp, lerp } from '../math/scalar';

type MoodName = 'noLamps' | 'oneLamp' | 'twoLamps' | 'threeLamps' | 'quiet' | 'interior';

const COLOUR_KEYS = [
  'skyTop',
  'skyMiddle',
  'horizon',
  'deepWater',
  'openWater',
  'shallows',
  'sunlight',
  'skyLight',
  'groundLight',
] as const;
type ColourKey = (typeof COLOUR_KEYS)[number];
type MoodSpec = Record<ColourKey, string> & {
  sunIntensity: number;
  ambientIntensity: number;
  visibility: number;
};

/** The world regains its colour with every lamp. */
const MOODS: Record<MoodName, MoodSpec> = {
  noLamps: {
    skyTop: '#40518a',
    skyMiddle: '#a9789f',
    horizon: '#f3ae96',
    deepWater: '#1d4a63',
    openWater: '#2b6d7c',
    shallows: '#76b5a4',
    sunlight: '#ffd2a8',
    skyLight: '#b9a6d8',
    groundLight: '#6d5672',
    sunIntensity: 3.0,
    ambientIntensity: 1.75,
    visibility: 520,
  },
  oneLamp: {
    skyTop: '#38679c',
    skyMiddle: '#cf8c92',
    horizon: '#ffc39a',
    deepWater: '#17536f',
    openWater: '#25808c',
    shallows: '#83c8b0',
    sunlight: '#ffdcae',
    skyLight: '#bdb8e2',
    groundLight: '#7a6270',
    sunIntensity: 3.3,
    ambientIntensity: 1.8,
    visibility: 640,
  },
  twoLamps: {
    skyTop: '#2f7db4',
    skyMiddle: '#8fc3c9',
    horizon: '#ffdcae',
    deepWater: '#126284',
    openWater: '#1f94a0',
    shallows: '#93d9bd',
    sunlight: '#ffe9c4',
    skyLight: '#c0d2ec',
    groundLight: '#8a7466',
    sunIntensity: 3.5,
    ambientIntensity: 1.85,
    visibility: 800,
  },
  threeLamps: {
    skyTop: '#2487cf',
    skyMiddle: '#7fd0de',
    horizon: '#fff1c9',
    deepWater: '#0f6f9c',
    openWater: '#1ba6b4',
    shallows: '#a5ead0',
    sunlight: '#fff3d8',
    skyLight: '#cfe4f7',
    groundLight: '#94846a',
    sunIntensity: 3.7,
    ambientIntensity: 1.9,
    visibility: 980,
  },
  quiet: {
    skyTop: '#1d1a33',
    skyMiddle: '#453a5e',
    horizon: '#8d6c84',
    deepWater: '#1d2440',
    openWater: '#2c3557',
    shallows: '#575b80',
    sunlight: '#d9b8d8',
    skyLight: '#8f84b8',
    groundLight: '#4a3d5e',
    sunIntensity: 2.4,
    ambientIntensity: 1.7,
    visibility: 260,
  },
  interior: {
    skyTop: '#1c1226',
    skyMiddle: '#1c1226',
    horizon: '#1c1226',
    deepWater: '#000',
    openWater: '#000',
    shallows: '#000',
    sunlight: '#ffc78f',
    skyLight: '#d9a8b0',
    groundLight: '#a0605c',
    sunIntensity: 3.4,
    ambientIntensity: 2.6,
    visibility: 90,
  },
};
const MOOD_BY_LAMPS: readonly MoodName[] = ['noLamps', 'oneLamp', 'twoLamps', 'threeLamps'];

const SHADOW_REACH = 46;
export const SUN_DIRECTION = new THREE.Vector3(-0.62, 0.62, 0.48).normalize();

/** Sunlight, sky colours and haze, always easing towards the current mood. */
export class Atmosphere {
  /** Live colours. The sky and sea shaders hold references to these objects. */
  readonly colours = Object.fromEntries(
    COLOUR_KEYS.map((key) => [key, new THREE.Color(MOODS.noLamps[key])]),
  ) as Record<ColourKey, THREE.Color>;
  visibility = MOODS.noLamps.visibility;

  private readonly sun = new THREE.DirectionalLight(0xffffff, 3);
  private readonly ambient = new THREE.HemisphereLight(0xffffff, 0x888888, 1.8);
  private readonly fog = new THREE.Fog(0xffffff, 60, 600);
  private sunIntensity = MOODS.noLamps.sunIntensity;
  private ambientIntensity = MOODS.noLamps.ambientIntensity;

  constructor(private readonly scene: THREE.Scene) {
    const { shadow } = this.sun;
    this.sun.castShadow = true;
    shadow.mapSize.set(2048, 2048);
    Object.assign(shadow.camera, {
      left: -SHADOW_REACH,
      right: SHADOW_REACH,
      top: SHADOW_REACH,
      bottom: -SHADOW_REACH,
      near: 10,
      far: 220,
    });
    shadow.bias = -0.0006;
    shadow.normalBias = 0.06;
    scene.add(this.sun, this.sun.target, this.ambient);
    scene.fog = this.fog;
  }

  /** Jumps to a mood, or eases towards it when given a frame time. */
  approach(
    place: { interior: boolean; quiet: boolean; lampsLit: number },
    dt: number | null,
  ): void {
    const name = place.interior
      ? 'interior'
      : place.quiet
        ? 'quiet'
        : MOOD_BY_LAMPS[place.lampsLit];
    const mood = MOODS[name];
    const amount = dt === null || place.interior ? 1 : damp(0, 1, 0.9, dt);
    const target = new THREE.Color();
    for (const key of COLOUR_KEYS) this.colours[key].lerp(target.set(mood[key]), amount);
    this.sunIntensity = lerp(this.sunIntensity, mood.sunIntensity, amount);
    this.ambientIntensity = lerp(this.ambientIntensity, mood.ambientIntensity, amount);
    this.visibility = lerp(this.visibility, mood.visibility, amount);
    this.applyToLights();
    this.scene.background = place.interior ? this.colours.horizon : null;
  }

  /** Keeps the shadowed area around whatever is on screen. */
  followWithShadows(focus: THREE.Vector3): void {
    // Snapping to a half-metre grid stops shadow edges from crawling.
    const snap = (value: number): number => Math.round(value * 2) / 2;
    this.sun.target.position.set(snap(focus.x), focus.y, snap(focus.z));
    this.sun.position.copy(this.sun.target.position).addScaledVector(SUN_DIRECTION, 110);
  }

  halveShadowDetail(): void {
    const { shadow } = this.sun;
    if (shadow.mapSize.x <= 1024) return;
    shadow.mapSize.set(1024, 1024);
    shadow.map?.dispose();
    shadow.map = null;
  }

  private applyToLights(): void {
    this.sun.color.copy(this.colours.sunlight);
    this.sun.intensity = this.sunIntensity;
    this.ambient.color.copy(this.colours.skyLight);
    this.ambient.groundColor.copy(this.colours.groundLight);
    this.ambient.intensity = this.ambientIntensity;
    this.fog.color.copy(this.colours.horizon);
    this.fog.near = this.visibility * 0.22;
    this.fog.far = this.visibility * 1.25;
  }
}
