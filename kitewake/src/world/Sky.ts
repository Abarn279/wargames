import * as THREE from 'three';
import { NOISE_GLSL, shaderGlobals } from '../rendering/shaderGlobals';
import { SUN_DIRECTION, type Atmosphere } from './Atmosphere';

/** Flat printed bands of colour, a paper sun, and two-tone clouds. */
export class Sky {
  private readonly clearness = { value: 1 };
  private readonly dome: THREE.Mesh;

  constructor(scene: THREE.Scene, { colours }: Atmosphere) {
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        skyTop: { value: colours.skyTop },
        skyMiddle: { value: colours.skyMiddle },
        horizon: { value: colours.horizon },
        sunlight: { value: colours.sunlight },
        sunDirection: { value: SUN_DIRECTION },
        time: shaderGlobals.time,
        clearness: this.clearness,
      },
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1400, 48, 24), material);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);
  }

  update(eye: THREE.Vector3, visible: boolean, clearness: number): void {
    this.dome.position.copy(eye);
    this.dome.visible = visible;
    this.clearness.value = clearness;
  }
}

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDirection;
  void main(){ vDirection=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

const SKY_FRAGMENT = /* glsl */ `
  varying vec3 vDirection;
  uniform vec3 skyTop,skyMiddle,horizon,sunlight,sunDirection; uniform float time,clearness;
  ${NOISE_GLSL}
  /* Both fields run around the compass, and are cross-faded where the angle wraps to hide the seam. */
  float bandWobble(float a){ return (valueNoise(vec2(a*5.,3.))-.5)*.05+(valueNoise(vec2(a*19.,8.))-.5)*.012; }
  float cloud(float a,float y,float shift){
    float x=a*3.2+time*.004;
    return fbm(vec2(x*1.6+shift,y*9.-1.+shift*3.5))+.10*valueNoise(vec2(x*12.+shift,y*30.));
  }
  void main(){
    vec3 n=normalize(vDirection); float a=atan(n.x,n.z), wrapped=a-6.28318, y=n.y, seam=smoothstep(2.3,3.1416,a);
    float wobble=mix(bandWobble(a),bandWobble(wrapped),seam);
    float band=floor(sqrt(clamp((y+wobble)*1.25,0.,1.))*9.)/9.;
    vec3 c=mix(horizon,skyMiddle,smoothstep(0.,.42,band)); c=mix(c,skyTop,smoothstep(.36,.9,band));
    float sun=dot(n,normalize(vec3(sunDirection.x,.30,sunDirection.z)));
    c=mix(c,mix(c,sunlight,.35),step(.955,sun)); c=mix(c,sunlight*1.05,step(.9885,sun)*clearness);
    float layer=smoothstep(.02,.09,y)*smoothstep(.46,.2,y), density=.55+.6*layer;
    float body=mix(cloud(a,y,0.),cloud(wrapped,y,0.),seam), light=mix(cloud(a,y,-.09),cloud(wrapped,y,-.09),seam);
    float isCloud=step(.655,body*density+.06*layer), isLit=step(.69,light*density+.06*layer);
    vec3 cloudColour=mix(mix(skyMiddle,horizon,.45),mix(horizon,vec3(1.),.45),isLit);
    c=mix(c,cloudColour,isCloud*layer*clearness);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;
