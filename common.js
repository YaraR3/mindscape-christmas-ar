/* Mindscape Christmas Camp - shared AR helpers (A-Frame 1.4 + AR.js 3.4 barcode markers).
   Models are built from A-Frame primitives, so no 3D files are needed.
   Units: 1 = width of the black marker square; y points up out of the card. */

// ---------- star geometry ----------
AFRAME.registerComponent('star-geo', {
  schema: { r: { default: 0.3 }, depth: { default: 0.08 }, color: { default: '#F5B700' } },
  init() {
    const T = AFRAME.THREE, s = new T.Shape(), d = this.data;
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? d.r * 0.45 : d.r;
      i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    const g = new T.ExtrudeGeometry(s, { depth: d.depth, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
    g.translate(0, 0, -d.depth / 2);
    this.el.setObject3D('mesh', new T.Mesh(g, new T.MeshStandardMaterial({ color: d.color, metalness: 0.3, roughness: 0.4, emissive: d.color, emissiveIntensity: 0.25 })));
  }
});

// ---------- primitive helpers ----------
const P = {
  box: (w, h, d, x, y, z, c, extra = '') => `<a-box width="${w}" height="${h}" depth="${d}" position="${x} ${y} ${z}" color="${c}" ${extra}></a-box>`,
  sph: (r, x, y, z, c, extra = '') => `<a-sphere radius="${r}" position="${x} ${y} ${z}" color="${c}" segments-width="20" segments-height="14" ${extra}></a-sphere>`,
  cyl: (r, h, x, y, z, c, rot = '0 0 0', extra = '') => `<a-cylinder radius="${r}" height="${h}" position="${x} ${y} ${z}" rotation="${rot}" color="${c}" segments-radial="24" ${extra}></a-cylinder>`,
  cone: (rb, rt, h, x, y, z, c, rot = '0 0 0', extra = '') => `<a-cone radius-bottom="${rb}" radius-top="${rt}" height="${h}" position="${x} ${y} ${z}" rotation="${rot}" color="${c}" segments-radial="24" ${extra}></a-cone>`,
  tor: (r, t, x, y, z, c, rot = '90 0 0', arc = 360) => `<a-torus radius="${r}" radius-tubular="${t}" arc="${arc}" position="${x} ${y} ${z}" rotation="${rot}" color="${c}" segments-tubular="32"></a-torus>`,
  star: (r, x, y, z, c = '#F5B700', extra = '') => `<a-entity star-geo="r:${r}; color:${c}" position="${x} ${y} ${z}" ${extra}></a-entity>`,
  // a group; "cls" names the part that an action moves
  g: (cls, pos, inner, rot = '0 0 0') => `<a-entity class="${cls}" position="${pos}" rotation="${rot}">${inner}</a-entity>`,
};
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const toy = (kind, inner) => `<a-entity class="toy" data-kind="${kind}">${inner}</a-entity>`;

// ---------- models (each one has its own tap action, see ACTIONS) ----------
const MODELS = {
  // the lid is hinged at the back edge and opens; a star jumps out
  gift: (c = '#D7263D', rib = '#F5B700') => {
    // a hollow box: 4 walls and a floor, darker inside so it looks deep when the lid opens.
    // Each wall = an outer layer (box colour) + an inner layer (darker), side by side, never overlapping (no flicker).
    const Wd = 0.7, Ht = 0.55, t1 = 0.03, t2 = 0.025, o = Wd / 2, dk = shade(c, 0.45);
    const lh = Ht - 0.05, ly = 0.05 + lh / 2, a = o - t1, b = o - t1 - t2 / 2;
    const inner = (w, h, d, x, y, z, extra = '') => P.box(w, h, d, x, y, z, dk, 'class="inner' + extra);
    return toy('gift',
      P.box(Wd, 0.03, Wd, 0, 0.015, 0, c) +
      P.box(Wd, Ht, t1, 0, Ht / 2, o - t1 / 2, c) + P.box(Wd, Ht, t1, 0, Ht / 2, -o + t1 / 2, c) +
      P.box(t1, Ht, Wd - 2 * t1, o - t1 / 2, Ht / 2, 0, c) + P.box(t1, Ht, Wd - 2 * t1, -o + t1 / 2, Ht / 2, 0, c) +
      inner(2 * a, lh, t2, 0, ly, b, '"') + inner(2 * a, lh, t2, 0, ly, -b, '"') +
      inner(t2, lh, 2 * a - 2 * t2, b, ly, 0, '"') + inner(t2, lh, 2 * a - 2 * t2, -b, ly, 0, '"') +
      P.box(2 * a, 0.02, 2 * a, 0, 0.04, 0, dk, `class="inner glow floor" material="color:${dk}; emissive:#FFD23F; emissiveIntensity:0"`) +
      // ribbon only on the outside faces
      P.box(0.14, Ht, 0.012, 0, Ht / 2, o + 0.006, rib) + P.box(0.14, Ht, 0.012, 0, Ht / 2, -o - 0.006, rib) +
      P.box(0.012, Ht, 0.14, o + 0.006, Ht / 2, 0, rib) + P.box(0.012, Ht, 0.14, -o - 0.006, Ht / 2, 0, rib) +
      P.g('surprise', '0 0.25 0', P.star(0.2, 0, 0, 0, '#F5B700', 'class="glow"'), '0 0 0').replace('class="surprise"', 'class="surprise" scale="0.01 0.01 0.01"') +
      P.g('lid', '0 0.55 -0.39',
        P.box(0.78, 0.14, 0.78, 0, 0.07, 0.39, c) + P.box(0.14, 0.175, 0.83, 0, 0.07, 0.39, rib) + P.box(0.83, 0.175, 0.14, 0, 0.07, 0.39, rib) +
        P.tor(0.13, 0.04, -0.12, 0.23, 0.39, rib, '0 0 30') + P.tor(0.13, 0.04, 0.12, 0.23, 0.39, rib, '0 0 -30')));
  },
  openBox: () => toy('empty',
    P.box(0.7, 0.05, 0.7, 0, 0.03, 0, '#C9B79C') + P.box(0.7, 0.4, 0.05, 0, 0.2, 0.33, '#C9B79C') + P.box(0.7, 0.4, 0.05, 0, 0.2, -0.33, '#C9B79C') +
    P.box(0.05, 0.4, 0.7, 0.33, 0.2, 0, '#C9B79C') + P.box(0.05, 0.4, 0.7, -0.33, 0.2, 0, '#C9B79C')),
  // waves his right arm and his hat hops
  snowman: (scarf = '#D7263D') => toy('snowman',
    P.sph(0.3, 0, 0.3, 0, '#FFFFFF') + P.sph(0.22, 0, 0.74, 0, '#FFFFFF') + P.sph(0.16, 0, 1.08, 0, '#FFFFFF') +
    P.cone(0.04, 0.0, 0.18, 0, 1.08, 0.22, '#F28C28', '90 0 0') +
    P.sph(0.025, -0.06, 1.13, 0.14, '#222') + P.sph(0.025, 0.06, 1.13, 0.14, '#222') +
    P.sph(0.03, 0, 0.8, 0.21, '#222') + P.sph(0.03, 0, 0.68, 0.22, '#222') +
    P.tor(0.15, 0.04, 0, 0.94, 0, scarf) +
    P.g('hat', '0 1.22 0', P.cyl(0.2, 0.03, 0, 0, 0, '#2B2B2B') + P.cyl(0.12, 0.2, 0, 0.11, 0, '#2B2B2B')) +
    P.cyl(0.02, 0.45, -0.38, 0.85, 0, '#8B5A2B', '0 0 60') +
    P.g('arm', '0.18 0.78 0', P.cyl(0.02, 0.45, 0, 0.225, 0, '#8B5A2B'), '0 0 -60')),
  // the lights are off until you tap: then they switch on and twinkle
  tree: (withStar = true) => {
    let o = P.cyl(0.08, 0.2, 0, 0.1, 0, '#8B5A2B') + P.cone(0.48, 0.05, 0.55, 0, 0.45, 0, '#1E8A4C') +
      P.cone(0.38, 0.04, 0.5, 0, 0.78, 0, '#146B39') + P.cone(0.27, 0.0, 0.45, 0, 1.06, 0, '#1E8A4C');
    const cols = ['#FF3B4E', '#FFD23F', '#28C4FF', '#FFFFFF', '#FF8FB1'];   // lights on
    const OFF = ['#6E3A40', '#6E6040', '#3A5A6E', '#7A7A7A', '#6E4A58'];    // lights off
    for (let i = 0; i < 18; i++) {
      const t = i / 18, y = 0.28 + t * 0.88, r = 0.44 * (1 - t * 0.78) + 0.02, a = i * 2.4;
      o += P.sph(0.045, (Math.cos(a) * r).toFixed(3), y.toFixed(3), (Math.sin(a) * r).toFixed(3), OFF[i % 5],
        `class="glow bulb" material="color:${OFF[i % 5]}; emissive:${cols[i % 5]}; emissiveIntensity:0.05; roughness:0.4"`);
    }
    if (withStar) o += P.g('topstar', '0 1.38 0', P.star(0.14, 0, 0, 0, '#F5B700', 'class="glow"'));
    return toy('tree', o);
  },
  // gives a big hug: squeezes and wiggles
  teddy: () => toy('teddy', P.g('body', '0 0 0',
    P.sph(0.28, 0, 0.3, 0, '#A86C3C') + P.sph(0.2, 0, 0.7, 0, '#A86C3C') + P.sph(0.07, -0.15, 0.86, 0, '#A86C3C') + P.sph(0.07, 0.15, 0.86, 0, '#A86C3C') +
    P.sph(0.08, 0, 0.66, 0.16, '#E9C9A3') + P.sph(0.03, 0, 0.69, 0.23, '#222') + P.sph(0.025, -0.07, 0.76, 0.17, '#222') + P.sph(0.025, 0.07, 0.76, 0.17, '#222') +
    P.g('armL', '-0.22 0.48 0.05', P.sph(0.1, -0.06, -0.08, 0, '#A86C3C')) + P.g('armR', '0.22 0.48 0.05', P.sph(0.1, 0.06, -0.08, 0, '#A86C3C')) +
    P.sph(0.11, -0.15, 0.06, 0.12, '#A86C3C') + P.sph(0.11, 0.15, 0.06, 0.12, '#A86C3C') +
    P.tor(0.12, 0.03, 0, 0.52, 0, '#D7263D'))),
  // drives forward and back, wheels turn, smoke puffs
  train: () => toy('train', P.g('body', '0 0 0',
    P.box(0.9, 0.12, 0.4, 0, 0.16, 0, '#222') + P.cyl(0.15, 0.5, -0.12, 0.37, 0, '#D7263D', '0 0 90') +
    P.box(0.3, 0.45, 0.42, 0.28, 0.44, 0, '#1E8A4C') + P.box(0.36, 0.05, 0.48, 0.28, 0.69, 0, '#222') +
    P.cyl(0.05, 0.2, -0.28, 0.6, 0, '#222') + P.box(0.12, 0.12, 0.43, 0.28, 0.5, 0, '#9FD3F2') +
    [-0.3, -0.05, 0.25].map(x => P.g('wheel', `${x} 0.1 0`, P.cyl(0.09, 0.44, 0, 0, 0, '#F5B700', '90 0 0') + P.box(0.03, 0.12, 0.45, 0, 0, 0, '#B07D00')) ).join('') +
    [0, 1, 2].map(i => P.sph(0.07, -0.28, 0.75, 0, '#DDDDDD', `class="puff" scale="0.01 0.01 0.01" material="transparent:true; opacity:0.9"`)).join(''))),
  // blasts off and lands again
  rocket: () => toy('rocket', P.g('body', '0 0 0',
    P.cyl(0.17, 0.75, 0, 0.5, 0, '#F4F6F8') + P.cone(0.17, 0, 0.35, 0, 1.05, 0, '#D7263D') +
    P.cyl(0.08, 0.04, 0, 0.62, 0.16, '#009FD6', '90 0 0') +
    [0, 120, 240].map(a => `<a-entity rotation="0 ${a} 0">${P.box(0.04, 0.3, 0.22, 0, 0.2, 0.2, '#D7263D')}</a-entity>`).join('') +
    P.g('flame', '0 0.12 0', P.cone(0.1, 0.03, 0.2, 0, -0.1, 0, '#FF8A00', '180 0 0', 'class="glow" material="color:#FF8A00; emissive:#FF5A00; emissiveIntensity:0.9"')))),
  // the sticks play a drum roll
  drum: () => toy('drum',
    P.g('shell', '0 0 0', P.cyl(0.35, 0.42, 0, 0.21, 0, '#D7263D') + P.cyl(0.36, 0.02, 0, 0.43, 0, '#FFFFFF') +
      P.tor(0.36, 0.03, 0, 0.42, 0, '#F5B700') + P.tor(0.36, 0.03, 0, 0.02, 0, '#F5B700')) +
    P.g('stickL', '-0.32 0.48 0.05', P.cyl(0.02, 0.6, 0, 0.3, 0, '#8B5A2B') + P.sph(0.04, 0, 0.6, 0, '#F4E3C3'), '0 0 -40') +
    P.g('stickR', '0.32 0.48 0.05', P.cyl(0.02, 0.6, 0, 0.3, 0, '#8B5A2B') + P.sph(0.04, 0, 0.6, 0, '#F4E3C3'), '0 0 40')),
  // bounces
  ball: (c = '#009FD6') => toy('ball', P.g('body', '0 0 0',
    P.sph(0.35, 0, 0.36, 0, c) + P.tor(0.352, 0.03, 0, 0.36, 0, '#FFFFFF', '0 0 0') + P.tor(0.352, 0.03, 0, 0.36, 0, '#F5B700', '90 0 0'))),
  // spins and shines
  bigStar: () => toy('star', P.g('body', '0 0.55 0', P.star(0.42, 0, 0, 0, '#F5B700', 'class="glow"'))),
  // swings from the top and rings
  bell: () => toy('bell', P.g('swing', '0 0.82 0',
    P.cone(0.32, 0.12, 0.5, 0, -0.47, 0, '#F5B700') + P.sph(0.12, 0, -0.2, 0, '#F5B700') + P.g('clapper', '0 -0.6 0', P.sph(0.08, 0, -0.14, 0, '#E09A00')) +
    P.tor(0.1, 0.03, -0.1, -0.04, 0, '#D7263D', '0 0 30') + P.tor(0.1, 0.03, 0.1, -0.04, 0, '#D7263D', '0 0 -30'))),
  // hops and twirls
  candyCane: () => {
    let o = '';
    for (let i = 0; i < 8; i++) o += P.cyl(0.07, 0.1, 0.12, 0.05 + i * 0.1, 0, i % 2 ? '#FFFFFF' : '#D7263D');
    return toy('cane', P.g('body', '0 0 0', o + P.tor(0.14, 0.07, -0.02, 0.8, 0, '#D7263D', '0 0 0', 180)));
  },
  // swings and sparkles
  ornament: (c = '#D7263D') => toy('ornament', P.g('swing', '0 0.75 0',
    P.sph(0.3, 0, -0.43, 0, c, 'material="roughness:0.25"') + P.cyl(0.08, 0.08, 0, -0.11, 0, '#F5B700') + P.tor(0.05, 0.015, 0, -0.03, 0, '#F5B700', '0 0 0') +
    P.g('shine', '0.12 -0.3 0.24', P.star(0.08, 0, 0, 0, '#FFFFFF', 'class="glow"')).replace('class="shine"', 'class="shine" scale="0.01 0.01 0.01"'))),
};

// ---------- sound (Web Audio, no files) ----------
const SFX = {
  ctx: null,
  unlock() { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); },
  tone(f, t0, dur, type = 'sine', vol = 0.25, f2 = null) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.connect(g); g.connect(c.destination);
    const t = c.currentTime + t0;
    o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
  },
  noise(t0, dur, vol = 0.3, freq = 300) {
    const c = this.ctx; if (!c) return;
    const b = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = freq; s.buffer = b; s.connect(f); f.connect(g); g.connect(c.destination);
    g.gain.value = vol; s.start(c.currentTime + t0);
  },
  play(name) {
    const N = { C: 523, D: 587, E: 659, F: 698, G: 784, A: 880, B: 988, C2: 1047, E2: 1319, G2: 1568 };
    const tunes = {
      jingle: ['E', 'E', 'E', '-', 'E', 'E', 'E', '-', 'E', 'G', 'C', 'D', 'E'],
      found: ['C', 'E', 'G', 'C2'],
      sparkle: ['G2', 'E2', 'C2', 'G', 'E2', 'G2'],
      oops: ['E', 'C'],
      win: ['C', 'E', 'G', 'C2', '-', 'G', 'C2', 'E2', 'G2'],
    };
    const fx = {
      open: () => { this.tone(300, 0, 0.35, 'triangle', 0.2, 900); this.play('sparkle'); },
      twinkle: () => { for (let i = 0; i < 10; i++) this.tone([1568, 1760, 2093, 2349, 2637][i % 5], i * 0.18, 0.35, 'sine', 0.12); },
      boing: () => { for (let i = 0; i < 3; i++) this.tone(180, i * 0.3, 0.25, 'sine', 0.3, 520); },
      ding: () => { [0, 0.45, 0.9].forEach(t => { this.tone(1318, t, 1.2, 'sine', 0.22); this.tone(2637, t, 0.6, 'sine', 0.06); }); },
      drum: () => { for (let i = 0; i < 8; i++) { this.noise(i * 0.12, 0.12, 0.5, 400); this.tone(110, i * 0.12, 0.15, 'sine', 0.35, 70); } this.noise(1.0, 0.5, 0.6, 2500); },
      choo: () => { [0, 0.5].forEach(t => { this.tone(587, t, 0.4, 'triangle', 0.18); this.tone(740, t, 0.4, 'triangle', 0.14); }); for (let i = 0; i < 6; i++) this.noise(1.0 + i * 0.2, 0.12, 0.25, 1200); },
      whoosh: () => { this.noise(0, 1.2, 0.35, 900); this.tone(120, 0, 1.2, 'sawtooth', 0.08, 900); },
      hug: () => { this.tone(523, 0, 0.25, 'sine', 0.2, 659); this.tone(659, 0.3, 0.4, 'sine', 0.2, 523); },
      hello: () => { this.tone(392, 0, 0.2, 'triangle', 0.22); this.tone(523, 0.22, 0.3, 'triangle', 0.22); this.tone(659, 0.55, 0.35, 'triangle', 0.18); },
      hop: () => { this.tone(400, 0, 0.18, 'square', 0.08, 900); this.tone(500, 0.45, 0.18, 'square', 0.08, 1100); },
    };
    if (fx[name]) return fx[name]();
    (tunes[name] || tunes.found).forEach((n, i) => { if (n !== '-') { this.tone(N[n], i * 0.14, 0.4, 'triangle'); this.tone(N[n] * 2, i * 0.14, 0.25, 'sine', 0.08); } });
  }
};

