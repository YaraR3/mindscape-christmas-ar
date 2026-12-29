// Test cards, more fun (needs common.js and fun.js):
//   tree  - a face that blinks, looks at your finger and giggles when tickled; star catcher (30 s): catch the falling
//           stars, every 10 light the big star; counter + record
//   gift  - a face with eyes that look around and a tongue it sticks out; find the real gift (3 gifts are shuffled,
//           faster each round; counter + record); now and then a jack-in-the-box pops out instead of a surprise

// ---------- faces ----------
// two eyes (with pupils that look around and blink) and a mouth, stuck on the front of a toy
function addFace(t, { eyes, r, mouth, tongue }) {
  const e = document.createElement('a-entity'); e.className = 'face';
  const eye = (x) => `<a-entity class="eye" position="${x} ${eyes[1]} ${eyes[2]}"><a-sphere radius="${r}" scale="1 1 0.55" segments-width="14" segments-height="10" color="#FFFFFF" material="roughness: 0.4"></a-sphere>` +
    `<a-entity class="pupil" position="0 0 ${(r * 0.5).toFixed(3)}"><a-sphere radius="${(r * 0.5).toFixed(3)}" scale="1 1 0.5" segments-width="10" segments-height="8" color="#1B1B1B"></a-sphere><a-sphere radius="${(r * 0.15).toFixed(3)}" position="${(r * 0.15).toFixed(3)} ${(r * 0.18).toFixed(3)} ${(r * 0.25).toFixed(3)}" segments-width="6" segments-height="4" color="#FFFFFF"></a-sphere></a-entity></a-entity>`;
  e.innerHTML = eye(-eyes[0]) + eye(eyes[0]) +
    `<a-entity class="mouth" position="${mouth.join(' ')}" scale="1 0.35 1"><a-sphere radius="1" scale="${r * 1.2} ${r * 0.7} ${r * 0.35}" segments-width="12" segments-height="8" color="#5A1A1A"></a-sphere></a-entity>` +
    (tongue ? `<a-entity class="tongue" position="${mouth[0]} ${mouth[1] - r * 0.35} ${mouth[2] + r * 0.15}" scale="0.01 0.01 0.01"><a-sphere radius="1" scale="${r * 0.7} ${r * 0.45} ${r * 0.6}" segments-width="10" segments-height="8" color="#FF6F91"></a-sphere></a-entity>` : '');
  t.appendChild(e);
  e.addEventListener('loaded', () => e.object3D.traverse(o => { if (o.isMesh) o.userData.noPaint = true; }));
  // blink now and then
  const blink = () => { if (!e.isConnected) return; e.querySelectorAll('.eye').forEach(y => { y.object3D.scale.y = 0.12; setTimeout(() => { y.object3D.scale.y = 1; }, 130); }); setTimeout(blink, 2500 + Math.random() * 3000); };
  setTimeout(blink, 2000);
  // the pupils wander
  setInterval(() => { if (!e.isConnected || e._look) return; const dx = (Math.random() * 2 - 1) * r * 0.25, dy = (Math.random() * 2 - 1) * r * 0.2; e.querySelectorAll('.pupil').forEach(p => p.object3D.position.set(dx, dy, r * 0.5)); }, 1800);
  return e;
}
function lookAt(t, side) {      // side -1 = left, 1 = right (on screen)
  const f = t.querySelector('.face'); if (!f) return;
  const r = 0.05; f._look = true; clearTimeout(f._lt);
  f.querySelectorAll('.pupil').forEach(p => p.object3D.position.set(side * r * 0.3, 0, r * 0.5));
  f._lt = setTimeout(() => { f._look = false; }, 1500);
}
function mouthOpen(t, times = 4) {
  const m = t.querySelector('.face .mouth'); if (!m) return;
  anim(m, 'talk', `property: scale; from: 1 0.35 1; to: 1 1.2 1; dur: 110; dir: alternate; loop: ${times * 2}`);
}

// ---------- the tree: face, tickles ----------
const TICKLE = ['That tickles!', 'Hee hee hee!', 'Ha ha, stop it!', 'Ooh, a present?', 'Hi hi hi!'];
window.tickleTree = function (t, x) {
  const sc = document.querySelector('a-scene'), V = new AFRAME.THREE.Vector3(); t.object3D.getWorldPosition(V); V.project(sc.camera);
  const r = sc.canvas.getBoundingClientRect(), cx = r.left + (V.x + 1) / 2 * r.width;
  lookAt(t, x < cx ? -1 : 1); mouthOpen(t, 3); SFX.play('giggle');
  anim(t, 'tickle', 'property: rotation; from: 0 0 -4; to: 0 0 4; dur: 80; dir: alternate; loop: 5'); setTimeout(() => anim(t, 'tickle', 'property: rotation; to: 0 0 0; dur: 80'), 450);
  return TICKLE[Math.floor(Math.random() * TICKLE.length)];
};
window.treeSings = (t) => mouthOpen(t, 1);

