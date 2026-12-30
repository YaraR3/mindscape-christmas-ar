// Test cards, extra fun. Round 1 = the snowman card (code 63):
//   - hold the microphone button, talk, let go: the snowman says it again in a squeaky voice, his mouth moving
//   - snowball mode: every tap throws a snowball; hits knock his hat off, spin his carrot or make him wobble;
//     after 3 hits he throws one back and it splats on the screen
// Round 2 = the tree card (code 47):
//   - draw an ornament: a round drawing pad; the drawing hangs on the tree as a real ornament
//   - the music button opens 5 big colour buttons: Jingle Bells, the light (and button) to play next blinks
//   - star catcher (fun2.js); the tree has a face that blinks, looks and giggles (fun2.js)
// Round 3 = the gift card (code 59) and all three cards together:
//   - draw your wish: the next time the gift opens, the drawing rises out of the box, then flies off to Santa
//   - catch me: the gift hops away when you tap it, until you catch it
//   - party: snowman, tree and gift cards side by side -> music, the snowman dances, the lights flash, the gift bounces
// The microphone is opened only while it is needed, and the voice is kept in memory just long enough to play it back.

const SNOWMAN = 63;
const T3 = AFRAME.THREE;

// ---------- the microphone ----------
const Talk = {
  want: false, rec: false, stream: null, chunks: [], nodes: [],
  async begin() {
    this.want = true; SFX.unlock();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'nomic';
    let s;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } }); }
    catch (e) { return 'denied'; }
    if (!this.want) { s.getTracks().forEach(t => t.stop()); return 'late'; }   // the finger was lifted (e.g. to allow the mic)
    const c = SFX.ctx; if (c.state === 'suspended') c.resume();
    const src = c.createMediaStreamSource(s), proc = c.createScriptProcessor(4096, 1, 1), mute = c.createGain();
    mute.gain.value = 0; this.chunks = [];
    proc.onaudioprocess = e => { if (this.rec) this.chunks.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
    src.connect(proc); proc.connect(mute); mute.connect(c.destination);
    this.stream = s; this.nodes = [src, proc, mute]; this.rec = true;
    return 'ok';
  },
  // stop listening and give back the voice, without the silence before and after (null if nothing was heard)
  end() {
    this.want = false; const had = this.rec; this.rec = false;
    this.nodes.forEach(n => { try { n.disconnect(); } catch (e) {} }); this.nodes = [];
    if (this.stream) { this.stream.getTracks().forEach(t => t.stop()); this.stream = null; }
    if (!had) return null;
    const n = this.chunks.reduce((a, x) => a + x.length, 0); if (!n) return null;
    const all = new Float32Array(n); let o = 0; this.chunks.forEach(x => { all.set(x, o); o += x.length; }); this.chunks = [];
    const sr = SFX.ctx.sampleRate, win = Math.round(sr * 0.02), rms = [];
    for (let i = 0; i + win <= n; i += win) { let s = 0; for (let k = i; k < i + win; k++) s += all[k] * all[k]; rms.push(Math.sqrt(s / win)); }
    const peak = Math.max(0, ...rms); if (peak < 0.012) return null;
    const th = Math.max(0.008, peak * 0.12);
    let a = rms.findIndex(v => v > th), b = rms.length - 1 - [...rms].reverse().findIndex(v => v > th);
    a = Math.max(0, a - 3); b = Math.min(rms.length - 1, b + 4);
    if ((b - a) * 0.02 < 0.25) return null;
    const cut = all.subarray(a * win, (b + 1) * win), buf = SFX.ctx.createBuffer(1, cut.length, sr);
    buf.getChannelData(0).set(cut);
    return buf;
  },
};

// play the voice back higher and faster; the mouth opens with the loudness
function sayItBack(t, buf, done) {
  const c = SFX.ctx, src = c.createBufferSource(), an = c.createAnalyser(), comp = c.createDynamicsCompressor(), g = c.createGain();
  src.buffer = buf; src.playbackRate.value = 1.55;
  g.gain.value = 1.8; an.fftSize = 1024;
  src.connect(g); g.connect(comp); comp.connect(an); an.connect(c.destination);
  const mouth = t.querySelector('.mouth').object3D, head = t.querySelector('.ball3').object3D, data = new Float32Array(an.fftSize);
  let playing = true;
  anim(t.querySelector('.arm'), 'wave', 'property: rotation; from: 0 0 -75; to: 0 0 5; dur: 300; dir: alternate; loop: 20; easing: easeInOutSine');
  const tick = () => {
    if (!playing) return;
    an.getFloatTimeDomainData(data);
    let s = 0; for (let i = 0; i < data.length; i++) s += data[i] * data[i];
    const v = Math.min(1, Math.sqrt(s / data.length) * 7);
    mouth.scale.y = 0.05 + v * 0.95; head.rotation.z = Math.sin(performance.now() / 120) * 0.06 * v;
    t.object3D.scale.set(1 - v * 0.03, 1 + v * 0.07, 1 - v * 0.03);     // a little bounce with each word
    requestAnimationFrame(tick);
  };
  src.onended = () => {
    playing = false; mouth.scale.y = 0.05; head.rotation.z = 0; t.object3D.scale.set(1, 1, 1);
    anim(t.querySelector('.arm'), 'wave', 'property: rotation; to: 0 0 -60; dur: 250');
    done && done();
  };
  src.start(); tick();
}