// ---------- tap actions: every toy does its own thing ----------
function anim(el, name, spec) {
  if (!el) return;
  el.removeAttribute('animation__' + name);
  el.setAttribute('animation__' + name, spec);
}
const all = (toyEl, sel) => [...toyEl.querySelectorAll(sel)];
const ACTIONS = {
  gift(t) {
    const lid = t.querySelector('.lid'), s = t.querySelector('.surprise');
    anim(lid, 'open', 'property: rotation; from: 0 0 0; to: -115 0 0; dur: 600; easing: easeOutBack');
    const floor = t.querySelector('.floor');
    anim(floor, 'glow', 'property: material.emissiveIntensity; from: 0; to: 0.9; dur: 500; delay: 200');
    setTimeout(() => anim(floor, 'glow', 'property: material.emissiveIntensity; from: 0.9; to: 0; dur: 400'), 3100);
    anim(s, 'grow', 'property: scale; from: 0.01 0.01 0.01; to: 1 1 1; dur: 500; delay: 300; easing: easeOutBack');
    anim(s, 'rise', 'property: position; from: 0 0.25 0; to: 0 1.05 0; dur: 700; delay: 300; easing: easeOutQuad');
    anim(s, 'spin', 'property: rotation; from: 0 0 0; to: 0 720 0; dur: 2000; delay: 300; easing: easeInOutSine');
    setTimeout(() => {
      anim(s, 'grow', 'property: scale; from: 1 1 1; to: 0.01 0.01 0.01; dur: 400; easing: easeInBack');
      anim(s, 'rise', 'property: position; from: 0 1.05 0; to: 0 0.25 0; dur: 500; easing: easeInQuad');
      anim(lid, 'open', 'property: rotation; from: -115 0 0; to: 0 0 0; dur: 500; delay: 350; easing: easeOutBounce');
    }, 3000);
    SFX.play('open'); return 4000;
  },
  tree(t) {
    all(t, '.bulb').forEach((b, i) => anim(b, 'on',
      `property: material.emissiveIntensity; from: 0.05; to: 1.4; dur: ${350 + (i % 4) * 120}; delay: ${i * 60}; dir: alternate; loop: 12; easing: easeInOutSine`));
    const st = t.querySelector('.topstar');
    anim(st, 'glow', 'property: scale; from: 1 1 1; to: 1.6 1.6 1.6; dur: 500; dir: alternate; loop: 8; easing: easeInOutSine');
    anim(st, 'spin', 'property: rotation; from: 0 0 0; to: 0 720 0; dur: 4000; easing: easeInOutSine');
    SFX.play('twinkle'); return 4500;
  },
  snowman(t) {
    anim(t.querySelector('.arm'), 'wave', 'property: rotation; from: 0 0 -75; to: 0 0 5; dur: 300; dir: alternate; loop: 10; easing: easeInOutSine');
    anim(t.querySelector('.hat'), 'hop', 'property: position; from: 0 1.22 0; to: 0 1.45 0; dur: 250; dir: alternate; loop: 6; easing: easeOutQuad');
    SFX.play('hello'); return 3000;
  },
  teddy(t) {
    anim(t.querySelector('.body'), 'hug', 'property: scale; from: 1 1 1; to: 1.12 0.9 1.12; dur: 300; dir: alternate; loop: 4; easing: easeInOutSine');
    anim(t.querySelector('.body'), 'wiggle', 'property: rotation; from: 0 0 -10; to: 0 0 10; dur: 300; dir: alternate; loop: 6; easing: easeInOutSine');
    anim(t.querySelector('.armL'), 'hug', 'property: rotation; from: 0 0 0; to: 0 -60 0; dur: 300; dir: alternate; loop: 4');
    anim(t.querySelector('.armR'), 'hug', 'property: rotation; from: 0 0 0; to: 0 60 0; dur: 300; dir: alternate; loop: 4');
    SFX.play('hug'); return 2000;
  },
  train(t) {
    anim(t.querySelector('.body'), 'drive', 'property: position; from: 0 0 0; to: 0.45 0 0; dur: 1100; dir: alternate; loop: 2; easing: easeInOutSine');
    all(t, '.wheel').forEach(w => anim(w, 'roll', 'property: rotation; from: 0 0 0; to: 0 0 -720; dur: 2200; easing: easeInOutSine'));
    all(t, '.puff').forEach((p, i) => {
      anim(p, 'grow', `property: scale; from: 0.5 0.5 0.5; to: 2.2 2.2 2.2; dur: 900; delay: ${i * 350}; loop: 2; easing: easeOutQuad`);
      anim(p, 'rise', `property: position; from: -0.28 0.75 0; to: -0.4 1.25 0; dur: 900; delay: ${i * 350}; loop: 2; easing: easeOutQuad`);
      setTimeout(() => anim(p, 'grow', 'property: scale; to: 0.01 0.01 0.01; dur: 200'), 2300 + i * 350);
    });
    SFX.play('choo'); return 2800;
  },
  rocket(t) {
    anim(t.querySelector('.body'), 'fly', 'property: position; from: 0 0 0; to: 0 0.9 0; dur: 1100; dir: alternate; loop: 2; easing: easeInOutQuad');
    anim(t.querySelector('.flame'), 'fire', 'property: scale; from: 1 1 1; to: 1.6 3.2 1.6; dur: 150; dir: alternate; loop: 14; easing: easeInOutSine');
    SFX.play('whoosh'); return 2400;
  },
  drum(t) {
    anim(t.querySelector('.stickL'), 'hit', 'property: rotation; from: 0 0 -40; to: 0 0 -70; dur: 120; dir: alternate; loop: 8');
    anim(t.querySelector('.stickR'), 'hit', 'property: rotation; from: 0 0 40; to: 0 0 70; dur: 120; delay: 60; dir: alternate; loop: 8');
    anim(t.querySelector('.shell'), 'bump', 'property: scale; from: 1 1 1; to: 1.04 0.94 1.04; dur: 120; dir: alternate; loop: 8');
    SFX.play('drum'); return 1600;
  },
  ball(t) {
    anim(t.querySelector('.body'), 'bounce', 'property: position; from: 0 0 0; to: 0 0.7 0; dur: 300; dir: alternate; loop: 6; easing: easeOutQuad');
    anim(t.querySelector('.body'), 'roll', 'property: rotation; from: 0 0 0; to: 360 0 0; dur: 1800; easing: linear');
    SFX.play('boing'); return 1900;
  },
  star(t) {
    const b = t.querySelector('.body');
    anim(b, 'spin', 'property: rotation; from: 0 0 0; to: 0 1080 0; dur: 2000; easing: easeInOutCubic');
    anim(b, 'shine', 'property: scale; from: 1 1 1; to: 1.5 1.5 1.5; dur: 500; dir: alternate; loop: 4; easing: easeInOutSine');
    SFX.play('sparkle'); return 2100;
  },
  bell(t) {
    anim(t.querySelector('.swing'), 'ring', 'property: rotation; from: 0 0 -28; to: 0 0 28; dur: 320; dir: alternate; loop: 6; easing: easeInOutSine');
    setTimeout(() => anim(t.querySelector('.swing'), 'ring', 'property: rotation; to: 0 0 0; dur: 300'), 1950);
    SFX.play('ding'); return 2300;
  },
  cane(t) {
    anim(t.querySelector('.body'), 'hop', 'property: position; from: 0 0 0; to: 0 0.5 0; dur: 350; dir: alternate; loop: 4; easing: easeOutQuad');
    anim(t.querySelector('.body'), 'twirl', 'property: rotation; from: 0 0 0; to: 0 720 0; dur: 1400; easing: easeInOutSine');
    SFX.play('hop'); return 1500;
  },
  ornament(t) {
    anim(t.querySelector('.swing'), 'swing', 'property: rotation; from: 0 0 -22; to: 0 0 22; dur: 450; dir: alternate; loop: 4; easing: easeInOutSine');
    setTimeout(() => anim(t.querySelector('.swing'), 'swing', 'property: rotation; to: 0 0 0; dur: 300'), 1800);
    anim(t.querySelector('.shine'), 'shine', 'property: scale; from: 0.01 0.01 0.01; to: 2.6 2.6 2.6; dur: 300; dir: alternate; loop: 4');
    SFX.play('sparkle'); return 2200;
  },
  empty(t) {
    anim(t, 'shake', 'property: rotation; from: 0 0 -8; to: 0 0 8; dur: 90; dir: alternate; loop: 6');
    setTimeout(() => anim(t, 'shake', 'property: rotation; to: 0 0 0; dur: 100'), 600);
    SFX.play('oops'); return 800;
  },
};
const LINES = {
  gift: 'Ta-da! A star was inside!', tree: 'The lights are on!', snowman: 'Hello! Wave back!', teddy: 'A big teddy hug!',
  train: 'Choo choo!', rocket: '3, 2, 1... blast off!', drum: 'Ba-dum, ba-dum!', ball: 'Boing, boing!', star: 'Shine bright!',
  bell: 'Ding, dong!', cane: 'Hop, hop, twirl!', ornament: 'Swing and sparkle!', empty: 'Colour your code first!',
};
// effects around each toy when it is tapped (see the fx-burst component below)
const EFFECTS = {
  gift: ['confetti', 'sparkles'], tree: ['snow', 'sparkles'], snowman: ['snow'], teddy: ['hearts'], train: ['sparkles'],
  rocket: ['sparkles', 'smoke'], drum: ['notes'], ball: ['ripple', 'confetti'], star: ['bigsparkles'], bell: ['notes', 'sparkles'],
  cane: ['candy'], ornament: ['sparkles', 'snow'], empty: [],
};
function fx(toyEl, type) {
  const holder = toyEl.parentNode, e = document.createElement('a-entity');
  e.setAttribute('fx-burst', 'type: ' + type);
  holder.appendChild(e);
}

