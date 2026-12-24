import { Vector2, Vector3 } from 'three';

/** Uniforms shared by several shaders. They are updated once per frame. */
export const shaderGlobals = {
  time: { value: 0 },
  wind: { value: new Vector2(0, -1) },
  /** Centre of the swimmer's ripples in x/z, with their strength in y. */
  ripple: { value: new Vector3() },
};

export const NOISE_GLSL = /* glsl */ `
float hash21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float valueNoise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){ return valueNoise(p)*.55+valueNoise(p*2.1+7.)*.3+valueNoise(p*4.3+3.)*.15; }`;