// ---------- snowballs ----------
const Snowball = { on: false, hits: 0, busy: false, last: 0, score: 0, dodged: false };
const REC_KEY = 'mindscape-snowball-record';
// the score in the top right corner, with the record of this iPad; low = smaller is better (a time)
const Score = {
  key: null, low: false, unit: '',
  rec() { return +(localStorage.getItem(this.key) || 0); },
  start(key, icon, low = false, unit = '') { Object.assign(this, { key, low, unit }); document.getElementById('sbIcon').innerHTML = icon; document.body.classList.add('scoring'); this.show(0); },
  show(n, pop) {
    const b = this.rec(), best = this.low ? b : Math.max(b, n);
    document.getElementById('sbN').textContent = n + this.unit;
    document.getElementById('sbBest').textContent = best ? 'Record ' + best + this.unit : 'Record -';
    if (pop) { const e = document.getElementById('sbN'); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
  },
  end(n) {
    document.body.classList.remove('scoring');
    const best = this.rec(), isNew = n > 0 && (!best || (this.low ? n < best : n > best));
    if (isNew) localStorage.setItem(this.key, n);
    return { best, isNew };
  },
};
const ICON = {
  snow: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="#fff" stroke="#2F6FD6" stroke-width="2"/><path d="M7.6 9.6c1.6-1.2 3.4-1.2 5 0" stroke="#7FB8E0" stroke-width="2" fill="none" stroke-linecap="round"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.8 6.3 6.9.6-5.2 4.6 1.6 6.8L12 17.3l-6.1 3.5 1.6-6.8L2.3 9.4l6.9-.6z" fill="#F5B700" stroke="#B87A00" stroke-width="1.2"/></svg>',
  gift: '<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="10" rx="1.5" fill="#009FD6"/><rect x="3" y="7" width="18" height="4" rx="1" fill="#28C4FF"/><path d="M12 7v13" stroke="#fff" stroke-width="2.4"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8.5" fill="#fff" stroke="#003471" stroke-width="2"/><path d="M12 8.5V13l3 2" stroke="#E8203A" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M9.5 2.5h5" stroke="#003471" stroke-width="2.2" stroke-linecap="round"/></svg>',
};
function showScore(pop) { Score.show(Snowball.score, pop); }
// a snowball that hits sticks on him, a little white splash, until the fight ends
function stickSnow(t, local) {
  const stuck = t.querySelectorAll('.stuck'); if (stuck.length >= 24) stuck[0].remove();
  const e = document.createElement('a-entity'); e.className = 'stuck';
  e.setAttribute('position', `${local.x.toFixed(3)} ${local.y.toFixed(3)} ${local.z.toFixed(3)}`);
  const s = 0.045 + Math.random() * 0.025;
  e.innerHTML = `<a-sphere radius="${s.toFixed(3)}" scale="1 0.75 0.6" segments-width="10" segments-height="8" color="#FFFFFF" material="roughness: 0.9; emissive: #DCEBFA; emissiveIntensity: 0.3"></a-sphere>` +
    `<a-sphere radius="${(s * 0.55).toFixed(3)}" position="${(s * 0.8).toFixed(3)} ${(-s * 0.4).toFixed(3)} 0" segments-width="8" segments-height="6" color="#FFFFFF"></a-sphere>`;
  t.appendChild(e);
}
function clearStuck(t) { t.querySelectorAll('.stuck').forEach(e => { anim(e, 'go', 'property: scale; to: 0.01 0.01 0.01; dur: 400; easing: easeInBack'); setTimeout(() => e.remove(), 450); }); }
// every 5 hits something happens
function milestone(t, n, say) {
  if (n === 5) { setTimeout(() => { act(t, 'dance'); }, 300); return '5 hits! You are good at this!'; }
  if (n === 10) { fx(t, 'bigsparkles'); SFX.play('boing'); return '10 hits! I am a snow monster now!'; }
  if (n === 15) { [0, 400, 800].forEach(d => setTimeout(() => fx(t, 'snow'), d)); SFX.play('whoosh'); return '15! A snowstorm!'; }
  if (n % 10 === 0) { fx(t, 'bigsparkles'); fx(t, 'confetti'); SFX.play('win'); return `${n} hits! You are the snowball champion!`; }
  return null;
}
// sometimes he jumps out of the way
function dodge(t) {
  const side = Math.random() < 0.5 ? -1 : 1;
  anim(t, 'dodge', `property: position; from: 0 0 0; to: ${0.45 * side} 0.15 0; dur: 220; easing: easeOutQuad`);
  setTimeout(() => anim(t, 'dodge', `property: position; from: ${0.45 * side} 0.15 0; to: 0 0 0; dur: 380; easing: easeInOutQuad`), 900);
  SFX.play('hop');
}
const ballGeo = new T3.SphereGeometry(0.075, 12, 9), ballMat = new T3.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.9, emissive: '#B8D8F0', emissiveIntensity: 0.25 });