// Play the tap action of a toy. Ignores taps while it is still moving. Returns the line Bluro says, or null.
function act(toyEl) {
  if (!toyEl || toyEl.dataset.busy) return null;
  const kind = toyEl.dataset.kind, f = ACTIONS[kind]; if (!f) return null;
  toyEl.dataset.busy = '1';
  anim(toyEl, 'tappop', 'property: scale; from: 1.25 1.25 1.25; to: 1 1 1; dur: 450; easing: easeOutBack');
  (EFFECTS[kind] || []).forEach(t => fx(toyEl, t));
  const ms = f(toyEl);
  setTimeout(() => { delete toyEl.dataset.busy; }, ms || 1500);
  return LINES[kind] || null;
}

// ---------- even, friendly lighting: no part goes black at any angle ----------
AFRAME.registerComponent('soft-lit', {
  init() {
    const run = () => this.el.object3D.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const ent = o.el || (o.parent && o.parent.el);
      const m = o.material;
      m.side = AFRAME.THREE.DoubleSide;
      if ('metalness' in m) { m.metalness = 0; m.roughness = Math.max(m.roughness || 0, 0.55); }
      if (ent && ent.classList.contains('glow')) { m.needsUpdate = true; return; }
      if (m.emissive && m.color) { m.emissive.copy(m.color).multiplyScalar(0.28); m.emissiveIntensity = 1; }
      m.needsUpdate = true;
    });
    this.el.hasLoaded ? setTimeout(run) : this.el.addEventListener('loaded', () => setTimeout(run));
  }
});

