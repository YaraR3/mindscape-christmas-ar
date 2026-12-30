/* Colouring pages: a game and funny details for every drawing (needs common.js, colour-magic.js, fun.js, fun2.js).
   The printed pages do not change: everything here is on the screen.
     snowman (42) - Hot or cold?  tap only the cold things; a hot one melts him a little (3 snowflakes = the cold meter)
                    details: blinks, "Brrr!" when tapped, snow lands on his hat until he sneezes it off
     gift (48)    - What was inside? (memory) and Balloon pop
                    details: the lid peeks open and two eyes look out; it hops and says "Open me!"
   Every game has a counter and a record. Holding Bluro's head for 3 seconds clears all the records (teacher). */

const PG = { cur: null, say: () => {}, lastPlay: {} };
const PAGE_TAP = {};                      // code -> function(toy) returning a line, or undefined for the usual trick
const PAGE_IDLE = {};                     // code -> function(toy, st) for the funny details, called about once a second

(function () {
  const T = AFRAME.THREE;
  // ---------- small 3D shapes (shared, so many objects stay cheap) ----------
  const GEO = {
    sph: new T.SphereGeometry(1, 16, 12), box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 18),
    cone: new T.ConeGeometry(1, 1, 18), tor: new T.TorusGeometry(1, 0.22, 8, 28),
  };
  const MAT = {};
  PG.mat = (c, glow = 0.3) => {
    const k = c + '|' + glow;
    return MAT[k] || (MAT[k] = new T.MeshStandardMaterial({ color: c, emissive: new T.Color(c).multiplyScalar(glow), roughness: 0.6, metalness: 0, side: T.DoubleSide }));
  };
  // part(shape, colour, size x y z, position x y z, glow, rotation x y z in degrees)
  PG.part = (g, c, sx, sy, sz, x = 0, y = 0, z = 0, glow, rot) => {
    const m = new T.Mesh(GEO[g] || g, PG.mat(c, glow));
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    if (rot) m.rotation.set(rot[0] * Math.PI / 180, rot[1] * Math.PI / 180, rot[2] * Math.PI / 180);
    m.userData.noPaint = true; return m;
  };
  PG.group = (...parts) => { const g = new T.Group(); parts.forEach(p => g.add(p)); return g; };
  PG.star = (c, s, glow = 0.6) => { const m = new T.Mesh(window.FX_SHARED.G.star, PG.mat(c, glow)); m.scale.setScalar(s); m.userData.noPaint = true; return m; };
  PG.free = (o) => { if (o && o.parent) o.parent.remove(o); };

  // ---------- where things are on the screen ----------
  const scene = () => document.querySelector('a-scene');
  const v1 = new T.Vector3(), v2 = new T.Vector3();
  PG.screen = (obj) => {
    const sc = scene(); obj.getWorldPosition(v1); v1.project(sc.camera);
    const r = sc.canvas.getBoundingClientRect();
    return { x: r.left + (v1.x + 1) / 2 * r.width, y: r.top + (1 - v1.y) / 2 * r.height, z: v1.z };
  };
  // screen pixels for one toy unit, at the toy
  PG.unitPx = (t) => {
    const sc = scene(), r = sc.canvas.getBoundingClientRect(), o = t.object3D;
    v1.set(0, 0.3, 0); v2.set(0, 1.3, 0); o.localToWorld(v1); o.localToWorld(v2); v1.project(sc.camera); v2.project(sc.camera);
    return Math.hypot((v2.x - v1.x) / 2 * r.width, (v2.y - v1.y) / 2 * r.height);
  };
  // the side of the toy that faces the iPad: F points to the iPad, R to the right of the screen (both flat on the page)
  PG.frame = (t) => {
    const sc = scene(), cam = sc.camera, c = new T.Vector3(); cam.getWorldPosition(c); t.object3D.worldToLocal(c);
    const F = new T.Vector3(c.x, 0, c.z); if (F.lengthSq() < 1e-8) F.set(0, 0, 1); F.normalize();
    // R: the screen's "right", laid flat on the page (the iPad may be turned a little)
    const q = new T.Quaternion(), cq = new T.Quaternion(); t.object3D.getWorldQuaternion(q); q.invert(); cam.getWorldQuaternion(cq);
    const R = new T.Vector3(1, 0, 0).applyQuaternion(cq).applyQuaternion(q); R.y = 0;
    if (R.lengthSq() < 1e-6) R.set(F.z, 0, -F.x); R.normalize();
    return { F, R, face: Math.atan2(F.x, F.z) };
  };
  // the nearest thing to a tap (list of objects), within rad pixels
  PG.pick = (list, x, y, rad) => {
    let best = null, bd = rad;
    list.forEach(o => { if (!o.visible) return; const p = PG.screen(o); const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = o; } });
    return best;
  };
  // is a point of the toy (local coordinates) well inside the screen? (margins: sides, top under the bubble, bottom above the buttons)
  PG.onScreen = (t, local, mx = 0.05, top = 0.15, bot = 0.83) => {
    const sc = scene(); v1.copy(local); t.object3D.localToWorld(v1); v1.project(sc.camera);
    const x = (v1.x + 1) / 2, y = (1 - v1.y) / 2;
    return v1.z < 1 && x > mx && x < 1 - mx && y > top && y < bot;
  };
  // how far a row or path across the front of the toy (height y, d in front) can go left (lo) and right (hi) and stay on the screen
  PG.span = (t, F, R, y, d, max = 1.2) => {
    const p = new T.Vector3(), at = (s) => p.copy(R).multiplyScalar(s).addScaledVector(F, d).setY(y);
    let lo = 0, hi = 0;
    while (lo < max && PG.onScreen(t, at(-(lo + 0.05)))) lo += 0.05;
    while (hi < max && PG.onScreen(t, at(hi + 0.05))) hi += 0.05;
    return { lo: Math.max(lo, 0.3), hi: Math.max(hi, 0.3) };
  };
  // a path at a height that fits the screen: the widest of a few tries
  PG.path = (t, F, R, ys, d, max = 1.2) => {
    let best = null;
    for (let k = 0; k < 5; k++) { const y = ys(), sp = PG.span(t, F, R, y, d, max); if (!best || sp.lo + sp.hi > best.lo + best.hi) best = { y, ...sp }; if (sp.lo + sp.hi > 1.6) break; }
    return best;
  };
  // make the whole toy smaller for a game, so every given point (toy coordinates) fits on the screen
  PG.fitScale = (t, pts, min = 0.35) => {
    let k = 1; const q = new T.Vector3();
    for (; k > min; k -= 0.05) if (pts.every(p => PG.onScreen(t, q.set(p[0] * k, p[1] * k, p[2] * k)))) break;
    PG.scaleTo(t, Math.max(min, k)); return k;
  };
  PG.scaleTo = (t, k, ms = 400) => {
    const o = t.object3D, k0 = o.scale.x, t0 = performance.now();
    const go = (n) => { const q = Math.min(1, (n - t0) / ms), s = k0 + (k - k0) * q; o.scale.set(s, s, s); if (q < 1) requestAnimationFrame(go); };
    requestAnimationFrame(go);
  };
  PG.toy = (code) => document.querySelector('#m' + code + ' .toy');
  PG.mk = (code) => document.getElementById('m' + code);

  // ---------- one game at a time ----------
  PG.ready = (code) => {
    const mk = PG.mk(code);
    if (window.PAINTING) return false;
    if (!mk || !mk.object3D.visible) { PG.say('Show me your colouring page first!'); SFX.play('oops'); return false; }
    const st = CM.pages[code];
    if (!st || !st.locked) { PG.say('Wait, I am looking at your colours!'); return false; }
    const t = PG.toy(code); if (t.dataset.busy) { PG.say('Wait a moment...'); return false; }
    return true;
  };
  PG.begin = (code, btn, game) => {
    PG.cur = { code, btn, game }; window.PAGEGAME = code;
    document.body.classList.add('pgame'); btn.classList.add('playing');
  };
  PG.finish = () => {
    const c = PG.cur; if (!c) return;
    PG.cur = null; window.PAGEGAME = null; window.tapHook = null;
    document.body.classList.remove('pgame', 'lives', 'meter'); c.btn.classList.remove('playing');
    PG.lastPlay[c.code] = performance.now();
  };
  window.stopPageGame = (keep) => { if (PG.cur && String(PG.cur.code) !== String(keep)) PG.cur.game.stop(true); };
  // a game's loop: runs every frame while the game is on; the page out of view for 5 s ends the game
  PG.loop = (game, code, fn) => {
    let last = performance.now(), gone = 0;
    const step = (now) => {
      if (PG.cur?.game !== game) return;
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const seen = PG.mk(code).object3D.visible;
      gone = seen ? 0 : gone + dt;
      if (gone > 5) { game.stop(true); PG.say('Show me your page again to play!'); return; }
      fn(dt, seen, now);
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  // the cold meter (and other "lives") in the score box
  PG.lives = (n, of, icon) => {
    const el = document.getElementById('pgLives');
    el.innerHTML = Array.from({ length: of }, (_, i) => icon.replace('<svg', `<svg class="${i < n ? '' : 'lost'}"`)).join('');
    document.body.classList.add('lives');
  };
  // a meter bar on the right (teddy laughs, rocket fuel)
  PG.meter = (k, label) => {
    const m = document.getElementById('pgMeter'); document.body.classList.add('meter');
    if (label !== undefined) m.querySelector('b').innerHTML = label;
    m.querySelector('i').style.height = Math.round(Math.max(0, Math.min(1, k)) * 100) + '%';
  };
  PG.endLine = (n, what, best, isNew, unit = '') => isNew ? `${n}${unit} ${what}! A new record!` : `${n}${unit} ${what}!` + (best ? ` Record: ${best}${unit}` : '');
  PG.idleOK = (code, gap = 12000) => {
    const mk = PG.mk(code), st = CM.pages[code], t = PG.toy(code);
    if (!mk || !isLive(mk) || !st || !st.locked || window.PAINTING || PG.cur || t.dataset.busy || CM.flying) return false;
    if (document.body.classList.contains('drawing')) return false;
    return performance.now() - Math.max(PG.lastPlay[code] || 0, st.seenSince || 0, t._lastTap || 0) > gap;
  };
  // the colour the child gave a part of the drawing (for eyelids, so they match)
  PG.regionColour = (code, region) => {
    const st = CM.pages[code], m = st && st.regions[region] && st.regions[region].meshes[0];
    return m ? m.material.color : null;
  };
  PG.lid = (t, eyes, r, region, code) => {     // eyelids that close for a blink: one per eye, in the toy's own colour
    const lids = eyes.map(([x, y, z]) => { const m = PG.part('sph', '#FFFFFF', r, r * 0.08, r * 0.6, x, y, z, 0.28); m.visible = false; m.material = m.material.clone(); return m; });
    lids.forEach(l => t.add(l));
    return {
      lids,
      blink(ms = 140) {
        const c = PG.regionColour(code, region); if (c) lids.forEach(l => { l.material.color.copy(c); l.material.emissive.copy(c).multiplyScalar(0.28); });
        lids.forEach(l => { l.visible = true; l.scale.y = r * 1.05; });
        if (ms) setTimeout(() => lids.forEach(l => { l.visible = false; l.scale.y = r * 0.08; }), ms);
      },
      open() { lids.forEach(l => { l.visible = false; }); },
    };
  };
})();

// ---------- sounds just for these games ----------
const PSFX = {
  brrr() { for (let i = 0; i < 8; i++) SFX.tone(i % 2 ? 260 : 300, i * 0.06, 0.07, 'square', 0.06); },
  achoo() { SFX.tone(500, 0, 0.5, 'sine', 0.12, 900); SFX.noise(0.65, 0.35, 0.6, 3000); SFX.tone(700, 0.65, 0.25, 'triangle', 0.15, 250); },
  rain() { for (let i = 0; i < 10; i++) SFX.noise(i * 0.08, 0.05, 0.25, 4000); },
  wrong() { SFX.tone(220, 0, 0.3, 'sawtooth', 0.12, 140); },
  bonk() { SFX.tone(160, 0, 0.18, 'square', 0.12, 90); SFX.noise(0, 0.08, 0.4, 600); },
  beep(hi) { SFX.tone(hi ? 1320 : 880, 0, 0.18, 'square', 0.08); },
  snap() { SFX.noise(0, 0.06, 0.5, 1500); SFX.tone(300, 0, 0.08, 'square', 0.08, 120); },
};
const PICON = {
  flake: '<svg viewBox="0 0 24 24"><g stroke="#28A8E8" stroke-width="2.4" stroke-linecap="round"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6M9.5 4.5L12 6.8l2.5-2.3M9.5 19.5L12 17.2l2.5 2.3"/></g></svg>',
  balloon: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="9.5" rx="6.5" ry="7.5" fill="#E8203A"/><path d="M12 17l-1.4 1.8h2.8z" fill="#E8203A"/><path d="M12 18.8c-1 1.6 1 2.2 0 3.6" stroke="#666" stroke-width="1.2" fill="none"/><ellipse cx="9.6" cy="6.8" rx="1.4" ry="2.2" fill="#fff" opacity=".6"/></svg>',
  think: '<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="10" rx="1.5" fill="#E8203A"/><rect x="3" y="7" width="18" height="4" rx="1" fill="#FF5A6E"/><path d="M12 7v13" stroke="#F5B700" stroke-width="2.4"/><text x="12" y="18.6" font-size="8" font-family="Arial Black" text-anchor="middle" fill="#fff">?</text></svg>',
};