function fly(scene, from, to, dur, arc, onLand) {
  const m = new T3.Mesh(ballGeo, ballMat); m.position.copy(from); scene.object3D.add(m);
  const t0 = performance.now();
  const step = () => {
    const u = Math.min(1, (performance.now() - t0) / dur);
    m.position.lerpVectors(from, to, u); m.position.y += Math.sin(Math.PI * u) * arc;
    if (u < 1) requestAnimationFrame(step); else { scene.object3D.remove(m); onLand && onLand(); }
  };
  step();
}
function hatOff(t) {
  if (t.dataset.hatoff) return false;
  t.dataset.hatoff = '1';
  const h = t.querySelector('.hat');
  anim(h, 'fall', 'property: position; from: 0 1.22 0; to: 0.55 1.75 -0.15; dur: 350; easing: easeOutQuad');
  anim(h, 'tip', 'property: rotation; from: 0 0 0; to: 30 0 -200; dur: 900; easing: linear');
  setTimeout(() => anim(h, 'fall', 'property: position; from: 0.55 1.75 -0.15; to: 0.62 0.2 -0.2; dur: 450; easing: easeInQuad'), 360);
  setTimeout(() => {       // he puts it back on
    anim(h, 'fall', 'property: position; from: 0.62 0.2 -0.2; to: 0 1.22 0; dur: 550; easing: easeOutBack');
    anim(h, 'tip', 'property: rotation; to: 0 0 0; dur: 500');
    setTimeout(() => delete t.dataset.hatoff, 600);
  }, 2600);
  return true;
}
function hitSnowman(t, local, part) {
  SFX.play('thud'); setTimeout(() => SFX.play('ouch'), 120);
  fx(t, 'snow', `${local.x.toFixed(2)} ${local.y.toFixed(2)} ${(local.z + 0.05).toFixed(2)}`);
  if ((part === 'hat' || local.y > 1.2) && hatOff(t)) return 'My hat!';
  if (part === 'nose') { anim(t.querySelector('.nose'), 'spin', 'property: rotation; from: 0 0 0; to: 0 720 0; dur: 800; easing: easeOutQuad'); return 'My carrot!'; }
  anim(t, 'wobble', 'property: rotation; from: 0 0 -14; to: 0 0 14; dur: 110; dir: alternate; loop: 5; easing: easeInOutSine');
  setTimeout(() => anim(t, 'wobble', 'property: rotation; to: 0 0 0; dur: 150'), 600);
  return ['Ouch!', 'Hey!', 'Brrr!'][Math.floor(Math.random() * 3)];
}
// the snowman throws one back: it flies at the screen and splats on the glass
function throwBack(scene, t, say) {
  const arm = t.querySelector('.arm');
  anim(arm, 'wave', 'property: rotation; from: 0 0 -60; to: 0 0 -170; dur: 350; easing: easeOutQuad');
  say('My turn!');
  setTimeout(() => {
    anim(arm, 'wave', 'property: rotation; from: 0 0 -170; to: 0 0 -20; dur: 200; easing: easeInQuad');
    const hand = arm.object3D.localToWorld(new T3.Vector3(0, 0.45, 0));
    SFX.play('throw');
    fly(scene, hand, new T3.Vector3(0.05, -0.05, -0.45), 450, 0.25, () => {
      setTimeout(() => anim(arm, 'wave', 'property: rotation; to: 0 0 -60; dur: 300'), 300);
      if (!Snowball.on) return;      // the fight was stopped meanwhile
      splat(); say('Ha ha! Got you!');
    });
  }, 450);
}
function splat() {
  SFX.play('splat');
  const el = document.getElementById('splat');
  el.style.left = (30 + Math.random() * 30) + '%'; el.style.top = (25 + Math.random() * 25) + '%';
  el.style.opacity = 1; el._rub = 0;
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(el._t); el._t = setTimeout(() => wipeOff(el, false), 7000);
  setTimeout(() => { if (el.classList.contains('show')) document.getElementById('say').textContent = 'Rub the snow off the screen!'; }, 1400);
}
function wipeOff(el, byHand) {
  if (!el.classList.contains('show')) return;
  clearTimeout(el._t); el.classList.remove('show'); el.style.opacity = 0;
  if (byHand) { SFX.play('sparkle'); document.getElementById('say').textContent = 'Clean! Throw again!'; }
}
// rubbing the splat with a finger wipes it away
function listenWipe() {
  // any finger moving inside the splat's area wipes it (wherever the touch started)
  const el = document.getElementById('splat'); let last = null;
  el.addEventListener('dragstart', e => e.preventDefault());
  el.addEventListener('pointerdown', e => e.preventDefault());       // no text selection or picture dragging
  const inside = (x, y) => { const r = el.getBoundingClientRect(); return x > r.left && x < r.right && y > r.top && y < r.bottom; };
  document.addEventListener('pointermove', e => {
    if (!el.classList.contains('show') || !(e.buttons || e.pointerType === 'touch') || !inside(e.clientX, e.clientY)) { last = null; return; }
    if (last) {
      el._rub += Math.hypot(e.clientX - last[0], e.clientY - last[1]);
      el.style.opacity = Math.max(0, 1 - el._rub / 700);
      if (el._rub > 700) wipeOff(el, true); else if (Math.random() < 0.12) SFX.play('throw');
    }
    last = [e.clientX, e.clientY];
  });
  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, () => { last = null; }));
}
function throwAt(scene, x, y, say) {
  const now = performance.now(); if (now - Snowball.last < 260 || Snowball.busy) return; Snowball.last = now;
  const mk = document.getElementById('m' + SNOWMAN), t = mk.querySelector('.toy');
  if (!mk.object3D.visible) { say('Point the iPad at the snowman!'); return; }
  const cam = scene.camera, r = scene.canvas.getBoundingClientRect();
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const rc = new T3.Raycaster(); rc.setFromCamera(new T3.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1), cam);
  const hit = rc.intersectObject(t.object3D, true).find(h => h.object.visible && h.object.material && h.object.material.type === 'MeshStandardMaterial');
  const tw = t.object3D.getWorldPosition(new T3.Vector3()), far = rc.ray.origin.distanceTo(tw);
  const to = hit ? hit.point.clone() : rc.ray.at(far * 1.4, new T3.Vector3());
  const from = new T3.Vector3(0.12, -0.55, -0.9).applyMatrix4(cam.matrixWorld);
  SFX.play('throw');
  // after a few hits he sometimes jumps out of the way (never twice in a row)
  const dodges = hit && Snowball.score >= 3 && !Snowball.dodged && Math.random() < 0.22;
  Snowball.dodged = dodges;
  if (dodges) setTimeout(() => dodge(t), 120);
  fly(scene, from, to, 380, far * 0.08, () => {
    if (dodges) { SFX.play('whoosh'); say(['Missed me! Ha ha!', 'Too slow!', 'Whoosh! Not me!'][Math.floor(Math.random() * 3)]); return; }
    if (!hit) { SFX.play('whoosh'); return; }
    const ent = hit.object.el || (hit.object.parent && hit.object.parent.el);
    const part = ent && ent.closest ? (ent.closest('.hat') ? 'hat' : ent.closest('.nose') ? 'nose' : 'body') : 'body';
    const local = t.object3D.worldToLocal(hit.point.clone());
    let line = hitSnowman(t, local, part);
    if (part === 'body') stickSnow(t, local);
    Snowball.score++; showScore(true);
    line = milestone(t, Snowball.score, say) || line;
    say(line);
    if (++Snowball.hits >= 3) { Snowball.hits = 0; Snowball.busy = true; setTimeout(() => { if (Snowball.on) throwBack(scene, t, say); setTimeout(() => { Snowball.busy = false; }, 1400); }, 700); }
  });
}