// ---------- scene builder ----------
function markerHTML(id, inner, scale = 1, pos = '0 0 0') {
  scale = +(scale * 0.85).toFixed(3); // a bit smaller than the original models, so the whole toy stays on screen
  return `<a-marker type="barcode" value="${id}" id="m${id}" smooth="true" smoothCount="5" smoothTolerance="0.01" smoothThreshold="5" emitevents="true">
    <a-entity class="model" soft-lit position="${pos}" scale="${scale} ${scale} ${scale}" animation="property: rotation; to: 0 360 0; loop: true; dur: 9000; easing: linear">${inner}</a-entity>
  </a-marker>`;
}

function buildScene(markers) {
  return `<a-scene embedded vr-mode-ui="enabled: false" loading-screen="enabled: false"
      arjs="sourceType: webcam; cameraParametersUrl: data/camera_para.dat; detectionMode: mono_and_matrix; matrixCodeType: 3x3; patternRatio: 0.5; debugUIEnabled: false;"
      renderer="antialias: true; alpha: true; precision: high"
      >
      <a-entity light="type: ambient; intensity: 0.55"></a-entity>
      <a-entity light="type: hemisphere; color: #FFFFFF; groundColor: #8FA3BF; intensity: 0.5"></a-entity>
      ${markers}
      <a-entity camera><a-entity light="type: directional; intensity: 0.65" position="0.3 0.6 0"></a-entity></a-entity>
    </a-scene>`;
}

