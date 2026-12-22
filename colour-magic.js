/* Colour Magic (gifts page): colouring pages that come alive.
   - the toy takes the colours the child put on the drawing (like Quiver)
   - it sleeps until enough parts are coloured, then wakes up
   - three printed magic buttons: cover one with a finger and the toy plays
   - two different pages side by side: the toys play together
   Needs common.js. */
// ---------- colouring pages (like Quiver): the toy takes the colours the child put on the drawing ----------
// A4 landscape page: drawing 16 x 16 cm at (1.8, 2.5) cm from the top-left corner; marker 8 cm wide centred at (24, 10.5) cm.
// Marker units: 1 = 8 cm; x to the right, z down the page.
const PAGE = { dx: 1.8, dy: 2.5, size: 16, mx: 24, my: 10.5, msize: 8 };
const COLOUR_PAGES = {"5":{"name":"Teddy bear","sample":{"fur":[[500,700],[430,620],[570,760],[500,220],[390,330],[610,330],[265,620],[735,620]],"muzzle":[[470,405],[530,405]],"bow":[[430,490],[570,490]]},"paint":{"fur":["a86c3c"],"muzzle":["e9c9a3"],"bow":["d7263d"]}},"10":{"name":"Ball","sample":{"ball":[[330,360],[670,360],[330,720],[670,720],[300,520]],"band":[[300,560],[700,560]],"band2":[[500,300],[500,780]]},"paint":{"ball":["1e8a4c"],"band":["f5b700"],"band2":["ffffff"]}},"12":{"name":"Toy train","sample":{"boiler":[[280,520],[420,520],[520,470]],"cabin":[[600,570],[800,570],[700,560]],"dark":[[200,655],[800,655],[700,315]],"wheels":[[230,700],[490,760],[690,700]],"window":[[700,450]]},"paint":{"dark":["222222"],"boiler":["d7263d"],"cabin":["1e8a4c"],"wheels":["f5b700"],"window":["9fd3f2"]}},"17":{"name":"Drum","sample":{"shell":[[260,640],[500,600],[740,640],[400,740]],"skin":[[500,440],[380,440],[620,440]],"rim":[[500,805],[240,440],[760,440]],"sticks":[[373,270],[323,183],[627,270],[677,183]]},"paint":{"shell":["d7263d"],"skin":["ffffff"],"rim":["f5b700"],"sticks":["8b5a2b"]}},"21":{"name":"Golden star","sample":{"star":[[500,300],[500,520],[330,440],[670,440],[380,680],[620,680]]},"paint":{"star":["f5b700"]}},"36":{"name":"Rocket","sample":{"body":[[450,600],[550,600],[500,720],[450,350]],"red":[[500,230],[350,760],[650,760]],"window":[[500,450]],"flame":[[500,850]]},"paint":{"body":["f4f6f8"],"red":["d7263d"],"window":["009fd6"],"flame":["ff8a00"]}},"42":{"name":"Snowman","sample":{"snow":[[400,740],[600,740],[420,440],[580,440]],"scarf":[[420,350],[580,350],[590,450]],"hat":[[500,60],[400,125]],"nose":[[535,242],[560,242]],"arms":[[180,505],[820,505]]},"paint":{"snow":["ffffff"],"scarf":["2f6fd6"],"hat":["2b2b2b"],"nose":["f28c28"],"arms":["8b5a2b"]}},"48":{"name":"Gift box","sample":{"box":[[300,560],[700,560],[300,780],[700,780],[280,385],[720,385]],"ribbon":[[500,520],[500,760],[395,265],[605,265]]},"paint":{"box":["d7263d"],"ribbon":["f5b700"]}}};
const drawToMarker = (u, v) => [(PAGE.dx + (u + 10) / 1020 * PAGE.size - PAGE.mx) / PAGE.msize, (PAGE.dy + (v + 10) / 1020 * PAGE.size - PAGE.my) / PAGE.msize];
const COLOUR_TOY_POS = (() => { const [x, z] = drawToMarker(500, 500); return `${x.toFixed(3)} 0 ${z.toFixed(3)}`; })();

// thick black corner brackets are printed around the drawing (not a closed frame, which AR.js could take for a marker);
// the app finds them in the camera picture, so the colours are read from the right place even far from the marker
PAGE.frame = { x0: 1.2, y0: 1.9, x1: 18.4, y1: 19.1, thick: 0.5, arm: 0.26 };   // centre line, cm; arm = bracket length / side
const cmToMarker = (x, y) => [(x - PAGE.mx) / PAGE.msize, (y - PAGE.my) / PAGE.msize];