// ---------- the tree card ----------
const TREE = 47;
const NOTE_OF = ['C', 'D', 'E', 'F', 'G'];            // light colour (i % 5): red C, gold D, blue E, white F, pink G
const FREQ = { C: 523.25, D: 587.33, E: 659.25, F: 698.46, G: 783.99 };
const SONG = 'EEEEEEEGCDE'.split('');                    // Jingle bells, jingle bells, jingle all the way!
const SONG2 = 'FFFFFEEEEDDEDG'.split('');               // ...the tree plays the rest by itself
function chime(note) {
  const c = SFX.ctx; if (!c) return;
  const f0 = FREQ[note], t = c.currentTime;
  [[1, 0.3, 1.2], [2, 0.08, 0.7], [3.01, 0.04, 0.4]].forEach(([h, v, d]) => {
    const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f0 * h; o.connect(g); g.connect(c.destination);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.start(t); o.stop(t + d + 0.05);
  });
}
const bulbs = (t) => [...t.querySelectorAll('.bulb')].map((el, i) => ({ el, i, note: NOTE_OF[i % 5], mesh: el.getObject3D('mesh') })).filter(b => b.mesh);
function glowBulb(b, v, s = 1) { b.mesh.material.emissiveIntensity = v; b.el.object3D.scale.setScalar(s); }
function flash(b) { glowBulb(b, 1.7, 1.6); clearTimeout(b.el._f); b.el._f = setTimeout(() => { if (!b.el._blink) glowBulb(b, 0.05, 1); }, 380); }
// the light nearest the finger, on the side of the tree that faces the iPad
function bulbAt(scene, t, x, y) {
  const cam = scene.camera, r = scene.canvas.getBoundingClientRect(), V = new T3.Vector3(), A = new T3.Vector3();
  // how big a light looks on screen: a finger counts within about 2 lights' width of it
  const b0 = t.querySelector('.bulb').object3D, P0 = b0.getWorldPosition(new T3.Vector3()), P1 = P0.clone().add(new T3.Vector3(0, 0.045 * t.object3D.getWorldScale(new T3.Vector3()).y, 0));
  P0.project(cam); P1.project(cam);
  const lim = Math.max(16, Math.min(60, Math.abs(P1.y - P0.y) / 2 * r.height * 2.4));
  let best = null, bd = lim;
  bulbs(t).forEach(b => {
    b.el.object3D.getWorldPosition(V); const camD = V.length();
    A.set(0, b.el.object3D.position.y, 0); t.object3D.localToWorld(A);
    if (camD > A.length() + 0.01) return;                         // behind the tree
    V.project(cam);
    const d = Math.hypot(r.left + (V.x + 1) / 2 * r.width - x, r.top + (1 - V.y) / 2 * r.height - y);
    if (d < bd) { bd = d; best = b; }
  });
  return best;
}
const Jingle = { on: false, i: 0, target: null, timer: null };
function blinkTarget(scene, t) {
  const want = SONG[Jingle.i], cam = scene.camera, V = new T3.Vector3(), A = new T3.Vector3();
  let best = null, bd = Infinity;
  bulbs(t).filter(b => b.note === want).forEach(b => {
    b.el.object3D.getWorldPosition(V); A.set(0, b.el.object3D.position.y, 0); t.object3D.localToWorld(A);
    const front = V.length() < A.length() + 0.01; V.project(cam);
    const d = V.x * V.x + V.y * V.y + (front ? 0 : 10); if (d < bd) { bd = d; best = b; }
  });
  stopBlink();
  document.querySelectorAll('#keys button').forEach(k => k.classList.toggle('next', k.dataset.note === want));
  Jingle.target = best; if (!best) return;
  turnToFront(t, best);
  best.el._blink = true; let on = false;
  Jingle.timer = setInterval(() => { on = !on; glowBulb(best, on ? 1.8 : 0.25, on ? 1.7 : 1.15); }, 280);
}
// turn the tree (smoothly) so this light faces the iPad
function turnToFront(t, b) {
  const model = t.closest('.model').object3D, V = new T3.Vector3(), A = new T3.Vector3(), r0 = model.rotation.y;
  const front = () => { model.updateMatrixWorld(true); b.el.object3D.getWorldPosition(V); A.set(0, b.el.object3D.position.y, 0); t.object3D.localToWorld(A); return A.length() - V.length(); };
  if (front() > 0.08) return;
  let best = r0, bf = -Infinity;
  for (let k = 0; k < 24; k++) { model.rotation.y = r0 + k * Math.PI / 12; const f = front(); if (f > bf) { bf = f; best = model.rotation.y; } }
  model.rotation.y = r0; model.updateMatrixWorld(true);
  const t0 = performance.now(), step = () => { const u = Math.min(1, (performance.now() - t0) / 450); model.rotation.y = r0 + (best - r0) * (1 - Math.pow(1 - u, 3)); if (u < 1) requestAnimationFrame(step); };
  step();
}
function stopBlink() { document.querySelectorAll('#keys button').forEach(k => k.classList.remove('next')); clearInterval(Jingle.timer); if (Jingle.target) { Jingle.target.el._blink = false; glowBulb(Jingle.target, 0.05, 1); } Jingle.target = null; }
// a tap on the tree: it giggles (fun2.js) and an ornament drops on it
function treeTap(t, x, y) {
  if (Jingle.on) return 'Press the big coloured button!';
  const giggle = window.tickleTree ? tickleTree(t, x) : '';
  const line = decorate(t);
  return line ? (giggle ? giggle + ' ' + line : line) : giggle || null;
}
// the big colour buttons (like a piano): every light of that colour flashes and plays its note
function playKey(t, note, say) {
  chime(note); bulbs(t).filter(b => b.note === note).forEach(flash);
  if (window.treeSings) treeSings(t);
  if (!Jingle.on) return;
  if (note !== SONG[Jingle.i]) {          // wrong colour: a funny boing and the tree shakes
    SFX.play('boing'); anim(t, 'shake', 'property: rotation; from: 0 0 -6; to: 0 0 6; dur: 90; dir: alternate; loop: 5'); setTimeout(() => anim(t, 'shake', 'property: rotation; to: 0 0 0; dur: 100'), 500);
    say('Boing! Try the blinking colour!'); return;
  }
  Jingle.i++;
  if (Jingle.i < SONG.length) { blinkTarget(document.querySelector('a-scene'), t); say(['Jingle bells!', 'Jingle bells!', 'Jingle all the way!'][Jingle.i < 3 ? 0 : Jingle.i < 6 ? 1 : 2]); return; }
  // the song is played: the tree plays the rest by itself, then everything shines
  stopBlink(); say('Oh what fun it is to ride...');
  const all = bulbs(t);
  SONG2.forEach((n, k) => setTimeout(() => { chime(n); all.filter(q => q.note === n).forEach(flash); keyGlow(n); }, 450 + k * 300));
  setTimeout(() => { act(t, 'dance'); fx(t, 'bigsparkles'); SFX.play('win'); say('You played Jingle Bells! Bravo!'); stopJingle(true); }, 450 + SONG2.length * 300 + 200);
}
function keyGlow(note) { const k = document.querySelector(`#keys [data-note="${note}"]`); if (!k) return; k.classList.add('hit'); setTimeout(() => k.classList.remove('hit'), 220); }
function stopJingle(done) {
  stopBlink(); Jingle.on = false; Jingle.i = 0;
  document.body.classList.remove('jingle');
  const m = document.querySelector('#m' + TREE + ' .model'); if (m) m.__noSpin = false;
}
// a drawing on a round pad becomes a flat ornament with a gold rim, facing out from the tree
function drawnDisc(cv, R, withCap) {
  const tex = new T3.CanvasTexture(cv), grp = new T3.Group();
  const mat = new T3.MeshStandardMaterial({ map: tex, emissive: '#FFFFFF', emissiveMap: tex, emissiveIntensity: 0.35, roughness: 0.6, side: T3.FrontSide });
  const front = new T3.Mesh(new T3.CircleGeometry(R, 40), mat), back = new T3.Mesh(new T3.CircleGeometry(R, 40), mat);
  back.rotation.y = Math.PI; back.position.z = -0.002;
  const gold = new T3.MeshStandardMaterial({ color: '#F5C542', roughness: 0.35, metalness: 0.2, emissive: '#8A6A10', emissiveIntensity: 0.3 });
  const rim = new T3.Mesh(new T3.TorusGeometry(R, R * 0.11, 8, 40), gold);
  const parts = [front, back, rim];
  if (withCap) { const cap = new T3.Mesh(new T3.CylinderGeometry(R * 0.18, R * 0.18, R * 0.25, 12), gold); cap.position.y = R * 1.15; parts.push(cap); }
  parts.forEach(m => { m.userData.noPaint = true; grp.add(m); });
  return grp;
}
function drawnOrnament(cv, a) {
  const grp = new T3.Group(), tilt = new T3.Group(); tilt.rotation.x = -0.3; grp.add(tilt);     // leans back a little, like the tree
  tilt.add(drawnDisc(cv, 0.15, true));
  grp.rotation.set(0, Math.PI / 2 - a, 0);
  return grp;
}
// the drawing pad: crayons, a finger to draw, start again, close, done
function openDrawpad(title, onDone) {
  const pad = document.getElementById('drawpad'), cv = document.getElementById('dpc'), g = cv.getContext('2d');
  document.getElementById('dpTitle').textContent = title;
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, cv.width, cv.height);
  let col = CRAYONS[0][1], last = null, drew = false;
  const row = document.getElementById('dpCrayons');
  row.innerHTML = CRAYONS.filter(c => c[0] !== 'white').concat([['black', '#222222']]).map(([n, c], i) => `<button class="crayon${i ? '' : ' on'}" data-c="${c}" aria-label="${n}" style="background:${c}"></button>`).join('');
  row.onclick = e => { const b = e.target.closest('.crayon'); if (!b) return; row.querySelectorAll('.crayon').forEach(x => x.classList.toggle('on', x === b)); col = b.dataset.c; SFX.play('part', 2); };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height]; };
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); last = at(e); g.fillStyle = col; g.beginPath(); g.arc(last[0], last[1], 9, 0, 7); g.fill(); drew = true; };
  cv.onpointermove = e => { if (!last) return; const p = at(e); g.strokeStyle = col; g.lineWidth = 18; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke(); last = p; };
  cv.onpointerup = cv.onpointercancel = () => { last = null; };
  pad.onclick = e => {
    const b = e.target.closest('[data-dp]'); if (!b) return;
    if (b.dataset.dp === 'clear') { g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, cv.width, cv.height); drew = false; SFX.play('whoosh'); return; }
    close();
    if (b.dataset.dp === 'ok') {
      const copy = document.createElement('canvas'); copy.width = 256; copy.height = 256;
      copy.getContext('2d').drawImage(cv, 0, 0, 256, 256);
      onDone(drew ? copy : null);
    }
  };
  const close = () => { document.body.classList.remove('drawing'); window.tapHook = null; };
  document.body.classList.add('drawing'); window.tapHook = () => {};   // taps belong to the pad
}
// ---------- the gift card ----------
const GIFT = 59;
// the wish: rises out of the open box, turns once so everyone sees it, then flies up to Santa
function openWish(t, say) {
  const lid = t.querySelector('.lid'), s = t.querySelector('.surprise'), floor = t.querySelector('.floor');
  t.dataset.busy = '1';
  s.innerHTML = ''; [...s.object3D.children].forEach(o => { if (o.userData.wish) s.object3D.remove(o); });
  const card = drawnDisc(t._wish, 0.3, false); card.userData.wish = true; s.object3D.add(card);
  t._wish = null;
  anim(lid, 'open', 'property: rotation; from: 0 0 0; to: -115 0 0; dur: 600; easing: easeOutBack');
  anim(floor, 'glow', 'property: material.emissiveIntensity; from: 0; to: 0.9; dur: 500; delay: 200');
  s.setAttribute('visible', true);
  anim(s, 'grow', 'property: scale; from: 0.01 0.01 0.01; to: 1 1 1; dur: 600; delay: 300; easing: easeOutBack');
  anim(s, 'rise', 'property: position; from: 0 0.25 0; to: 0 1.15 0; dur: 800; delay: 300; easing: easeOutQuad');
  anim(s, 'spin', 'property: rotation; from: 0 0 0; to: 0 360 0; dur: 2600; delay: 500; easing: easeInOutSine');
  SFX.play('open'); setTimeout(() => { SFX.play('win'); fx(t, 'confetti'); }, 700);
  setTimeout(() => {   // off to Santa!
    say('My wish is flying to Santa!'); SFX.play('jingle');
    anim(s, 'rise', 'property: position; from: 0 1.15 0; to: 0.4 3.4 -0.6; dur: 1500; easing: easeInQuad');
    anim(s, 'grow', 'property: scale; from: 1 1 1; to: 0.3 0.3 0.3; dur: 1500; easing: easeInQuad');
    [0, 350, 700, 1050].forEach(d => setTimeout(() => fx(t, 'sparkles', `${(0.1 * d / 350).toFixed(2)} ${(1.3 + d / 600).toFixed(2)} 0`), d));
  }, 3300);
  setTimeout(() => {
    s.setAttribute('visible', false); s.removeAttribute('animation__rise'); s.removeAttribute('animation__grow'); s.removeAttribute('animation__spin');
    s.setAttribute('position', '0 0.25 0'); s.setAttribute('scale', '0.01 0.01 0.01'); s.setAttribute('rotation', '0 0 0');
    s.object3D.remove(card);
    anim(lid, 'open', 'property: rotation; from: -115 0 0; to: 0 0 0; dur: 500; easing: easeOutQuad');
    anim(floor, 'glow', 'property: material.emissiveIntensity; from: 0.9; to: 0; dur: 400');
    delete t.dataset.busy;
    say('Santa got your wish! Tap the gift for a surprise!');
  }, 5000);
  return 'Look! Your wish is inside!';
}

