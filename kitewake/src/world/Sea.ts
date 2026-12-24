import * as THREE from 'three';
import { clamp, TAU } from '../math/scalar';
import { NOISE_GLSL, shaderGlobals } from '../rendering/shaderGlobals';
import { SUN_DIRECTION, type Atmosphere } from './Atmosphere';
import type { Terrain } from './Terrain';
import type { Wind } from './Wind';

/** Width of the charted sea, in metres. */
export const CHART_WIDTH = 1440;
const DEPTH_TEXELS = 1024;
const DEPTH_RANGE = 12;
const DEEPEST = -9;

/** The sea's surface. The shader and `heightAt` use the same waves, so boats sit on what is drawn. */
export class Sea {
  /** Ground height across the chart, packed into bytes. Used for shallows, foam and the sea chart. */
  private readonly bed = new Uint8Array(DEPTH_TEXELS * DEPTH_TEXELS);
  private readonly centre = { value: new THREE.Vector2() };
  private readonly drift = { value: new THREE.Vector2() };
  private readonly visibility = { value: 500 };
  private readonly mesh: THREE.Mesh;

  constructor(
    scene: THREE.Scene,
    { colours }: Atmosphere,
    private readonly terrain: Terrain,
  ) {
    this.chartSeabed();
    const bedTexture = new THREE.DataTexture(this.bed, DEPTH_TEXELS, DEPTH_TEXELS, THREE.RedFormat);
    bedTexture.minFilter = bedTexture.magFilter = THREE.LinearFilter;
    bedTexture.needsUpdate = true;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        ...shaderGlobals,
        bed: { value: bedTexture },
        deepWater: { value: colours.deepWater },
        openWater: { value: colours.openWater },
        shallows: { value: colours.shallows },
        horizon: { value: colours.horizon },
        sunlight: { value: colours.sunlight },
        sunDirection: { value: SUN_DIRECTION },
        visibility: this.visibility,
        centre: this.centre,
        drift: this.drift,
      },
      vertexShader: SEA_VERTEX,
      fragmentShader: SEA_FRAGMENT,
    });
    this.mesh = new THREE.Mesh(createRadialGrid(), material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  /** Height of the water's surface now. Waves flatten as the water shoals. */
  heightAt(x: number, z: number): number {
    const time = shaderGlobals.time.value;
    const calming = clamp(-this.terrain.heightAt(x, z) / 5, 0.12, 1);
    const swell =
      0.42 * Math.sin(x * 0.055 + time * 0.9) +
      0.3 * Math.sin(z * 0.075 - time * 1.1 + x * 0.03) +
      0.16 * Math.sin((x + z) * 0.14 + time * 1.6);
    return calming * swell;
  }

  /** Ground height read from the chart, with both coordinates as fractions 0..1. */
  chartedHeight(u: number, v: number): number {
    const column = Math.floor(u * DEPTH_TEXELS);
    const row = Math.floor(v * DEPTH_TEXELS);
    return (this.bed[row * DEPTH_TEXELS + column] / 255) * DEPTH_RANGE + DEEPEST;
  }

  /** Carries the carved wave marks along with the wind. */
  driftWith(wind: Wind, dt: number): void {
    this.drift.value.x += wind.x * dt * 2.4;
    this.drift.value.y += wind.z * dt * 2.4;
  }

  update(eye: THREE.Vector3, visible: boolean, visibility: number): void {
    this.centre.value.set(eye.x, eye.z);
    this.mesh.visible = visible;
    this.visibility.value = visibility * 1.1;
  }

  private chartSeabed(): void {
    const toWorld = (texel: number): number =>
      ((texel + 0.5) / DEPTH_TEXELS) * CHART_WIDTH - CHART_WIDTH / 2;
    for (let row = 0; row < DEPTH_TEXELS; row++) {
      for (let column = 0; column < DEPTH_TEXELS; column++) {
        const height = this.terrain.heightAt(toWorld(column), toWorld(row));
        this.bed[row * DEPTH_TEXELS + column] = clamp((height - DEEPEST) / DEPTH_RANGE) * 255;
      }
    }
  }
}