function homography(src, dst) {     // 4 point pairs -> 3x3 matrix (row-major, h33 = 1)
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  for (let i = 0; i < 8; i++) {      // Gaussian elimination
    let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let k = i; k < 8; k++) A[r][k] -= f * A[i][k]; b[r] -= f * b[i]; }
  }
  const h = b.map((v, i) => v / A[i][i]); return [...h, 1];
}
// homography from 4 or more point pairs (least squares when more than 4)
function homographyLS(src, dst) {
  if (src.length === 4) return homography(src, dst);
  const N = Array.from({ length: 8 }, () => new Array(8).fill(0)), r = new Array(8).fill(0);
  const addRow = (a, b) => { for (let i = 0; i < 8; i++) { r[i] += a[i] * b; for (let j = 0; j < 8; j++) N[i][j] += a[i] * a[j]; } };
  for (let i = 0; i < src.length; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    addRow([x, y, 1, 0, 0, 0, -u * x, -u * y], u); addRow([0, 0, 0, x, y, 1, -v * x, -v * y], v);
  }
  for (let i = 0; i < 8; i++) {
    let p = i; for (let q = i + 1; q < 8; q++) if (Math.abs(N[q][i]) > Math.abs(N[p][i])) p = q;
    [N[i], N[p]] = [N[p], N[i]]; [r[i], r[p]] = [r[p], r[i]];
    for (let q = 0; q < 8; q++) if (q !== i) { const f = N[q][i] / N[i][i]; for (let k = i; k < 8; k++) N[q][k] -= f * N[i][k]; r[q] -= f * r[i]; }
  }
  return [...r.map((v, i) => v / N[i][i]), 1];
}
const applyH = (h, x, y) => { const w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };

// find the 4 black corner brackets near where the marker says they should be.
// pred = predicted OUTER corners of the brackets (TL, TR, BR, BL) in the picture; returns the found outer corners, or null
// Camera pixels: a crop of the camera picture (img.x0, img.y0, img.w, img.h) inside a W x H frame.
const lumAt = (img, x, y) => {
  x -= img.x0; y -= img.y0; if (x < 0 || y < 0 || x >= img.w || y >= img.h) return 255;
  const i = (y * img.w + x) * 4, d = img.d; return (d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 2) / 10;
};
// dark pixels of a window, as a mask (1 = dark), so the searches below don't recompute colours
function darkMask(img, x0, y0, x1, y1, avoid) {
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, m = new Uint8Array(bw * bh);
  const inAvoid = avoid ? (x, y) => { let s = 0; for (let i = 0; i < 4; i++) { const a = avoid[i], b = avoid[(i + 1) % 4]; const cr = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (cr !== 0) { if (s === 0) s = Math.sign(cr); else if (Math.sign(cr) !== s) return false; } } return true; } : null;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (lumAt(img, x, y) <= 80 && !(inAvoid && inAvoid(x, y))) m[(y - y0) * bw + x - x0] = 1;
  return { m, bw, bh };
}
// flood fill one dark blob of a mask from index i0; returns its size and the pixel furthest along (ux, uy)
function blob(mask, lab, id, i0, x0, y0, ux, uy, stack) {
  const { m, bw, bh } = mask; let n = 0, top = 0, bd = -1e9, bx = 0, by = 0;
  stack[top++] = i0; lab[i0] = id;
  while (top) {
    const q = stack[--top], qx = q % bw, qy = (q / bw) | 0; n++;
    const d = (qx + x0) * ux + (qy + y0) * uy; if (d > bd) { bd = d; bx = qx + x0; by = qy + y0; }
    if (qx > 0 && m[q - 1] && !lab[q - 1]) { lab[q - 1] = id; stack[top++] = q - 1; }
    if (qx < bw - 1 && m[q + 1] && !lab[q + 1]) { lab[q + 1] = id; stack[top++] = q + 1; }
    if (qy > 0 && m[q - bw] && !lab[q - bw]) { lab[q - bw] = id; stack[top++] = q - bw; }
    if (qy < bh - 1 && m[q + bw] && !lab[q + bw]) { lab[q + bw] = id; stack[top++] = q + bw; }
  }
  return { n, bx, by };
}

