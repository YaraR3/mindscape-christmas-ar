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
  cone: (rb, rt, h, x, y, z, c, rot = '0 0 0') => `<a-cone radius-bottom="${rb}" radius-top="${rt}" height="${h}" position="${x} ${y} ${z}" rotation="${rot}" color="${c}" segments-radial="24"></a-cone>`,
  tor: (r, t, x, y, z, c, rot = '90 0 0', arc = 360) => `<a-torus radius="${r}" radius-tubular="${t}" arc="${arc}" position="${x} ${y} ${z}" rotation="${rot}" color="${c}" segments-tubular="32"></a-torus>`,
  star: (r, x, y, z, c = '#F5B700') => `<a-entity star-geo="r:${r}; color:${c}" position="${x} ${y} ${z}"></a-entity>`,
};

// ---------- models ----------
const MODELS = {
  gift: (c = '#D7263D', rib = '#F5B700') =>
    P.box(0.7, 0.55, 0.7, 0, 0.275, 0, c) + P.box(0.78, 0.14, 0.78, 0, 0.6, 0, c) +
    P.box(0.14, 0.7, 0.72, 0, 0.35, 0, rib) + P.box(0.72, 0.7, 0.14, 0, 0.35, 0, rib) +
    P.tor(0.13, 0.04, -0.12, 0.74, 0, rib, '0 0 30') + P.tor(0.13, 0.04, 0.12, 0.74, 0, rib, '0 0 -30'),
  openBox: () =>
    P.box(0.7, 0.05, 0.7, 0, 0.03, 0, '#C9B79C') + P.box(0.7, 0.4, 0.05, 0, 0.2, 0.33, '#C9B79C') + P.box(0.7, 0.4, 0.05, 0, 0.2, -0.33, '#C9B79C') +
    P.box(0.05, 0.4, 0.7, 0.33, 0.2, 0, '#C9B79C') + P.box(0.05, 0.4, 0.7, -0.33, 0.2, 0, '#C9B79C'),
  snowman: (scarf = '#D7263D') =>
    P.sph(0.3, 0, 0.3, 0, '#FFFFFF') + P.sph(0.22, 0, 0.74, 0, '#FFFFFF') + P.sph(0.16, 0, 1.08, 0, '#FFFFFF') +
    P.cone(0.04, 0.0, 0.18, 0, 1.08, 0.22, '#F28C28', '90 0 0') +
    P.sph(0.025, -0.06, 1.13, 0.14, '#222') + P.sph(0.025, 0.06, 1.13, 0.14, '#222') +
    P.sph(0.03, 0, 0.8, 0.21, '#222') + P.sph(0.03, 0, 0.68, 0.22, '#222') +
    P.tor(0.15, 0.04, 0, 0.94, 0, scarf) +
    P.cyl(0.2, 0.03, 0, 1.22, 0, '#222') + P.cyl(0.12, 0.2, 0, 1.33, 0, '#222') +
    P.cyl(0.02, 0.45, -0.38, 0.85, 0, '#8B5A2B', '0 0 60') + P.cyl(0.02, 0.45, 0.38, 0.85, 0, '#8B5A2B', '0 0 -60'),
  tree: (withStar = true) => {
    let o = P.cyl(0.08, 0.2, 0, 0.1, 0, '#8B5A2B') + P.cone(0.48, 0.05, 0.55, 0, 0.45, 0, '#1E8A4C') +
      P.cone(0.38, 0.04, 0.5, 0, 0.78, 0, '#146B39') + P.cone(0.27, 0.0, 0.45, 0, 1.06, 0, '#1E8A4C');
    const cols = ['#D7263D', '#F5B700', '#009FD6', '#FFFFFF', '#F7A8B8'];
    for (let i = 0; i < 14; i++) {
      const t = i / 14, y = 0.3 + t * 0.85, r = 0.42 * (1 - t * 0.8), a = i * 2.4;
      o += P.sph(0.035, (Math.cos(a) * r).toFixed(3), y.toFixed(3), (Math.sin(a) * r).toFixed(3), cols[i % 5], `material="emissive:${cols[i % 5]}; emissiveIntensity:0.6"`);
    }
    if (withStar) o += P.star(0.14, 0, 1.38, 0);
    return o;
  },
  teddy: () =>
    P.sph(0.28, 0, 0.3, 0, '#A86C3C') + P.sph(0.2, 0, 0.7, 0, '#A86C3C') + P.sph(0.07, -0.15, 0.86, 0, '#A86C3C') + P.sph(0.07, 0.15, 0.86, 0, '#A86C3C') +
    P.sph(0.08, 0, 0.66, 0.16, '#E9C9A3') + P.sph(0.03, 0, 0.69, 0.23, '#222') + P.sph(0.025, -0.07, 0.76, 0.17, '#222') + P.sph(0.025, 0.07, 0.76, 0.17, '#222') +
    P.sph(0.1, -0.28, 0.4, 0.05, '#A86C3C') + P.sph(0.1, 0.28, 0.4, 0.05, '#A86C3C') + P.sph(0.11, -0.15, 0.06, 0.12, '#A86C3C') + P.sph(0.11, 0.15, 0.06, 0.12, '#A86C3C') +
    P.tor(0.12, 0.03, 0, 0.52, 0, '#D7263D'),
  train: () =>
    P.box(0.9, 0.12, 0.4, 0, 0.16, 0, '#222') + P.cyl(0.15, 0.5, -0.12, 0.37, 0, '#D7263D', '0 0 90') +
    P.box(0.3, 0.45, 0.42, 0.28, 0.44, 0, '#1E8A4C') + P.box(0.36, 0.05, 0.48, 0.28, 0.69, 0, '#222') +
    P.cyl(0.05, 0.2, -0.28, 0.6, 0, '#222') + P.box(0.12, 0.12, 0.43, 0.28, 0.5, 0, '#9FD3F2') +
    [-0.3, -0.05, 0.25].map(x => P.cyl(0.09, 0.44, x, 0.1, 0, '#F5B700', '90 0 0')).join(''),
  rocket: () =>
    P.cyl(0.17, 0.75, 0, 0.5, 0, '#F4F6F8') + P.cone(0.17, 0, 0.35, 0, 1.05, 0, '#D7263D') +
    P.cyl(0.08, 0.04, 0, 0.62, 0.16, '#009FD6', '90 0 0') +
    [0, 120, 240].map(a => `<a-entity rotation="0 ${a} 0">${P.box(0.04, 0.3, 0.22, 0, 0.2, 0.2, '#D7263D')}</a-entity>`).join('') +
    P.cone(0.1, 0.04, 0.16, 0, 0.06, 0, '#F28C28', '180 0 0'),
  drum: () =>
    P.cyl(0.35, 0.42, 0, 0.21, 0, '#D7263D') + P.cyl(0.36, 0.02, 0, 0.43, 0, '#FFFFFF') +
    P.tor(0.36, 0.03, 0, 0.42, 0, '#F5B700') + P.tor(0.36, 0.03, 0, 0.02, 0, '#F5B700') +
    P.cyl(0.02, 0.6, -0.1, 0.6, 0.05, '#8B5A2B', '0 0 40') + P.cyl(0.02, 0.6, 0.1, 0.6, 0.05, '#8B5A2B', '0 0 -40'),
  ball: (c = '#009FD6') => P.sph(0.35, 0, 0.36, 0, c) + P.tor(0.352, 0.03, 0, 0.36, 0, '#FFFFFF', '0 0 0') + P.tor(0.352, 0.03, 0, 0.36, 0, '#F5B700', '90 0 0'),
  bigStar: () => P.star(0.42, 0, 0.55, 0),
  bell: () =>
    P.cone(0.32, 0.12, 0.5, 0, 0.35, 0, '#F5B700') + P.sph(0.12, 0, 0.62, 0, '#F5B700') + P.sph(0.08, 0, 0.08, 0, '#E09A00') +
    P.tor(0.1, 0.03, -0.1, 0.78, 0, '#D7263D', '0 0 30') + P.tor(0.1, 0.03, 0.1, 0.78, 0, '#D7263D', '0 0 -30'),
  candyCane: () => {
    let o = '';
    for (let i = 0; i < 8; i++) o += P.cyl(0.07, 0.1, 0.12, 0.05 + i * 0.1, 0, i % 2 ? '#FFFFFF' : '#D7263D');
    return o + P.tor(0.14, 0.07, -0.02, 0.8, 0, '#D7263D', '0 0 0', 180);
  },
  ornament: (c = '#D7263D') => P.sph(0.3, 0, 0.32, 0, c, 'material="metalness:0.4; roughness:0.3"') + P.cyl(0.08, 0.08, 0, 0.64, 0, '#F5B700') + P.tor(0.05, 0.015, 0, 0.72, 0, '#F5B700', '0 0 0'),
};