// ---------- the tree: star catcher ----------
const Stars = { on: false, list: [], caught: 0, missed: 0, t0: 0, spawn: null, endT: null, raf: 0, ticks: null };
const STAR_REC = 'mindscape-stars-record', STAR_TIME = 30000;
function starMat() { return Stars.mat || (Stars.mat = new AFRAME.THREE.MeshStandardMaterial({ color: '#FFD23F', emissive: '#FFB000', emissiveIntensity: 0.8, roughness: 0.4 })); }
function spawnStar(t) {
  const T = AFRAME.THREE, m = new T.Mesh(window.FX_SHARED.G.star, starMat());
  // on the side of the tree that faces the iPad
  const cam = t.object3D.worldToLocal(new T.Vector3(0, 0, 0)), front = Math.atan2(cam.z, cam.x);
  const a = front + (Math.random() * 2 - 1) * 1.1, r = 0.4 + Math.random() * 0.45;
  m.scale.setScalar(0.075); m.position.set(Math.cos(a) * r, 2.1, Math.sin(a) * r);
  m.userData = { v: 0.75 + Math.min(0.9, Stars.caught * 0.04) + Math.random() * 0.25, spin: (Math.random() * 2 - 1) * 4 };
  t.object3D.add(m); Stars.list.push(m);
}
function starLoop(t, last) {
  if (!Stars.on) return;
  const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000);
  Stars.list.slice().forEach(m => {
    m.position.y -= m.userData.v * dt; m.rotation.y += m.userData.spin * dt; m.rotation.z += dt;
    if (m.position.y < 0.05) {     // missed: it lands with a little poof
      t.object3D.remove(m); Stars.list.splice(Stars.list.indexOf(m), 1); Stars.missed++;
      fx(t, 'partsparkle', `${m.position.x.toFixed(2)} 0.08 ${m.position.z.toFixed(2)}`); SFX.tone(300, 0, 0.12, 'sine', 0.08, 150);
    }
  });
  Stars.raf = requestAnimationFrame(() => starLoop(t, now));
}
function catchStar(scene, t, x, y, say) {
  const T = AFRAME.THREE, r = scene.canvas.getBoundingClientRect(), V = new T.Vector3(), V2 = new T.Vector3();
  let best = null, bd = Infinity;
  Stars.list.forEach(m => {
    m.getWorldPosition(V); V2.copy(V).add(new T.Vector3(0, 0.075 * t.object3D.getWorldScale(new T.Vector3()).y, 0));
    V.project(scene.camera); V2.project(scene.camera);
    const sx = r.left + (V.x + 1) / 2 * r.width, sy = r.top + (1 - V.y) / 2 * r.height, px = Math.abs(V2.y - V.y) / 2 * r.height;
    const d = Math.hypot(sx - x, sy - y); if (d < Math.max(55, px * 3.2) && d < bd) { bd = d; best = m; }
  });
  if (!best) return;
  Stars.list.splice(Stars.list.indexOf(best), 1);
  Stars.caught++; Score.show(Stars.caught, true);
  chime(['C', 'D', 'E', 'F', 'G'][Stars.caught % 5]);
  // the star flies up to the top of the tree
  const from = best.position.clone(), to = new T.Vector3(0, 1.43, 0), t0 = performance.now();
  const fly = () => { const u = Math.min(1, (performance.now() - t0) / 380); best.position.lerpVectors(from, to, u); best.scale.setScalar(0.075 * (1 - u * 0.6)); if (u < 1) requestAnimationFrame(fly); else { t.object3D.remove(best); fx(t, 'sparkles', '0 1.43 0'); } };
  fly();
  if (Stars.caught % 10 === 0) {
    const n = Stars.caught;
    setTimeout(() => {
      starMeshes(t).forEach(m => { m.material.color.set('#F5B700'); m.material.emissive.set('#FFB000'); m.material.emissiveIntensity = 0.9; });
      fx(t, 'bigsparkles'); SFX.play('win'); mouthOpen(t, 4);
      say(n === 10 ? '10 stars! The big star is shining!' : `${n} stars! Amazing!`);
    }, 400);
  } else if (Math.random() < 0.35) say(['Got it!', 'Super!', 'Great catch!', 'Wow!'][Math.floor(Math.random() * 4)]);
}
window.stopStars = function (finished) {
  if (!Stars.on) return;
  Stars.on = false; clearInterval(Stars.spawn); clearTimeout(Stars.endT); clearInterval(Stars.ticks); cancelAnimationFrame(Stars.raf);
  const t = document.querySelector('#m47 .toy');
  Stars.list.forEach(m => t.object3D.remove(m)); Stars.list = [];
  document.body.classList.remove('stars'); window.tapHook = null;
  const m = document.querySelector('#m47 .model'); if (m) m.__noSpin = false;
  const n = Stars.caught, { best, isNew } = Score.end(n);
  const say = (s) => { document.getElementById('say').textContent = s; };
  if (!finished) { say(n ? `You caught ${n} star${n === 1 ? '' : 's'}!` : 'Tap the star button to play again!'); return; }
  if (isNew) { fx(t, 'confetti'); SFX.play('win'); say(`Time! You caught ${n} stars! A new record!`); }
  else say(`Time! You caught ${n} stars! The record is ${best}.`);
  mouthOpen(t, 4);
};
function startStars(scene, say) {
  const t = document.querySelector('#m47 .toy');
  Object.assign(Stars, { on: true, list: [], caught: 0, missed: 0, t0: performance.now() });
  document.body.classList.add('stars');
  const m = document.querySelector('#m47 .model'); m.__noSpin = true;
  Score.start(STAR_REC, ICON.star);
  window.tapHook = (x, y) => catchStar(scene, t, x, y, say);
  say('Catch the falling stars! Tap them!'); SFX.play('twinkle');
  let every = 900;
  const next = () => { if (!Stars.on) return; spawnStar(t); every = Math.max(430, every - 18); Stars.spawn = setTimeout(next, every); };
  next(); starLoop(t, performance.now());
  Stars.ticks = setInterval(() => { const left = Math.ceil((STAR_TIME - (performance.now() - Stars.t0)) / 1000); if (left === 20 || left === 10) say(`${left} seconds left!`); if (left === 3) say('3... 2... 1...'); }, 1000);
  Stars.endT = setTimeout(() => stopStars(true), STAR_TIME);
}