// find the 4 black corner brackets near where the marker says they should be.
// pred = predicted OUTER corners of the brackets (TL, TR, BR, BL) in the picture; returns the found outer corners, or null
function findFrame(img, pred, expectArea, avoid) {
  const cx = pred.reduce((a, p) => a + p[0], 0) / 4, cy = pred.reduce((a, p) => a + p[1], 0) / 4;
  const side = Math.hypot(pred[1][0] - pred[0][0], pred[1][1] - pred[0][1]), R = Math.max(24, Math.round(side * 0.3));
  const out = [];
  for (let k = 0; k < 4; k++) {
    const [px, py] = pred[k], x0 = Math.max(img.x0, Math.round(px - R)), y0 = Math.max(img.y0, Math.round(py - R));
    const x1 = Math.min(img.x0 + img.w - 1, Math.round(px + R)), y1 = Math.min(img.y0 + img.h - 1, Math.round(py + R));
    if (x1 - x0 < 10 || y1 - y0 < 10) return null;
    const mask = darkMask(img, x0, y0, x1, y1, avoid), lab = new Uint16Array(mask.m.length), stack = new Int32Array(mask.m.length);
    const dx = px - cx, dy = py - cy, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    let best = null, id = 0;
    for (let i = 0; i < mask.m.length; i++) {
      if (!mask.m[i] || lab[i]) continue;
      const b = blob(mask, lab, ++id, i, x0, y0, ux, uy, stack);
      // the blob closest to the size of a bracket (not a tiny eye, not a big black colouring)
      if (b.n > expectArea * 0.25 && (!best || Math.abs(Math.log(b.n / expectArea)) < Math.abs(Math.log(best.n / expectArea)))) best = b;
      if (id > 60000) break;
    }
    if (!best) return null;
    // the outer corner = the blob pixel furthest out, away from the middle of the page
    out.push([best.bx + ux * 0.5, best.by + uy * 0.5]);
  }
  return out;
}


// Three magic buttons printed under the marker (cm, centres) and their radius. Covering one with a finger plays something.
PAGE.buttons = [{ id: 'star', x: 20.9, y: 18.1 }, { id: 'note', x: 24.0, y: 18.1 }, { id: 'heart', x: 27.1, y: 18.1 }];
PAGE.btnR = 1.3;
// printed disc colours, as the camera roughly sees them (learned better while running)
const BTN_INK = { star: [240, 180, 20], note: [20, 150, 210], heart: [225, 45, 65] };

// Friendly names of the parts, for Bluro's speech bubble
const PART_NAMES = {
  box: 'box', ribbon: 'ribbon', fur: 'fur', muzzle: 'face', bow: 'bow tie', boiler: 'engine', cabin: 'cabin', dark: 'roof',
  wheels: 'wheels', window: 'window', body: 'rocket', red: 'nose and fins', flame: 'fire', shell: 'drum', skin: 'top', rim: 'rims',
  sticks: 'sticks', ball: 'ball', band: 'stripe', band2: 'other stripe', star: 'star', snow: 'snowman', scarf: 'scarf', hat: 'hat',
  nose: 'carrot nose', arms: 'arms',
};
const SLEEP_GREY = [150, 158, 170], PAPER_WHITE = [255, 255, 255];
const RESET_AFTER = 20000;          // ms out of view before a toy falls asleep again (next child)
const FRIENDS_EVERY = 12000;        // ms between two friends games
// how tall each toy is (toy units), so the Zzz float just above it
const TOY_TOP = { gift: 0.95, teddy: 1.0, train: 0.8, rocket: 1.25, drum: 1.0, ball: 0.75, star: 1.0, snowman: 1.45 };

// ---------- floating "Zzz" over a sleeping toy ----------
AFRAME.registerComponent('sleep-z', {
  init() {
    const T = AFRAME.THREE, mat = new T.MeshBasicMaterial({ color: '#1B2A5C', transparent: true });
    this.zs = [0, 1, 2].map(i => {
      const g = new T.Group();
      const bar = (w, x, y, rz) => { const m = new T.Mesh(new T.BoxGeometry(w, 0.035, 0.02), mat.clone()); m.position.set(x, y, 0); m.rotation.z = rz; g.add(m); };
      bar(0.16, 0, 0.09, 0); bar(0.16, 0, -0.09, 0); bar(0.23, 0, 0, Math.atan2(0.18, -0.16) + Math.PI);
      g.userData.phase = i / 3; this.el.object3D.add(g); return g;
    });
    this.t = 0;
  },
  tick(t, dt) {
    this.t += Math.min(dt, 50) / 1000;
    this.zs.forEach(g => {
      const k = (this.t / 2.4 + g.userData.phase) % 1;
      g.position.set(Math.sin(k * 6.3) * 0.08 + k * 0.15, k * 0.75, 0);
      const s = 0.5 + k * 0.8; g.scale.set(s, s, s);
      g.children.forEach(m => { m.material.opacity = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85; });
    });
  },
  remove() { this.zs.forEach(g => { g.children.forEach(m => { m.geometry.dispose(); m.material.dispose(); }); this.el.object3D.remove(g); }); },
});