// =====================================================================================
// SNOWMAN (42): Hot or cold?
// =====================================================================================
const HC = { on: false, items: [], score: 0, lives: 3, t0: 0, nextSpawn: 0, hotRow: 0, timer: null };
const HC_TIME = 30000, HC_REC = 'mindscape-hotcold-record';
const HC_KINDS = {
  snowflake: { cold: true, say: 'A snowflake is cold!', make() {
    const g = PG.group(PG.part('sph', '#E6F6FF', 0.03, 0.03, 0.03, 0, 0, 0, 0.6));
    for (let i = 0; i < 3; i++) g.add(PG.part('box', '#D9F1FF', 0.26, 0.028, 0.02, 0, 0, 0, 0.6, [0, 0, i * 60]));
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.add(PG.part('box', '#D9F1FF', 0.06, 0.02, 0.02, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0, 0.6, [0, 0, i * 60 + 90])); }
    return g; } },
  icecream: { cold: true, say: 'Ice cream is cold!', make() {
    return PG.group(PG.part('cone', '#E3A556', 0.07, 0.2, 0.07, 0, -0.06, 0, 0.3, [180, 0, 0]),
      PG.part('sph', '#FF8FB1', 0.075, 0.07, 0.075, 0, 0.07, 0), PG.part('sph', '#A8F0D0', 0.065, 0.06, 0.065, 0, 0.16, 0), PG.part('sph', '#E8203A', 0.02, 0.02, 0.02, 0, 0.23, 0)); } },
  icicle: { cold: true, say: 'An icicle is cold!', make() {
    return PG.group(PG.part('cone', '#BFE9FF', 0.05, 0.3, 0.05, 0, 0, 0, 0.6, [180, 0, 0]), PG.part('cone', '#E8F8FF', 0.03, 0.16, 0.03, 0.06, 0.05, 0, 0.6, [180, 0, 0])); } },
  icecube: { cold: true, say: 'An ice cube is cold!', make() {
    return PG.group(PG.part('box', '#BDEBFF', 0.15, 0.15, 0.15, 0, 0, 0, 0.5, [20, 30, 10]), PG.part('box', '#FFFFFF', 0.04, 0.09, 0.01, -0.03, 0.01, 0.08, 0.6, [20, 30, 10])); } },
  sun: { cold: false, say: 'The sun is HOT!', make() {
    const g = PG.group(PG.part('sph', '#FFC21A', 0.1, 0.1, 0.1, 0, 0, 0, 0.8),
      PG.part('sph', '#5A3A00', 0.012, 0.012, 0.012, -0.035, 0.025, 0.095), PG.part('sph', '#5A3A00', 0.012, 0.012, 0.012, 0.035, 0.025, 0.095),
      PG.part('tor', '#C2410C', 0.035, 0.035, 0.035, 0, -0.02, 0.095, 0.4, [0, 0, 180]));
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.add(PG.part('cone', '#FF9F1A', 0.03, 0.07, 0.03, Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0, 0.7, [0, 0, i * 45 - 90])); }
    return g; } },
  cocoa: { cold: false, say: 'Hot chocolate is HOT!', make() {
    return PG.group(PG.part('cyl', '#E8203A', 0.075, 0.14, 0.075, 0, 0, 0), PG.part('cyl', '#5A3A22', 0.065, 0.01, 0.065, 0, 0.068, 0),
      PG.part('tor', '#E8203A', 0.04, 0.04, 0.04, 0.085, 0, 0), PG.part('box', '#FFFFFF', 0.03, 0.03, 0.005, 0, 0, 0.076),
      PG.part('sph', '#FFFFFF', 0.02, 0.02, 0.02, -0.02, 0.12, 0, 0.6), PG.part('sph', '#FFFFFF', 0.025, 0.025, 0.025, 0.015, 0.17, 0, 0.6), PG.part('sph', '#FFFFFF', 0.02, 0.02, 0.02, -0.01, 0.22, 0, 0.6)); } },
  fire: { cold: false, say: 'Fire is HOT!', make() {
    return PG.group(PG.part('cyl', '#7A4A24', 0.025, 0.2, 0.025, 0, -0.1, 0, 0.3, [0, 30, 90]), PG.part('cyl', '#8B5A2B', 0.025, 0.2, 0.025, 0, -0.1, 0, 0.3, [0, -30, 90]),
      PG.part('cone', '#FF5A1F', 0.085, 0.22, 0.085, 0, 0.02, 0, 0.8), PG.part('cone', '#FFD23F', 0.045, 0.14, 0.045, 0, -0.01, 0.02, 0.9)); } },
};
const HC_COLD = ['snowflake', 'icecream', 'icicle', 'icecube'], HC_HOT = ['sun', 'cocoa', 'fire'];
const HC_YUM = ['Brrr! Yum!', 'So cold! Thank you!', 'Brrr! I love it!', 'Cold, cold, cold!'];

function hcStart(btn) {
  const code = 42, t = PG.toy(code);
  Object.assign(HC, { on: true, items: [], score: 0, lives: 3, t0: performance.now(), nextSpawn: performance.now() + 600, hotRow: 0, hits: 0 });
  const game = { stop: (quiet) => hcEnd(quiet) };
  PG.begin(code, btn, game);
  Score.start(HC_REC, PICON.flake); PG.lives(3, 3, PICON.flake);
  PG.say('Tap only the COLD things! Hot things melt me!'); SFX.play('whoosh');
  window.tapHook = (x, y) => hcTap(t, x, y);
  HC.game = game;
  PG.loop(game, code, (dt, seen, now) => {
    if (now - HC.t0 > HC_TIME) { hcEnd(false); return; }
    const left = Math.ceil((HC_TIME - (now - HC.t0)) / 1000);
    if (left <= 5 && left !== HC.left) { HC.left = left; PSFX.beep(left === 1); }
    if (seen && now > HC.nextSpawn && HC.items.length < 4) {
      const fast = Math.min(1, (now - HC.t0) / HC_TIME);
      HC.nextSpawn = now + 1300 - fast * 500;
      let cold = Math.random() < 0.55; if (!cold && HC.hotRow >= 2) cold = true;
      HC.hotRow = cold ? 0 : HC.hotRow + 1;
      const kinds = cold ? HC_COLD : HC_HOT, kind = kinds[Math.floor(Math.random() * kinds.length)];
      const { F, R, face } = PG.frame(t), g = HC_KINDS[kind].make(), dir = Math.random() < 0.5 ? 1 : -1;
      const { y, lo, hi } = PG.path(t, F, R, () => 0.3 + Math.random() * 1.0, 0.6);
      g.userData = { kind, cold, dir, s: dir > 0 ? -lo : hi, lo, hi, y, sp: (0.42 + fast * 0.3 + Math.random() * 0.15) * Math.max(0.6, (lo + hi) / 2.3), ph: Math.random() * 6, F, R, face };
      g.rotation.y = face; t.object3D.add(g); HC.items.push(g);
    }
    HC.items.slice().forEach(g => {
      const u = g.userData;
      if (u.gone) return;
      u.s += u.dir * u.sp * dt; u.ph += dt * 3;
      const y = u.y + Math.sin(u.ph) * 0.05;
      g.position.copy(u.R).multiplyScalar(u.s).addScaledVector(u.F, 0.6); g.position.y = y;
      if (u.kind === 'snowflake') g.rotation.z += dt * 1.5; else g.rotation.z = Math.sin(u.ph) * 0.2;
      if (u.s > u.hi + 0.08 || u.s < -u.lo - 0.08) { PG.free(g); HC.items.splice(HC.items.indexOf(g), 1); }
    });
  });
}
function hcTap(t, x, y) {
  const r = Math.max(55, PG.unitPx(t) * 0.24), g = PG.pick(HC.items.filter(i => !i.userData.gone), x, y, r);
  if (!g) return;
  const u = g.userData; u.gone = true; HC.items.splice(HC.items.indexOf(g), 1);
  const k = HC_KINDS[u.kind];
  if (u.cold) {
    HC.score++; Score.show(HC.score, true);
    SFX.play('pop'); SFX.play('part', HC.score % 6);
    PG.say(k.say + ' ' + HC_YUM[HC.score % HC_YUM.length]);
    // it flies into his mouth
    const from = g.position.clone(), to = new AFRAME.THREE.Vector3(0, 1.03, 0.15), t0 = performance.now();
    const fly = (now) => { const k2 = Math.min(1, (now - t0) / 350); g.position.lerpVectors(from, to, k2); g.scale.setScalar(1 - k2 * 0.9); if (k2 < 1) requestAnimationFrame(fly); else PG.free(g); };
    requestAnimationFrame(fly);
    anim(t.querySelector('.hat'), 'hop', 'property: position; from: 0 1.22 0; to: 0 1.34 0; dur: 140; dir: alternate; loop: 2; easing: easeOutQuad');
  } else {
    HC.lives--; HC.hits++; PG.lives(HC.lives, 3, PICON.flake);
    fx(t, 'partsparkle', `${g.position.x.toFixed(2)} ${g.position.y.toFixed(2)} ${g.position.z.toFixed(2)}`); PG.free(g);
    SFX.play('ouch'); setTimeout(() => SFX.play('drip'), 200);
    if (HC.lives <= 0) { PG.say(k.say + ' I melted!'); hcEnd(false, true); return; }
    PG.say(`Ouch! ${k.say} Hot melts snow!`);
    // he melts a little: shorter and wider, and a puddle
    const h = HC.hits, sy = (1 - 0.12 * h).toFixed(2), sx = (1 + 0.07 * h).toFixed(2);
    anim(t, 'squish', `property: scale; to: ${sx} ${sy} ${sx}; dur: 600; easing: easeOutQuad`);
    anim(t.querySelector('.puddle'), 'grow', `property: scale; to: ${(0.35 * h).toFixed(2)} 1 ${(0.35 * h).toFixed(2)}; dur: 900; easing: easeOutQuad`);
  }
}
function hcEnd(quiet, melted) {
  if (!HC.on) return;
  HC.on = false;
  const t = PG.toy(42);
  HC.items.forEach(PG.free); HC.items = [];
  const { best, isNew } = Score.end(HC.score);
  PG.finish();
  if (melted) {
    t.setAttribute('scale', '1 1 1'); t.removeAttribute('animation__squish');
    delete t.dataset.busy; act(t, 'melt');
    setTimeout(() => { PG.say((HC.score ? PG.endLine(HC.score, HC.score === 1 ? 'cold thing' : 'cold things', best, isNew) : 'Oh no! Only the cold things!') + ' Let me build myself again!'); }, 1500);
    setTimeout(() => { delete t.dataset.busy; act(t, 'build'); }, 3200);
  } else {
    anim(t, 'squish', 'property: scale; to: 1 1 1; dur: 500; easing: easeOutBack');
    anim(t.querySelector('.puddle'), 'grow', 'property: scale; to: 0.01 1 0.01; dur: 600');
    if (!quiet) {
      PG.say('Time is up! ' + PG.endLine(HC.score, HC.score === 1 ? 'cold thing' : 'cold things', best, isNew));
      SFX.play(isNew ? 'win' : 'found'); if (isNew) fx(t, 'confetti', '0 1.2 0');
    }
  }
}

// ---------- snowman details: blink, "Brrr!", snow on the hat and a big sneeze ----------
const SNOW42 = { lids: null, flakes: [], nextBlink: 0, nextFlake: 0, sneezing: false, taps: 0 };
PAGE_TAP[42] = (t) => {
  if (t.dataset.busy) return null;
  if (SNOW42.taps++ % 2) return undefined;      // every other tap: the usual wave
  t.dataset.busy = '1'; setTimeout(() => { delete t.dataset.busy; }, 900);
  anim(t, 'shiver', 'property: rotation; from: 0 0 -4; to: 0 0 4; dur: 60; dir: alternate; loop: 12');
  setTimeout(() => anim(t, 'shiver', 'property: rotation; to: 0 0 0; dur: 80'), 760);
  PSFX.brrr(); fx(t, 'snow', '0 0.8 0');
  return ['Brrr! It is cold today!', 'Brrr! My nose is freezing!', 'Brrr! Brrr! Brrr!'][Math.floor(Math.random() * 3)];
};
PAGE_IDLE[42] = (t, now) => {
  const ball3 = t.querySelector('.ball3'), hat = t.querySelector('.hat');
  if (!SNOW42.lids && ball3 && ball3.object3D) SNOW42.lids = PG.lid(ball3.object3D, [[-0.06, 1.14, 0.152], [0.06, 1.14, 0.152]], 0.034, 'snow', 42);
  if (!SNOW42.lids || t.dataset.melted) return;
  if (now > SNOW42.nextBlink) { SNOW42.nextBlink = now + 2500 + Math.random() * 3000; if (!SNOW42.sneezing) SNOW42.lids.blink(); }
  // snow falls on his hat, one flake at a time; at 5 he sneezes
  if (!PG.idleOK(42, 6000) || SNOW42.sneezing || now < SNOW42.nextFlake) return;
  SNOW42.nextFlake = now + 2600;
  const a = Math.random() * 6.3, r = Math.random() * 0.09;
  const f = PG.part('sph', '#FFFFFF', 0.035, 0.016, 0.035, Math.cos(a) * r, 0.215, Math.sin(a) * r, 0.5);
  f.position.y = 0.6; hat.object3D.add(f); SNOW42.flakes.push(f);
  const t0 = performance.now(), land = (n) => { const k = Math.min(1, (n - t0) / 600); f.position.y = 0.6 - 0.385 * k; if (k < 1) requestAnimationFrame(land); };
  requestAnimationFrame(land);
  if (SNOW42.flakes.length >= 5) {
    SNOW42.sneezing = true; t.dataset.busy = '1';
    PG.say('Ah... ah... ah...');
    anim(t, 'sneeze', 'property: rotation; from: 0 0 0; to: -10 0 0; dur: 700; easing: easeInOutSine');
    SFX.tone(500, 0.1, 0.6, 'sine', 0.08, 800);
    setTimeout(() => {
      PG.say('ACHOO! Ha ha, no more snow on my hat!'); PSFX.achoo();
      anim(t, 'sneeze', 'property: rotation; from: -10 0 0; to: 14 0 0; dur: 160; dir: alternate; loop: 2; easing: easeOutQuad');
      anim(hat, 'hop', 'property: position; from: 0 1.22 0; to: 0 1.6 0; dur: 260; dir: alternate; loop: 2; easing: easeOutQuad');
      fx(t, 'snow', '0 1.45 0');
      const fl = SNOW42.flakes.splice(0), t1 = performance.now();
      const fly = (n) => { const k = (n - t1) / 700; fl.forEach((m, i) => { m.position.y += 0.03; m.position.x += Math.cos(i * 1.3) * 0.02; m.position.z += Math.sin(i * 1.3) * 0.02; }); if (k < 1) requestAnimationFrame(fly); else fl.forEach(PG.free); };
      requestAnimationFrame(fly);
    }, 900);
    setTimeout(() => { anim(t, 'sneeze', 'property: rotation; to: 0 0 0; dur: 300'); delete t.dataset.busy; SNOW42.sneezing = false; SNOW42.nextFlake = performance.now() + 6000; }, 1700);
  }
};