// catch me: each tap near the gift makes it hop away (3 to 5 times); then it lets itself be caught
const Catch = { on: false, left: 0, wander: null, moving: false };
function hopTo(t, x, z, dur = 420) {
  const p = t.object3D.position, from = p.clone(), t0 = performance.now(); Catch.moving = true;
  const spin0 = t.object3D.rotation.y;
  const step = () => {
    const u = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - u, 2);
    p.set(from.x + (x - from.x) * e, Math.sin(Math.PI * u) * 0.35, from.z + (z - from.z) * e);
    t.object3D.rotation.y = spin0 + u * Math.PI * 2;
    if (u < 1) requestAnimationFrame(step); else { p.y = 0; t.object3D.rotation.y = spin0; Catch.moving = false; }
  };
  step();
}
function newSpot(t) {
  const p = t.object3D.position; let x, z, k = 0;
  do { x = (Math.random() * 2 - 1) * 0.6; z = (Math.random() * 2 - 1) * 0.45; k++; } while (Math.hypot(x - p.x, z - p.z) < 0.4 && k < 20);
  return [x, z];
}
function giftOnScreen(scene, t) {
  const B = new T3.Box3().setFromObject(t.object3D), r = scene.canvas.getBoundingClientRect(), c = B.getCenter(new T3.Vector3()), top = c.clone(); top.y = B.max.y;
  c.project(scene.camera); top.project(scene.camera);
  const sx = r.left + (c.x + 1) / 2 * r.width, sy = r.top + (1 - c.y) / 2 * r.height;
  return { x: sx, y: sy, rad: Math.max(30, Math.abs(top.y - c.y) / 2 * r.height * 1.6) };
}
function catchTap(scene, x, y, say, end) {
  const mk = document.getElementById('m' + GIFT), t = mk.querySelector('.toy');
  if (!mk.object3D.visible) { say('Point the iPad at the gift!'); return; }
  if (Catch.moving) return;
  const g = giftOnScreen(scene, t);
  if (window.giftLooks) giftLooks(t, x < g.x ? -1 : 1);
  if (Math.hypot(x - g.x, y - g.y) > g.rad) { say('Tap the gift to catch it!'); return; }
  if (Catch.left > 0) {
    Catch.left--; const [nx, nz] = newSpot(t); hopTo(t, nx, nz); SFX.play('giggle');
    if (window.giftTongue) giftTongue(t);
    if (Catch.left === 0) {         // it gets tired: no more running away
      clearInterval(Catch.wander);
      setTimeout(() => { say('Pfff... pfff... I am tired! OK, catch me!'); anim(t, 'pant', 'property: scale; from: 1 1 1; to: 1.04 0.92 1.04; dur: 260; dir: alternate; loop: 8'); SFX.tone(220, 0, 0.3, 'sine', 0.15, 160); SFX.tone(220, 0.55, 0.3, 'sine', 0.15, 160); }, 500);
      return;
    }
    say(['Can\'t catch me!', 'Too slow!', 'Over here!', 'Hee hee!', 'Missed me!'][Math.floor(Math.random() * 5)]);
    return;
  }
  // caught! how long did it take?
  const secs = Math.round((performance.now() - Catch.t0) / 100) / 10;
  clearInterval(Catch.clock);
  const { best, isNew } = Score.end(secs);
  say(isNew ? `Caught in ${secs} seconds! A new record!` : `Caught in ${secs} seconds! The record is ${best} seconds.`);
  SFX.play('win'); fx(t, 'confetti');
  end(true);
  setTimeout(() => { const line = openSurprise(t); if (line) setTimeout(() => say(line), 1500); }, 700);
}