// ---------- a magic star that flies from one toy to another (friends mode) ----------
AFRAME.registerComponent('friend-fly', {
  schema: { a: { type: 'string' }, b: { type: 'string' } },
  init() {
    const T = AFRAME.THREE, { G, mat } = window.FX_SHARED;
    this.A = document.getElementById(this.data.a); this.B = document.getElementById(this.data.b);
    this.star = new T.Mesh(G.star, mat('#FFD23F'));
    this.el.object3D.add(this.star);
    // a small pool of trail stars, reused (no new objects while flying)
    this.trail = [...Array(14)].map((_, i) => { const m = new T.Mesh(G.star, mat(i % 2 ? '#FFFFFF' : '#FFD23F')); m.visible = false; m.userData.life = 1; this.el.object3D.add(m); return m; });
    this.next = 0; this.t = 0; this.hitB = false; this.hitA = false; this.lastTrail = 0;
    this.v = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
  },
  // world position above each toy, and the marker's "up" direction and size
  ends() {
    const [pa, pb, up] = this.v;
    this.A.querySelector('.toy').object3D.getWorldPosition(pa); this.B.querySelector('.toy').object3D.getWorldPosition(pb);
    const m = this.A.object3D.matrixWorld.elements;
    up.set(m[4], m[5], m[6]); const size = up.length() || 1; up.normalize();
    pa.addScaledVector(up, 1.1 * size); pb.addScaledVector(up, 1.1 * size);
    return size;
  },
  tick(t, dtMs) {
    if (this.finished) return;
    const dt = Math.min(dtMs, 50) / 1000; this.t += dt;
    const size = this.ends(), [pa, pb, up] = this.v, LEG = 1.3;
    let s;
    if (this.t < LEG) s = this.t / LEG;
    else if (this.t < 2 * LEG) { s = 1 - (this.t - LEG) / LEG; if (!this.hitB) { this.hitB = true; this.arrive(this.B); } }
    else { if (!this.hitA) { this.hitA = true; this.arrive(this.A); } s = 0; }
    const e = s * s * (3 - 2 * s), dist = pa.distanceTo(pb);
    this.star.position.lerpVectors(pa, pb, e).addScaledVector(up, dist * 0.45 * 4 * e * (1 - e));
    const sc = 0.22 * size; this.star.scale.setScalar(sc); this.star.rotation.y += dt * 8; this.star.rotation.z += dt * 3;
    this.star.visible = this.t < 2 * LEG;
    if (this.t - this.lastTrail > 0.07 && this.t < 2 * LEG) {
      this.lastTrail = this.t;
      const m = this.trail[this.next++ % this.trail.length]; m.position.copy(this.star.position); m.userData.life = 0; m.visible = true;
    }
    this.trail.forEach(m => { if (!m.visible) return; m.userData.life += dt; const k = m.userData.life / 0.6; if (k >= 1) { m.visible = false; return; } m.scale.setScalar(sc * 0.45 * (1 - k)); });
    if (this.t > 2 * LEG + 0.7) this.done();
  },
  arrive(mk) { act(mk.querySelector('.toy')); },
  done() {
    if (this.finished) return; this.finished = true;
    CM.flying = false;
    this.el.parentNode && this.el.parentNode.removeChild(this.el);
  },
  remove() { [this.star, ...this.trail].forEach(m => this.el.object3D.remove(m)); CM.flying = false; },   // shapes and colours are shared
});

// ---------- Colour Magic: wake up while colouring, magic paper buttons, friends ----------
const CM = {
  pages: {}, flying: false, friendsNext: 0, events: [], say: () => {},
  log(e) { this.events.push(e); if (this.events.length > 80) this.events.shift(); },
  isPage(id) { return !!COLOUR_PAGES[id]; },
  isAsleep(id) { const st = this.pages[id]; return !st || !st.awake; },
};