// =====================================================================================
// GIFT (48): What was inside? (memory)
// =====================================================================================
const MEMO_TOYS = {
  ball: { name: 'a ball', make: () => PG.group(PG.part('sph', '#28C4FF', 0.11, 0.11, 0.11, 0, 0.11, 0), PG.part('tor', '#FFD23F', 0.112, 0.112, 0.08, 0, 0.11, 0, 0.4, [0, 90, 0]), PG.part('tor', '#FFFFFF', 0.112, 0.112, 0.08, 0, 0.11, 0, 0.4, [90, 0, 0])) },
  duck: { name: 'a duck', make: () => PG.group(PG.part('sph', '#FFD23F', 0.13, 0.085, 0.095, 0, 0.085, 0), PG.part('sph', '#FFD23F', 0.065, 0.065, 0.065, 0.075, 0.19, 0),
    PG.part('cone', '#FF8A00', 0.025, 0.07, 0.02, 0.15, 0.18, 0, 0.4, [0, 0, -90]), PG.part('sph', '#1B1B1B', 0.012, 0.012, 0.012, 0.1, 0.21, 0.052), PG.part('sph', '#1B1B1B', 0.012, 0.012, 0.012, 0.1, 0.21, -0.052),
    PG.part('cone', '#F5B700', 0.04, 0.07, 0.03, -0.13, 0.12, 0, 0.3, [0, 0, 60])) },
  car: { name: 'a car', make: () => PG.group(PG.part('box', '#E8203A', 0.28, 0.08, 0.14, 0, 0.075, 0), PG.part('box', '#E8203A', 0.14, 0.07, 0.13, -0.02, 0.15, 0), PG.part('box', '#9FD3F2', 0.06, 0.05, 0.135, 0.02, 0.15, 0, 0.5), PG.part('box', '#9FD3F2', 0.04, 0.05, 0.135, -0.06, 0.15, 0, 0.5),
    ...[[-0.085, 0.07], [0.085, 0.07], [-0.085, -0.07], [0.085, -0.07]].map(([x, z]) => PG.part('cyl', '#222222', 0.04, 0.03, 0.04, x, 0.04, z, 0.2, [90, 0, 0])), PG.part('sph', '#FFF3B0', 0.015, 0.015, 0.015, 0.14, 0.085, 0.045, 0.8)) },
  teddy: { name: 'a teddy', make: () => PG.group(PG.part('sph', '#A86C3C', 0.1, 0.1, 0.09, 0, 0.12, 0), PG.part('sph', '#A86C3C', 0.038, 0.038, 0.03, -0.075, 0.2, 0), PG.part('sph', '#A86C3C', 0.038, 0.038, 0.03, 0.075, 0.2, 0),
    PG.part('sph', '#E9C9A3', 0.05, 0.038, 0.03, 0, 0.095, 0.075), PG.part('sph', '#222222', 0.016, 0.012, 0.01, 0, 0.11, 0.105), PG.part('sph', '#222222', 0.012, 0.012, 0.01, -0.033, 0.145, 0.08), PG.part('sph', '#222222', 0.012, 0.012, 0.01, 0.033, 0.145, 0.08)) },
  star: { name: 'a star', make: () => { const s = PG.star('#F5B700', 0.12); s.position.y = 0.13; return PG.group(s); } },
  bell: { name: 'a bell', make: () => PG.group(PG.part('cone', '#F5B700', 0.1, 0.16, 0.1, 0, 0.1, 0, 0.5), PG.part('sph', '#F5B700', 0.045, 0.045, 0.045, 0, 0.18, 0, 0.5), PG.part('sph', '#E09A00', 0.025, 0.025, 0.025, 0, 0.02, 0), PG.part('tor', '#D7263D', 0.03, 0.03, 0.03, 0, 0.23, 0)) },
  rocket: { name: 'a rocket', make: () => PG.group(PG.part('cyl', '#F4F6F8', 0.045, 0.18, 0.045, 0, 0.12, 0), PG.part('cone', '#D7263D', 0.045, 0.09, 0.045, 0, 0.255, 0), PG.part('sph', '#009FD6', 0.02, 0.02, 0.01, 0, 0.15, 0.045, 0.5),
    PG.part('box', '#D7263D', 0.12, 0.06, 0.01, 0, 0.05, 0), PG.part('box', '#D7263D', 0.01, 0.06, 0.12, 0, 0.05, 0), PG.part('cone', '#FF8A00', 0.03, 0.05, 0.03, 0, 0.01, 0, 0.9, [180, 0, 0])) },
  drum: { name: 'a drum', make: () => PG.group(PG.part('cyl', '#D7263D', 0.09, 0.1, 0.09, 0, 0.06, 0), PG.part('cyl', '#FFFFFF', 0.092, 0.01, 0.092, 0, 0.11, 0), PG.part('tor', '#F5B700', 0.092, 0.092, 0.06, 0, 0.11, 0, 0.4, [90, 0, 0]), PG.part('tor', '#F5B700', 0.092, 0.092, 0.06, 0, 0.012, 0, 0.4, [90, 0, 0]),
    PG.part('cyl', '#8B5A2B', 0.008, 0.16, 0.008, -0.04, 0.17, 0.02, 0.3, [0, 0, 30]), PG.part('cyl', '#8B5A2B', 0.008, 0.16, 0.008, 0.04, 0.17, 0.02, 0.3, [0, 0, -30])) },
  tree: { name: 'a little tree', make: () => PG.group(PG.part('cyl', '#8B5A2B', 0.02, 0.05, 0.02, 0, 0.025, 0), PG.part('cone', '#1E8A4C', 0.1, 0.13, 0.1, 0, 0.11, 0), PG.part('cone', '#1E8A4C', 0.075, 0.11, 0.075, 0, 0.19, 0), (() => { const s = PG.star('#F5B700', 0.03, 0.8); s.position.y = 0.26; return s; })(),
    PG.part('sph', '#E8203A', 0.014, 0.014, 0.014, 0.04, 0.1, 0.07, 0.6), PG.part('sph', '#28C4FF', 0.014, 0.014, 0.014, -0.035, 0.17, 0.05, 0.6)) },
};
const MEMO = { on: false, level: 0, score: 0, phase: '', row: [], shown: [], odd: null, timers: [] };
const MEMO_REC = 'mindscape-memory-record';
const memoLater = (ms, fn) => MEMO.timers.push(setTimeout(fn, ms));
function lidOpen(t, deg = -115, dur = 600) { anim(t.querySelector('.lid'), 'open', `property: rotation; to: ${deg} 0 0; dur: ${dur}; easing: easeOutBack`); }
function lidClose(t, dur = 450) { anim(t.querySelector('.lid'), 'open', `property: rotation; to: 0 0 0; dur: ${dur}; easing: easeOutQuad`); }
function floorGlow(t, on) { anim(t.querySelector('.floor'), 'glow', `property: material.emissiveIntensity; to: ${on ? 0.9 : 0}; dur: 400`); }

function memoStart(btn) {
  const code = 48, t = PG.toy(code);
  Object.assign(MEMO, { on: true, level: 0, score: 0, phase: '', row: [], shown: [], timers: [] });
  const game = { stop: (quiet) => memoEnd(quiet) };
  PG.begin(code, btn, game);
  Score.start(MEMO_REC, PICON.think);
  window.tapHook = (x, y) => memoTap(t, x, y);
  PG.loop(game, code, (dt, seen, now) => {      // the toys in the row bounce a little
    if (MEMO.phase !== 'choose') return;
    MEMO.row.forEach((g, i) => { if (!g.userData.jump) g.position.y = Math.abs(Math.sin(now / 260 + i)) * 0.035; });
  });
  memoRound(t);
}
function memoRound(t) {
  MEMO.level++; MEMO.phase = 'show';
  const n = Math.min(2 + MEMO.level, 6), keys = Object.keys(MEMO_TOYS).sort(() => Math.random() - 0.5);
  MEMO.shown = keys.slice(0, n); MEMO.odd = keys[n];
  MEMO.row.forEach(PG.free); MEMO.row = [];
  PG.say(MEMO.level === 1 ? `Look inside the gift! Remember the ${n} toys!` : `Level ${MEMO.level}! Remember ${n} toys!`);
  lidOpen(t); floorGlow(t, true); SFX.play('open');
  MEMO.shown.forEach((k, i) => memoLater(1300 + i * 1700, () => memoShow(t, k)));
  memoLater(1300 + n * 1700 + 300, () => {
    lidClose(t); floorGlow(t, false); SFX.play('thud');
    memoLater(700, () => memoChoose(t));
  });
}
function memoShow(t, k) {     // a toy rises out of the gift, turns, and goes back in
  const g = MEMO_TOYS[k].make(), { face } = PG.frame(t);
  g.rotation.y = face; g.position.set(0, 0.25, 0); g.scale.setScalar(0.3); t.object3D.add(g);
  PG.say(MEMO_TOYS[k].name.replace(/^a /, 'A ') + '!'); SFX.play('pop');
  const t0 = performance.now();
  const go = (now) => {
    const s = (now - t0) / 1000; if (!MEMO.on) { PG.free(g); return; }
    if (s < 0.4) { const k2 = s / 0.4; g.position.y = 0.25 + 0.8 * k2; g.scale.setScalar(0.3 + 1.5 * k2); }
    else if (s < 1.3) { g.rotation.y = face + Math.sin((s - 0.4) * 5) * 0.5; }
    else if (s < 1.6) { const k2 = (s - 1.3) / 0.3; g.position.y = 1.05 - 0.8 * k2; g.scale.setScalar(1.8 - 1.5 * k2); }
    else { PG.free(g); return; }
    requestAnimationFrame(go);
  };
  requestAnimationFrame(go);
}
function memoChoose(t) {
  if (!MEMO.on) return;
  MEMO.phase = 'choose';
  const all = [...MEMO.shown, MEMO.odd].sort(() => Math.random() - 0.5), n = all.length;
  const { F, R, face } = PG.frame(t);
  // the row stands on the page in front of the gift, as wide as the screen allows
  let d = 0.75; const c = new AFRAME.THREE.Vector3();
  for (const dd of [0.75, 0.6, 0.45, 0.3, 0.15]) { d = dd; if (PG.onScreen(t, c.copy(F).multiplyScalar(dd).setY(0.12), 0.05, 0.15, 0.8)) break; }
  const { lo, hi } = PG.span(t, F, R, 0.12, d, 1.1), gap = Math.min(0.42, (lo + hi - 0.1) / (n - 1)), mid = (hi - lo) / 2;
  all.forEach((k, i) => {
    const g = MEMO_TOYS[k].make(); g.userData = { k };
    g.rotation.y = face; g.scale.setScalar(1.5);
    g.position.copy(R).multiplyScalar(mid + (i - (n - 1) / 2) * gap).addScaledVector(F, d);
    t.object3D.add(g); MEMO.row.push(g);
  });
  PG.say('Which toy was NOT in the gift? Tap it!'); SFX.play('hello');
}
function hopToy(g, h = 0.3, ms = 500) {
  const y0 = g.position.y, t0 = performance.now(); g.userData.jump = true;
  const go = (now) => { const k = Math.min(1, (now - t0) / ms); g.position.y = y0 + Math.sin(k * Math.PI) * h; g.rotation.y += 0.25; if (k < 1) requestAnimationFrame(go); else g.userData.jump = false; };
  requestAnimationFrame(go);
}
function memoTap(t, x, y) {
  if (MEMO.phase !== 'choose') return;
  const g = PG.pick(MEMO.row, x, y, Math.max(60, PG.unitPx(t) * 0.22)); if (!g) return;
  MEMO.phase = 'wait';
  const name = MEMO_TOYS[g.userData.k].name;
  if (g.userData.k === MEMO.odd) {
    MEMO.score++; Score.show(MEMO.score, true);
    hopToy(g, 0.4, 700); fx(t, 'confetti', `${g.position.x.toFixed(2)} 0.3 ${g.position.z.toFixed(2)}`); SFX.play('win');
    PG.say(`Yes! ${name.replace(/^a /, 'The ')} was NOT in the gift!`);
    memoLater(2300, () => memoRound(t));
  } else {
    PSFX.wrong();
    const odd = MEMO.row.find(o => o.userData.k === MEMO.odd);
    const s0 = g.rotation.y, t0 = performance.now();
    const shake = (now) => { const k = (now - t0) / 500; g.rotation.y = s0 + Math.sin(k * 30) * 0.3 * (1 - Math.min(1, k)); if (k < 1) requestAnimationFrame(shake); else g.rotation.y = s0; };
    requestAnimationFrame(shake);
    PG.say(`Oh no! ${name.replace(/^a /, 'The ')} WAS in the gift. Look, this one was not!`);
    memoLater(900, () => { hopToy(odd, 0.35, 600); fx(t, 'sparkles', `${odd.position.x.toFixed(2)} 0.3 ${odd.position.z.toFixed(2)}`); });
    memoLater(1700, () => hopToy(odd, 0.35, 600));
    memoLater(3200, () => memoEnd(false));
  }
}
function memoEnd(quiet) {
  if (!MEMO.on) return;
  MEMO.on = false; MEMO.timers.forEach(clearTimeout); MEMO.timers = [];
  const t = PG.toy(48);
  MEMO.row.forEach(PG.free); MEMO.row = []; MEMO.phase = '';
  lidClose(t); floorGlow(t, false);
  const { best, isNew } = Score.end(MEMO.score);
  PG.finish();
  if (!quiet) {
    PG.say(PG.endLine(MEMO.score, MEMO.score === 1 ? 'level' : 'levels', best, isNew) + ' Great memory!');
    if (isNew) { SFX.play('win'); fx(t, 'confetti', '0 0.9 0'); }
  }
}

