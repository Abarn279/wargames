'use strict';
/* The sea, the sky, the islands and everything bolted to them. x is east, z is south, sea level is y = 0. */
const scene = new T.Scene();
const SHRINE = V(3000, 0, 3000);

/* ---------- terrain ---------- */
const C2 = { sand: '#f3d9a4', grass: '#7fae5b', grass2: '#94bf62', rock: '#a9718a', rock2: '#8d5c7c' };
const ISLES = [
  { id: 'thistle', name: 'Thistle Cay', x: 0, z: 0, r: 72, c: C2, shape(h, x, z) {
    h = plat(h, x, z, 5, 18, 26, 2.6, 7); h = plat(h, x, z, 16, -26, 11, 6.5, 3); h = plat(h, x, z, -18, -22, 17, 11, 3.5);
    h = ramp(h, x, z, 20, 6, 2.6, 18, -17, 6.5, 3); return ramp(h, x, z, 11, -28, 6.5, -4, -26, 11, 3); } },
  { id: 'cinder', name: 'The Cinder Stair', x: 400, z: -170, r: 76, c: { sand: '#8c7480', grass: '#d98a4e', grass2: '#e8a45a', rock: '#5c4a6b', rock2: '#493a59' }, shape(h, x, z) {
    h = plat(h, x, z, 0, 0, 36, 5, 4); h = plat(h, x, z, -4, -6, 22, 11, 2.5); h = plat(h, x, z, -6, -10, 12, 18, 2.5);
    h = ramp(h, x, z, 34, 40, 1.2, 20, 22, 5, 3.4); h = ramp(h, x, z, 29, 8, 5, 14, 1, 11, 2.6); return ramp(h, x, z, -21, 6, 11, -10, -4, 18, 2.6); } },
  { id: 'mills', name: 'Mill Reach', x: -380, z: -230, r: 84, c: { sand: '#f6e3b8', grass: '#5fae92', grass2: '#7cc29c', rock: '#d3906f', rock2: '#b97560' }, shape(h, x, z) {
    h = plat(h, x, z, 0, 0, 56, 3, 8); h = plat(h, x, z, 0, -10, 14, 25, 3); h = plat(h, x, z, 40, 20, 9, 8, 2.5);
    h = ramp(h, x, z, 22, 38, 3, 37, 24, 8, 2.6); h = plat(h, x, z, -42, 10, 6, 5, 6); h = plat(h, x, z, 30, -42, 6, 5, 6); return plat(h, x, z, -20, 46, 6, 4.5, 6); } },
  { id: 'mirror', name: 'Mirror Shoals', x: 60, z: 430, r: 84, c: { sand: '#f7dfd0', grass: '#c58fb4', grass2: '#d6a3c0', rock: '#6f8fb0', rock2: '#5c7a9e' }, shape(h, x, z) {
    h = Math.min(h, 1.1 + 1.5 * (noise(x * .06 + 9, z * .06) - .55)); h = plat(h, x, z, 0, 12, 34, 1.6, 6); h = plat(h, x, z, 0, -36, 14, 9, 2.5);
    return ramp(h, x, z, 2, -13, 1.6, 1, -29, 9, 3); } },
  { id: 'quiet', name: 'The Quiet', x: 0, z: -580, r: 62, c: { sand: '#6d6480', grass: '#6d6480', grass2: '#766c8a', rock: '#3d3452', rock2: '#322a45' }, shape(h, x, z) {
    return ramp(plat(h, x, z, 0, 0, 33, 3, 3), x, z, 0, 46, .8, 0, 30, 3, 5); } },
  { id: 'i1', name: 'Gull\u2019s Thumb', x: 210, z: 60, r: 24, kind: 'fight' }, { id: 'i2', name: 'Two Matches', x: 230, z: -330, r: 26, kind: 'flare' },
  { id: 'i3', name: 'The Teacup', x: -200, z: -60, r: 22, kind: 'chest' }, { id: 'i4', name: 'Needle Rock', x: -260, z: 230, r: 26, kind: 'kite', shape: (h, x, z) => plat(h, x, z, 0, -4, 5, 17, 2) },
  { id: 'i5', name: 'Lost Button', x: 330, z: 270, r: 22, kind: 'chest' }, { id: 'i6', name: 'Old Molar', x: -190, z: -430, r: 24, kind: 'fight' }
];
function plat(h, x, z, cx, cz, r, y, e) { const k = smooth(r + e, r, Math.hypot(x - cx, z - cz)); return y > h ? lerp(h, y, k) : h; }
function ramp(h, x, z, ax, az, ah, bx, bz, bh, w) {
  const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
  return lerp(h, lerp(ah, bh, t), smooth(w + 1.6, w, d));
}
const STEP = 1.25;
for (const I of ISLES) {
  const n = I.n = Math.ceil(I.r * 2.3 / STEP), half = n * STEP / 2; I.half = half; I.H = new Float32Array((n + 1) * (n + 1));
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = i * STEP - half, z = j * STEP - half, a = Math.atan2(z, x), d = Math.hypot(x, z) + (noise(Math.cos(a) * 2.2 + I.x, Math.sin(a) * 2.2 + I.z) - .5) * I.r * .22;
    let h = lerp(-9, -.2, smooth(I.r * 1.12, I.r * .9, d)); if (d < I.r * .92) h = lerp(h, 1.5, smooth(I.r * .92, I.r * .66, d));
    if (I.kind) h = plat(h, x, z, 0, 0, I.r * .4, 2.6, 5);
    h += (noise(x * .13 + I.x, z * .13) - .5) * .5 * smooth(0, 1, h);
    I.H[j * (n + 1) + i] = I.shape ? I.shape(h, x, z) : h;
  }
}
function islandAt(x, z) { for (const I of ISLES) if (Math.abs(x - I.x) < I.half && Math.abs(z - I.z) < I.half) return I; return null; }
function terrainH(x, z) {
  if (x > 1500) return -60;
  const I = islandAt(x, z); if (!I) return -9;
  const fx = (x - I.x + I.half) / STEP, fz = (z - I.z + I.half) / STEP, i = Math.min(fx | 0, I.n - 1), j = Math.min(fz | 0, I.n - 1), u = fx - i, v = fz - j, w = I.n + 1, H = I.H, o = j * w + i;
  return u + v < 1 ? H[o] + (H[o + 1] - H[o]) * u + (H[o + w] - H[o]) * v : H[o + w + 1] + (H[o + w] - H[o + w + 1]) * (1 - u) + (H[o + 1] - H[o + w + 1]) * (1 - v);
}
for (const I of ISLES) {
  const w = I.n + 1, pos = new Float32Array(w * w * 3), idx = [];
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const o = j * w + i; pos.set([i * STEP - I.half, I.H[o], j * STEP - I.half], o * 3); if (i < I.n && j < I.n) { if (Math.max(I.H[o], I.H[o + 1], I.H[o + w], I.H[o + w + 1]) > -8.8) idx.push(o, o + w, o + 1, o + 1, o + w, o + w + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  I.mesh = new T.Mesh(g, terrainMat(I.c || C2)); I.mesh.position.set(I.x, 0, I.z); I.mesh.receiveShadow = I.mesh.castShadow = true; scene.add(I.mesh);
}

/* ---------- colliders: vertical boxes (with yaw) and posts ---------- */
const addBox = (x, y, z, w, h, d, yaw = 0, o = {}) => { const c = { x, z, y0: y, y1: y + h, hx: w / 2, hz: d / 2, c: Math.cos(yaw), s: Math.sin(yaw), R: Math.hypot(w, d) / 2, on: true, ...o }; K.colliders.push(c); return c; };
const addPost = (x, z, r, y0, y1, o = {}) => { const c = { x, z, r, y0, y1, R: r, on: true, ...o }; K.colliders.push(c); return c; };
const toLocal = (c, x, z) => { const dx = x - c.x, dz = z - c.z; return [dx * c.c - dz * c.s, dx * c.s + dz * c.c]; };
function groundAt(x, z, y) {
  let h = terrainH(x, z);
  for (const c of K.colliders) { if (!c.on || c.y1 > y + .55 || c.y1 <= h || Math.abs(c.x - x) > c.R || Math.abs(c.z - z) > c.R) continue; if (c.r) { if (dist2(x, z, c.x, c.z) < c.r) h = c.y1; } else { const [a, b] = toLocal(c, x, z); if (Math.abs(a) <= c.hx && Math.abs(b) <= c.hz) h = c.y1; } }
  return h;
}
function pushOut(p, rad, y0, y1, skip) { // slide a circle out of every wall it overlaps
  let hit = false;
  for (const c of K.colliders) {
    if (!c.on || c.y0 >= y1 || c.y1 <= y0 || (skip && c[skip]) || Math.abs(c.x - p.x) > c.R + rad || Math.abs(c.z - p.z) > c.R + rad) continue;
    if (c.r) { const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || .01, m = c.r + rad; if (d < m) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; hit = true; } }
    else {
      const [a, b] = toLocal(c, p.x, p.z), qa = clamp(a, -c.hx, c.hx), qb = clamp(b, -c.hz, c.hz); let da = a - qa, db = b - qb, d = Math.hypot(da, db); if (d >= rad) continue;
      if (d < 1e-4) { const ex = c.hx - Math.abs(a), ez = c.hz - Math.abs(b); if (ex < ez) { da = Math.sign(a) || 1; db = 0; d = -ex; } else { da = 0; db = Math.sign(b) || 1; d = -ez; } } else { da /= d; db /= d; }
      const m = rad - d; p.x += (da * c.c + db * c.s) * m; p.z += (-da * c.s + db * c.c) * m; hit = true;
    }
  }
  return hit;
}
function solidPoint(x, y, z) { for (const c of K.colliders) { if (!c.on || c.thin || y < c.y0 || y > c.y1 || Math.abs(c.x - x) > c.R || Math.abs(c.z - z) > c.R) continue; if (c.r) { if (dist2(x, z, c.x, c.z) < c.r) return true; } else { const [a, b] = toLocal(c, x, z); if (Math.abs(a) < c.hx && Math.abs(b) < c.hz) return true; } } return false; }

/* ---------- moods: the world regains colour with every lamp ---------- */
const MOODS = [
  { top: '#40518a', mid: '#a9789f', hor: '#f3ae96', deep: '#1d4a63', sea: '#2b6d7c', shal: '#76b5a4', sun: '#ffd2a8', si: 3.0, hs: '#b9a6d8', hg: '#6d5672', hi: 1.75, far: 520 },
  { top: '#38679c', mid: '#cf8c92', hor: '#ffc39a', deep: '#17536f', sea: '#25808c', shal: '#83c8b0', sun: '#ffdcae', si: 3.3, hs: '#bdb8e2', hg: '#7a6270', hi: 1.8, far: 640 },
  { top: '#2f7db4', mid: '#8fc3c9', hor: '#ffdcae', deep: '#126284', sea: '#1f94a0', shal: '#93d9bd', sun: '#ffe9c4', si: 3.5, hs: '#c0d2ec', hg: '#8a7466', hi: 1.85, far: 800 },
  { top: '#2487cf', mid: '#7fd0de', hor: '#fff1c9', deep: '#0f6f9c', sea: '#1ba6b4', shal: '#a5ead0', sun: '#fff3d8', si: 3.7, hs: '#cfe4f7', hg: '#94846a', hi: 1.9, far: 980 }
];
const QUIET = { top: '#1d1a33', mid: '#453a5e', hor: '#8d6c84', deep: '#1d2440', sea: '#2c3557', shal: '#575b80', sun: '#d9b8d8', si: 2.4, hs: '#8f84b8', hg: '#4a3d5e', hi: 1.7, far: 260 };
const INSIDE = { top: '#1c1226', mid: '#1c1226', hor: '#1c1226', deep: '#000', sea: '#000', shal: '#000', sun: '#ffc78f', si: 3.4, hs: '#d9a8b0', hg: '#a0605c', hi: 2.6, far: 90 };
const mood = {}; const toMood = m => { const o = {}; for (const k in m) o[k] = typeof m[k] === 'string' ? new T.Color(m[k]) : m[k]; return o; };
[...MOODS, QUIET, INSIDE].forEach((m, i, a) => { a[i] = toMood(m); }); const MD = MOODS.map(toMood), MQ = toMood(QUIET), MI = toMood(INSIDE);
Object.assign(mood, toMood(MOODS[0]));
const sun = new T.DirectionalLight(0xffffff, 3), hemi = new T.HemisphereLight(0xffffff, 0x888888, 1.8);
const SUN_DIR = V(-.62, .62, .48).normalize();
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -46, right: 46, top: 46, bottom: -46, near: 10, far: 220 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
scene.add(sun, sun.target, hemi); scene.fog = new T.Fog(0xffffff, 60, 600);
function setMood(target, k) { for (const n in target) if (typeof target[n] === 'number') mood[n] = lerp(mood[n], target[n], k); else mood[n].lerp(target[n], k); }

/* ---------- sky: flat printed bands, a paper sun, two-tone clouds ---------- */
const skyU = { top: { value: mood.top }, mid: { value: mood.mid }, hor: { value: mood.hor }, sunC: { value: mood.sun }, sd: { value: SUN_DIR }, time: U.time, calm: { value: 1 } };
const sky = new T.Mesh(new T.SphereGeometry(1400, 48, 24), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 top,mid,hor,sunC,sd; uniform float time,calm; ${GLSL_NOISE}
    /* fields over the compass angle, cross-faded where the angle wraps so no seam shows */
    float wb(float a){return (vn(vec2(a*5.,3.))-.5)*.05+(vn(vec2(a*19.,8.))-.5)*.012;}
    float cl(float a,float y,float o){float x=a*3.2+time*.004;return fbm(vec2(x*1.6+o,y*9.-1.+o*3.5))+.10*vn(vec2(x*12.+o,y*30.));}
    void main(){ vec3 n=normalize(d); float a=atan(n.x,n.z), y=n.y, sm=smoothstep(2.3,3.1416,a);
      float w=mix(wb(a),wb(a-6.28318),sm);
      float e=clamp((y+w)*1.25,0.,1.), q=floor(sqrt(e)*9.)/9.;
      vec3 c=mix(hor,mid,smoothstep(0.,.42,q)); c=mix(c,top,smoothstep(.36,.9,q));
      float s=dot(n,normalize(vec3(sd.x,.30,sd.z)));
      c=mix(c,mix(c,sunC,.35),step(.955,s)); c=mix(c,sunC*1.05,step(.9885,s)*calm);
      float f=mix(cl(a,y,0.),cl(a-6.28318,y,0.),sm), f2=mix(cl(a,y,-.09),cl(a-6.28318,y,-.09),sm); float band=smoothstep(.02,.09,y)*smoothstep(.46,.2,y);
      float m=step(.655,f*(.55+.6*band)+.06*band); float lit=step(.69,f2*(.55+.6*band)+.06*band);
      c=mix(c,mix(mix(mid,hor,.45),mix(hor,vec3(1.),.45),lit),m*band*calm);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
})); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);