function cmState(code) {
  if (CM.pages[code]) return CM.pages[code];
  const mk = document.getElementById('m' + code), page = COLOUR_PAGES[code], map = page.paint, regions = {};
  Object.keys(map).forEach(r => regions[r] = { meshes: [], cur: null, coloured: false, streak: 0 });
  mk.querySelector('.model').object3D.traverse(o => {
    if (!o.isMesh || !o.material || !o.material.color) return;
    const hex = o.userData.origHex || (o.userData.origHex = o.material.color.getHexString());
    const ent = o.el || (o.parent && o.parent.el);
    if (ent && ent.closest && ent.closest('.surprise')) return;   // the gift's hidden star keeps its gold
    if (ent && ent.classList && ent.classList.contains('inner') && regions.box) { o.userData.shade = 0.45; regions.box.meshes.push(o); return; }
    for (const r of Object.keys(map)) if (map[r].includes(hex)) regions[r].meshes.push(o);
  });
  const n = Object.keys(regions).length;
  const st = {
    code, mk, page, regions, toy: mk.querySelector('.toy'), model: mk.querySelector('.model'),
    need: n >= 4 ? n - 1 : n, awake: false, zzz: null, lastSeen: 0, seenSince: 0, greeted: false,
    buttons: PAGE.buttons.map(b => ({ ...b, disc: null, n: 0, hot: 0, cold: 0, pressed: false, since: 0 })),
  };
  CM.pages[code] = st;
  cmSleep(st);
  return st;
}

function paint(reg, rgb) {
  reg.meshes.forEach(m => {
    const k = m.userData.shade || 1;
    m.material.color.setRGB(rgb[0] / 255 * k, rgb[1] / 255 * k, rgb[2] / 255 * k);
    if (m.material.emissive && !m.userData.shade) m.material.emissive.copy(m.material.color).multiplyScalar(0.28);
  });
}

// asleep: grey, still, Zzz
function cmSleep(st) {
  st.awake = false; st.greeted = false;
  Object.values(st.regions).forEach(r => { r.coloured = false; r.streak = 0; r.cur = SLEEP_GREY.slice(); r.shown = r.cur.slice(); paint(r, r.cur); });
  st.buttons.forEach(b => Object.assign(b, { disc: null, n: 0, hot: 0, cold: 0, pressed: false }));
  st.model.removeAttribute('spin');
  st.model.setAttribute('rotation', '0 0 0');
  if (!st.zzz) {
    st.zzz = document.createElement('a-entity'); st.zzz.setAttribute('sleep-z', '');
    st.zzz.setAttribute('position', `0.3 ${((TOY_TOP[st.toy.dataset.kind] || 1) + 0.1).toFixed(2)} 0`); st.model.appendChild(st.zzz);
  }
  CM.log('sleep ' + st.code);
}

function cmWake(st) {
  if (st.awake) return;
  st.awake = true;
  if (st.zzz) { st.zzz.parentNode && st.zzz.parentNode.removeChild(st.zzz); st.zzz = null; }
  st.model.setAttribute('spin', '');
  delete st.toy.dataset.busy;
  act(st.toy); fx(st.toy, 'confetti'); fx(st.toy, 'bigsparkles');
  setTimeout(() => SFX.play('win'), 400);
  CM.say(`Your ${st.page.name.toLowerCase()} is awake! Press the magic buttons on your paper!`);
  CM.log('wake ' + st.code);
}

// a part was coloured for the first time
function cmPart(st, r) {
  const done = Object.values(st.regions).filter(x => x.coloured).length;
  SFX.play('part', done - 1);
  // sparkle on that part of the toy
  const box = new AFRAME.THREE.Box3(), c = new AFRAME.THREE.Vector3();
  st.regions[r].meshes.forEach(m => box.expandByObject(m));
  if (!box.isEmpty()) { box.getCenter(c); st.model.object3D.worldToLocal(c); fx(st.toy, 'partsparkle', `${c.x.toFixed(3)} ${c.y.toFixed(3)} ${c.z.toFixed(3)}`); }
  CM.log('part ' + st.code + ' ' + r);
  if (st.awake) return;
  if (done >= st.need) return cmWake(st);
  const left = st.need - done;
  CM.say(`The ${PART_NAMES[r] || r} is coloured! ${left} more part${left > 1 ? 's' : ''}!`);
}

function cmButton(st, id) {
  CM.log('button ' + st.code + ' ' + id);
  if (!st.awake) { act(st.toy, 'sleepy'); CM.say('Zzz... colour me first to wake me up!'); return; }
  const line = act(st.toy, id === 'star' ? undefined : id === 'note' ? 'dance' : 'love');
  if (line) CM.say(line);
}

