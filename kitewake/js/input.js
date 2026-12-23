'use strict';
/* Keyboard + mouse, gamepad and touch, all reduced to: move vector, camera delta, held and pressed actions. */
const In = (() => {
  const held = {}, press = {}, keys = {}; let tx = 0, ty = 0, stickOn = false, cx = 0, cy = 0, gx = 0, gy = 0, touch = false, pad = {};
  const map = { Space: 'jump', ShiftLeft: 'roll', ShiftRight: 'roll', KeyJ: 'attack', KeyF: 'flare', KeyR: 'bell', KeyE: 'use', Enter: 'use', KeyQ: 'lock', Tab: 'lock', KeyM: 'map', Escape: 'pause', KeyP: 'pause' };
  const down = a => { if (!held[a]) press[a] = true; held[a] = true; }, up = a => { held[a] = false; };
  addEventListener('keydown', e => { if (e.repeat) { if (map[e.code]) e.preventDefault(); return; } if (e.target.tagName === 'BUTTON' && e.code === 'Enter') return; keys[e.code] = 1; if (map[e.code]) { down(map[e.code]); e.preventDefault(); } if (/^Arrow/.test(e.code)) e.preventDefault(); });
  addEventListener('keyup', e => { keys[e.code] = 0; if (map[e.code]) up(map[e.code]); });
  addEventListener('blur', () => { for (const k in keys) keys[k] = 0; for (const k in held) held[k] = false; tx = ty = 0; });
  addEventListener('contextmenu', e => e.preventDefault());
  function bind(cv, stick, knob, btns) {
    let mx, my, md = false;
    cv.addEventListener('mousedown', e => { if (touch) return; mx = e.clientX; my = e.clientY; if (e.button === 0) { down('attack'); if (K.playing && K.playing()) { try { const p = cv.requestPointerLock && cv.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (_) { } } } if (e.button === 2) down('lock'); md = true; });
    addEventListener('mouseup', e => { if (e.button === 0) up('attack'); if (e.button === 2) up('lock'); md = false; });
    addEventListener('mousemove', e => { if (touch) return; if (document.pointerLockElement === cv) { cx += e.movementX; cy += e.movementY; } else if (md) { cx += (e.clientX - mx) * 1.5; cy += (e.clientY - my) * 1.5; mx = e.clientX; my = e.clientY; } });
    let sid = null, sx, sy, lid = null, lx, ly;
    cv.addEventListener('touchstart', e => {
      touch = true; document.body.classList.add('touch'); e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * .46 && sid === null) { sid = t.identifier; sx = t.clientX; sy = t.clientY; stickOn = true; stick.style.left = sx + 'px'; stick.style.top = sy + 'px'; stick.classList.add('on'); }
        else if (lid === null) { lid = t.identifier; lx = t.clientX; ly = t.clientY; }
      }
    }, { passive: false });
    addEventListener('touchmove', e => { for (const t of e.changedTouches) { if (t.identifier === sid) { let x = (t.clientX - sx) / 48, y = (t.clientY - sy) / 48; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } tx = x; ty = -y; knob.style.transform = `translate(${x * 36}px,${y * 36}px)`; } else if (t.identifier === lid) { cx += (t.clientX - lx) * 2.2; cy += (t.clientY - ly) * 2; lx = t.clientX; ly = t.clientY; } } }, { passive: true });
    const end = e => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; tx = ty = 0; stickOn = false; knob.style.transform = ''; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; press.stickUp = true; } if (t.identifier === lid) lid = null; } };
    addEventListener('touchend', end); addEventListener('touchcancel', end);
    btns.forEach(b => { const a = b.dataset.a; b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); down(a); }); b.addEventListener('pointerup', () => up(a)); b.addEventListener('pointercancel', () => up(a)); });
  }
  function poll() {
    gx = gy = 0; const g = (navigator.getGamepads ? [...navigator.getGamepads()] : []).find(p => p && p.connected); if (!g) return;
    const dz = v => Math.abs(v) < .18 ? 0 : v; gx = dz(g.axes[0]); gy = -dz(g.axes[1]); cx += dz(g.axes[2] || 0) * 14; cy += dz(g.axes[3] || 0) * 9;
    const bm = { 0: 'jump', 1: 'roll', 2: 'attack', 3: 'use', 4: 'bell', 5: 'flare', 6: 'lock', 7: 'flare', 8: 'map', 9: 'pause' };
    for (const i in bm) { const d = g.buttons[i] && g.buttons[i].pressed; if (d && !pad[i]) down(bm[i]); if (!d && pad[i]) up(bm[i]); pad[i] = d; }
  }
  return {
    bind, poll, held, get touch() { return touch; }, get stick() { return stickOn; },
    hit(a) { const p = press[a]; press[a] = false; return p; }, clear() { for (const k in press) press[k] = false; },
    move() { let x = tx + gx + (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = ty + gy + (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l, l: 1 } : { x, y, l }; },
    look() { const r = { x: cx, y: cy }; cx = cy = 0; return r; }, _down: down, _up: up, _keys: keys
  };
})();
