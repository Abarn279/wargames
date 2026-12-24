import * as THREE from 'three';
import { NOISE_GLSL } from './shaderGlobals';

/** Three hard steps of light: shadow, a thin half-tone, and full light. */
function createLightRamp(): THREE.DataTexture {
  const texels = new Uint8Array(32).map((_, i) => (i < 16 ? 30 : i < 19 ? 140 : 255));
  const ramp = new THREE.DataTexture(texels, 32, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}
const lightRamp = createLightRamp();

const RIM_LIGHT_GLSL = /* glsl */ `
  { float rim = 1. - max(dot(normalize(vViewPosition), normal), 0.);
    outgoingLight += diffuseColor.rgb * step(.74, rim) * .3; }
  #include <opaque_fragment>`;

/** Cel-shaded material coloured per vertex, with a hard rim light. */
export function createToonMaterial(
  options: THREE.MeshToonMaterialParameters = {},
): THREE.MeshToonMaterial {
  const material = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: lightRamp,
    ...options,
  });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      RIM_LIGHT_GLSL,
    );
  };
  return material;
}

/** Toon material owned by one character, so that it alone can flash white when hit. */
export const createFlashableMaterial = (): THREE.MeshToonMaterial =>
  createToonMaterial({ emissive: new THREE.Color('#fff'), emissiveIntensity: 0 });

export interface TerrainPalette {
  sand: string;
  grass: string;
  grassPatch: string;
  rock: string;
  rockStrata: string;
}

/** Chooses sand, grass or rock per pixel, so their borders stay as crisp as cut paper. */
export function createTerrainMaterial(palette: TerrainPalette): THREE.MeshToonMaterial {
  const material = new THREE.MeshToonMaterial({ gradientMap: lightRamp });
  const colours = Object.fromEntries(
    Object.entries(palette).map(([name, hex]) => [name, { value: new THREE.Color(hex) }]),
  );
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, colours);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWorld; varying vec3 vUpNormal;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vWorld=(modelMatrix*vec4(position,1.)).xyz; vUpNormal=normal;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorld; varying vec3 vUpNormal;
        uniform vec3 sand,grass,grassPatch,rock,rockStrata;${NOISE_GLSL}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `
        float broad=fbm(vWorld.xz*.16), fine=valueNoise(vWorld.xz*.9);
        float flatness=normalize(vUpNormal).y;
        vec3 ground=mix(sand,sand*.86,step(vWorld.y+fine*.18,.32));
        float grassy=step(1.35+broad*1.3-.45,vWorld.y);
        ground=mix(ground,mix(grass,grassPatch,step(.53,broad+fine*.07)),grassy);
        float strata=step(.45,fract(vWorld.y*.42+valueNoise(vec2(vWorld.x+vWorld.z,vWorld.y*3.)*.35)*.5));
        ground=mix(ground,mix(rock,rockStrata,strata),step(flatness+fine*.06,.80));
        float lip=step(flatness+fine*.06,.835)*step(.80,flatness+fine*.06)*grassy;
        diffuseColor.rgb=mix(ground,grass*.8,lip);`,
      );
  };
  return material;
}

/** Draws a slightly inflated, inside-out copy of a mesh, which reads as an ink outline. */
export const inkOutlineMaterial = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  fog: true,
  uniforms: THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    { ink: { value: new THREE.Color('#2a1a35') }, thickness: { value: 0.0021 } },
  ]),
  vertexShader: /* glsl */ `
    attribute vec3 smoothNormal; uniform float thickness; varying float vFogDepth;
    void main(){
      vec4 p=vec4(position,1.); vec3 n=smoothNormal;
      #ifdef USE_INSTANCING
        p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
      #endif
      vec4 mv=modelViewMatrix*p;
      mv.xyz+=normalize(normalMatrix*n)*thickness*clamp(-mv.z,4.,60.);
      vFogDepth=-mv.z; gl_Position=projectionMatrix*mv;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 ink,fogColor; uniform float fogNear,fogFar; varying float vFogDepth;
    void main(){
      gl_FragColor=vec4(mix(ink,fogColor,smoothstep(fogNear,fogFar,vFogDepth)),1.);
      #include <colorspace_fragment>
    }`,
});

/** Unlit colour for flames, lamps and other things that make their own light. */
export function createGlowMaterial(color: string, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: opacity < 1,
    depthWrite: opacity >= 1,
  });
}

/** Additive, double-sided glow for beams of light. */
export const createBeamMaterial = (color: string, opacity: number): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    fog: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

export const sharedToonMaterial = createToonMaterial();
export const sharedDoubleSidedToonMaterial = createToonMaterial({ side: THREE.DoubleSide });