// the child taps the screen on a colouring-page toy
function cmTap(code) {
  const st = cmState(code);
  if (!st.awake) { act(st.toy, 'sleepy'); CM.say('Zzz... colour me to wake me up!'); return; }
  const line = act(st.toy); if (line) CM.say(line);
}

function cmFound(code) {
  const st = cmState(code);
  if (st.awake) CM.say(`Hello again, ${st.page.name.toLowerCase()}!`);
  else if (!st.greeted) { st.greeted = true; CM.say(`Zzz... I'm a sleepy ${st.page.name.toLowerCase()}. Colour me to wake me up!`); }
}

function cmFriends(a, b) {
  CM.flying = true; CM.friendsNext = performance.now() + FRIENDS_EVERY;
  CM.say(`Friends! The ${a.page.name.toLowerCase()} and the ${b.page.name.toLowerCase()} are playing together!`);
  SFX.play('sparkle');
  const e = document.createElement('a-entity');
  e.setAttribute('friend-fly', `a: m${a.code}; b: m${b.code}`);
  a.mk.sceneEl.appendChild(e);
  CM.log('friends ' + a.code + ' ' + b.code);
}

// teacher: hold Bluro's head for 3 seconds to wake every toy in view
function cmWakeAll() { Object.values(CM.pages).forEach(st => { if (st.mk.object3D.visible) cmWake(st); }); }

// the 4 outer corners of the marker's black square, measured in this camera picture (AR.js smooths its pose, so it lags a little)
function findMarkerCorners(img, pred) {
  const cx = pred.reduce((a, p) => a + p[0], 0) / 4, cy = pred.reduce((a, p) => a + p[1], 0) / 4;
  const side = Math.hypot(pred[1][0] - pred[0][0], pred[1][1] - pred[0][1]), R = Math.max(10, Math.round(side * 0.25));
  const out = [];
  for (let k = 0; k < 4; k++) {
    const [px, py] = pred[k], dx = px - cx, dy = py - cy, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const x0 = Math.max(img.x0, Math.round(px - R)), y0 = Math.max(img.y0, Math.round(py - R));
    const x1 = Math.min(img.x0 + img.w - 1, Math.round(px + R)), y1 = Math.min(img.y0 + img.h - 1, Math.round(py + R));
    if (x1 - x0 < 6 || y1 - y0 < 6) return null;
    const mask = darkMask(img, x0, y0, x1, y1, null);
    // start from a dark pixel a little inside the corner (on the thick black border)
    let seed = -1;
    for (let s = 0.06; s <= 0.2 && seed < 0; s += 0.02) {
      const sx = Math.round(px - dx * s) - x0, sy = Math.round(py - dy * s) - y0;
      if (sx >= 0 && sy >= 0 && sx < mask.bw && sy < mask.bh && mask.m[sy * mask.bw + sx]) seed = sy * mask.bw + sx;
    }
    if (seed < 0) return null;
    const b = blob(mask, new Uint8Array(mask.m.length), 1, seed, x0, y0, ux, uy, new Int32Array(mask.m.length));
    if (Math.hypot(b.bx - px, b.by - py) > R * 0.8) return null;
    out.push([b.bx + ux * 0.5, b.by + uy * 0.5]);
  }
  return out;
}

