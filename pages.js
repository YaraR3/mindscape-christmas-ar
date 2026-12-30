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
// set up: the buttons, the details loop, and the teacher's records reset
// =====================================================================================
const PAGE_GAMES = { hotcold: hcStart, memory: memoStart, balloons: balStart };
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
