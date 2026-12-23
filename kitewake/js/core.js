'use strict';
/* Kitewake core: maths, noise, cel-shading materials, and the geometry kit every model is built from. */
const T = THREE, K = { time: 0, flags: {}, colliders: [], enemies: [], things: [] };
const TAU = Math.PI * 2, PI = Math.PI;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const wrap = a => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
const dampAng = (a, b, k, dt) => a + wrap(b - a) * (1 - Math.exp(-k * dt));
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), u = smooth(0, 1, x - xi), v = smooth(0, 1, y - yi);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v);
}

/* ---------- materials ---------- */
const GLSL_NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;
const U = { time: { value: 0 }, wind: { value: new T.Vector2(0, -1) }, who: { value: V() } };

const rampTex = (() => {
  const d = new Uint8Array(32);
  for (let i = 0; i < 32; i++) d[i] = i < 16 ? 30 : i < 19 ? 140 : 255;
  const t = new T.DataTexture(d, 32, 1, T.RedFormat);
  t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return t;
})();

const RIM = `
  { float rm = 1. - max(dot(normalize(vViewPosition), normal), 0.);
    outgoingLight += diffuseColor.rgb * step(.74, rm) * .3; }
  #include <opaque_fragment>`;
function toonMat(o = {}) {
  const m = new T.MeshToonMaterial({ vertexColors: true, gradientMap: rampTex, ...o });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', RIM); };
  return m;
}
/* Terrain picks sand / grass / rock per pixel so the boundaries stay as crisp as cut paper. */
function terrainMat(c) {
  const m = new T.MeshToonMaterial({ gradientMap: rampTex });
  const u = {}; for (const k in c) u[k] = { value: new T.Color(c[k]) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP; varying vec3 wN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n wP=(modelMatrix*vec4(position,1.)).xyz; wN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 wP; varying vec3 wN; uniform vec3 sand,grass,grass2,rock,rock2;${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `
        float n=fbm(wP.xz*.16), n2=vn(wP.xz*.9);
        float sl=normalize(wN).y;
        vec3 c=mix(sand,sand*.86,step(wP.y+n2*.18,.32));
        float g=step(1.35+n*1.3-.45,wP.y);
        vec3 gc=mix(grass,grass2,step(.53,n+n2*.07));
        c=mix(c,gc,g);
        float st=step(.45,fract(wP.y*.42+vn(vec2(wP.x+wP.z,wP.y*3.)*.35)*.5));
        c=mix(c,mix(rock,rock2,st),step(sl+n2*.06,.80));
        c=mix(c,grass*.8,step(sl+n2*.06,.835)*step(.80,sl+n2*.06)*g);
        diffuseColor.rgb=c;`);
  };
  return m;
}
const inkMat = new T.ShaderMaterial({
  side: T.BackSide, fog: true,
  uniforms: T.UniformsUtils.merge([T.UniformsLib.fog, { ink: { value: new T.Color('#2a1a35') }, w: { value: .0021 } }]),
  vertexShader: `attribute vec3 sn; uniform float w; varying float vFogDepth;
    void main(){ vec4 p=vec4(position,1.); vec3 n=sn;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
    #endif
    vec4 mv=modelViewMatrix*p; mv.xyz+=normalize(normalMatrix*n)*w*clamp(-mv.z,4.,60.); vFogDepth=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 ink,fogColor; uniform float fogNear,fogFar; varying float vFogDepth;
    void main(){ gl_FragColor=vec4(mix(ink,fogColor,smoothstep(fogNear,fogFar,vFogDepth)),1.);
    #include <colorspace_fragment>
    }`
});
const glowMat = (c, op = 1, add = false) => new T.MeshBasicMaterial({ color: c, transparent: op < 1 || add, opacity: op, fog: !add, depthWrite: op >= 1 && !add, blending: add ? T.AdditiveBlending : T.NormalBlending, side: add ? T.DoubleSide : T.FrontSide });

/* ---------- geometry kit ---------- */
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler();
/* finish a primitive: colour it, place it, and store smoothed normals for the ink hull */
function part(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal, map = new Map(), sn = new Float32Array(p.count * 3);
  const keys = [];
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500);
    keys.push(k); let a = map.get(k); if (!a) map.set(k, a = [0, 0, 0]);
    a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i);
  }
  for (let i = 0; i < p.count; i++) { const a = map.get(keys[i]), l = Math.hypot(...a) || 1; sn[i * 3] = a[0] / l; sn[i * 3 + 1] = a[1] / l; sn[i * 3 + 2] = a[2] / l; }
  g.setAttribute('sn', new T.BufferAttribute(sn, 3));
  const c = new T.Color(color), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.deleteAttribute('uv');
  return move(g, x, y, z, rx, ry, rz, sx, sy, sz);
}
function move(g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _m.compose(V(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), V(sx, sy, sz));
  g.applyMatrix4(_m);
  if (g.attributes.sn) g.attributes.sn.applyNormalMatrix(new T.Matrix3().getNormalMatrix(_m));
  return g;
}
const box = (w, h, d, c, ...r) => part(new T.BoxGeometry(w, h, d), c, ...r);
const cyl = (a, b, h, c, x, y, z, rx, ry, rz, seg = 10) => part(new T.CylinderGeometry(a, b, h, seg), c, x, y, z, rx, ry, rz);
const cone = (r, h, c, x, y, z, rx, ry, rz, seg = 10) => part(new T.ConeGeometry(r, h, seg), c, x, y, z, rx, ry, rz);
const sph = (r, c, x, y, z, sx = 1, sy = 1, sz = 1, seg = 12) => part(new T.SphereGeometry(r, seg, Math.ceil(seg * .7)), c, x, y, z, 0, 0, 0, sx, sy, sz);
const rockG = (r, c, x, y, z, ry = 0, sy = .7) => part(new T.DodecahedronGeometry(r, 0), c, x, y, z, .3, ry, .2, 1, sy, 1);
const tor = (r, t, c, ...a) => part(new T.TorusGeometry(r, t, 6, 18), c, ...a);
const lathe = (pts, c, x, y, z, rx, ry, rz, seg = 16) => part(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg), c, x, y, z, rx, ry, rz);
function flat(pts, depth, c, ...a) { // extruded 2D silhouette
  const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
  return part(new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }), c, ...a);
}
function merge(parts) {
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const out = new T.BufferGeometry();
  for (const a of ['position', 'normal', 'color', 'sn']) {
    const arr = new Float32Array(n * 3); let o = 0;
    for (const g of parts) { arr.set(g.attributes[a].array, o); o += g.attributes[a].array.length; }
    out.setAttribute(a, new T.BufferAttribute(arr, 3));
  }
  out.computeBoundingSphere(); return out;
}
const baseMat = toonMat(), baseMat2 = toonMat({ side: T.DoubleSide });
function solid(parts, mat = baseMat, ink = true, shadow = true) {
  const g = merge(parts), m = new T.Mesh(g, mat);
  m.castShadow = shadow; m.receiveShadow = true;
  if (ink) m.add(new T.Mesh(g, inkMat));
  return m;
}
function group(...kids) { const g = new T.Group(); kids.forEach(k => k && g.add(k)); return g; }
function at(o, x, y, z, ry = 0) { o.position.set(x, y, z); o.rotation.y = ry; return o; }
