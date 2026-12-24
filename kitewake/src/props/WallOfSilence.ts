import * as THREE from 'three';
import type { GameContext } from '../game/GameContext';
import { damp } from '../math/scalar';
import { NOISE_GLSL, shaderGlobals } from '../rendering/shaderGlobals';
import { Prop } from './Prop';

/** The dark curtain around the Quiet. It thins to nothing once three lamps burn. */
export class WallOfSilence extends Prop {
  private readonly opacity = { value: 1 };
  private readonly mesh: THREE.Mesh;

  constructor(game: GameContext, x: number, z: number) {
    super(game);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      uniforms: { time: shaderGlobals.time, opacity: this.opacity },
      vertexShader: WALL_VERTEX,
      fragmentShader: WALL_FRAGMENT,
    });
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(96, 104, 120, 48, 1, true), material);
    this.mesh.position.set(x, 45, z);
    game.scene.add(this.mesh);
  }

  override update(dt: number): void {
    this.opacity.value = damp(this.opacity.value, this.game.progress.allLampsLit ? 0 : 1, 0.5, dt);
    this.mesh.visible = this.opacity.value > 0.02;
  }
}

const WALL_VERTEX = /* glsl */ `
  varying vec2 vUv; varying vec3 vPosition;
  void main(){ vUv=uv; vPosition=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

const WALL_FRAGMENT = /* glsl */ `
  varying vec2 vUv; varying vec3 vPosition; uniform float time,opacity;
  ${NOISE_GLSL}
  void main(){
    float angle=atan(vPosition.x,vPosition.z);
    float smoke=fbm(vec2(abs(angle)*7.+time*.1,vPosition.y*.045-time*.16));
    float edge=smoke+.55-vUv.y*.95;
    vec3 c=mix(vec3(.028,.018,.055),vec3(.09,.05,.13),step(.5,smoke));
    c=mix(c,vec3(.24,.12,.25),step(.64,smoke));
    gl_FragColor=vec4(c,step(.42,edge)*opacity);
    #include <colorspace_fragment>
  }`;