function pop(marker) {
  const m = marker.querySelector('.model');
  m.removeAttribute('animation__pop');
  m.setAttribute('animation__pop', 'property: scale; from: 1.35 1.35 1.35; to: 1 1 1; dur: 600; easing: easeOutElastic');
}

function startAR(markupFn, after) {
  document.getElementById('start').addEventListener('click', () => {
    SFX.unlock();
    document.getElementById('start').remove();
    document.getElementById('stage').innerHTML = buildScene(markupFn());
    const scene = document.querySelector('a-scene');
    scene.addEventListener('loaded', () => { fitCamera(scene); listenTaps(scene); after && after(scene); });
  }, { once: true });
}

// ---------- stop Safari from zooming the page (double tap, pinch) ----------
['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, e => e.preventDefault(), { passive: false }));
document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', e => { const now = Date.now(); if (now - lastTouchEnd < 350) e.preventDefault(); lastTouchEnd = now; }, { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });


// ---------- show the whole camera picture, never a zoomed-in crop ----------
// AR.js fills the screen by cutting the camera picture (it looks zoomed on phones and upright tablets),
// and our 3D layer covered the whole screen, so the toys could also drift off the card.
// Here the picture is fitted inside the screen, and the 3D layer is given exactly the same rectangle.
function fitCamera(scene) {
  let last = '';
  const patch = () => {
    const sys = scene.systems && scene.systems.arjs, src = sys && sys._arSession && sys._arSession.arSource;
    if (!src || !src.domElement) return setTimeout(patch, 200);
    src.onResizeElement = function () {
      const v = this.domElement, vw = v.videoWidth, vh = v.videoHeight;
      if (!vw || !vh) return;
      const W = window.innerWidth, H = window.innerHeight, s = Math.min(W / vw, H / vh);
      const w = Math.round(vw * s), h = Math.round(vh * s), l = Math.round((W - w) / 2), t = Math.round((H - h) / 2);
      Object.assign(v.style, { width: w + 'px', height: h + 'px', marginLeft: l + 'px', marginTop: t + 'px', left: '0px', top: '0px' });
      const key = [w, h, l, t].join(',');
      if (key !== last) {
        last = key;
        const st = document.getElementById('stage');
        Object.assign(st.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px', right: 'auto', bottom: 'auto' });
        if (scene.resize) scene.resize();
      }
    };
    src.copyElementSizeTo = function (el) {
      if (el === document.body) return;
      const s = this.domElement.style;
      el.style.width = s.width; el.style.height = s.height; el.style.marginLeft = s.marginLeft; el.style.marginTop = s.marginTop;
    };
    document.body.style.width = ''; document.body.style.height = ''; document.body.style.marginLeft = ''; document.body.style.marginTop = '';
  };
  patch();
}


// ---------- taps: anywhere on the camera picture; the visible toy nearest to the finger reacts ----------
const TAPS = [];
function onToyTap(marker, fn) { TAPS.push({ marker, fn }); }
function listenTaps(scene) {
  let lastTap = 0;
  const V = new AFRAME.THREE.Vector3();
  const handle = (x, y) => {
    if (Date.now() - lastTap < 350) return; lastTap = Date.now();
    const seen = TAPS.filter(t => t.marker.object3D.visible);
    if (!seen.length) return;
    const cam = scene.camera, r = scene.canvas.getBoundingClientRect();
    let best = seen[0], bestD = Infinity;
    seen.forEach(t => {
      t.marker.object3D.getWorldPosition(V); V.project(cam);
      const sx = r.left + (V.x + 1) / 2 * r.width, sy = r.top + (1 - V.y) / 2 * r.height, d = Math.hypot(sx - x, sy - y);
      if (d < bestD) { bestD = d; best = t; }
    });
    best.fn();
  };
  document.addEventListener('pointerup', e => {
    if (e.target.closest && e.target.closest('button, .overlay, .hud img.head, #start')) return;
    handle(e.clientX, e.clientY);
  });
}


// ---------- tap effects: little particles around the toy (plain three.js, removed when done) ----------
(function () {
  const T = AFRAME.THREE, rnd = (a, b) => a + Math.random() * (b - a);
  const starGeo = (r) => { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } return new T.ExtrudeGeometry(s, { depth: r * 0.3, bevelEnabled: false }).center(); };
  const heartGeo = (r) => { const s = new T.Shape(); s.moveTo(0, -r); s.bezierCurveTo(r * 1.4, -r * 0.1, r * 0.9, r * 1.1, 0, r * 0.45); s.bezierCurveTo(-r * 0.9, r * 1.1, -r * 1.4, -r * 0.1, 0, -r); return new T.ExtrudeGeometry(s, { depth: r * 0.4, bevelEnabled: false }).center(); };
  const noteMesh = (mat) => { const g = new T.Group(); const h = new T.Mesh(new T.SphereGeometry(0.045, 10, 8), mat); h.scale.set(1.25, 1, 1); const st = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, 0.2, 6), mat); st.position.set(0.045, 0.1, 0); const fl = new T.Mesh(new T.BoxGeometry(0.06, 0.025, 0.01), mat); fl.position.set(0.07, 0.19, 0); fl.rotation.z = -0.5; g.add(h, st, fl); return g; };
  const mat = (c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, transparent: true });
  const PAL = ['#FF3B4E', '#FFD23F', '#28C4FF', '#3DDC84', '#FF8FB1', '#B388FF'];
  // each type: how many, how long (s), and how to make one particle {mesh, p (start), v (speed), g (gravity), spin, delay, sway}
  const TYPES = {
    confetti: { n: 40, dur: 2.0, make: () => ({ mesh: new T.Mesh(new T.BoxGeometry(0.07, 0.07, 0.012), mat(PAL[Math.floor(Math.random() * 6)])), p: [rnd(-0.15, 0.15), 0.7, rnd(-0.15, 0.15)], v: [rnd(-1.1, 1.1), rnd(1.4, 2.4), rnd(-1.1, 1.1)], g: -3.2, spin: [rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)], delay: rnd(0, 0.15) }) },
    candy: { n: 34, dur: 2.0, make: (i) => ({ mesh: new T.Mesh(new T.BoxGeometry(0.07, 0.07, 0.012), mat(i % 2 ? '#FFFFFF' : '#E8203A')), p: [0, 0.9, 0], v: [rnd(-1, 1), rnd(1.3, 2.2), rnd(-1, 1)], g: -3.2, spin: [rnd(-9, 9), rnd(-9, 9), 0], delay: rnd(0, 0.2) }) },
    snow: { n: 45, dur: 2.8, make: () => { const a = rnd(0, 6.3), r = rnd(0.15, 1.0); return { mesh: new T.Mesh(new T.SphereGeometry(rnd(0.025, 0.045), 8, 6), mat('#FFFFFF')), p: [Math.cos(a) * r, rnd(1.8, 2.4), Math.sin(a) * r], v: [0, rnd(-1.0, -0.7), 0], g: 0, sway: rnd(0.05, 0.15), delay: rnd(0, 0.9) }; } },
    sparkles: { n: 22, dur: 1.5, make: () => { const a = rnd(0, 6.3); return { mesh: new T.Mesh(starGeo(rnd(0.05, 0.08)), mat(Math.random() < 0.6 ? '#FFD23F' : '#FFFFFF')), p: [0, rnd(0.4, 0.9), 0], v: [Math.cos(a) * rnd(0.6, 1.1), rnd(0.2, 0.8), Math.sin(a) * rnd(0.6, 1.1)], g: -0.6, spin: [0, rnd(4, 9), rnd(-3, 3)], delay: rnd(0, 0.3) }; } },
    bigsparkles: { n: 30, dur: 1.8, make: () => { const a = rnd(0, 6.3); return { mesh: new T.Mesh(starGeo(rnd(0.07, 0.11)), mat(Math.random() < 0.7 ? '#FFD23F' : '#FFFFFF')), p: [0, 0.55, 0], v: [Math.cos(a) * rnd(0.8, 1.4), rnd(-0.4, 0.9), Math.sin(a) * rnd(0.8, 1.4)], g: 0, spin: [0, rnd(4, 9), rnd(-3, 3)], delay: rnd(0, 0.4) }; } },
    hearts: { n: 14, dur: 2.4, make: () => ({ mesh: new T.Mesh(heartGeo(rnd(0.06, 0.09)), mat(Math.random() < 0.6 ? '#FF3B6B' : '#FF8FB1')), p: [rnd(-0.4, 0.4), rnd(0.4, 0.8), rnd(-0.3, 0.3)], v: [0, rnd(0.28, 0.45), 0], g: 0, sway: rnd(0.08, 0.16), delay: rnd(0, 0.6) }) },
    notes: { n: 12, dur: 2.4, make: () => ({ mesh: noteMesh(mat(['#1B2A5C', '#E8203A', '#0F8F5A', '#7B4FD6'][Math.floor(Math.random() * 4)])), p: [rnd(-0.45, 0.45), rnd(0.5, 0.8), rnd(-0.3, 0.3)], v: [0, rnd(0.3, 0.5), 0], g: 0, sway: rnd(0.08, 0.15), delay: rnd(0, 0.7) }) },
    smoke: { n: 16, dur: 1.8, make: () => { const a = rnd(0, 6.3); return { mesh: new T.Mesh(new T.SphereGeometry(rnd(0.08, 0.13), 10, 8), mat('#E6E9EE')), p: [0, 0.05, 0], v: [Math.cos(a) * rnd(0.5, 0.9), rnd(0, 0.15), Math.sin(a) * rnd(0.5, 0.9)], g: 0, grow: 2.2, delay: rnd(0, 0.2) }; } },
    ripple: { n: 3, dur: 1.9, make: (i) => ({ mesh: new T.Mesh(new T.TorusGeometry(0.35, 0.025, 8, 40), mat(['#28C4FF', '#FFFFFF', '#FFD23F'][i])), p: [0, 0.03, 0], v: [0, 0, 0], g: 0, rotX: Math.PI / 2, grow: 3.2, delay: i * 0.6 }) },
  };
  AFRAME.registerComponent('fx-burst', {
    schema: { type: { default: 'sparkles' } },
    init() {
      const spec = TYPES[this.data.type] || TYPES.sparkles;
      this.dur = spec.dur; this.age = 0; this.parts = [];
      for (let i = 0; i < spec.n; i++) {
        const q = spec.make(i); q.mesh.visible = false;
        if (q.rotX) q.mesh.rotation.x = q.rotX;
        this.el.object3D.add(q.mesh); this.parts.push(q);
      }
    },
    tick(t, dtMs) {
      const dt = Math.min(dtMs / 1000, 0.05); this.age += dt;
      for (const q of this.parts) {
        const tt = this.age - q.delay, life = this.dur - q.delay;
        if (tt < 0) continue;
        const m = q.mesh; m.visible = true;
        const sway = q.sway ? Math.sin(tt * 5 + q.delay * 10) * q.sway : 0;
        m.position.set(q.p[0] + q.v[0] * tt + sway, q.p[1] + q.v[1] * tt + 0.5 * q.g * tt * tt, q.p[2] + q.v[2] * tt);
        if (q.spin) { m.rotation.x += q.spin[0] * dt; m.rotation.y += q.spin[1] * dt; m.rotation.z += q.spin[2] * dt; }
        const k = tt / life, base = q.grow ? 0.3 + q.grow * k : 1;
        const s = base * Math.min(1, tt / 0.15) * (k > 0.75 ? Math.max(0.01, (1 - k) / 0.25) : 1);
        m.scale.set(s, s, s);
        if (q.grow) m.material.opacity = Math.max(0, 1 - k);
      }
      if (this.age > this.dur + 0.1) {
        this.parts.forEach(q => { q.mesh.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); });
        this.el.parentNode && this.el.parentNode.removeChild(this.el);
      }
    },
  });
})();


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
const applyH = (h, x, y) => { const w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };

// find the 4 black corner brackets near where the marker says they should be.
// pred = predicted OUTER corners of the brackets (TL, TR, BR, BL) in the picture; returns the found outer corners, or null
function findFrame(lum, W, H, pred, expectArea, avoid) {
  const inAvoid = (x, y) => { let s = 0; for (let i = 0; i < 4; i++) { const a = avoid[i], b = avoid[(i + 1) % 4]; const cr = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (cr !== 0) { if (s === 0) s = Math.sign(cr); else if (Math.sign(cr) !== s) return false; } } return true; };
  const cx = pred.reduce((a, p) => a + p[0], 0) / 4, cy = pred.reduce((a, p) => a + p[1], 0) / 4;
  const side = Math.hypot(pred[1][0] - pred[0][0], pred[1][1] - pred[0][1]), R = Math.max(30, Math.round(side * 0.3));
  const out = [];
  for (let k = 0; k < 4; k++) {
    const [px, py] = pred[k], x0 = Math.max(0, Math.round(px - R)), y0 = Math.max(0, Math.round(py - R)), x1 = Math.min(W - 1, Math.round(px + R)), y1 = Math.min(H - 1, Math.round(py + R));
    if (x1 - x0 < 10 || y1 - y0 < 10) return null;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, lab = new Int32Array(bw * bh);
    let best = null, nextId = 1;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const li = (y - y0) * bw + (x - x0);
      if (lab[li] || lum[y * W + x] > 80 || inAvoid(x, y)) continue;
      // flood fill one dark blob
      const id = nextId++, stack = [li]; lab[li] = id; const pix = [];
      while (stack.length) {
        const q = stack.pop(), qx = q % bw, qy = (q / bw) | 0; pix.push(q);
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = qx + ax, ny = qy + ay; if (nx < 0 || ny < 0 || nx >= bw || ny >= bh) continue;
          const ni = ny * bw + nx; if (lab[ni] || lum[(ny + y0) * W + nx + x0] > 80 || inAvoid(nx + x0, ny + y0)) continue;
          lab[ni] = id; stack.push(ni);
        }
      }
      // the blob closest to the size of a bracket (not a tiny eye, not a big black colouring)
      if (pix.length > expectArea * 0.25 && (!best || Math.abs(Math.log(pix.length / expectArea)) < Math.abs(Math.log(best.length / expectArea)))) best = pix;
    }
    if (!best || best.length < expectArea * 0.25) { window.__frameWhy = 'corner ' + k + ' blob ' + (best ? best.length : 0) + '/' + Math.round(expectArea); return null; }
    // the outer corner = the blob pixel furthest out, away from the middle of the page
    const dx = px - cx, dy = py - cy, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    let bp = null, bd = -1e9;
    for (const q of best) { const qx = q % bw + x0, qy = ((q / bw) | 0) + y0, d = qx * ux + qy * uy; if (d > bd) { bd = d; bp = [qx, qy]; } }
    out.push([bp[0] + ux * 0.5, bp[1] + uy * 0.5]);
  }
  return out;
}