// =====================================================================================
// GIFT (48): Balloon pop
// =====================================================================================
const BAL = { on: false, list: [], score: 0, t0: 0, next: 0, rain: [] };
const BAL_TIME = 30000, BAL_REC = 'mindscape-balloons-record';
const BAL_COLS = ['#E8203A', '#28C4FF', '#3DDC84', '#FF8FB1', '#B388FF', '#FF8A00'];
function makeBalloon(kind) {
  if (kind === 'cloud') {
    const g = PG.group(PG.part('sph', '#8E98A3', 0.085, 0.07, 0.07, -0.08, 0, 0), PG.part('sph', '#9AA3AD', 0.1, 0.09, 0.085, 0.01, 0.04, 0), PG.part('sph', '#8E98A3', 0.08, 0.065, 0.07, 0.1, -0.005, 0),
      PG.part('sph', '#2B2B2B', 0.012, 0.012, 0.01, -0.025, 0.04, 0.084), PG.part('sph', '#2B2B2B', 0.012, 0.012, 0.01, 0.035, 0.04, 0.084), PG.part('tor', '#2B2B2B', 0.022, 0.022, 0.03, 0.005, 0.0, 0.084, 0.2, [0, 0, 0]));
    g.children[5].rotation.z = 0; g.children[5].scale.set(0.022, 0.012, 0.02);
    return g;
  }
  const c = kind === 'gold' ? '#FFD23F' : BAL_COLS[Math.floor(Math.random() * BAL_COLS.length)];
  const g = PG.group(PG.part('sph', c, 0.1, 0.125, 0.1, 0, 0, 0, kind === 'gold' ? 0.7 : 0.35), PG.part('cone', c, 0.022, 0.03, 0.022, 0, -0.135, 0, 0.35, [180, 0, 0]),
    PG.part('cyl', '#EEEEEE', 0.004, 0.22, 0.004, 0, -0.26, 0, 0.5), PG.part('sph', '#FFFFFF', 0.025, 0.04, 0.01, -0.04, 0.05, 0.085, 0.7));
  if (kind === 'gold') { const s = PG.star('#FFFFFF', 0.035, 0.9); s.position.set(0, 0, 0.1); g.add(s); }
  return g;
}
function balStart(btn) {
  const code = 48, t = PG.toy(code);
  Object.assign(BAL, { on: true, list: [], score: 0, t0: performance.now(), next: performance.now() + 900, left: 0 });
  const game = { stop: (quiet) => balEnd(quiet) };
  PG.begin(code, btn, game);
  Score.start(BAL_REC, PICON.balloon);
  lidOpen(t); floorGlow(t, true); SFX.play('open');
  PG.say('Pop the balloons before they fly away! Gold ones are worth 2!');
  window.tapHook = (x, y) => balTap(t, x, y);
  PG.loop(game, code, (dt, seen, now) => {
    if (now - BAL.t0 > BAL_TIME) { balEnd(false); return; }
    const left = Math.ceil((BAL_TIME - (now - BAL.t0)) / 1000);
    if (left <= 5 && left !== BAL.left) { BAL.left = left; PSFX.beep(left === 1); }
    const fast = Math.min(1, (now - BAL.t0) / BAL_TIME);
    if (seen && now > BAL.next && BAL.list.length < 6) {
      BAL.next = now + 900 - fast * 380;
      const r = Math.random(), kind = r < 0.13 ? 'gold' : r < 0.25 ? 'cloud' : 'red';
      const g = makeBalloon(kind), { R, face } = PG.frame(t);
      g.rotation.y = face;
      g.userData = { kind, x: (Math.random() * 2 - 1) * 0.18, z: (Math.random() * 2 - 1) * 0.15, y: 0.4, sp: (kind === 'cloud' ? 0.28 : 0.36) + fast * 0.3 + Math.random() * 0.1, ph: Math.random() * 6, R, drift: (Math.random() * 2 - 1) * 0.25 };
      g.scale.setScalar(0.3); t.object3D.add(g); BAL.list.push(g); SFX.tone(600, 0, 0.12, 'sine', 0.05, 900);
    }
    BAL.list.slice().forEach(g => {
      const u = g.userData; u.y += u.sp * dt; u.ph += dt * 2.5;
      const side = u.drift * (u.y - 0.4) + Math.sin(u.ph) * 0.06;
      g.position.set(u.x + u.R.x * side, u.y, u.z + u.R.z * side);
      g.scale.setScalar(Math.min(1, g.scale.x + dt * 3));
      g.rotation.z = Math.sin(u.ph) * 0.15;
      if (u.y > 2.3) { PG.free(g); BAL.list.splice(BAL.list.indexOf(g), 1); }
    });
    BAL.rain.slice().forEach(d => { d.position.y -= dt * 1.6; if (d.position.y < 0.56) { PG.free(d); BAL.rain.splice(BAL.rain.indexOf(d), 1); } });
  });
}
function balTap(t, x, y) {
  const g = PG.pick(BAL.list, x, y, Math.max(60, PG.unitPx(t) * 0.25)); if (!g) return;
  BAL.list.splice(BAL.list.indexOf(g), 1);
  const u = g.userData, at = `${g.position.x.toFixed(2)} ${g.position.y.toFixed(2)} ${g.position.z.toFixed(2)}`;
  if (u.kind === 'cloud') {
    BAL.score = Math.max(0, BAL.score - 1); Score.show(BAL.score, true);
    PG.say('Oops! A rain cloud! Pop only the balloons!'); PSFX.rain(); PSFX.wrong();
    // rain falls on the gift
    for (let i = 0; i < 10; i++) { const d = PG.part('sph', '#4FB3FF', 0.012, 0.03, 0.012, g.position.x + (Math.random() - 0.5) * 0.25, g.position.y - Math.random() * 0.15, g.position.z + (Math.random() - 0.5) * 0.15, 0.6); t.object3D.add(d); BAL.rain.push(d); }
    anim(t, 'rattle', 'property: rotation; from: 0 0 -5; to: 0 0 5; dur: 90; dir: alternate; loop: 5'); setTimeout(() => anim(t, 'rattle', 'property: rotation; to: 0 0 0; dur: 100'), 500);
    PG.free(g); return;
  }
  const pts = u.kind === 'gold' ? 2 : 1;
  BAL.score += pts; Score.show(BAL.score, true);
  SFX.tone(900, 0, 0.08, 'square', 0.12, 200); SFX.noise(0, 0.08, 0.5, 3000);
  fx(t, u.kind === 'gold' ? 'bigsparkles' : 'partsparkle', at);
  if (u.kind === 'gold') { PG.say('GOLD! Two points!'); SFX.play('part', 5); }
  else if (BAL.score % 5 === 0) PG.say(['Pop! Pop! Pop!', 'Super popping!', 'Keep going!', 'Wow, so fast!'][Math.floor(BAL.score / 5) % 4]);
  PG.free(g);
}
function balEnd(quiet) {
  if (!BAL.on) return;
  BAL.on = false;
  const t = PG.toy(48);
  BAL.list.forEach(PG.free); BAL.list = []; BAL.rain.forEach(PG.free); BAL.rain = [];
  lidClose(t); floorGlow(t, false);
  const { best, isNew } = Score.end(BAL.score);
  PG.finish();
  if (!quiet) {
    PG.say('Time is up! ' + PG.endLine(BAL.score, BAL.score === 1 ? 'point' : 'points', best, isNew));
    SFX.play(isNew ? 'win' : 'found'); if (isNew) fx(t, 'confetti', '0 0.9 0');
  }
}

// ---------- gift details: the lid peeks open with eyes inside, it hops and says "Open me!" ----------
const GIFT48 = { eyes: null, next: 0, turn: 0 };
function giftEyes(t) {
  const g = PG.group(), mk = (x) => { const e = PG.group(PG.part('sph', '#FFFFFF', 0.045, 0.045, 0.03, 0, 0, 0, 0.5)); const p = PG.part('sph', '#1B1B1B', 0.022, 0.022, 0.012, 0, 0, 0.026, 0.1); p.name = 'pupil'; e.add(p); e.position.set(x, 0, 0); return e; };
  g.add(mk(-0.075)); g.add(mk(0.075)); g.position.set(0, 0.62, 0.27); g.scale.setScalar(1.2); g.visible = false;
  t.object3D.add(g); return g;
}
PAGE_IDLE[48] = (t, now) => {
  if (!PG.idleOK(48, 9000) || now < GIFT48.next) return;
  GIFT48.next = now + 11000 + Math.random() * 6000;
  if (!GIFT48.eyes) GIFT48.eyes = giftEyes(t);
  t.dataset.busy = '1';
  if (GIFT48.turn++ % 2 === 0) {
    // peek: the lid lifts a little, two eyes look left and right, then it snaps shut
    lidOpen(t, -30, 300); const e = GIFT48.eyes; e.visible = true;
    const pup = (dx) => e.children.forEach(c => { c.getObjectByName('pupil').position.x = dx; });
    pup(0); setTimeout(() => pup(-0.015), 500); setTimeout(() => pup(0.015), 950);
    PG.say('Who is there? Hee hee!');
    setTimeout(() => { lidClose(t, 140); PSFX.snap(); SFX.play('giggle'); }, 1600);
    setTimeout(() => { e.visible = false; delete t.dataset.busy; }, 1800);
  } else {
    anim(t, 'hop', 'property: position; from: 0 0 0; to: 0 0.16 0; dur: 200; dir: alternate; loop: 4; easing: easeOutQuad');
    SFX.play('hop'); setTimeout(() => SFX.play('hop'), 400);
    PG.say('Open me! Open me!');
    setTimeout(() => { delete t.dataset.busy; }, 1000);
  }
};
PAGE_TAP[48] = (t) => { if (t.dataset.busy) return null; return undefined; };