// ---------- the gift: face, tongue ----------
window.giftLooks = (t, side) => lookAt(t, side);
window.giftTongue = (t) => {
  const g = t.querySelector('.face .tongue'); if (!g) return;
  mouthOpen(t, 2);
  anim(g, 'out', 'property: scale; from: 0.01 0.01 0.01; to: 1 1 1; dur: 150; easing: easeOutBack');
  setTimeout(() => anim(g, 'out', 'property: scale; from: 1 1 1; to: 0.01 0.01 0.01; dur: 150'), 700);
  SFX.tone(600, 0.05, 0.25, 'sawtooth', 0.05, 300);      // a raspberry
};

// ---------- the gift: jack-in-the-box ----------
let lastJack = false;
window.maybeJack = function (t) {     // about one surprise in four, never twice in a row
  if (lastJack || Math.random() > 0.27) { lastJack = false; return null; }
  lastJack = true; return openJack(t);
};
function openJack(t) {
  t.dataset.busy = '1';
  const lid = t.querySelector('.lid'), e = document.createElement('a-entity');
  let coil = ''; for (let k = 0; k < 9; k++) coil += P.tor(0.09, 0.014, 0, (0.03 + k * 0.06).toFixed(2), 0, k % 2 ? '#C9CED6' : '#F5C542', '90 0 0');
  e.innerHTML = `<a-entity class="spring" position="0 0.06 0" scale="1 0.05 1">${coil}</a-entity>` +
    `<a-entity class="jhead" position="0 0.1 0">` + P.sph(0.15, 0, 0.12, 0, '#009FD6') + P.box(0.2, 0.1, 0.03, 0, 0.13, 0.135, '#0B1E3D') +
    P.sph(0.022, -0.045, 0.135, 0.152, '#28E0FF') + P.sph(0.022, 0.045, 0.135, 0.152, '#28E0FF') + P.box(0.07, 0.012, 0.01, 0, 0.1, 0.152, '#28E0FF') +
    P.cyl(0.008, 0.1, 0, 0.31, 0, '#9AA9BA') + P.sph(0.025, 0, 0.37, 0, '#E8203A') + `</a-entity>`;
  t.appendChild(e);
  anim(lid, 'open', 'property: rotation; from: 0 0 0; to: -150 0 0; dur: 180; easing: easeOutQuad');
  SFX.play('boing'); setTimeout(() => SFX.play('giggle'), 500);
  const t0 = performance.now(), spring = () => e.querySelector('.spring'), head = () => e.querySelector('.jhead');
  const pop = () => {
    const u = (performance.now() - t0) / 1000;
    if (!e.isConnected || !spring() || !spring().object3D) return;
    // a springy pop: overshoots, bounces, then sways
    const s = u < 2.6 ? 1 - Math.exp(-6 * u) * Math.cos(14 * u) : Math.max(0.05, 1 - (u - 2.6) * 3);
    spring().object3D.scale.y = Math.max(0.05, s);
    head().object3D.position.y = 0.06 + 0.57 * Math.max(0.05, s);
    head().object3D.rotation.z = Math.sin(u * 9) * 0.35 * Math.exp(-u * 1.2);
    if (u < 2.95) requestAnimationFrame(pop);
    else { e.remove(); anim(lid, 'open', 'property: rotation; from: -150 0 0; to: 0 0 0; dur: 400; easing: easeOutQuad'); setTimeout(() => delete t.dataset.busy, 450); }
  };
  setTimeout(pop, 60);
  setTimeout(() => fx(t, 'confetti'), 250);
  return 'BOING! Surprise! Ha ha ha!';
}