function startColourMagic(scene, say) {
  CM.say = say;
  const V = new AFRAME.THREE.Vector3();
  // a small copy of the camera picture is enough, and much lighter for the iPad
  const CW = 480, cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true });
  let W = CW, H = 360;
  const toPx = (mk, x, z) => { V.set(x, 0, z); mk.object3D.localToWorld(V); V.project(scene.camera); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H]; };
  const read = (img, px, py, r0) => {
    const xa = Math.max(img.x0, Math.round(px) - r0), xb = Math.min(img.x0 + img.w - 1, Math.round(px) + r0);
    const ya = Math.max(img.y0, Math.round(py) - r0), yb = Math.min(img.y0 + img.h - 1, Math.round(py) + r0);
    let r = 0, g = 0, b = 0, n = 0; const d = img.d;
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const i = ((y - img.y0) * img.w + x - img.x0) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return n ? [r / n, g / n, b / n] : null;
  };
  const norm = (raw, white) => raw.map((a, i) => Math.min(255, a / Math.max(40, white[i]) * 245));
  const toColour = (raw, white) => {
    let c = norm(raw, white);
    const mx = Math.max(...c), mn = Math.min(...c);
    if (mn > 185 && mx - mn < 40) return null;                       // not coloured: paper white
    const avg = (c[0] + c[1] + c[2]) / 3;                            // a little more vivid, like felt pens
    return c.map(a => Math.max(0, Math.min(255, avg + (a - avg) * 1.35)));
  };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const W245 = [245, 245, 245];
  const F = PAGE.frame, t2 = F.thick / 2;
  const frameMk = [[F.x0 - t2, F.y0 - t2], [F.x1 + t2, F.y0 - t2], [F.x1 + t2, F.y1 + t2], [F.x0 - t2, F.y1 + t2]].map(p => cmToMarker(...p));   // outer corners of the brackets
  const MK = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
  // the area around the code and the magic buttons (marker units): read every step
  const NEAR = [[-0.62, -0.6], [0.62, -0.6], [0.62, 1.2], [-0.62, 1.2]];
  // sample points of each button: 8 points on the coloured ring, well away from the white icon and the disc edge
  const btnPts = PAGE.buttons.map(b => [0, 1, 2, 3, 4, 5, 6, 7].map(k => { const a = k * Math.PI / 4 + Math.PI / 8; return cmToMarker(b.x + Math.cos(a) * 0.85, b.y + Math.sin(a) * 0.85); }));
  window.__colourDebug = {};

  // the colours of the drawing (full camera picture; every 0.3 s while asleep, 0.6 s when awake)
  const readPage = (st, img, Hb, white, now) => {
    st.lastFull = now;
    const pred = frameMk.map(([x, z]) => applyH(Hb, x, z));
    const side = Math.hypot(pred[1][0] - pred[0][0], pred[1][1] - pred[0][1]), cmPx = side / (F.x1 - F.x0 + F.thick);
    const thickPx = F.thick * cmPx, armPx = (F.arm * (F.x1 - F.x0) + F.thick / 2) * cmPx;
    const mkC = st.mkPx.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]), avoid = st.mkPx.map(p => [mkC[0] + (p[0] - mkC[0]) * 1.12, mkC[1] + (p[1] - mkC[1]) * 1.12]);
    const found = findFrame(img, pred, 2 * armPx * thickPx, avoid);
    // one homography for the whole page, from everything measured in this picture: brackets + marker
    const src = [...MK], dst = [...st.mkMeasured];
    if (found) { src.push(...frameMk); dst.push(...found); }
    const Hd = homographyLS(src, dst);
    window.__colourDebug = { code: st.code, frame: !!found, marker: st.mkOK, found, pred, Hd, W, H };
    const r0 = Math.max(1, Math.round(thickPx * 0.45));
    for (const [r, pts] of Object.entries(st.page.sample)) {
      const reg = st.regions[r]; if (!reg || !reg.meshes.length) continue;
      const got = pts.map(([u, v]) => { const p = applyH(Hd, ...drawToMarker(u, v)); return read(img, p[0], p[1], r0); }).filter(Boolean).map(x => toColour(x, white));
      if (!got.length) continue;
      const col = got.filter(Boolean);
      const target = col.length >= Math.max(1, got.length / 3) ? [0, 1, 2].map(i => col.reduce((a, c) => a + c[i], 0) / col.length) : null;
      reg.streak = target ? reg.streak + 1 : 0;
      if (!reg.coloured && reg.streak >= 3) { reg.coloured = true; cmPart(st, r); }
      const show = reg.coloured ? (target || reg.cur) : (st.awake ? PAPER_WHITE : SLEEP_GREY);
      reg.cur = reg.cur ? reg.cur.map((a, i) => a + (show[i] - a) * 0.5) : show.slice();
      if (!reg.shown || dist(reg.cur, reg.shown) > 1) { reg.shown = reg.cur.slice(); paint(reg, reg.cur); }   // repaint only when it changes
    }
  };

  // the magic buttons. Each disc only shows its colour and white. A finger (or its shadow) brings other colours:
  // when much of a disc is "foreign", it is pressed. If all three look covered, the iPad is moving: ignore.
  const readButtons = (st, img, Hb, white, cmPx, now) => {
    const r0 = Math.max(1, Math.round(cmPx * 0.22));
    const fr = st.buttons.map((b, i) => {
      const cols = [];
      for (const [x, z] of btnPts[i]) { const p = applyH(Hb, x, z), v = read(img, p[0], p[1], r0); if (!v) return null; cols.push(norm(v, white)); }
      if (!b.disc) b.disc = BTN_INK[b.id].slice();
      const ring = cols.filter(c2 => dist(c2, b.disc) < 110);
      const foreign = cols.filter(c2 => dist(c2, b.disc) > 75 && dist(c2, W245) > 75).length / cols.length;
      // learn the real printed colour of the disc
      if (ring.length >= 6 && foreign < 0.1) { const m = [0, 1, 2].map(k => ring.reduce((a, c2) => a + c2[k], 0) / ring.length); b.disc = b.disc.map((x, k) => x * 0.8 + m[k] * 0.2); b.n++; }
      return foreign;
    });
    const nHot = fr.filter(f => f !== null && f > 0.35).length;
    const top = fr.reduce((bi, f, i) => (f !== null && (bi < 0 || f > fr[bi]) ? i : bi), -1);
    st.buttons.forEach((b, i) => {
      const f = fr[i]; if (f === null) return;
      b.hot = nHot < 3 && i === top && f > 0.35 ? b.hot + 1 : 0;
      if (!b.pressed && b.hot >= 2 && b.n >= 3) { b.pressed = true; b.since = now; cmButton(st, b.id); }
      if (b.pressed) { b.cold = f < 0.13 ? b.cold + 1 : 0; if (b.cold >= 2) { b.pressed = false; b.cold = 0; } }
    });
    window.__btnDebug = fr.map(f => f === null ? -1 : Math.round(f * 100));
  };

  const step = (now) => {
    const video = document.querySelector('video'); if (!video || !video.videoWidth) return;
    const live = Object.keys(COLOUR_PAGES).map(code => document.getElementById('m' + code)).filter(mk => mk && mk.object3D.visible).map(mk => cmState(mk.id.slice(1)));
    // toys out of view for a while fall asleep again (the next child gets a sleeping toy)
    Object.values(CM.pages).forEach(st => { if (st.awake || Object.values(st.regions).some(r => r.coloured)) if (!st.mk.object3D.visible && now - st.lastSeen > RESET_AFTER) cmSleep(st); });
    if (!live.length) return;
    W = CW; H = Math.round(CW * video.videoHeight / video.videoWidth);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    ctx.drawImage(video, 0, 0, W, H);
    scene.camera.updateMatrixWorld();
    const due = st => now - (st.lastFull || 0) > (st.awake ? 600 : 300);
    const fullImg = live.some(due) ? { d: ctx.getImageData(0, 0, W, H).data, x0: 0, y0: 0, w: W, h: H } : null;
    live.forEach(st => {
      if (now - st.lastSeen > 1500) st.seenSince = now;
      st.lastSeen = now;
      st.mkPx = MK.map(([x, z]) => toPx(st.mk, x, z));
      let img = fullImg;
      if (!img) {     // only the area around the code and the buttons
        const Hp = homography(MK, st.mkPx), box = NEAR.map(([x, z]) => applyH(Hp, x, z));
        const x0 = Math.max(0, Math.floor(Math.min(...box.map(p => p[0])))), x1 = Math.min(W - 1, Math.ceil(Math.max(...box.map(p => p[0]))));
        const y0 = Math.max(0, Math.floor(Math.min(...box.map(p => p[1])))), y1 = Math.min(H - 1, Math.ceil(Math.max(...box.map(p => p[1]))));
        if (x1 - x0 < 8 || y1 - y0 < 8) return;
        img = { d: ctx.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1).data, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
      }
      const measured = findMarkerCorners(img, st.mkPx);
      st.mkOK = !!measured; st.mkMeasured = measured || st.mkPx;
      const Hb = homography(MK, st.mkMeasured);
      const white = read(img, ...applyH(Hb, 1 / 6, 1 / 6), 2);       // the marker square that is always white
      if (!white) return;
      const cmPx = Math.hypot(st.mkMeasured[1][0] - st.mkMeasured[0][0], st.mkMeasured[1][1] - st.mkMeasured[0][1]) / PAGE.msize;
      readButtons(st, img, Hb, white, cmPx, now);
      if (fullImg && due(st)) readPage(st, fullImg, Hb, white, now);
    });
    // friends: two different pages in view together, both awake
    const ready = live.filter(st => st.awake && now - st.seenSince > 1200);
    if (ready.length >= 2 && !CM.flying && now > CM.friendsNext) cmFriends(ready[0], ready[1]);
  };
  let last = 0;
  const loop = (t) => { requestAnimationFrame(loop); if (t - last < 100) return; last = t; try { const t0 = performance.now(); step(t); const d = performance.now() - t0; (window.__cmTimes = window.__cmTimes || []).push(d); if (window.__cmTimes.length > 300) window.__cmTimes.shift(); } catch (e) { console.error('colour magic', e); } };
  requestAnimationFrame(loop);
}