// =====================================================================================
// TEDDY (5): Tickle me! (10 s: tap his tummy as fast as you can, the laugh meter fills)
// =====================================================================================
const TK = { on: false, n: 0, t0: 0, full: false };
const TK_TIME = 10000, TK_REC = 'mindscape-tickle-record', TK_FULL = 30;
const TK_LINES = [[0, 'Hee hee!'], [6, 'Ha ha, that tickles!'], [12, 'Ha ha ha ha!'], [20, 'HA HA HA! Stop it!'], [26, 'I cannot stop laughing!']];
PICON.laugh = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="#FFD23F" stroke="#B87A00" stroke-width="1.4"/><path d="M7 9.5l2 1-2 1M17 9.5l-2 1 2 1" stroke="#5A3A00" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.8 13.5h10.4a5.2 5.2 0 0 1-10.4 0z" fill="#8B1A1A"/><path d="M9 16.6a4 2 0 0 0 6 0" fill="#FF6F91"/></svg>';
function tkStart(btn) {
  const code = 5, t = PG.toy(code);
  Object.assign(TK, { on: true, n: 0, t0: 0, full: false });
  TEDDY5.wake(t, true);
  const game = { stop: (quiet) => tkEnd(quiet) };
  PG.begin(code, btn, game);
  Score.start(TK_REC, PICON.laugh); PG.meter(0, PICON.laugh);
  PG.say('Tickle my tummy! Tap me fast!'); SFX.play('giggle');
  window.tapHook = (x, y) => tkTap(t, x, y);
  PG.loop(game, code, (dt, seen, now) => {
    if (TK.t0 && now - TK.t0 > TK_TIME) { tkEnd(false); return; }
    // the meter goes down slowly when you stop
    if (TK.t0 && !TK.full && now - TK.last > 400 && TK.n > 0) { TK.level = Math.max(0, (TK.level || 0) - dt * 4); PG.meter(TK.level / TK_FULL); }
  });
}
function tkTap(t, x, y) {
  const c = PG.screen(t.querySelector('.body').object3D), u = PG.unitPx(t);
  if (Math.hypot(c.x - x, c.y - y - u * 0.4) > Math.max(110, u * 0.75)) return;   // near the teddy
  const now = performance.now(); if (!TK.t0) TK.t0 = now;
  TK.n++; TK.last = now; TK.level = Math.min(TK_FULL, (TK.level || 0) + 1);
  Score.show(TK.n, true); PG.meter(TK.level / TK_FULL);
  const b = t.querySelector('.body'), k = TK.level / TK_FULL;
  const w = (4 + k * 14).toFixed(0);
  anim(b, 'wiggle', `property: rotation; from: 0 0 -${w}; to: 0 0 ${w}; dur: 70; dir: alternate; loop: 2`);
  anim(t.querySelector('.armL'), 'hug', 'property: rotation; from: 0 0 -15; to: 0 0 -60; dur: 90; dir: alternate; loop: 2');
  anim(t.querySelector('.armR'), 'hug', 'property: rotation; from: 0 0 15; to: 0 0 60; dur: 90; dir: alternate; loop: 2');
  SFX.tone(700 + k * 600 + Math.random() * 120, 0, 0.09, 'triangle', 0.13, 950 + k * 600);
  const line = TK_LINES.filter(l => TK.level >= l[0]).pop()[1]; PG.say(line);
  if (TK.level >= TK_FULL && !TK.full) {
    TK.full = true; PG.say('HA HA HA! I am rolling on the floor!'); SFX.play('giggle'); setTimeout(() => SFX.play('giggle'), 450);
    fx(t, 'hearts', '0 0.9 0');
    anim(t, 'roll', 'property: rotation; from: 0 0 0; to: -60 0 0; dur: 350; dir: alternate; loop: 4; easing: easeInOutSine');
    setTimeout(() => { anim(t, 'roll', 'property: rotation; to: 0 0 0; dur: 250'); TK.full = false; TK.level = TK_FULL * 0.6; }, 1500);
  }
}
function tkEnd(quiet) {
  if (!TK.on) return;
  TK.on = false;
  const t = PG.toy(5);
  anim(t, 'roll', 'property: rotation; to: 0 0 0; dur: 250'); anim(t.querySelector('.body'), 'wiggle', 'property: rotation; to: 0 0 0; dur: 200');
  const { best, isNew } = Score.end(TK.n);
  PG.finish();
  if (!quiet) {
    PG.say('Phew! ' + PG.endLine(TK.n, TK.n === 1 ? 'tickle' : 'tickles', best, isNew) + ' That was fun!');
    SFX.play(isNew ? 'win' : 'hug'); fx(t, isNew ? 'confetti' : 'hearts', '0 0.9 0');
  }
}
// ---------- teddy details: blinks, falls asleep when nobody plays, wakes up when tapped ----------
const TEDDY5 = { lids: null, nextBlink: 0, asleep: false, snore: null, zzz: 0,
  sleep(t) {
    this.asleep = true; this.lids.blink(0); PG.say('Yawn... I am sleepy... Zzz...');
    SFX.tone(400, 0, 0.8, 'sine', 0.12, 220);
    anim(t, 'sleep', 'property: rotation; from: 0 0 -5; to: 0 0 5; dur: 1600; dir: alternate; loop: true; easing: easeInOutSine');
    this.snore = setInterval(() => { if (!this.asleep || !PG.mk(5).object3D.visible) return; SFX.tone(110, 0, 0.9, 'sawtooth', 0.04, 80); PG.mk(5).object3D.visible && PG.say(['Zzz...', 'Zzz... zzz...', 'Zzz... teddy dreams...'][this.zzz++ % 3]); }, 2600);
  },
  wake(t, quiet) {
    if (!this.asleep) return false;
    this.asleep = false; clearInterval(this.snore); this.lids && this.lids.open();
    t.removeAttribute('animation__sleep'); anim(t, 'sleep', 'property: rotation; to: 0 0 0; dur: 200');
    if (!quiet) { anim(t, 'hop', 'property: position; from: 0 0 0; to: 0 0.2 0; dur: 160; dir: alternate; loop: 2; easing: easeOutQuad'); SFX.play('boing'); }
    return true;
  },
};
PAGE_TAP[5] = (t) => {
  if (TEDDY5.wake(t)) return 'Huh?! I was not sleeping! Hee hee!';
  return undefined;
};
PAGE_IDLE[5] = (t, now) => {
  const body = t.querySelector('.body');
  if (!TEDDY5.lids && body && body.object3D) TEDDY5.lids = PG.lid(body.object3D, [[-0.075, 0.86, 0.196], [0.075, 0.86, 0.196]], 0.038, 'fur', 5);
  if (!TEDDY5.lids) return;
  if (!TEDDY5.asleep && now > TEDDY5.nextBlink) { TEDDY5.nextBlink = now + 2500 + Math.random() * 3000; TEDDY5.lids.blink(); }
  if (!TEDDY5.asleep && PG.idleOK(5, 20000)) TEDDY5.sleep(t);
};

// =====================================================================================
// BALL (10): Keep it up! (tap the ball before it touches the ground)
// =====================================================================================
const KU = { on: false, hits: 0, y: 0, vy: 0, x: 0, vx: 0, g: 2.0, R: null, lo: 0.4, hi: 0.4, spin: 0 };
const KU_REC = 'mindscape-keepup-record', KU_H = 0.85;
function kuStart(btn) {
  const code = 10, t = PG.toy(code), b = t.querySelector('.body');
  const { F, R } = PG.frame(t), sp = PG.span(t, F, R, 0.6, 0, 0.7);
  Object.assign(KU, { on: true, hits: 0, y: 0, x: 0, vx: 0, g: 2.0, R, lo: Math.min(0.6, sp.lo), hi: Math.min(0.6, sp.hi), spin: 0, over: false });
  KU.vy = Math.sqrt(2 * KU.g * KU_H);
  b.removeAttribute('animation__bounce'); b.removeAttribute('animation__roll');
  const game = { stop: (quiet) => kuEnd(quiet) };
  PG.begin(code, btn, game);
  Score.start(KU_REC, ICON.snow.replace('#fff', '#3DDC84'));
  PG.say('Keep the ball up! Tap it before it touches the ground!'); SFX.play('boing');
  window.tapHook = (x, y) => kuTap(t, x, y);
  PG.loop(game, code, (dt) => {
    if (KU.over) return;
    KU.vy -= KU.g * dt; KU.y += KU.vy * dt; KU.x += KU.vx * dt;
    if (KU.x > KU.hi) { KU.x = KU.hi; KU.vx = -Math.abs(KU.vx); } if (KU.x < -KU.lo) { KU.x = -KU.lo; KU.vx = Math.abs(KU.vx); }
    KU.spin += dt * KU.vx * 8;
    if (KU.y <= 0 && KU.vy < 0) { KU.y = 0; kuDrop(t); }
    b.object3D.position.set(KU.R.x * KU.x, KU.y, KU.R.z * KU.x);
    b.object3D.rotation.z = -KU.spin;
  });
}
function kuTap(t, x, y) {
  if (KU.over) return;
  const b = t.querySelector('.body'), c = new AFRAME.THREE.Vector3(0, 0.36, 0); b.object3D.localToWorld(c);
  const sc = document.querySelector('a-scene'); c.project(sc.camera); const r = sc.canvas.getBoundingClientRect();
  const sx = r.left + (c.x + 1) / 2 * r.width, sy = r.top + (1 - c.y) / 2 * r.height;
  if (Math.hypot(sx - x, sy - y) > Math.max(75, PG.unitPx(t) * 0.42)) return;
  KU.hits++; Score.show(KU.hits, true);
  KU.g = Math.min(4.5, 2.0 * (1 + KU.hits * 0.06));
  KU.vy = Math.sqrt(2 * KU.g * KU_H); KU.vx = (Math.random() * 2 - 1) * (0.25 + Math.min(0.35, KU.hits * 0.02));
  SFX.tone(300 + Math.min(12, KU.hits) * 40, 0, 0.15, 'sine', 0.3, 620);
  anim(b, 'squash', 'property: scale; from: 1.15 0.85 1.15; to: 1 1 1; dur: 250; easing: easeOutBack');
  if (KU.hits % 5 === 0) { PG.say(['Super!', 'Wow, keep going!', 'Amazing!', 'You are a champion!'][(KU.hits / 5 - 1) % 4] + ` ${KU.hits} in a row!`); fx(t, 'sparkles', `${(KU.R.x * KU.x).toFixed(2)} ${(KU.y + 0.4).toFixed(2)} ${(KU.R.z * KU.x).toFixed(2)}`); SFX.play('part', 5); }
  else PG.say(KU.hits + '!');
}
function kuDrop(t) {
  KU.over = true; const b = t.querySelector('.body');
  anim(b, 'squash', 'property: scale; from: 1.35 0.6 1.35; to: 1 1 1; dur: 600; easing: easeOutElastic');
  SFX.play('thud'); PG.say('Bounce! It touched the ground!');
  setTimeout(() => kuEnd(false), 900);
}
function kuEnd(quiet) {
  if (!KU.on) return;
  KU.on = false;
  const t = PG.toy(10), b = t.querySelector('.body');
  b.object3D.position.set(0, 0, 0); b.object3D.rotation.set(0, 0, 0);
  const { best, isNew } = Score.end(KU.hits);
  PG.finish();
  if (!quiet) { PG.say(PG.endLine(KU.hits, KU.hits === 1 ? 'tap' : 'taps', best, isNew) + ' Try again!'); SFX.play(isNew ? 'win' : 'found'); if (isNew) fx(t, 'confetti', '0 0.8 0'); }
}
// ---------- ball details: gets dizzy after a spin, and hops by itself now and then ----------
const BALL10 = { taps: 0, eyes: null, next: 0 };
function dizzyEyes(t) {
  const g = PG.group();
  [-0.1, 0.1].forEach(x => { const e = PG.group(PG.part('sph', '#FFFFFF', 0.07, 0.07, 0.03, 0, 0, 0, 0.5), PG.part('tor', '#1B1B1B', 0.045, 0.045, 0.05, 0, 0, 0.025, 0.1), PG.part('tor', '#1B1B1B', 0.02, 0.02, 0.05, 0, 0, 0.03, 0.1)); e.position.x = x; e.name = 'eye'; g.add(e); });
  g.add(PG.part('tor', '#7A1E1E', 0.05, 0.035, 0.05, 0, -0.1, 0.02, 0.2));
  g.visible = false; t.object3D.add(g); return g;
}
PAGE_TAP[10] = (t) => {
  if (t.dataset.busy) return null;
  if (BALL10.taps++ % 2 === 0) return undefined;     // every other tap: the usual bounce
  t.dataset.busy = '1';
  const b = t.querySelector('.body');
  anim(b, 'spin', 'property: rotation; from: 0 0 0; to: 0 1080 0; dur: 1100; easing: easeInOutCubic'); SFX.play('whoosh');
  if (!BALL10.eyes) BALL10.eyes = dizzyEyes(t);
  setTimeout(() => {
    // on the side of the ball that faces the iPad (also from above)
    const e = BALL10.eyes, T3 = AFRAME.THREE, cam = new T3.Vector3(), c = new T3.Vector3(0, 0.36, 0);
    document.querySelector('a-scene').camera.getWorldPosition(cam);
    const camL = t.object3D.worldToLocal(cam.clone()), dir = camL.sub(c).normalize();
    e.position.copy(c).addScaledVector(dir, 0.375); e.lookAt(cam); e.visible = true;
    PG.say('Whoa... I am so dizzy!'); SFX.tone(600, 0, 1.2, 'sine', 0.1, 200);
    const t0 = performance.now(), wob = (n) => { const k = (n - t0) / 1800; e.children.forEach(c => { if (c.name === 'eye') c.rotation.z = n / 90; }); t.object3D.rotation.z = Math.sin(k * 18) * 0.12 * (1 - k); if (k < 1) requestAnimationFrame(wob); else { t.object3D.rotation.z = 0; e.visible = false; delete t.dataset.busy; } };
    requestAnimationFrame(wob);
  }, 1150);
  return 'Spin, spin, spin!';
};
PAGE_IDLE[10] = (t, now) => {
  if (!PG.idleOK(10, 10000) || now < BALL10.next) return;
  BALL10.next = now + 12000 + Math.random() * 6000;
  t.dataset.busy = '1';
  const b = t.querySelector('.body');
  anim(b, 'squash', 'property: scale; from: 1 1 1; to: 1.2 0.75 1.2; dur: 350; dir: alternate; loop: 2; easing: easeInOutSine');
  setTimeout(() => { anim(b, 'bounce', 'property: position; from: 0 0 0; to: 0 0.45 0; dur: 300; dir: alternate; loop: 2; easing: easeOutQuad'); SFX.play('boing'); PG.say('Boing! Play with me!'); }, 700);
  setTimeout(() => { delete t.dataset.busy; }, 2000);
};

