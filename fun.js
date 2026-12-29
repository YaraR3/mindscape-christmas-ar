// Test cards, extra fun. Round 1 = the snowman card (code 63):
//   - hold the microphone button, talk, let go: the snowman says it again in a squeaky voice, his mouth moving
//   - snowball mode: every tap throws a snowball; hits knock his hat off, spin his carrot or make him wobble;
//     after 3 hits he throws one back and it splats on the screen
// The microphone is opened only while the button is held, and the voice is kept in memory just long enough to play it back.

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
const Snowball = { on: false, hits: 0, busy: false, last: 0 };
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
    fly(scene, hand, new T3.Vector3(0.05, -0.05, -0.45), 450, 0.25, () => { splat(); say('Ha ha! Got you!'); setTimeout(() => anim(arm, 'wave', 'property: rotation; to: 0 0 -60; dur: 300'), 300); });
  }, 450);
}
function splat() {
  SFX.play('splat');
  const el = document.getElementById('splat');
  el.style.left = (30 + Math.random() * 30) + '%'; el.style.top = (25 + Math.random() * 25) + '%';
  el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 3200);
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
  fly(scene, from, to, 380, far * 0.08, () => {
    if (!hit) { SFX.play('whoosh'); return; }
    const ent = hit.object.el || (hit.object.parent && hit.object.parent.el);
    const part = ent && ent.closest ? (ent.closest('.hat') ? 'hat' : ent.closest('.nose') ? 'nose' : 'body') : 'body';
    say(hitSnowman(t, t.object3D.worldToLocal(hit.point.clone()), part));
    if (++Snowball.hits >= 3) { Snowball.hits = 0; Snowball.busy = true; setTimeout(() => { throwBack(scene, t, say); setTimeout(() => { Snowball.busy = false; }, 1400); }, 700); }
  });
}

// ---------- the snowman card's buttons ----------
function startFun(scene, say) {
  const bar = document.getElementById('controls');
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
    say(Snowball.on ? 'Snowball fight! Tap to throw!' : 'Phew! Let\'s be friends again!');
    SFX.play(Snowball.on ? 'whoosh' : 'hello');
  });
  // leave snowball mode when the snowman card is no longer the one in view
  return { stop() { if (Snowball.on) ballBtn.click(); }, isOn: () => Snowball.on };
}
