import * as THREE from 'three';
import type { CameraRig } from '../camera/CameraRig';
import type { Atmosphere } from '../world/Atmosphere';

const MAX_PIXEL_RATIO = 1.75;
const MIN_PIXEL_RATIO = 0.7;
const FRAMES_PER_CHECK = 90;
const ACCEPTABLE_FPS = 38;

/** Draws the scene, and trades resolution for speed on slower machines. */
export class Renderer {
  private readonly webgl: THREE.WebGLRenderer;
  private pixelRatio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO);
  private frames = 0;
  private seconds = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly scene: THREE.Scene,
    private readonly rig: CameraRig,
    private readonly atmosphere: Atmosphere,
  ) {
    this.webgl = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.webgl.shadowMap.enabled = true;
    this.webgl.shadowMap.type = THREE.PCFShadowMap;
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  render(dt: number): void {
    this.webgl.render(this.scene, this.rig.camera);
    this.seconds += dt;
    if (++this.frames < FRAMES_PER_CHECK) return;
    if (this.frames / this.seconds < ACCEPTABLE_FPS) this.lowerDetail();
    this.frames = this.seconds = 0;
  }

  private resize(): void {
    this.webgl.setPixelRatio(this.pixelRatio);
    this.webgl.setSize(innerWidth, innerHeight, false);
    this.rig.resize(innerWidth, innerHeight);
  }

  private lowerDetail(): void {
    if (this.pixelRatio <= MIN_PIXEL_RATIO) return;
    this.pixelRatio = Math.max(MIN_PIXEL_RATIO, this.pixelRatio * 0.82);
    this.resize();
    if (this.pixelRatio < 1.1) this.atmosphere.halveShadowDetail();
  }
}