// =====================================================================================
// DRUM (17): Copy my rhythm (listen, count, and tap the drum the same way)
// =====================================================================================
const RH = { on: false, level: 0, score: 0, phase: '', beats: [], taps: [], timers: [], wait: null };
const RH_REC = 'mindscape-rhythm-record';
PICON.drum = '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="9" rx="8" ry="3" fill="#fff" stroke="#B87A00" stroke-width="1.4"/><path d="M4 9v7c0 1.7 3.6 3 8 3s8-1.3 8-3V9" fill="#D7263D" stroke="#B87A00" stroke-width="1.4"/><path d="M8 3l3 5M16 3l-3 5" stroke="#8B5A2B" stroke-width="2" stroke-linecap="round"/></svg>';
const rhLater = (ms, fn) => RH.timers.push(setTimeout(fn, ms));
function drumHit(t, side, loud = 1) {
  const s = t.querySelector(side ? '.stickR' : '.stickL'), a = side ? 40 : -40, b = side ? 72 : -72;
  anim(s, 'hit', `property: rotation; from: 0 0 ${a}; to: 0 0 ${b}; dur: 80; dir: alternate; loop: 2`);
  anim(t.querySelector('.shell'), 'bump', 'property: scale; from: 1.06 0.92 1.06; to: 1 1 1; dur: 160');
  SFX.noise(0, 0.12, 0.5 * loud, 420); SFX.tone(120, 0, 0.18, 'sine', 0.4 * loud, 65);
}
function rhStart(btn) {
  const code = 17, t = PG.toy(code);
  Object.assign(RH, { on: true, level: 0, score: 0, phase: '', beats: [], taps: [], timers: [] });
  const game = { stop: (quiet) => rhEnd(quiet) };
  PG.begin(code, btn, game);
  Score.start(RH_REC, PICON.drum);
  window.tapHook = (x, y) => rhTap(t);
  PG.loop(game, code, () => {});
  rhRound(t);
}
function rhRound(t) {
  RH.level++; RH.phase = 'listen'; RH.taps = [];
  const n = Math.min(1 + RH.level, 8), gaps = [];
  for (let i = 1; i < n; i++) gaps.push(RH.level < 3 ? 0.55 : [0.35, 0.7][Math.random() < 0.5 ? 0 : 1]);
  RH.beats = [0]; gaps.forEach(g => RH.beats.push(RH.beats[RH.beats.length - 1] + g));
  PG.say(RH.level === 1 ? 'Listen to my drum and count!' : `Level ${RH.level}! Listen and count!`);
  RH.beats.forEach((b, i) => rhLater(1100 + b * 1000, () => { drumHit(t, i % 2); fx(t, 'partsparkle', '0 0.5 0'); }));
  rhLater(1100 + RH.beats[RH.beats.length - 1] * 1000 + 700, () => { RH.phase = 'copy'; RH.t0 = 0; PG.say('Your turn! Tap the drum the same way!'); SFX.tone(1200, 0, 0.12, 'sine', 0.1); rhWait(t, 4000); });
}
function rhWait(t, ms) { clearTimeout(RH.wait); RH.wait = setTimeout(() => rhCheck(t), ms); }
function rhTap(t) {
  if (RH.phase !== 'copy') return;
  const now = performance.now(); RH.taps.push(now);
  drumHit(t, RH.taps.length % 2); PG.say(RH.taps.length + '!');
  if (RH.taps.length > RH.beats.length) { rhCheck(t); return; }
  rhWait(t, RH.taps.length === RH.beats.length ? 900 : 1500);
}
function rhCheck(t) {
  if (RH.phase !== 'copy') return;
  RH.phase = 'wait'; clearTimeout(RH.wait);
  const n = RH.beats.length, m = RH.taps.length;
  if (m === n) {
    // the same count: was the rhythm close too? (each gap within half of mine)
    let good = true;
    for (let i = 1; i < n; i++) { const mine = (RH.beats[i] - RH.beats[i - 1]) * 1000, yours = RH.taps[i] - RH.taps[i - 1]; if (Math.abs(yours - mine) > mine * 0.5) good = false; }
    RH.score++; Score.show(RH.score, true);
    PG.say(good && n > 2 ? `Perfect rhythm! ${n} beats!` : `Yes! ${n} beats!`); SFX.play('win'); fx(t, good && n > 2 ? 'bigsparkles' : 'notes', '0 0.7 0');
    rhLater(2200, () => rhRound(t));
  } else {
    PSFX.bonk();
    anim(t, 'bonk', 'property: rotation; from: 0 0 -8; to: 0 0 8; dur: 70; dir: alternate; loop: 6'); setTimeout(() => anim(t, 'bonk', 'property: rotation; to: 0 0 0; dur: 80'), 460);
    PG.say(`Bonk! I played ${n} and you played ${m}.`);
    rhLater(2600, () => rhEnd(false));
  }
}
function rhEnd(quiet) {
  if (!RH.on) return;
  RH.on = false; RH.timers.forEach(clearTimeout); RH.timers = []; clearTimeout(RH.wait); RH.phase = '';
  const t = PG.toy(17), { best, isNew } = Score.end(RH.score);
  PG.finish();
  if (!quiet) { PG.say(PG.endLine(RH.score, RH.score === 1 ? 'rhythm' : 'rhythms', best, isNew) + ' Good drumming!'); SFX.play(isNew ? 'win' : 'found'); if (isNew) fx(t, 'confetti', '0 0.8 0'); }
}
// ---------- drum details: now and then the sticks play by themselves ----------
const DRUM17 = { next: 0 };
PAGE_IDLE[17] = (t, now) => {
  if (!PG.idleOK(17, 10000) || now < DRUM17.next) return;
  DRUM17.next = now + 13000 + Math.random() * 6000;
  t.dataset.busy = '1';
  drumHit(t, 0, 0.7); setTimeout(() => drumHit(t, 1, 0.7), 260);
  setTimeout(() => { SFX.noise(0, 0.5, 0.35, 6000); anim(t, 'hop', 'property: position; from: 0 0 0; to: 0 0.12 0; dur: 150; dir: alternate; loop: 2'); PG.say('Ba-dum-tss! Ha ha!'); }, 520);
  setTimeout(() => { delete t.dataset.busy; }, 1400);
};

// =====================================================================================
// TRAIN (12): Stop at the station (tap to brake; stop the front of the train on the yellow line)
// =====================================================================================
const TR = { on: false, n: 0, stars: 0, x: 0, v: 0, a: 0, phase: '', station: null, timers: [], puffT: 0 };
const TR_REC = 'mindscape-train-record', TR_START = 0.55, TR_STOP = -0.45, TR_TRAINS = 5;
PICON.train = '<svg viewBox="0 0 24 24"><rect x="3" y="9" width="11" height="7" rx="2" fill="#D7263D"/><rect x="13" y="5" width="7" height="11" rx="1" fill="#1E8A4C"/><rect x="14.5" y="7" width="4" height="3.5" fill="#9FD3F2"/><rect x="5" y="5.5" width="2.5" height="4" fill="#222"/><circle cx="6.5" cy="17.5" r="2.3" fill="#F5B700" stroke="#222" stroke-width="1"/><circle cx="12" cy="17.5" r="2.3" fill="#F5B700" stroke="#222" stroke-width="1"/><circle cx="17.5" cy="17.5" r="2.3" fill="#F5B700" stroke="#222" stroke-width="1"/></svg>';
const trLater = (ms, fn) => TR.timers.push(setTimeout(fn, ms));
function trStation(t) {
  // a platform beside the track (on the side that faces the iPad), a sign, a passenger, and the yellow stop line
  const side = PG.frame(t).F.z >= 0 ? 1 : -1, front = TR_STOP - 0.5;
  const g = PG.group(
    PG.part('box', '#B8BEC6', 0.62, 0.07, 0.2, front - 0.2, 0.035, side * 0.36), PG.part('box', '#F5B700', 0.62, 0.012, 0.025, front - 0.2, 0.072, side * 0.27),
    PG.part('box', '#FFD23F', 0.035, 0.012, 0.52, front, 0.008, 0, 0.6),
    PG.part('cyl', '#8A8F99', 0.012, 0.42, 0.012, front - 0.45, 0.28, side * 0.4),
    PG.part('cyl', '#E8203A', 0.075, 0.015, 0.075, front - 0.45, 0.5, side * 0.4, 0.4, [90, 0, 0]), PG.part('box', '#FFFFFF', 0.09, 0.025, 0.018, front - 0.45, 0.5, side * 0.4, 0.5));
  const man = PG.group(PG.part('cyl', '#009FD6', 0.04, 0.14, 0.04, 0, 0.07, 0), PG.part('sph', '#F2C9A0', 0.04, 0.04, 0.04, 0, 0.18, 0), PG.part('cyl', '#E8203A', 0.042, 0.03, 0.042, 0, 0.225, 0),
    PG.part('box', '#6B4A2B', 0.06, 0.05, 0.03, 0.06, 0.04, 0));
  man.position.set(front - 0.15, 0.07, side * 0.4); man.name = 'man'; g.add(man);
  t.object3D.add(g); return g;
}
function trPuff(t, b) {      // a little puff of smoke from the chimney
  const p = PG.part('sph', '#EEEEEE', 0.04, 0.04, 0.04, -0.28 + b.object3D.position.x, 0.78, 0, 0.5); t.object3D.add(p);
  const t0 = performance.now(), go = (n) => { const k = (n - t0) / 900; p.position.y = 0.78 + k * 0.35; p.position.x += 0.002; p.scale.setScalar(0.04 + k * 0.08); if (k < 1) requestAnimationFrame(go); else PG.free(p); };
  requestAnimationFrame(go);
}
function trStart(btn) {
  const code = 12, t = PG.toy(code), b = t.querySelector('.body');
  b.removeAttribute('animation__drive');
  Object.assign(TR, { on: true, n: 0, stars: 0, timers: [], phase: '' });
  TR.station = trStation(t);
  const z = PG.frame(t).F.z >= 0 ? 0.4 : -0.4;
  PG.fitScale(t, [[-1.5, 0.55, z], [-1.5, 0, z], [TR_START + 0.5, 0.8, 0], [TR_START + 0.5, 0, 0]]);
  const game = { stop: (quiet) => trEnd(quiet) };
  PG.begin(code, btn, game);
  Score.start(TR_REC, PICON.train);
  PG.say('Tap to stop the train at the yellow line!'); SFX.play('choo');
  window.tapHook = () => trTap();
  PG.loop(game, code, (dt, seen, now) => {
    if (TR.phase === 'drive' || TR.phase === 'brake' || TR.phase === 'leave') {
      if (TR.phase === 'brake') { TR.v = Math.max(0, TR.v - TR.a * dt); if (TR.v === 0) trStopped(t); }
      TR.x -= TR.v * dt;
      b.object3D.position.x = TR.x;
      t.querySelectorAll('.wheel').forEach(w => { w.object3D.rotation.z += TR.v * dt / 0.1; });
      if (TR.v > 0.05 && now > TR.puffT) { TR.puffT = now + 350; trPuff(t, b); }
      if (TR.phase === 'drive' && TR.x < TR_STOP - 0.38) { TR.phase = 'wait'; TR.v = 0; PG.say('Oh no! The train went past the station!'); PSFX.wrong(); trLater(1500, () => trNext(t)); }
      if (TR.phase === 'leave' && TR.x < -1.1) { TR.phase = 'wait'; trNext(t); }
    }
  });
  trNext(t);
}
function trNext(t) {
  if (!TR.on) return;
  if (TR.n >= TR_TRAINS) { trEnd(false); return; }
  TR.n++; TR.x = TR_START; TR.v = 0.38 + TR.n * 0.07;
  t.querySelector('.body').object3D.position.x = TR.x;
  PG.say(`Train ${TR.n} of ${TR_TRAINS}! Get ready...`); SFX.tone(600, 0, 0.25, 'triangle', 0.15); SFX.tone(750, 0, 0.25, 'triangle', 0.12);
  trLater(900, () => { TR.phase = 'drive'; PG.say('Tap to STOP at the yellow line!'); });
}
function trTap() {
  if (TR.phase !== 'drive') return;
  TR.phase = 'brake'; TR.a = TR.v * TR.v / (2 * 0.14);
  SFX.noise(0, 0.6, 0.35, 5000); SFX.tone(1800, 0, 0.5, 'sine', 0.05, 1500);
}
function trStopped(t) {
  TR.phase = 'wait';
  const err = Math.abs(TR.x - TR_STOP), early = TR.x > TR_STOP;
  const st = err < 0.05 ? 3 : err < 0.12 ? 2 : err < 0.25 ? 1 : 0;
  TR.stars += st; Score.show(TR.stars, true);
  const man = TR.station.getObjectByName('man');
  if (st === 3) { PG.say('PERFECT stop! 3 stars!'); SFX.play('win'); fx(t, 'bigsparkles', `${TR_STOP - 0.5} 0.5 0`); }
  else if (st === 2) { PG.say('Good stop! 2 stars!'); SFX.play('found'); }
  else if (st === 1) { PG.say(early ? 'A little too early! 1 star.' : 'A little too far! 1 star.'); SFX.play('part', 2); }
  else { PG.say(early ? 'Too early! Try to stop at the line.' : 'Too far! Brake a bit sooner.'); PSFX.wrong(); }
  if (st > 0) {     // the passenger hops on
    const t0 = performance.now(), p0 = man.position.clone(), go = (n) => { const k = Math.min(1, (n - t0) / 700); man.position.y = p0.y + Math.sin(k * Math.PI) * 0.2; man.position.z = p0.z * (1 - k * 0.6); man.scale.setScalar(1 - k * 0.9); if (k < 1) requestAnimationFrame(go); };
    trLater(500, () => requestAnimationFrame(go));
  }
  trLater(1800, () => {
    SFX.play('choo'); TR.phase = 'leave'; TR.v = 0.9;
    man.position.set(TR_STOP - 0.65, 0.07, man.position.z / (st > 0 ? 0.4 : 1)); man.scale.setScalar(1);
  });
}
function trEnd(quiet) {
  if (!TR.on) return;
  TR.on = false; TR.timers.forEach(clearTimeout); TR.timers = []; TR.phase = '';
  const t = PG.toy(12);
  t.querySelector('.body').object3D.position.x = 0; PG.free(TR.station); TR.station = null; PG.scaleTo(t, 1);
  const { best, isNew } = Score.end(TR.stars);
  PG.finish();
  if (!quiet) { PG.say('All trains are home! ' + PG.endLine(TR.stars, TR.stars === 1 ? 'star' : 'stars', best, isNew)); SFX.play(isNew ? 'win' : 'found'); if (isNew) fx(t, 'confetti', '0 0.8 0'); }
}
// ---------- train details: a driver who waves, and a toot now and then ----------
const TRAIN12 = { driver: null, next: 0, taps: 0 };
function trDriver(t) {
  const body = t.querySelector('.body').object3D, g = PG.group();
  [1, -1].forEach(s => {
    const d = PG.group(PG.part('sph', '#F2C9A0', 0.05, 0.05, 0.05, 0, 0, 0), PG.part('cyl', '#1E4FA0', 0.052, 0.035, 0.052, 0, 0.04, 0), PG.part('box', '#1E4FA0', 0.06, 0.01, 0.04, -0.03, 0.025, 0),
      PG.part('sph', '#222222', 0.008, 0.008, 0.008, -0.045, 0.01, s * 0.022), PG.part('sph', '#222222', 0.008, 0.008, 0.008, -0.045, 0.01, -s * 0.022));
    d.position.set(0.28, 0.54, s * 0.215);
    const hand = PG.part('sph', '#F2C9A0', 0.022, 0.022, 0.022, 0.2, 0.6, s * 0.24); hand.name = 'hand'; hand.visible = false;
    g.add(d); g.add(hand);
  });
  body.add(g); return g;
}
PAGE_TAP[12] = (t) => {
  if (t.dataset.busy) return null;
  if (!TRAIN12.driver) TRAIN12.driver = trDriver(t);
  if (TRAIN12.taps++ % 2 === 0) return undefined;
  t.dataset.busy = '1';
  const hands = TRAIN12.driver.children.filter(c => c.name === 'hand'); hands.forEach(h => { h.visible = true; });
  const t0 = performance.now(), go = (n) => { const k = (n - t0) / 1400; hands.forEach(h => { h.position.y = 0.6 + Math.abs(Math.sin(k * 14)) * 0.05; }); if (k < 1) requestAnimationFrame(go); else { hands.forEach(h => { h.visible = false; }); delete t.dataset.busy; } };
  requestAnimationFrame(go); SFX.play('hello');
  return 'Hello! I am the train driver!';
};
PAGE_IDLE[12] = (t, now) => {
  if (!TRAIN12.driver && t.querySelector('.body').object3D) TRAIN12.driver = trDriver(t);
  if (!PG.idleOK(12, 10000) || now < TRAIN12.next) return;
  TRAIN12.next = now + 13000 + Math.random() * 6000;
  t.dataset.busy = '1';
  const b = t.querySelector('.body');
  SFX.tone(587, 0, 0.35, 'triangle', 0.18); SFX.tone(740, 0, 0.35, 'triangle', 0.14); SFX.tone(587, 0.45, 0.6, 'triangle', 0.18); SFX.tone(740, 0.45, 0.6, 'triangle', 0.14);
  [0, 300, 600].forEach(d => setTimeout(() => trPuff(t, b), d));
  anim(b, 'chug', 'property: rotation; from: 0 0 -2; to: 0 0 2; dur: 120; dir: alternate; loop: 6');
  PG.say('Toot toot! All aboard!');
  setTimeout(() => { anim(b, 'chug', 'property: rotation; to: 0 0 0; dur: 100'); delete t.dataset.busy; }, 1300);
};