// ---------- the party: all three test cards side by side ----------
const PARTY_SONG = 'E E E - E E E - E G C D E - - - F F F F F E E E E D D E D - G -'.split(' ');
function party(say) {
  const sm = document.querySelector('#m' + SNOWMAN + ' .toy'), tr = document.querySelector('#m' + TREE + ' .toy'), gf = document.querySelector('#m' + GIFT + ' .toy');
  say('It is a Christmas party!'); [sm, tr, gf].forEach(t => fx(t, 'confetti'));
  const lights = bulbs(tr), beat = 260;
  if (!sm.dataset.melted) { act(sm, 'dance'); setTimeout(() => { if (!sm.dataset.busy) act(sm, 'dance'); }, 3000); setTimeout(() => { if (!sm.dataset.busy) act(sm, 'dance'); }, 6000); }
  PARTY_SONG.forEach((n, k) => setTimeout(() => {
    if (n !== '-') { chime(n); lights.filter(b => b.note === n).forEach(flash); }
    if (k % 2 === 0) SFX.tone(n === '-' ? 130 : 196, 0, 0.16, 'triangle', 0.12);       // a little bass on the beat
    if (k % 2 === 0) anim(gf, 'party', 'property: position; from: 0 0 0; to: 0 0.14 0; dur: 130; dir: alternate; loop: 1; easing: easeOutQuad');
  }, k * beat));
  setTimeout(() => {
    [sm, tr, gf].forEach(t => fx(t, 'bigsparkles')); SFX.play('win'); act(tr, 'tree');
    say('What a party! Merry Christmas!');
  }, PARTY_SONG.length * beat + 200);
}