function startColouring(scene) {
  const T = AFRAME.THREE, V = new T.Vector3();
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d', { willReadFrequently: true });
  let W = 640, H = 480;
  const state = {};   // code -> { regions: {name: {meshes, cur:[r,g,b]}} }
  const meshesFor = (code, mk) => {
    if (state[code]) return state[code];
    const map = COLOUR_PAGES[code].paint, regions = {};
    Object.keys(map).forEach(r => regions[r] = { meshes: [], cur: null });
    mk.querySelector('.model').object3D.traverse(o => {
      if (!o.isMesh || !o.material || !o.material.color) return;
      const hex = o.userData.origHex || (o.userData.origHex = o.material.color.getHexString());
      const ent = o.el || (o.parent && o.parent.el);
      if (ent && ent.closest && ent.closest('.surprise')) return;   // the gift's hidden star keeps its gold
      if (ent && ent.classList && ent.classList.contains('inner') && regions.box) { o.userData.shade = 0.45; regions.box.meshes.push(o); return; }
      for (const r of Object.keys(map)) if (map[r].includes(hex)) regions[r].meshes.push(o);
    });
    return (state[code] = { regions });
  };
  const toPx = (mk, x, z) => { V.set(x, 0, z); mk.object3D.localToWorld(V); V.project(scene.camera); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * H]; };
  const read = (img, px, py, r0) => {
    const x0 = Math.round(px), y0 = Math.round(py); let s = [0, 0, 0], n = 0;
    for (let y = y0 - r0; y <= y0 + r0; y++) for (let x = x0 - r0; x <= x0 + r0; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue; const i = (y * W + x) * 4; s[0] += img[i]; s[1] += img[i + 1]; s[2] += img[i + 2]; n++;
    }
    return n ? s.map(a => a / n) : null;
  };
  const toColour = (raw, white) => {
    let c = raw.map((a, i) => Math.min(255, a / Math.max(40, white[i]) * 245));
    const mx = Math.max(...c), mn = Math.min(...c);
    if (mn > 185 && mx - mn < 40) return null;                       // not coloured: paper white
    const avg = (c[0] + c[1] + c[2]) / 3;                            // a little more vivid, like felt pens
    return c.map(a => Math.max(0, Math.min(255, avg + (a - avg) * 1.35)));
  };
  const F = PAGE.frame, t2 = F.thick / 2, frameCm = [[F.x0 - t2, F.y0 - t2], [F.x1 + t2, F.y0 - t2], [F.x1 + t2, F.y1 + t2], [F.x0 - t2, F.y1 + t2]], frameMk = frameCm.map(p => cmToMarker(...p));   // outer corners of the brackets
  window.__colourDebug = {};
  let last = 0;
  const loop = (t) => {
    requestAnimationFrame(loop);
    if (t - last < 180) return; last = t;
    const video = document.querySelector('video'); if (!video || !video.videoWidth) return;
    const live = Object.keys(COLOUR_PAGES).map(code => [code, document.getElementById('m' + code)]).filter(([, mk]) => mk && mk.object3D.visible);
    if (!live.length) return;
    W = video.videoWidth; H = video.videoHeight; if (cv.width !== W) { cv.width = W; cv.height = H; }
    ctx.drawImage(video, 0, 0, W, H);
    const img = ctx.getImageData(0, 0, W, H).data;
    const lum = new Uint8Array(W * H); for (let i = 0, j = 0; j < lum.length; i += 4, j++) lum[j] = (img[i] * 3 + img[i + 1] * 5 + img[i + 2] * 2) / 10;
    scene.camera.updateMatrixWorld();
    live.forEach(([code, mk]) => {
      const st = meshesFor(code, mk), page = COLOUR_PAGES[code];
      // marker corners in the picture -> where the page is
      const mkPx = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, z]) => toPx(mk, x, z));
      const Hm = homography([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]], mkPx);
      const pred = frameMk.map(([x, z]) => applyH(Hm, x, z));
      const side = Math.hypot(pred[1][0] - pred[0][0], pred[1][1] - pred[0][1]), cmPx = side / (F.x1 - F.x0 + F.thick);
      const thickPx = F.thick * cmPx, armPx = (F.arm * (F.x1 - F.x0) + F.thick / 2) * cmPx;
      const mkC = mkPx.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]), avoid = mkPx.map(p => [mkC[0] + (p[0] - mkC[0]) * 1.12, mkC[1] + (p[1] - mkC[1]) * 1.12]);
      const found = findFrame(lum, W, H, pred, 2 * armPx * thickPx, avoid);
      const Hd = found ? homography(frameMk, found) : Hm;
      window.__colourDebug = { code, frame: !!found, found, pred, Hd, W, H };
      const white = read(img, ...applyH(Hm, 1 / 6, 1 / 6), 3);       // the marker square that is always white
      if (!white) return;
      const r0 = Math.max(2, Math.round(thickPx * 0.45));
      for (const [r, pts] of Object.entries(page.sample)) {
        const reg = st.regions[r]; if (!reg || !reg.meshes.length) continue;
        const got = pts.map(([u, v]) => { const p = applyH(Hd, ...drawToMarker(u, v)); return read(img, p[0], p[1], r0); }).filter(Boolean).map(x => toColour(x, white));
        if (!got.length) continue;
        const coloured = got.filter(Boolean);
        const target = coloured.length >= Math.max(1, got.length / 3) ? [0, 1, 2].map(i => coloured.reduce((a, c) => a + c[i], 0) / coloured.length) : [255, 255, 255];
        reg.cur = reg.cur ? reg.cur.map((a, i) => a + (target[i] - a) * 0.4) : target;
        reg.meshes.forEach(m => {
          const k = m.userData.shade || 1;
          m.material.color.setRGB(reg.cur[0] / 255 * k, reg.cur[1] / 255 * k, reg.cur[2] / 255 * k);
          if (m.material.emissive && !m.userData.shade) m.material.emissive.copy(m.material.color).multiplyScalar(0.28);
        });
      }
    });
  };
  requestAnimationFrame(loop);
}
