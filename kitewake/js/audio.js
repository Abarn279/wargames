'use strict';
/* All sound is synthesised here. The score is original, and gains a layer for every lamp relit. */
const Snd = (() => {
  let ac, master, mus, sfx, echo, on = true, step = 0, next = 0, mode = 'sea', nb;
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function init() {
    if (ac) { ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C(); master = ac.createGain(); master.gain.value = on ? .55 : 0;
    const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
    mus = ac.createGain(); mus.gain.value = .42; mus.connect(master);
    sfx = ac.createGain(); sfx.gain.value = .8; sfx.connect(master);
    echo = ac.createDelay(1); echo.delayTime.value = .33; const fb = ac.createGain(); fb.gain.value = .32;
    const lp = ac.createBiquadFilter(); lp.frequency.value = 1900; echo.connect(lp); lp.connect(fb); fb.connect(echo); lp.connect(mus);
    nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // the sea itself: filtered noise that breathes
    const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = ac.createGain(); g.gain.value = .07; const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = .13; lg.gain.value = .035; l.connect(lg); lg.connect(g.gain); l.start();
    s.connect(f); f.connect(g); g.connect(sfx); s.start(); Snd.sea = g;
    next = ac.currentTime + .1; setInterval(tick, 60);
  }
  function tone(type, f0, f1, dur, vol, when = 0, out = sfx, att = .005) {
    if (!ac) return; const t = Math.max(ac.currentTime, when || ac.currentTime), o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0006, t + dur);
    o.connect(g); g.connect(out); if (out === mus && type !== 'sawtooth') g.connect(echo); o.start(t); o.stop(t + dur + .05);
  }
  function hiss(f, q, dur, vol, when = 0, out = sfx, f1 = f) {
    if (!ac) return; const t = Math.max(ac.currentTime, when), s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = nb; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0006, t + dur); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + dur);
  }
  const bellTone = (n, v, t = 0, out = sfx) => { tone('sine', hz(n), hz(n), 2.4, v, t, out); tone('sine', hz(n) * 2.76, hz(n) * 2.76, 1.1, v * .4, t, out); tone('sine', hz(n) * 5.4, hz(n) * 5.4, .4, v * .2, t, out); };
  /* 12/8, twelve pulses to the bar, four bars. Layers: 0 pluck, 1 bass, 2 drum, 3 tune. */
  const songs = {
    sea: { bpm: 92, roots: [50, 57, 55, 48], chord: [0, 7, 12, 14, 19, 14], tune: [[0, 74], [5, 76], [6, 78], [9, 81], [12, 76], [18, 73], [21, 71], [24, 74], [27, 79], [29, 78], [30, 74], [36, 72], [39, 76], [42, 79], [45, 76]] },
    isle: { bpm: 76, roots: [53, 50, 58, 48], chord: [0, 12, 7, 16, 12, 7], tune: [[0, 77], [3, 81], [8, 79], [12, 77], [15, 74], [24, 70], [27, 74], [30, 77], [36, 76], [42, 72]] },
    shrine: { bpm: 58, roots: [45, 46, 45, 41], chord: [0, 13, 7, 0, 12, 6], tune: [[0, 69], [9, 70], [24, 64], [33, 65]] },
    fight: { bpm: 126, roots: [45, 45, 48, 44], chord: [0, 12, 7, 0, 10, 7], tune: [[0, 69], [2, 72], [3, 71], [12, 69], [15, 67], [24, 72], [26, 76], [27, 74], [36, 68], [39, 71], [42, 74]] },
    boss: { bpm: 138, roots: [38, 39, 38, 44], chord: [0, 12, 13, 0, 7, 6], tune: [[0, 74], [3, 75], [5, 74], [9, 68], [12, 75], [18, 72], [24, 74], [27, 77], [29, 80], [36, 80], [39, 79], [42, 75]] },
    end: { bpm: 84, roots: [50, 55, 57, 50], chord: [0, 7, 16, 12, 19, 16], tune: [[0, 78], [3, 81], [6, 86], [12, 83], [15, 79], [18, 81], [24, 76], [27, 79], [30, 85], [36, 81], [42, 86]] }
  };
  function tick() {
    if (!ac || ac.state !== 'running') return;
    if (next < ac.currentTime - .5) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) {
      const s = songs[mode], hot = mode === 'fight' || mode === 'boss', L = hot || mode === 'end' ? 3 : K.lampCount ? K.lampCount() : 0;
      const i = step % 48, bar = i / 12 | 0, p = i % 12, r = s.roots[bar], t = next;
      if (p % (mode === 'shrine' ? 3 : 1) === 0 && (L > 0 || p % 2 === 0 || hot)) tone('triangle', hz(r + 12 + s.chord[p % 6]), hz(r + 12 + s.chord[p % 6]), .5, p % 3 ? .07 : .12, t, mus);
      if (p === 0) for (const c of [0, 7, 12]) tone('sine', hz(r + c), hz(r + c), 60 / s.bpm * 4.6, .055, t, mus, .4);
      if (L >= 1 && (p === 0 || p === 6 || (hot && p % 3 === 0))) tone('triangle', hz(r - 12), hz(r - 12), .55, .26, t, mus);
      if (L >= 2 && mode !== 'shrine') { if (p === 0 || p === 6) tone('sine', 120, 45, .16, .32, t, mus); if (p % 3 === 2 || p === 3 || p === 9) hiss(hot ? 3000 : 5200, 1.2, .06, .07, t, mus); }
      if (L >= 3 || (mode === 'shrine' && L >= 0)) for (const n of s.tune) if (n[0] === i) { tone('sine', hz(n[1]), hz(n[1]), .85, .15, t, mus, .03); tone('triangle', hz(n[1] + 12), hz(n[1] + 12), .4, .03, t, mus, .02); }
      next += 60 / s.bpm / 3; step++;
    }
  }
  const fx = {
    swing: n => hiss(900 + n * 300, 1.4, .16, .4, 0, sfx, 2600), hit: n => { tone('square', 240 + n * 60, 90, .1, .16); hiss(1800, .8, .1, .5); },
    clang: () => { bellTone(83, .1); hiss(4200, 3, .08, .3); }, hurt: () => { tone('sawtooth', 320, 90, .22, .16); hiss(600, 1, .16, .4); },
    jump: () => tone('sine', 260, 520, .13, .13), land: () => hiss(300, .8, .09, .35), roll: () => hiss(500, .8, .24, .3, 0, sfx, 1100), foot: () => hiss(rand(500, 800), 1.5, .04, .1),
    shell: () => { tone('sine', 1180, 1180, .08, .12); tone('sine', 1570, 1570, .16, .12, ac && ac.currentTime + .06); }, heal: () => [72, 76, 79].forEach((n, i) => tone('sine', hz(n), hz(n), .3, .12, ac && ac.currentTime + i * .07)),
    pop: () => { tone('sine', 500, 60, .28, .3); hiss(900, .6, .22, .4, 0, sfx, 200); }, flare: () => { hiss(1400, .7, .35, .45, 0, sfx, 4000); tone('sawtooth', 500, 1100, .18, .05); }, burn: () => hiss(1200, .5, .5, .4, 0, sfx, 500),
    bell: () => { bellTone(74, .3); bellTone(81, .12); }, gust: () => hiss(300, 1.2, 1.7, .5, 0, sfx, 1200), kite: () => hiss(700, 1, .3, .35, 0, sfx, 1700), splash: () => hiss(1500, .5, .4, .5, 0, sfx, 300),
    talk: v => tone('triangle', (v || 300) * rand(.9, 1.15), (v || 300), .05, .07), gate: () => { tone('sawtooth', 70, 50, .7, .12); hiss(200, 1, .7, .5); }, ui: () => tone('sine', 660, 880, .07, .1),
    chest: () => [62, 66, 69, 74, 78].forEach((n, i) => bellTone(n, .11, ac && ac.currentTime + i * .11)), lamp: () => [50, 57, 62, 66, 69, 74, 81].forEach((n, i) => bellTone(n, .13, ac && ac.currentTime + i * .16)),
    slam: () => { tone('sine', 110, 28, .6, .6); hiss(160, .5, .5, .8); }, mirror: () => bellTone(86, .1), dodge: () => tone('sine', 900, 1800, .3, .12), toll: () => { bellTone(38, .5); bellTone(45, .3); bellTone(62, .2); }
  };
  return {
    init, play(n, a) { if (ac && fx[n]) fx[n](a); }, music(m) { if (m !== mode) { mode = m; step = 0; if (ac) next = Math.max(next, ac.currentTime + .15); } },
    toggle() { on = !on; if (master) master.gain.value = on ? .55 : 0; return on; }, pause(p) { if (ac) p ? ac.suspend() : ac.resume(); }, get on() { return on; }
  };
})();