// ---------- sound (Web Audio, no files) ----------
const SFX = {
  ctx: null,
  unlock() { if (!this.ctx) this.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (this.ctx.state === 'suspended') this.ctx.resume(); },
  tone(f, t0, dur, type = 'sine', vol = 0.25) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f; o.connect(g); g.connect(c.destination);
    const t = c.currentTime + t0; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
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
    (tunes[name] || tunes.found).forEach((n, i) => { if (n !== '-') { this.tone(N[n], i * 0.14, 0.4, 'triangle'); this.tone(N[n] * 2, i * 0.14, 0.25, 'sine', 0.08); } });
  }
};

// ---------- scene builder ----------
function markerHTML(id, inner, scale = 1) {
  return `<a-marker type="barcode" value="${id}" id="m${id}" smooth="true" smoothCount="5" smoothTolerance="0.01" smoothThreshold="5" emitevents="true">
    <a-entity class="model" scale="${scale} ${scale} ${scale}" animation="property: rotation; to: 0 360 0; loop: true; dur: 9000; easing: linear">${inner}</a-entity>
    <a-box class="clickable" width="1.4" height="1.6" depth="1.4" position="0 0.8 0" material="opacity: 0; transparent: true; depthWrite: false"></a-box>
  </a-marker>`;
}

function buildScene(markers) {
  return `<a-scene embedded vr-mode-ui="enabled: false" loading-screen="enabled: false"
      arjs="sourceType: webcam; cameraParametersUrl: data/camera_para.dat; detectionMode: mono_and_matrix; matrixCodeType: 3x3; patternRatio: 0.5; debugUIEnabled: false;"
      renderer="logarithmicDepthBuffer: true; antialias: true; alpha: true; precision: medium"
      cursor="rayOrigin: mouse; fuse: false" raycaster="objects: .clickable">
      <a-entity light="type: ambient; intensity: 0.8"></a-entity>
      <a-entity light="type: directional; intensity: 0.7" position="1 3 2"></a-entity>
      ${markers}
      <a-entity camera></a-entity>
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
    scene.addEventListener('loaded', () => after && after(scene));
  }, { once: true });
}