// ---------- the snowman card's buttons ----------
function startFun(scene, say) {
  const bar = document.getElementById('controls');
  listenWipe();
  const talkBtn = bar.querySelector('[data-do="talk"]'), meltBtn = bar.querySelector('[data-do="melt"]'), ballBtn = bar.querySelector('[data-do="snowball"]');
  const toy = () => document.querySelector('#m' + SNOWMAN + ' .toy');

  // hold to talk
  let maxT = null, talking = false;
  const down = async (e) => {
    e.preventDefault();
    if (talking || Snowball.on) return;
    const t = toy(); if (t.dataset.melted) { say('Build me first with the snow button!'); SFX.play('oops'); return; }
    talkBtn.classList.add('rec'); say('I am listening... talk!');
    const r = await Talk.begin();
    if (r === 'late') { talkBtn.classList.remove('rec'); say('Great! Now hold the button and talk.'); return; }
    if (r !== 'ok') { talkBtn.classList.remove('rec'); say(r === 'denied' ? 'I need the microphone to hear you. Ask your teacher!' : 'This iPad has no microphone.'); return; }
    clearTimeout(maxT); maxT = setTimeout(up, 6000);
  };
  const up = () => {
    clearTimeout(maxT);
    if (!talkBtn.classList.contains('rec')) { Talk.want = false; return; }
    talkBtn.classList.remove('rec');
    const buf = Talk.end();
    if (!buf) { say('I did not hear you! Hold the button and talk.'); return; }
    talking = true; say('...');
    sayItBack(toy(), buf, () => { talking = false; say('Hold the button and say something else!'); });
  };
  talkBtn.addEventListener('pointerdown', down);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => talkBtn.addEventListener(ev, up));
  talkBtn.addEventListener('contextmenu', e => e.preventDefault());

  // one button: the sun when he is built, the snow when he is a puddle
  const showMelt = () => { meltBtn.classList.toggle('melted', !!toy().dataset.melted); };
  meltBtn.addEventListener('click', () => {
    const t = toy(); if (t.dataset.busy) return;
    const line = act(t, t.dataset.melted ? 'build' : 'melt'); if (line) say(line);
    setTimeout(showMelt, 50); setTimeout(showMelt, 3100);
  });

  // snowball mode: taps throw; the same button (now an X) stops it
  ballBtn.addEventListener('click', () => {
    const t = toy();
    if (!Snowball.on && t.dataset.melted) { say('Build me first with the snow button!'); SFX.play('oops'); return; }
    Snowball.on = !Snowball.on; Snowball.hits = 0;
    document.body.classList.toggle('snowballs', Snowball.on);
    window.tapHook = Snowball.on ? (x, y) => throwAt(scene, x, y, say) : null;
    if (Snowball.on) { Snowball.score = 0; Snowball.dodged = false; Score.start(REC_KEY, ICON.snow); say('Snowball fight! Tap to throw!'); SFX.play('whoosh'); return; }
    // the end: how many hits, and the record of this iPad
    const n = Snowball.score, { best, isNew } = Score.end(n);
    clearStuck(t); wipeOff(document.getElementById('splat'), false);
    if (isNew) { fx(t, 'confetti'); SFX.play('win'); say(`You hit me ${n === 1 ? '1 time' : n + ' times'}! A new record!`); }
    else if (n) { SFX.play('hello'); say(`You hit me ${n === 1 ? '1 time' : n + ' times'}! The record is ${best}. Let's be friends again!`); }
    else { SFX.play('hello'); say('Phew! Let\'s be friends again!'); }
  });
  // ---- the tree card ----
  const tree = () => document.querySelector('#m' + TREE + ' .toy');
  const drawBtn = bar.querySelector('[data-do="draw"]'), jingleBtn = bar.querySelector('[data-do="jingle"]');
  drawBtn.addEventListener('click', () => {
    if (Jingle.on) stopJingle();
    openDrawpad('Draw your ornament!', cv => {
      if (!cv) { say('Draw something first, then press the green tick!'); return; }
      const line = decorate(tree(), cv); say(line || 'Your ornament is on the tree!');
    });
    say('Draw with your finger!'); SFX.play('sparkle');
  });
  jingleBtn.addEventListener('click', () => {
    if (Jingle.on) { stopJingle(); say('Press the colours to play music!'); return; }
    if (window.stopStars) stopStars(false);
    Jingle.on = true; Jingle.i = 0; document.body.classList.add('jingle');
    const m = document.querySelector('#m' + TREE + ' .model'); m.__noSpin = true;
    blinkTarget(scene, tree()); say('Press the big button with the blinking colour!'); SFX.play('jingle');
  });
  document.getElementById('keys').addEventListener('pointerdown', e => {
    const k = e.target.closest('button[data-note]'); if (!k) return;
    e.preventDefault(); keyGlow(k.dataset.note); playKey(tree(), k.dataset.note, say);
  });

  // ---- the gift card ----
  const gift = () => document.querySelector('#m' + GIFT + ' .toy');
  const wishBtn = bar.querySelector('[data-do="wish"]'), catchBtn = bar.querySelector('[data-do="catch"]');
  wishBtn.addEventListener('click', () => {
    if (Catch.on) endCatch(false);
    openDrawpad('Draw your Christmas wish!', cv => {
      if (!cv) { say('Draw your wish first, then press the green tick!'); return; }
      gift()._wish = cv; act(gift(), 'rattle');
      say('Your wish is in the gift! Tap the gift to open it!');
    });
    say('What would you like for Christmas? Draw it!'); SFX.play('sparkle');
  });
  const endCatch = (caught) => {
    Catch.on = false; clearInterval(Catch.wander); clearInterval(Catch.clock); window.tapHook = null;
    if (!caught) document.body.classList.remove('scoring');
    document.body.classList.remove('catching');
    const t = gift(); setTimeout(() => hopTo(t, 0, 0, 500), caught ? 2000 : 0);
  };
  catchBtn.addEventListener('click', () => {
    if (Catch.on) { endCatch(false); say('OK, I will stay still!'); return; }
    const t = gift(); if (t.dataset.busy) return;
    Catch.on = true; Catch.left = 3 + Math.floor(Math.random() * 3);
    document.body.classList.add('catching');
    Score.start('mindscape-catch-record', ICON.clock, true, ' s'); Catch.t0 = performance.now();
    Catch.clock = setInterval(() => { document.getElementById('sbN').textContent = Math.floor((performance.now() - Catch.t0) / 1000) + ' s'; }, 200);
    window.tapHook = (x, y) => catchTap(scene, x, y, say, endCatch);
    // it also wanders around by itself
    Catch.wander = setInterval(() => { if (!Catch.moving && Math.random() < 0.6) { const [nx, nz] = newSpot(t); hopTo(t, nx, nz, 520); } }, 2300);
    say('Catch the gift! Tap it!'); SFX.play('giggle');
  });

  // ---- the party: snowman, tree and gift cards seen together for a moment ----
  let together = 0, lastParty = -1e9;
  setInterval(() => {
    const now = performance.now();
    const all = [SNOWMAN, TREE, GIFT].every(id => { const mk = document.getElementById('m' + id); return mk && mk.object3D.visible; });
    const busy = window.PAINTING || window.PAGEGAME || Snowball.on || Jingle.on || Catch.on || document.body.classList.contains('drawing') || document.body.classList.contains('stars') || document.body.classList.contains('shell');
    together = all && !busy ? together + 1 : 0;
    if (together >= 5 && now - lastParty > 25000) { lastParty = now; party(say); }
  }, 250);

  return {
    stop() { if (Snowball.on) ballBtn.click(); }, isOn: () => Snowball.on,
    stopTree() { if (Jingle.on) stopJingle(); if (window.stopStars) stopStars(false); },
    stopGift() { if (Catch.on) endCatch(false); },
  };
}