/* ---------- sea ---------- */
const MAPN = 1024, MAPW = 1440, bed = new Uint8Array(MAPN * MAPN);
for (let j = 0; j < MAPN; j++) for (let i = 0; i < MAPN; i++) { const h = terrainH((i + .5) / MAPN * MAPW - MAPW / 2, (j + .5) / MAPN * MAPW - MAPW / 2); bed[j * MAPN + i] = clamp((h + 9) / 12) * 255; }
const bedTex = new T.DataTexture(bed, MAPN, MAPN, T.RedFormat); bedTex.minFilter = bedTex.magFilter = T.LinearFilter; bedTex.needsUpdate = true;
function waveH(x, z, t = K.time) { const k = clamp(-terrainH(x, z) / 5, .12, 1); return k * (.42 * Math.sin(x * .055 + t * .9) + .3 * Math.sin(z * .075 - t * 1.1 + x * .03) + .16 * Math.sin((x + z) * .14 + t * 1.6)); }
const seaU = { time: U.time, wind: U.wind, who: U.who, bed: { value: bedTex }, deep: { value: mood.deep }, sea: { value: mood.sea }, shal: { value: mood.shal }, hor: { value: mood.hor }, sunC: { value: mood.sun }, sd: { value: SUN_DIR }, far: { value: 500 }, c0: { value: new T.Vector2() }, flow: { value: new T.Vector2() } };
const sea = (() => {
  const seg = 128, rings = 84, p = [], ix = []; for (let r = 0; r <= rings; r++) for (let s = 0; s < seg; s++) { const R = r ? 1.6 * Math.pow(1.0835, r) + r * .55 : 0, a = s / seg * TAU; p.push(Math.sin(a) * R, 0, Math.cos(a) * R); }
  for (let r = 0; r < rings; r++) for (let s = 0; s < seg; s++) { const a = r * seg + s, b = r * seg + (s + 1) % seg; ix.push(a, a + seg, b, b, a + seg, b + seg); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const m = new T.Mesh(g, new T.ShaderMaterial({
    uniforms: seaU, vertexShader: `uniform float time; uniform vec2 c0; uniform sampler2D bed; varying vec3 w; varying float wh;
    void main(){ vec2 q=position.xz+c0; float b=texture2D(bed,q/${MAPW}.+.5).r*12.-9.; if(abs(q.x)>${MAPW / 2}.||abs(q.y)>${MAPW / 2}.) b=-9.;
      float k=clamp(-b/5.,.12,1.); wh=.42*sin(q.x*.055+time*.9)+.3*sin(q.y*.075-time*1.1+q.x*.03)+.16*sin((q.x+q.y)*.14+time*1.6);
      w=vec3(q.x,wh*k,q.y); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `uniform float time,far; uniform vec2 wind,flow; uniform vec3 deep,sea,shal,hor,sunC,sd,who; uniform sampler2D bed; varying vec3 w; varying float wh; ${GLSL_NOISE}
    void main(){ float b=texture2D(bed,w.xz/${MAPW}.+.5).r*12.-9.; if(abs(w.x)>${MAPW / 2}.||abs(w.z)>${MAPW / 2}.) b=-9.;
      float D=-b, ds=distance(w,cameraPosition); vec2 q=w.xz;
      float sw=fbm(q*.02+time*.01);
      vec3 c=mix(deep,sea,step(.0,wh+(sw-.5)*1.4)); c=mix(c,mix(sea,shal,.28),step(.46,wh+(sw-.5)*1.2));
      float wob=(vn(q*.35+time*.12)-.5)*1.6;
      c=mix(c,mix(sea,shal,.55),step(D+wob,6.2)); c=mix(c,shal,step(D+wob,3.4)); c=mix(c,mix(shal,vec3(1.),.22),step(D+wob*.4,1.1));
      /* carved strokes: long marks lying across the wind, travelling with it */
      vec2 f=normalize(wind), s=vec2(-f.y,f.x); vec2 uv=vec2(dot(q,s)*.10,dot(q-flow,f)*.62);
      float row=floor(uv.y), off=h21(vec2(row,2.)); float len=vn(vec2(uv.x*1.4+off*40.,row*3.7)); float curve=fract(uv.y+.28*sin(uv.x*3.+off*6.));
      float st=step(.70,len)*step(curve,.10+.10*(len-.7)*3.)*step(1.8,D)*step(ds,170.); st*=step(.35,vn(q*.05+4.));
      c=mix(c,mix(shal,vec3(1.),.62),st*.9);
      /* sun road */
      vec2 vd=normalize(w.xz-cameraPosition.xz); float al=dot(vd,normalize(sd.xz)); float gl=step(1.-smoothstep(.965,1.,al)*.52,vn(vec2(dot(q,s)*.5,dot(q,f)*1.5-time*1.3)))*step(25.,ds); c=mix(c,sunC,gl*.85);
      /* foam that walks up the beach */
      float ph=D*1.7+vn(q*.4)*1.8-time*.55; float ring=step(.80,fract(ph))*step(D,2.6)*step(.25,vn(q*.7+time*.1)); float lip=step(D+.10*sin(time*1.2)+vn(q*.9)*.22,.34); c=mix(c,vec3(1.,.98,.93),max(ring*.8,lip)*step(-.4,D));
      float r=distance(q,who.xz); float rp=step(abs(fract(r*.55-time*1.1)-.5),.07)*step(r,1.2+who.y)*step(.01,who.y); c=mix(c,vec3(1.,.98,.93),rp*.8);
      c=mix(c,hor,floor(smoothstep(far*.22,far,ds)*8.)/8.);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  })); m.frustumCulled = false; scene.add(m); return m;
})();

/* ---------- static props, baked into one mesh per place ---------- */
const bake = {}; const put = (id, ...g) => (bake[id] = bake[id] || []).push(...g);
const TONES = { wood: '#a5694a', dark: '#5b3a4b', cream: '#f7e6c8', red: '#d8513f', teal: '#2c8c8c', gold: '#f2b03d', navy: '#2d3568', stone: '#b8a6b4', stone2: '#8f7f96', leaf: '#3f8a63', leaf2: '#5ca56a', white: '#fff7e8' };
const TREES = { pine(x, y, z, s, k) { // tiered umbrella pine
    const a = k % 6.28, l = k * 7 % 1 > .5; return [cyl(.16 * s, .3 * s, 3.6 * s, TONES.wood, x, y + 1.8 * s, z, .05, a, .06), ...[[1.9, 3.3], [1.4, 4.2], [.8, 5]].map(([r, h], i) => lathe([[0, -.1], [r * .8, -.18], [r, .06], [r * .55, .5], [0, .72]], (i % 2) ^ l ? TONES.leaf : TONES.leaf2, x + Math.sin(a + i) * .25, y + h * s, z + Math.cos(a + i) * .25, 0, a, 0, 9).scale(1, 1, 1))]; },
  ember(x, y, z, s, k) { return [cyl(.14 * s, .32 * s, 3 * s, '#3b2c42', x, y + 1.5 * s, z, .1, k, .12), sph(1.25 * s, '#c9483c', x, y + 3.5 * s, z, 1, .7, 1, 8), sph(.85 * s, '#ee7a43', x + .6 * s, y + 4.1 * s, z + .2, 1, .7, 1, 8)]; },
  coral(x, y, z, s, k) { return [cyl(.12 * s, .26 * s, 2.4 * s, '#e8788a', x, y + 1.2 * s, z), ...[0, 1, 2, 3].map(i => { const a = k + i * 1.57; return cyl(.07 * s, .15 * s, 1.8 * s, i % 2 ? '#f394a0' : '#e8788a', x + Math.sin(a) * .5 * s, y + 2.5 * s, z + Math.cos(a) * .5 * s, Math.cos(a) * .6, 0, -Math.sin(a) * .6, 6); })]; } };
function scatter(I, n, kind, avoid, seed, r0 = 0) {
  const R = rng(seed); let c = 0, g = 0; while (c < n && g++ < n * 30) { const a = R() * TAU, d = lerp(r0, I.r * .74, Math.sqrt(R())), lx = Math.cos(a) * d, lz = Math.sin(a) * d, x = I.x + lx, z = I.z + lz, h = terrainH(x, z);
    if (h < 1.9 || Math.abs(terrainH(x + 1.5, z) - h) + Math.abs(terrainH(x, z + 1.5) - h) > .7 || avoid.some(q => dist2(lx, lz, q[0], q[1]) < q[2])) continue;
    const s = .8 + R() * .5; put(I.id, ...TREES[kind](x, h - .1, z, s, R() * 6)); addPost(x, z, .42, h - 1, h + 5, { thin: true }); avoid.push([lx, lz, 3.4]); c++; }
}
function rocks(I, n, seed, col) { const R = rng(seed); for (let i = 0; i < n; i++) { const a = R() * TAU, d = I.r * (.62 + R() * .34), x = I.x + Math.cos(a) * d, z = I.z + Math.sin(a) * d, h = terrainH(x, z); if (h > 1.6 || h < -5) continue; const s = .7 + R() * 1.7; put(I.id, rockG(s, col, x, h + s * .2, z, R() * 6)); if (s > 1) addPost(x, z, s * .85, h - 2, h + s * .8, { rock: 1 }); } }
function house(id, x, z, yaw, w, d, wall, roof) {
  const y = terrainH(x, z) - .1, g = [], h = 3;
  g.push(box(w, h, d, wall, 0, h / 2, 0), box(w + .12, .5, d + .12, TONES.stone2, 0, .2, 0), box(w + .1, .14, d + .1, TONES.wood, 0, 2.2, 0));
  // upturned-hull roof: the village is built from old boats
  g.push(part(new T.CylinderGeometry(d * .66, d * .66, w + 1.2, 10, 1, false, 0, PI), roof, 0, h - .12, 0, 0, 0, PI / 2, 1, 1, 1), box(w + 1.6, .22, .3, TONES.wood, 0, h + d * .66 - .1, 0));
  g.push(box(1.1, 1.9, .14, TONES.dark, 0, 1.05, d / 2 + .02), sph(.07, TONES.gold, .36, 1.05, d / 2 + .13)); for (const s of [-1, 1]) g.push(box(.9, .8, .12, TONES.gold, s * w * .33, 1.6, d / 2 + .02), box(1.1, .12, .2, TONES.wood, s * w * .33, 1.14, d / 2 + .06), box(.08, .8, .16, TONES.wood, s * w * .33, 1.6, d / 2 + .03));
  g.push(cyl(.22, .26, 1.4, TONES.stone, w * .3, h + d * .7, -.3)); g.forEach(q => move(q, x, y, z, 0, yaw)); put(id, ...g); addBox(x, y, z, w, h + d * .6, d, yaw);
}
const BEAMS = {};
function lighthouse(id, x, z, stripe, h = 15) {
  const y = terrainH(x, z) - .2, g = [cyl(3.4, 3.7, 1, TONES.stone2, 0, .5, 0, 0, 0, 0, 14)]; const n = 5;
  for (let i = 0; i < n; i++) { const a = lerp(2.6, 1.6, i / n), b = lerp(2.6, 1.6, (i + 1) / n); g.push(cyl(b, a, h / n, i % 2 ? stripe : TONES.white, 0, 1 + h / n * (i + .5), 0, 0, 0, 0, 14)); }
  g.push(cyl(2.4, 1.9, .5, TONES.dark, 0, h + 1.2, 0, 0, 0, 0, 14), tor(2.3, .07, TONES.gold, 0, h + 2.1, 0, PI / 2), cone(2.3, 1.9, stripe, 0, h + 4.7, 0, 0, 0, 0, 14), sph(.25, TONES.gold, 0, h + 5.8, 0));
  for (let i = 0; i < 6; i++) { const a = i * TAU / 6; g.push(cyl(.07, .07, 2.4, TONES.dark, Math.sin(a) * 1.5, h + 2.6, Math.cos(a) * 1.5), cyl(.05, .05, .9, TONES.gold, Math.sin(a + .5) * 2.3, h + 1.75, Math.cos(a + .5) * 2.3)); }
  g.push(box(1.5, 2.3, .4, TONES.dark, 0, 2, 2.45), box(1.9, .3, .6, TONES.gold, 0, 3.25, 2.45)); g.forEach(q => move(q, x, y, z)); put(id, ...g); addPost(x, z, 3.1, y - 1, y + h + 6);
  const L = new T.Mesh(new T.SphereGeometry(.95, 12, 8), glowMat('#4a3d5e')); L.position.set(x, y + h + 2.6, z);
  const cg = new T.ConeGeometry(9, 150, 20, 1, true); cg.translate(0, -75, 0); cg.rotateX(-PI / 2); const B = new T.Group(); for (const s of [0, PI]) { const m = new T.Mesh(cg, glowMat('#ffdf9a', .16, true)); m.rotation.y = s; B.add(m); } B.position.copy(L.position); B.visible = false; scene.add(L, B);
  BEAMS[id] = { lamp: L, beam: B, pos: L.position, x, z, y, lit: false }; return y;
}
function setLamp(id, on) { const b = BEAMS[id]; b.lit = on; b.beam.visible = on; b.lamp.material.color.set(on ? '#fff0b8' : '#4a3d5e'); }

/* ---------- interactive pieces ---------- */
const act = (x, y, z, r, label, fn, cond) => { const t = { x, y, z, r, label, fn, cond }; K.things.push(t); return t; };
const addTick = f => K.ticks.push(f); K.ticks = [];
const flameG = lathe([[0, -.4], [.3, -.12], [.26, .18], [.1, .55], [0, .85]], '#fff', 0, 0, 0, 0, 0, 0, 8);
K.braziers = [];
function brazier(x, y, z, o = {}) {
  const m = at(solid([cyl(.5, .25, .45, '#4d3f5c', 0, 1.1, 0), cyl(.12, .2, 1, '#4d3f5c', 0, .5, 0), cyl(.4, .5, .15, '#6b5a78', 0, .08, 0), tor(.5, .06, TONES.gold, 0, 1.32, 0, PI / 2)]), x, y, z);
  const f = new T.Group(), a = new T.Mesh(flameG, glowMat('#ff8a3c')), b = new T.Mesh(flameG, glowMat('#ffe28a')); b.scale.setScalar(.58); b.position.y = -.08; f.add(a, b); b.renderOrder = 2; b.material.depthTest = true; f.position.y = 1.75; b.position.z = .0; b.scale.set(.6, .6, 1.12); m.add(f); f.visible = false; scene.add(m); addPost(x, z, .42, y, y + 1.4, { thin: true });
  const B = { x, y: y + 1.5, z, lit: false, r: 1.1, t: 0, ...o, m, light(q) { if (B.lit) { B.t = o.time || 0; return; } B.lit = true; B.t = o.time || 0; f.visible = true; if (!q) { Snd.play('burn'); FX.burst(x, y + 1.6, z, 12, ['#ff8a3c', '#ffe28a'], 4); if (B.onlight) B.onlight(); } }, out() { B.lit = false; f.visible = false; } };
  addTick((dt, near) => { if (!f.visible) return; f.scale.set(1 + .1 * Math.sin(K.time * 13 + x), 1 + .18 * Math.sin(K.time * 17 + z), 1 + .1 * Math.sin(K.time * 11)); if (o.time && B.lit && (B.t -= dt) <= 0) B.out(); });
  if (o.lit) B.light(true); K.braziers.push(B); return B;
}
function gate(x, y, z, w, yaw = 0, h = 4.5) {
  const g = [], n = Math.round(w / .8); for (let i = 0; i <= n; i++) g.push(cyl(.13, .13, h, '#4d3f5c', -w / 2 + i * w / n, h / 2, 0, 0, 0, 0, 6), cone(.2, .4, TONES.gold, -w / 2 + i * w / n, h + .15, 0, 0, 0, 0, 6)); for (const q of [.8, h * .75]) g.push(box(w, .22, .22, TONES.gold, 0, q, 0));
  const m = at(solid(g), x, y, z, yaw); scene.add(m); const c = addBox(x, y - 2, z, w, h + 5, .7, yaw, { thin: true }), G = { m, c, open: false, set(o, q) { if (G.open === o) return; G.open = o; c.on = !o; if (q) m.position.y = o ? y - h - 1 : y; else Snd.play('gate'); } };
  addTick(dt => { m.position.y = damp(m.position.y, G.open ? y - h - 1.2 : y, 4, dt); m.visible = m.position.y > y - h - .8; }); return G;
}
function chest(id, x, y, z, yaw, loot, o = {}) {
  const b = solid([box(1.3, .7, .9, TONES.teal, 0, .4, 0), box(1.38, .14, .98, TONES.gold, 0, .12, 0), box(1.38, .1, .98, TONES.gold, 0, .72, 0), box(.26, .36, .1, TONES.gold, 0, .66, .48)]), lid = solid([part(new T.CylinderGeometry(.47, .47, 1.3, 10, 1, false, 0, PI), TONES.teal, 0, 0, .45, 0, 0, PI / 2), box(.16, .5, 1, TONES.gold, -.4, .2, .45), box(.16, .5, 1, TONES.gold, .4, .2, .45)]);
  lid.position.set(0, .77, -.45); const m = at(group(b, lid), x, y, z, yaw); scene.add(m); const col = addBox(x, y, z, 1.4, 1.1, 1, yaw, { thin: true }); const Q = { m, shown: !o.hidden, show(q) { if (Q.shown) return; Q.shown = true; m.visible = col.on = true; if (!q) { FX.burst(x, y + 1, z, 26, ['#ffe28a', '#fff', '#2c8c8c'], 6); Snd.play('chest'); } } };
  if (o.hidden) m.visible = col.on = false; if (K.flags[id]) { lid.rotation.x = -1.7; Q.shown = true; m.visible = col.on = true; }
  addTick(dt => { lid.rotation.x = damp(lid.rotation.x, K.flags[id] ? -1.7 : 0, 6, dt); });
  act(x, y, z, 2.3, 'Open', () => { K.flags[id] = 1; Snd.play('chest'); K.G.loot(loot); }, () => Q.shown && !K.flags[id]); return Q;
}
K.gusts = []; function updraft(x, z, r, y0, y1, on = true) { const g = { x, z, r, y0, y1, on }; K.gusts.push(g); put(islandAt(x, z).id, tor(r * .8, .25, TONES.gold, x, terrainH(x, z) + .1, z, PI / 2), tor(r * .45, .16, TONES.stone, x, terrainH(x, z) + .1, z, PI / 2)); return g; }

/* ---------- particles ---------- */
const FX = (() => {
  const N = 420, im = new T.InstancedMesh(new T.IcosahedronGeometry(.16, 0), new T.MeshBasicMaterial(), N), p = []; im.frustumCulled = false; im.instanceMatrix.setUsage(T.DynamicDrawUsage); let q = 0; const c = new T.Color(), m = new T.Matrix4();
  for (let i = 0; i < N; i++) { p.push({ l: 0, m: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, s: 1 }); im.setColorAt(i, c.set('#fff')); im.setMatrixAt(i, m.makeScale(0, 0, 0)); } scene.add(im);
  function spawn(x, y, z, vx, vy, vz, col, life = .6, s = 1, g = 12) { const o = p[q]; Object.assign(o, { x, y, z, vx, vy, vz, g, s, l: life, m: life }); im.setColorAt(q, c.set(col)); im.instanceColor.needsUpdate = true; q = (q + 1) % N; }
  const rings = []; for (let i = 0; i < 6; i++) { const r = new T.Mesh(new T.RingGeometry(.86, 1, 40), glowMat('#fff', .9)); r.material.side = T.DoubleSide; r.rotation.x = -PI / 2; r.visible = false; scene.add(r); rings.push({ r, l: 0 }); } let rq = 0;
  return {
    spawn, burst(x, y, z, n, cols, v = 5, s = 1) { for (let i = 0; i < n; i++) { const a = rand(TAU), e = rand(-.2, 1), k = rand(.4, 1) * v; spawn(x, y, z, Math.sin(a) * k, e * k, Math.cos(a) * k, cols[i % cols.length], rand(.35, .8), rand(.6, 1.5) * s); } },
    ring(x, y, z, R, col, d = .4) { const o = rings[rq++ % 6]; o.r.position.set(x, y + .12, z); o.r.material.color.set(col); o.R = R; o.l = o.d = d; o.r.visible = true; },
    update(dt) { for (let i = 0; i < N; i++) { const o = p[i]; if (o.l <= 0) continue; o.l -= dt; o.vy -= o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const s = Math.max(0, o.l / o.m) * o.s; m.makeScale(s, s, s); m.setPosition(o.x, o.y, o.z); im.setMatrixAt(i, m); } im.instanceMatrix.needsUpdate = true;
      for (const o of rings) if (o.l > 0) { o.l -= dt; const k = 1 - Math.max(0, o.l / o.d); o.r.scale.setScalar(Math.max(.01, o.R * k)); o.r.material.opacity = 1 - k; if (o.l <= 0) o.r.visible = false; } }
  };
})();
/* seeds drifting on the wind, so its direction is always readable */
const seeds = (() => { const N = 90, im = new T.InstancedMesh(new T.BoxGeometry(.05, .05, .7), glowMat('#fff7e0', .75), N), s = [], m = new T.Matrix4(); im.frustumCulled = false; for (let i = 0; i < N; i++) s.push({ x: rand(-30, 30), y: rand(0, 12), z: rand(-30, 30), k: rand(.7, 1.4) }); scene.add(im);
  return { im, update(dt, c, w) { const a = Math.atan2(w.x, w.y); s.forEach((o, i) => { o.x += w.x * 9 * o.k * dt; o.z += w.y * 9 * o.k * dt; o.x = ((o.x - c.x + 30) % 60 + 60) % 60 - 30 + c.x; o.z = ((o.z - c.z + 30) % 60 + 60) % 60 - 30 + c.z; m.makeRotationY(a); m.setPosition(o.x, Math.max(0, c.y - 3) + o.y + Math.sin(K.time * 1.3 + i) * .5, o.z); im.setMatrixAt(i, m); }); im.instanceMatrix.needsUpdate = true; } }; })();

/* ---------- grass you can cut ---------- */
const grassMat = toonMat({ side: T.DoubleSide }); { const old = grassMat.onBeforeCompile; grassMat.onBeforeCompile = s => { old(s); s.uniforms.time = U.time; s.uniforms.wind = U.wind; s.vertexShader = 'uniform float time; uniform vec2 wind;\n' + s.vertexShader.replace('#include <project_vertex>', `
  vec4 gp=vec4(transformed,1.);
  #ifdef USE_INSTANCING
    gp=instanceMatrix*gp;
  #endif
  { float k=position.y*position.y*.75; vec3 wq=(modelMatrix*gp).xyz; float o=.55+.45*sin(time*3.2-dot(wq.xz,wind)*.45); gp.xz+=wind*k*o; }
  vec4 mvPosition=modelViewMatrix*gp; gl_Position=projectionMatrix*mvPosition;`); }; grassMat.customProgramCacheKey = () => 'grass'; }
const tuftG = c => merge([0, 1, 2, 3, 4].map(i => { const a = i * 1.26, g = cone(.13, 1, i % 2 ? c[0] : c[1], Math.sin(a) * .2, .42, Math.cos(a) * .2, Math.cos(a) * .28, 0, -Math.sin(a) * .28, 3); return g; }));
function grass(I, n, cols, avoid, seed) {
  const R = rng(seed), im = new T.InstancedMesh(tuftG(cols), grassMat, n), m = new T.Matrix4(), L = []; let g = 0, i = 0; const patch = [...Array(14)].map(() => [(R() - .5) * I.r * 1.3, (R() - .5) * I.r * 1.3]);
  while (i < n && g++ < n * 20) { const p = patch[R() * 14 | 0], lx = p[0] + (R() + R() - 1) * 9, lz = p[1] + (R() + R() - 1) * 9, x = I.x + lx, z = I.z + lz, h = terrainH(x, z); if (h < 2.1 || Math.abs(terrainH(x + .7, z) - h) > .35 || Math.abs(terrainH(x, z + .7) - h) > .35 || avoid.some(q => dist2(lx, lz, q[0], q[1]) < q[2] - .8)) continue; const s = .7 + R() * .6; m.makeRotationY(R() * 6).scale(V(s, s, s)); m.setPosition(x, h - .05, z); im.setMatrixAt(i, m); L.push({ x, y: h, z, i }); i++; }
  im.count = i; im.receiveShadow = true; scene.add(im); I.grass = { im, L, col: cols[0] };
}

/* ---------- shared machinery for placing things ---------- */
const I_ = id => ISLES.find(i => i.id === id), W = (id, x, z) => { const i = I_(id); return [i.x + x, terrainH(i.x + x, i.z + z), i.z + z]; };
function finishBake() { for (const id in bake) { const m = solid(bake[id]); scene.add(m); const I = I_(id); if (I) I.props = m; } }