// =====================================================================================
// ROCKET (36): Fuel and blast off (tap fast for 8 s; more fuel = higher)
// =====================================================================================
const RK = { on: false, fuel: 0, t0: 0, phase: '', timers: [], dest: null };
const RK_REC = 'mindscape-rocket-record', RK_TIME = 8000, RK_FULL = 40;
const RK_GO = [[0, 'the clouds', 'clouds'], [8, 'space', 'space'], [16, 'the Moon', 'moon'], [26, 'Mars', 'mars'], [34, 'the stars', 'stars']];
PICON.fuel = '<svg viewBox="0 0 24 24"><path d="M7 4h7l3 3v13H7z" fill="#E8203A" stroke="#7A1010" stroke-width="1.4" stroke-linejoin="round"/><rect x="9" y="9" width="6" height="7" rx="1" fill="#FFD23F"/><path d="M14 4l3 3" stroke="#7A1010" stroke-width="1.4"/></svg>';
const rkLater = (ms, fn) => RK.timers.push(setTimeout(fn, ms));
function rkDest(kind) {
  if (kind === 'clouds') return PG.group(PG.part('sph', '#FFFFFF', 0.13, 0.09, 0.1, -0.1, 0, 0, 0.6), PG.part('sph', '#FFFFFF', 0.16, 0.12, 0.12, 0.06, 0.05, 0, 0.6), PG.part('sph', '#FFFFFF', 0.12, 0.08, 0.1, 0.2, -0.01, 0, 0.6));
  if (kind === 'moon') return PG.group(PG.part('sph', '#E8E2C8', 0.2, 0.2, 0.2, 0, 0, 0, 0.5), PG.part('sph', '#BDB59A', 0.045, 0.045, 0.02, -0.07, 0.06, 0.19), PG.part('sph', '#BDB59A', 0.03, 0.03, 0.015, 0.08, -0.05, 0.19), PG.part('sph', '#BDB59A', 0.035, 0.035, 0.02, 0.02, -0.11, 0.17));
  if (kind === 'mars') return PG.group(PG.part('sph', '#D9542B', 0.18, 0.18, 0.18, 0, 0, 0, 0.45), PG.part('sph', '#A63A1A', 0.05, 0.03, 0.02, -0.05, 0.05, 0.17), PG.part('sph', '#FFFFFF', 0.06, 0.02, 0.06, 0, 0.17, 0, 0.5));
  const g = PG.group(); for (let i = 0; i < 7; i++) { const s = PG.star(i % 2 ? '#FFFFFF' : '#FFD23F', 0.05 + Math.random() * 0.04, 0.9); s.position.set((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.4, 0); g.add(s); }
  if (kind === 'space') g.add(PG.part('sph', '#28C4FF', 0.08, 0.08, 0.08, 0.25, 0.15, 0, 0.5));
  return g;
}
function rkStart(btn) {
  const code = 36, t = PG.toy(code), b = t.querySelector('.body');
  b.removeAttribute('animation__fly');
  Object.assign(RK, { on: true, fuel: 0, t0: 0, phase: 'fuel', timers: [], dest: null });
  const game = { stop: (quiet) => rkEnd(quiet) };
  PG.begin(code, btn, game);
  Score.start(RK_REC, PICON.fuel); PG.meter(0, PICON.fuel);
  PG.say('Fill up the fuel! Tap the rocket as fast as you can!'); SFX.tone(200, 0, 0.4, 'sawtooth', 0.06, 300);
  window.tapHook = () => rkTap(t);
  const fl = t.querySelector('.flame');
  PG.loop(game, code, (dt, seen, now) => {
    if (RK.phase === 'fuel') {
      const k = RK.fuel / RK_FULL;
      b.object3D.rotation.z = (Math.random() - 0.5) * 0.06 * k; b.object3D.position.x = (Math.random() - 0.5) * 0.02 * k;
      fl.object3D.scale.set(1 + k * 0.6, 1 + k * 1.5 + Math.random() * 0.3, 1 + k * 0.6);
      if (RK.t0 && now - RK.t0 > RK_TIME) rkCount(t);
    }
  });
}
function rkTap(t) {
  if (RK.phase !== 'fuel') return;
  if (!RK.t0) RK.t0 = performance.now();
  RK.fuel++; Score.show(RK.fuel, true); PG.meter(RK.fuel / RK_FULL);
  SFX.tone(300 + Math.min(RK.fuel, 40) * 15, 0, 0.08, 'square', 0.06);
  if (RK.fuel % 8 === 0) PG.say(['More fuel!', 'Keep tapping!', 'Faster, faster!', 'Almost full!', 'Wow, so much fuel!'][Math.min(4, RK.fuel / 8 - 1)]);
}
function rkCount(t) {
  RK.phase = 'count';
  const b = t.querySelector('.body'); b.object3D.rotation.z = 0; b.object3D.position.x = 0;
  ['3...', '2...', '1...'].forEach((s, i) => rkLater(i * 900, () => { PG.say(s); PSFX.beep(false); }));
  rkLater(2700, () => rkFly(t));
}
function rkFly(t) {
  RK.phase = 'fly';
  const b = t.querySelector('.body'), fl = t.querySelector('.flame');
  const dest = RK_GO.filter(d => RK.fuel >= d[0]).pop();
  PG.say('BLAST OFF!'); SFX.play('whoosh'); PSFX.beep(true);
  // as high as the fuel takes it, but the rocket stays on the screen
  let H = 0.5 + RK.fuel * 0.06; const top = new AFRAME.THREE.Vector3();
  while (H > 0.5 && !PG.onScreen(t, top.set(0, 1.25 + H, 0), 0.02, 0.1, 1)) H -= 0.05;
  const t0 = performance.now(), up = 1800;
  const go = (n) => {
    if (!RK.on) return;
    const k = Math.min(1, (n - t0) / up), e = k * k * (3 - 2 * k);
    b.object3D.position.y = H * e; b.object3D.rotation.z = Math.sin(n / 40) * 0.02;
    fl.object3D.scale.set(1.8, 3.5 + Math.random(), 1.8);
    if (k < 1) requestAnimationFrame(go);
    else {
      // there: show where it went
      const { R, face } = PG.frame(t), g = rkDest(dest[2]); g.rotation.y = face;
      g.position.copy(R).multiplyScalar(0.5).setY(0.75 + H); g.scale.setScalar(0.01); t.object3D.add(g); RK.dest = g;
      const t1 = performance.now(), grow = (m) => { const q = Math.min(1, (m - t1) / 500); g.scale.setScalar(0.01 + q); if (q < 1) requestAnimationFrame(grow); };
      requestAnimationFrame(grow);
      PG.say(`You reached ${dest[1]}! ${RK.fuel} taps of fuel!`); SFX.play('win'); fx(t, 'bigsparkles', `0 ${(1.3 + H).toFixed(2)} 0`);
      rkLater(2600, () => rkLand(t, H));
    }
  };
  requestAnimationFrame(go);
}
function rkLand(t, H) {
  const b = t.querySelector('.body'), fl = t.querySelector('.flame'), t0 = performance.now();
  PG.free(RK.dest); RK.dest = null; PG.say('Coming back down... gently!');
  const go = (n) => {
    if (!RK.on) return;
    const k = Math.min(1, (n - t0) / 2500); b.object3D.position.y = H * (1 - k * (2 - k)); fl.object3D.scale.set(1.2, 1.5 + Math.random() * 0.5, 1.2);
    if (k < 1) requestAnimationFrame(go); else { fl.object3D.scale.set(1, 1, 1); SFX.play('thud'); rkEnd(false); }
  };
  requestAnimationFrame(go);
}
function rkEnd(quiet) {
  if (!RK.on) return;
  RK.on = false; RK.timers.forEach(clearTimeout); RK.timers = []; RK.phase = '';
  const t = PG.toy(36), b = t.querySelector('.body');
  b.object3D.position.set(0, 0, 0); b.object3D.rotation.set(0, 0, 0); t.querySelector('.flame').object3D.scale.set(1, 1, 1); PG.free(RK.dest); RK.dest = null;
  const { best, isNew } = Score.end(RK.fuel);
  PG.finish();
  if (!quiet) { PG.say('Landed! ' + PG.endLine(RK.fuel, 'taps of fuel', best, isNew)); if (isNew) { SFX.play('win'); fx(t, 'confetti', '0 1 0'); } }
}
// ---------- rocket details: an astronaut looks out of the window; the rocket rumbles now and then ----------
const ROCKET36 = { eyes: null, next: 0, nextBlink: 0 };
function rkEyes(t) {
  const body = t.querySelector('.body').object3D, g = PG.group();
  [-0.026, 0.026].forEach(x => { const e = PG.group(PG.part('sph', '#FFFFFF', 0.02, 0.022, 0.01, 0, 0, 0, 0.6)); const p = PG.part('sph', '#1B1B1B', 0.01, 0.011, 0.006, 0, 0, 0.008, 0.1); p.name = 'pupil'; e.add(p); e.position.x = x; g.add(e); });
  g.position.set(0, 0.6, 0.18); body.add(g); return g;
}
PAGE_IDLE[36] = (t, now) => {
  if (!ROCKET36.eyes && t.querySelector('.body').object3D) ROCKET36.eyes = rkEyes(t);
  const e = ROCKET36.eyes;
  if (e && now > ROCKET36.nextBlink) {
    ROCKET36.nextBlink = now + 2000 + Math.random() * 2500;
    e.children.forEach(c => { c.scale.y = 0.15; }); setTimeout(() => e.children.forEach(c => { c.scale.y = 1; }), 130);
    const dx = (Math.random() - 0.5) * 0.012; e.children.forEach(c => { c.getObjectByName('pupil').position.x = dx; });
  }
  if (!PG.idleOK(36, 10000) || now < ROCKET36.next) return;
  ROCKET36.next = now + 13000 + Math.random() * 6000;
  t.dataset.busy = '1';
  const b = t.querySelector('.body'), fl = t.querySelector('.flame');
  SFX.noise(0, 1.2, 0.3, 300); SFX.tone(60, 0, 1.2, 'sawtooth', 0.08, 90);
  anim(b, 'rumble', 'property: rotation; from: 0 0 -2; to: 0 0 2; dur: 50; dir: alternate; loop: 20');
  anim(fl, 'fire', 'property: scale; from: 1 1 1; to: 1.4 2.4 1.4; dur: 120; dir: alternate; loop: 8');
  PG.say('Rumble, rumble! Can I fly now?');
  setTimeout(() => { anim(b, 'rumble', 'property: rotation; to: 0 0 0; dur: 80'); delete t.dataset.busy; }, 1200);
};

// =====================================================================================
// STAR (21): Connect the stars (tap 1, 2, 3... to draw a shape; 3 shapes, as fast as you can)
// =====================================================================================
const CS = { on: false, shape: 0, next: 0, dots: [], lines: [], t0: 0, clock: null, timers: [], basis: null };
const CS_REC = 'mindscape-connect-record';
const CS_SHAPES = [
  { name: 'a diamond', pts: [[0, 1], [0.75, 0], [0, -1], [-0.75, 0]] },
  { name: 'a house', pts: [[-0.75, -0.9], [0.75, -0.9], [0.75, 0.2], [0, 1], [-0.75, 0.2]] },
  { name: 'a Christmas tree', pts: [[0, 1], [0.8, -0.55], [0.2, -0.55], [0.2, -1], [-0.2, -1], [-0.2, -0.55], [-0.8, -0.55]] },
];
const CS_TEX = {};
function csTex(n, done) {
  const k = n + (done ? 'd' : ''); if (CS_TEX[k]) return CS_TEX[k];
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 26 : 60; x.lineTo(64 + Math.cos(a) * r, 68 + Math.sin(a) * r); } x.closePath();
  x.fillStyle = done ? '#FFD23F' : '#FFFFFF'; x.fill(); x.lineWidth = 7; x.strokeStyle = done ? '#B87A00' : '#003471'; x.stroke();
  x.fillStyle = '#003471'; x.font = 'bold 50px Arial Black, Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 64, 74);
  const tx = new AFRAME.THREE.CanvasTexture(c); return (CS_TEX[k] = tx);
}
function csBasis(t) {      // a flat sheet in front of the star, upright on the screen
  const T3 = AFRAME.THREE, cam = document.querySelector('a-scene').camera, q = new T3.Quaternion(), cq = new T3.Quaternion();
  t.object3D.getWorldQuaternion(q); q.invert(); cam.getWorldQuaternion(cq);
  const ax = (x, y, z) => new T3.Vector3(x, y, z).applyQuaternion(cq).applyQuaternion(q).normalize();
  const R = ax(1, 0, 0), U = ax(0, 1, 0), D = ax(0, 0, 1);
  // in the middle of the screen, at the star's distance (so the shape has the most room)
  const w = new T3.Vector3(0, 0.55, 0); t.object3D.localToWorld(w); w.project(cam); w.x = 0; w.y = 0.02; w.unproject(cam); t.object3D.worldToLocal(w);
  return { C: w.addScaledVector(D, 0.45), U, R };
}
function csShape(t) {
  CS.dots.forEach(PG.free); CS.lines.forEach(PG.free); CS.dots = []; CS.lines = []; CS.next = 1;
  const sh = CS_SHAPES[CS.shape], B = CS.basis = csBasis(t), q = new AFRAME.THREE.Vector3();
  let S = 0.75;     // as big as the screen allows
  for (; S > 0.22; S -= 0.04) if (sh.pts.every(([x, y]) => PG.onScreen(t, q.copy(B.C).addScaledVector(B.R, x * (S + 0.06)).addScaledVector(B.U, y * (S + 0.06))))) break;
  sh.pts.forEach(([x, y], i) => {
    const sp = new AFRAME.THREE.Sprite(new AFRAME.THREE.SpriteMaterial({ map: csTex(i + 1), depthTest: false, transparent: true }));
    sp.position.copy(B.C).addScaledVector(B.R, x * S).addScaledVector(B.U, y * S); sp.scale.setScalar(0.17 * Math.max(0.6, S / 0.6)); sp.userData.base = 0.17 * Math.max(0.6, S / 0.6); sp.renderOrder = 20;
    sp.userData.n = i + 1; t.object3D.add(sp); CS.dots.push(sp);
  });
  PG.say(CS.shape === 0 ? 'Tap the stars in order: 1, 2, 3...' : `Shape ${CS.shape + 1}! Start with number 1!`);
}
function csLine(t, a, b) {
  const T3 = AFRAME.THREE, d = b.position.clone().sub(a.position), m = PG.part('cyl', '#FFD23F', 0.014, d.length(), 0.014, 0, 0, 0, 0.9);
  m.position.copy(a.position).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new T3.Vector3(0, 1, 0), d.clone().normalize());
  m.material = m.material.clone(); m.material.depthTest = false; m.renderOrder = 19;
  t.object3D.add(m); CS.lines.push(m);
}
function csStart(btn) {
  const code = 21, t = PG.toy(code);
  STAR21.wake(t, true);
  Object.assign(CS, { on: true, shape: 0, timers: [], t0: performance.now() });
  const game = { stop: (quiet) => csEnd(quiet) };
  PG.begin(code, btn, game);
  Score.start(CS_REC, ICON.clock, true, ' s');
  CS.clock = setInterval(() => { document.getElementById('sbN').textContent = Math.floor((performance.now() - CS.t0) / 1000) + ' s'; }, 250);
  window.tapHook = (x, y) => csTap(t, x, y);
  PG.loop(game, code, (dt, seen, now) => { CS.dots.forEach(d => { if (d.userData.n === CS.next) d.scale.setScalar(d.userData.base * (1 + Math.abs(Math.sin(now / 250)) * 0.3)); }); });
  csShape(t);
}
function csTap(t, x, y) {
  if (!CS.dots.length || CS.next > CS.dots.length) return;
  const d = PG.pick(CS.dots, x, y, Math.max(55, PG.unitPx(t) * 0.12)); if (!d) return;
  if (d.userData.n !== CS.next) {
    PSFX.bonk(); PG.say(`Oops! Find number ${CS.next}!`);
    const s0 = d.position.clone(), t0 = performance.now(), go = (n) => { const k = (n - t0) / 400; d.position.copy(s0).addScaledVector(CS.basis.R, Math.sin(k * 25) * 0.02 * (1 - Math.min(1, k))); if (k < 1) requestAnimationFrame(go); else d.position.copy(s0); };
    requestAnimationFrame(go); return;
  }
  d.material.map = csTex(d.userData.n, true); d.scale.setScalar(d.userData.base);
  SFX.play('part', Math.min(5, CS.next - 1));
  if (CS.next > 1) csLine(t, CS.dots[CS.next - 2], d);
  CS.next++;
  if (CS.next > CS.dots.length) {
    csLine(t, d, CS.dots[0]);
    const sh = CS_SHAPES[CS.shape];
    PG.say(`It is ${sh.name}! Well done!`); SFX.play('win'); fx(t, 'bigsparkles', '0 0.6 0');
    anim(t.querySelector('.body'), 'spin', 'property: rotation; from: 0 0 0; to: 0 360 0; dur: 1200; easing: easeInOutCubic');
    CS.shape++;
    CS.timers.push(setTimeout(() => { if (!CS.on) return; if (CS.shape >= CS_SHAPES.length) csEnd(false); else csShape(t); }, 2200));
  } else PG.say(`${CS.next - 1}! Now ${CS.next}!`);
}
function csEnd(quiet) {
  if (!CS.on) return;
  CS.on = false; clearInterval(CS.clock); CS.timers.forEach(clearTimeout); CS.timers = [];
  CS.dots.forEach(PG.free); CS.lines.forEach(PG.free); CS.dots = []; CS.lines = [];
  const t = PG.toy(21), done = CS.shape >= CS_SHAPES.length, secs = Math.max(1, Math.round((performance.now() - CS.t0) / 1000));
  const { best, isNew } = Score.end(done ? secs : 0);
  PG.finish();
  if (!quiet && done) { PG.say('All 3 shapes! ' + (isNew ? `${secs} seconds: a new record!` : `${secs} seconds!` + (best ? ` Record: ${best} s` : ''))); SFX.play(isNew ? 'win' : 'found'); fx(t, 'confetti', '0 0.9 0'); }
}
// ---------- star details: twinkles now and then, gets sleepy when nobody plays ----------
const STAR21 = { lids: null, next: 0, nextBlink: 0, asleep: false, zzz: null,
  wake(t, quiet) {
    if (!this.asleep) return false;
    this.asleep = false; clearInterval(this.zzz); this.lids && this.lids.open();
    t.querySelector('.body').removeAttribute('animation__sleep'); anim(t.querySelector('.body'), 'sleep', 'property: rotation; to: 0 0 0; dur: 200');
    if (!quiet) { fx(t, 'bigsparkles', '0 0.6 0'); SFX.play('twinkle'); }
    return true;
  },
};
PAGE_TAP[21] = (t) => STAR21.wake(t) ? 'Twinkle, twinkle! I am awake!' : undefined;
PAGE_IDLE[21] = (t, now) => {
  const body = t.querySelector('.body');
  if (!STAR21.lids && body && body.object3D) STAR21.lids = PG.lid(body.object3D, [[-0.09, 0.06, 0.088], [0.09, 0.06, 0.088]], 0.042, 'star', 21);
  if (!STAR21.lids) return;
  if (!STAR21.asleep && now > STAR21.nextBlink) { STAR21.nextBlink = now + 2500 + Math.random() * 3000; STAR21.lids.blink(); }
  if (STAR21.asleep || !PG.idleOK(21, 8000)) return;
  if (PG.idleOK(21, 25000)) {
    STAR21.asleep = true; STAR21.lids.blink(0); PG.say('Yawn... stars sleep in the day... Zzz...'); SFX.tone(500, 0, 0.8, 'sine', 0.1, 250);
    anim(body, 'sleep', 'property: rotation; from: 0 0 -8; to: 0 0 8; dur: 1800; dir: alternate; loop: true; easing: easeInOutSine');
    STAR21.zzz = setInterval(() => { if (STAR21.asleep && PG.mk(21).object3D.visible) PG.say(Math.random() < 0.5 ? 'Zzz...' : 'Zzz... zzz...'); }, 3000);
    return;
  }
  if (now > STAR21.next) { STAR21.next = now + 8000 + Math.random() * 4000; fx(t, 'partsparkle', '0 0.6 0'); SFX.tone(2093, 0, 0.3, 'sine', 0.06); SFX.tone(2637, 0.15, 0.3, 'sine', 0.05); }
};