/** Rings that widen with distance: fine water nearby, coarse water at the horizon. */
function createRadialGrid(): THREE.BufferGeometry {
  const segments = 128;
  const rings = 84;
  const positions: number[] = [];
  const triangles: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const radius = ring === 0 ? 0 : 1.6 * 1.0835 ** ring + ring * 0.55;
    for (let segment = 0; segment < segments; segment++) {
      const angle = (segment / segments) * TAU;
      positions.push(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
      if (ring === rings) continue;
      const inner = ring * segments + segment;
      const innerNext = ring * segments + ((segment + 1) % segments);
      triangles.push(inner, inner + segments, innerNext);
      triangles.push(innerNext, inner + segments, innerNext + segments);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(triangles);
  return geometry;
}

const BED_HEIGHT_GLSL = /* glsl */ `
  float bedHeight(vec2 p){
    bool charted=abs(p.x)<=${CHART_WIDTH / 2}.&&abs(p.y)<=${CHART_WIDTH / 2}.;
    float h=texture2D(bed,p/${CHART_WIDTH}.+.5).r*${DEPTH_RANGE}.+${DEEPEST}.;
    return charted?h:${DEEPEST}.;
  }`;

const SEA_VERTEX = /* glsl */ `
  uniform float time; uniform vec2 centre; uniform sampler2D bed; varying vec3 vWorld; varying float vSwell;
  ${BED_HEIGHT_GLSL}
  void main(){
    vec2 p=position.xz+centre; float calming=clamp(-bedHeight(p)/5.,.12,1.);
    vSwell=.42*sin(p.x*.055+time*.9)+.3*sin(p.y*.075-time*1.1+p.x*.03)+.16*sin((p.x+p.y)*.14+time*1.6);
    vWorld=vec3(p.x,vSwell*calming,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  }`;

const SEA_FRAGMENT = /* glsl */ `
  uniform float time,visibility; uniform vec2 wind,drift;
  uniform vec3 deepWater,openWater,shallows,horizon,sunlight,sunDirection,ripple;
  uniform sampler2D bed; varying vec3 vWorld; varying float vSwell;
  ${NOISE_GLSL} ${BED_HEIGHT_GLSL}
  const vec3 FOAM=vec3(1.,.98,.93);
  void main(){
    vec2 p=vWorld.xz; float depth=-bedHeight(p), eyeDistance=distance(vWorld,cameraPosition);

    /* flat bands of colour by swell, then by depth */
    float patches=fbm(p*.02+time*.01);
    vec3 c=mix(deepWater,openWater,step(.0,vSwell+(patches-.5)*1.4));
    c=mix(c,mix(openWater,shallows,.28),step(.46,vSwell+(patches-.5)*1.2));
    float wobble=(valueNoise(p*.35+time*.12)-.5)*1.6;
    c=mix(c,mix(openWater,shallows,.55),step(depth+wobble,6.2));
    c=mix(c,shallows,step(depth+wobble,3.4));
    c=mix(c,mix(shallows,vec3(1.),.22),step(depth+wobble*.4,1.1));

    /* carved strokes: long marks lying across the wind and travelling with it */
    vec2 along=normalize(wind), across=vec2(-along.y,along.x);
    vec2 uv=vec2(dot(p,across)*.10,dot(p-drift,along)*.62);
    float row=floor(uv.y), offset=hash21(vec2(row,2.));
    float run=valueNoise(vec2(uv.x*1.4+offset*40.,row*3.7));
    float curve=fract(uv.y+.28*sin(uv.x*3.+offset*6.));
    float stroke=step(.70,run)*step(curve,.10+.10*(run-.7)*3.)*step(1.8,depth)*step(eyeDistance,170.);
    stroke*=step(.35,valueNoise(p*.05+4.));
    c=mix(c,mix(shallows,vec3(1.),.62),stroke*.9);

    /* the sun's road */
    float towardsSun=dot(normalize(p-cameraPosition.xz),normalize(sunDirection.xz));
    float glitter=valueNoise(vec2(dot(p,across)*.5,dot(p,along)*1.5-time*1.3));
    c=mix(c,sunlight,step(1.-smoothstep(.965,1.,towardsSun)*.52,glitter)*step(25.,eyeDistance)*.85);

    /* foam that walks up the beach */
    float phase=depth*1.7+valueNoise(p*.4)*1.8-time*.55;
    float ring=step(.80,fract(phase))*step(depth,2.6)*step(.25,valueNoise(p*.7+time*.1));
    float lip=step(depth+.10*sin(time*1.2)+valueNoise(p*.9)*.22,.34);
    c=mix(c,FOAM,max(ring*.8,lip)*step(-.4,depth));

    /* ripples around a swimmer */
    float r=distance(p,ripple.xz);
    float ripples=step(abs(fract(r*.55-time*1.1)-.5),.07)*step(r,1.2+ripple.y)*step(.01,ripple.y);
    c=mix(c,FOAM,ripples*.8);

    c=mix(c,horizon,floor(smoothstep(visibility*.22,visibility,eyeDistance)*8.)/8.);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;