// ---------- the gift: find the real gift ----------
const Shell = { on: false, level: 0, score: 0, state: 'idle', items: [], slots: [-0.9, 0, 0.9] };
const SHELL_REC = 'mindscape-findgift-record';
function giftAt(scene, el) {
  const T = AFRAME.THREE, B = new T.Box3().setFromObject(el.object3D), r = scene.canvas.getBoundingClientRect(), c = B.getCenter(new T.Vector3()), top = c.clone(); top.y = B.max.y;
  c.project(scene.camera); top.project(scene.camera);
  return { x: r.left + (c.x + 1) / 2 * r.width, y: r.top + (1 - c.y) / 2 * r.height, rad: Math.max(35, Math.abs(top.y - c.y) / 2 * r.height * 1.5) };
}
function faceCamera(model) {     // turn the gifts' row so it runs left to right on the screen
  const T = AFRAME.THREE, mk = model.parentNode, v = mk.object3D.worldToLocal(new T.Vector3(0, 0, 0));
  model.object3D.rotation.y = Math.atan2(v.x, v.z);
}
function swapAnim(a, b, dur) {
  return new Promise(res => {
    const pa = a.object3D.position.clone(), pb = b.object3D.position.clone(), t0 = performance.now();
    const step = () => {
      const u = Math.min(1, (performance.now() - t0) / dur), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2, arc = Math.sin(Math.PI * u) * 0.35;
      a.object3D.position.set(pa.x + (pb.x - pa.x) * e, 0, pa.z + arc);
      b.object3D.position.set(pb.x + (pa.x - pb.x) * e, 0, pb.z - arc);
      if (u < 1) requestAnimationFrame(step); else res();
    };
    step();
  });
}
const wait = (ms) => new Promise(r => setTimeout(r, ms));
async function shellRound(scene, say) {
  if (!Shell.on) return;
  const real = Shell.items[0];
  Shell.state = 'show';
  say('Watch the real gift!');
  // the real gift jumps and a star goes inside it
  anim(real, 'hop', 'property: position; from: ' + real.object3D.position.x + ' 0 0; to: ' + real.object3D.position.x + ' 0.3 0; dur: 220; dir: alternate; loop: 2; easing: easeOutQuad');
  fx(real, 'sparkles', '0 0.8 0'); SFX.play('twinkle');
  await wait(1300); if (!Shell.on) return;
  real.removeAttribute('animation__hop'); real.object3D.position.y = 0;
  say('Shuffle! Watch carefully...');
  const n = 3 + Shell.level, dur = Math.max(240, 560 - Shell.level * 55);
  for (let k = 0; k < n; k++) {
    if (!Shell.on) return;
    const i = Math.floor(Math.random() * 3); let j = Math.floor(Math.random() * 2); if (j >= i) j++;
    SFX.tone(500 + k * 40, 0, 0.08, 'triangle', 0.08);
    await swapAnim(Shell.items[i], Shell.items[j], dur);
  }
  if (!Shell.on) return;
  Shell.state = 'pick'; say('Where is the real gift? Tap it!');
}
function shellTap(scene, x, y, say) {
  if (Shell.state !== 'pick') return;
  let best = null, bd = Infinity;
  Shell.items.forEach(el => { const g = giftAt(scene, el), d = Math.hypot(g.x - x, g.y - y); if (d < g.rad && d < bd) { bd = d; best = el; } });
  if (!best) { say('Tap one of the gifts!'); return; }
  Shell.state = 'open';
  const real = Shell.items[0];
  if (best === real) {
    Shell.score++; Shell.level++; Score.show(Shell.score, true);
    say(['Yes! You found it!', 'Right! Sharp eyes!', 'Bravo! That is the one!'][Math.floor(Math.random() * 3)]);
    SFX.play('win'); fx(real, 'confetti'); act(real, 'gift');
    setTimeout(() => shellRound(scene, say), 4300);
  } else {
    const lid = best.querySelector('.lid');
    anim(lid, 'open', 'property: rotation; from: 0 0 0; to: -115 0 0; dur: 400; easing: easeOutBack');
    fx(best, 'partsparkle', '0 0.6 0'); SFX.play('oops'); say('Pfff... empty! Here is the real one!');
    setTimeout(() => { anim(lid, 'open', 'property: rotation; from: -115 0 0; to: 0 0 0; dur: 300'); act(real, 'gift'); }, 1100);
    setTimeout(() => shellRound(scene, say), 5200);
  }
}
function startShell(scene, say) {
  const t = document.querySelector('#m59 .toy'), model = t.parentNode;
  Object.assign(Shell, { on: true, level: 0, score: 0, state: 'idle' });
  document.body.classList.add('shell'); model.__noSpin = true; faceCamera(model);
  // two empty look-alikes next to the real gift
  const decoy = (x) => { const e = document.createElement('a-entity'); e.className = 'decoy'; e.setAttribute('soft-lit', ''); e.setAttribute('position', `${x} 0 0`); e.innerHTML = MODELS.gift('#009FD6', '#FFFFFF'); model.appendChild(e); return e; };
  t.object3D.position.set(0, 0, 0);
  Shell.items = [t, decoy(-0.9), decoy(0.9)];
  // they must look exactly like the real one: same face, no tag
  [...model.querySelectorAll('.decoy')].forEach(d => d.addEventListener('loaded', () => setTimeout(() => {
    hideTag(d); addFace(d.querySelector('.toy'), GIFT_FACE);
  }, 60)));
  Score.start(SHELL_REC, ICON.gift);
  window.tapHook = (x, y) => shellTap(scene, x, y, say);
  setTimeout(() => shellRound(scene, say), 500);
}
window.stopShell = function () {
  if (!Shell.on) return;
  Shell.on = false; window.tapHook = null; document.body.classList.remove('shell');
  const t = document.querySelector('#m59 .toy'), model = t.parentNode;
  model.querySelectorAll('.decoy').forEach(d => d.remove());
  t.object3D.position.set(0, 0, 0); model.__noSpin = false;
  const n = Shell.score, { best, isNew } = Score.end(n);
  const say = (s) => { document.getElementById('say').textContent = s; };
  const times = n === 1 ? '1 time' : `${n} times`;
  if (isNew) { SFX.play('win'); say(`You found it ${times}! A new record!`); }
  else say(n ? `You found the real gift ${times}! The record is ${best}.` : 'Tap the 3 gifts button to play again!');
};
// the demo gift has a face on its front; its little tag would sit under an eye, so it is hidden there
function hideTag(root) { root.object3D.traverse(o => { if (o.isMesh && o.material && o.material.color && ['fffdf4', 'c8a24a'].includes(o.material.color.getHexString())) o.visible = false; }); }

const GIFT_FACE = { eyes: [0.12, 0.4, 0.355], r: 0.055, mouth: [0, 0.22, 0.368], tongue: true };
// ---------- wiring ----------
function startFun2(scene, say) {
  const tree = document.querySelector('#m47 .toy'), gift = document.querySelector('#m59 .toy');
  // the faces (after the toys are built and merged)
  setTimeout(() => {
    addFace(tree, { eyes: [0.075, 0.84, 0.205], r: 0.045, mouth: [0, 0.72, 0.285], tongue: false });
    hideTag(gift);
    addFace(gift, GIFT_FACE);
  }, 600);
  const bar = document.getElementById('controls');
  bar.querySelector('[data-do="stars"]').addEventListener('click', () => {
    if (Stars.on) { stopStars(false); return; }
    if (typeof Jingle !== 'undefined' && Jingle.on) stopJingle();
    startStars(scene, say);
  });
  bar.querySelector('[data-do="shell"]').addEventListener('click', () => {
    if (Shell.on) { stopShell(); return; }
    if (gift.dataset.busy) return;
    if (typeof Catch !== 'undefined' && Catch.on) document.querySelector('[data-do="catch"]').click();
    startShell(scene, say);
  });
  return { stopGift2() { stopShell(); } };
}