// =====================================================================================
// set up: the buttons, the details loop, and the teacher's records reset
// =====================================================================================
const PAGE_GAMES = { hotcold: hcStart, memory: memoStart, balloons: balStart, tickle: tkStart, keepup: kuStart, rhythm: rhStart, station: trStart, launch: rkStart, connect: csStart };
function startPages(scene, say) {
  PG.say = say;
  document.querySelectorAll('#controls .pg').forEach(btn => btn.addEventListener('click', () => {
    if (PG.cur && PG.cur.btn === btn) { PG.cur.game.stop(true); say('OK, the game is over!'); SFX.play('oops'); return; }
    if (PG.cur) PG.cur.game.stop(true);
    const code = +btn.dataset.for.slice(1);
    if (!PG.ready(code)) return;
    PAGE_GAMES[btn.dataset.do](btn);
  }));
  // the funny details, about once a second for the pages in view
  const tick = () => {
    const now = performance.now();
    Object.keys(PAGE_IDLE).forEach(code => {
      const mk = PG.mk(code), st = CM.pages[code];
      if (!mk || !mk.object3D.visible || !st || !st.locked) return;
      try { PAGE_IDLE[code](PG.toy(code), now); } catch (e) { console.error('page details', code, e); }
    });
  };
  setInterval(tick, 400);
  // teacher: hold Bluro's head for 3 seconds to clear every record on this iPad
  const head = document.querySelector('.hud img.head');
  let holdT = null;
  if (head) {
    head.addEventListener('contextmenu', e => e.preventDefault());
    head.addEventListener('pointerdown', (e) => {
      e.preventDefault(); clearTimeout(holdT); head.classList.add('hold');
      holdT = setTimeout(() => {
        head.classList.remove('hold');
        const keys = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^mindscape-.*record$/.test(k)) keys.push(k); }
        keys.forEach(k => localStorage.removeItem(k));
        if (document.body.classList.contains('scoring')) document.getElementById('sbBest').textContent = 'Record -';
        say('All the records are cleared!'); SFX.play('sparkle');
      }, 3000);
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => head.addEventListener(ev, () => { clearTimeout(holdT); head.classList.remove('hold'); }));
  }
  return { stop: window.stopPageGame };
}
