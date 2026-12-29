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
  // small spheres (eyes, buttons, berries) need far fewer triangles
  sph: (r, x, y, z, c, extra = '') => `<a-sphere radius="${r}" position="${x} ${y} ${z}" color="${c}" ${/segments-width/.test(extra) ? '' : r < 0.06 ? 'segments-width="10" segments-height="8"' : 'segments-width="20" segments-height="14"'} ${extra}></a-sphere>`,
  cyl: (r, h, x, y, z, c, rot = '0 0 0', extra = '') => `<a-cylinder radius="${r}" height="${h}" position="${x} ${y} ${z}" rotation="${rot}" color="${c}" segments-radial="24" ${extra}></a-cylinder>`,
  cone: (rb, rt, h, x, y, z, c, rot = '0 0 0', extra = '') => `<a-cone radius-bottom="${rb}" radius-top="${rt}" height="${h}" position="${x} ${y} ${z}" rotation="${rot}" color="${c}" segments-radial="24" ${extra}></a-cone>`,
  tor: (r, t, x, y, z, c, rot = '90 0 0', arc = 360) => `<a-torus radius="${r}" radius-tubular="${t}" arc="${arc}" position="${x} ${y} ${z}" rotation="${rot}" color="${c}" segments-tubular="32"></a-torus>`,
  ell: (rx, ry, rz, x, y, z, c, extra = '') => `<a-sphere radius="1" scale="${rx} ${ry} ${rz}" position="${x} ${y} ${z}" color="${c}" ${Math.max(rx, ry, rz) < 0.06 ? 'segments-width="10" segments-height="8"' : 'segments-width="18" segments-height="12"'} ${extra}></a-sphere>`,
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
    // No two faces ever touch: every layer keeps a hair's gap from its neighbour, so nothing flickers on an iPad.
    const Wd = 0.7, Ht = 0.55, t1 = 0.03, t2 = 0.024, g = 0.004, e = 0.004, o = Wd / 2, dk = shade(c, 0.45);
    const a = o - t1 - g;                       // the outside of the dark lining
    const lb = 0.052, lt = Ht - 0.006, lh = lt - lb, ly = (lb + lt) / 2;
    const inner = (w, h, d, x, y, z, extra = '') => P.box(w, h, d, x, y, z, dk, 'class="inner' + extra);
    return toy('gift',
      // bottom (inside the walls), front and back walls (full width), side walls (between them, not touching)
      inner(Wd - 2 * t1 - 2 * e, 0.03, Wd - 2 * t1 - 2 * e, 0, 0.015, 0, '"') +
      P.box(Wd, Ht, t1, 0, Ht / 2, o - t1 / 2, c) + P.box(Wd, Ht, t1, 0, Ht / 2, -o + t1 / 2, c) +
      P.box(t1, Ht, Wd - 2 * t1 - 2 * e, o - t1 / 2, Ht / 2, 0, c) + P.box(t1, Ht, Wd - 2 * t1 - 2 * e, -o + t1 / 2, Ht / 2, 0, c) +
      // the dark lining, a little inside the walls; the side pieces stop short of the front and back pieces
      inner(2 * a, lh, t2, 0, ly, a - t2 / 2, '"') + inner(2 * a, lh, t2, 0, ly, -a + t2 / 2, '"') +
      inner(t2, lh, 2 * (a - t2 - e), a - t2 / 2, ly, 0, '"') + inner(t2, lh, 2 * (a - t2 - e), -a + t2 / 2, ly, 0, '"') +
      // the floor that glows when the lid opens: above the bottom, inside the lining
      P.box(2 * (a - t2) - 0.003, 0.014, 2 * (a - t2) - 0.003, 0, 0.044, 0, dk, `class="inner glow floor" material="color:${dk}; emissive:#FFD23F; emissiveIntensity:0"`) +
      // ribbon only on the outside faces (a hair away from the walls)
      P.box(0.14, Ht, 0.012, 0, Ht / 2, o + 0.007, rib) + P.box(0.14, Ht, 0.012, 0, Ht / 2, -o - 0.007, rib) +
      P.box(0.012, Ht, 0.14, o + 0.007, Ht / 2, 0, rib) + P.box(0.012, Ht, 0.14, -o - 0.007, Ht / 2, 0, rib) +
      // a little gift tag hanging on the front
      P.box(0.13, 0.085, 0.008, 0.21, 0.36, o + 0.008, '#FFFDF4', 'rotation="0 0 -12"') + P.cyl(0.006, 0.12, 0.13, 0.43, o + 0.008, '#C8A24A', '0 0 55') +
      P.sph(0.012, 0.165, 0.38, o + 0.014, '#C8A24A') +
      P.g('surprise', '0 0.25 0', P.star(0.2, 0, 0, 0, '#F5B700', 'class="glow"'), '0 0 0').replace('class="surprise"', 'class="surprise" scale="0.01 0.01 0.01" visible="false"') +
      // the lid rests just above the walls
      P.g('lid', '0 0.553 -0.39',
        P.box(0.78, 0.14, 0.78, 0, 0.07, 0.39, c) + P.box(0.14, 0.176, 0.83, 0, 0.07, 0.39, rib) + P.box(0.83, 0.174, 0.14, 0, 0.07, 0.39, rib) +
        // a big bow: two loops, two tails and a knot
        P.ell(0.15, 0.09, 0.05, -0.13, 0.24, 0.39, rib, 'rotation="0 0 25"') + P.ell(0.15, 0.09, 0.05, 0.13, 0.24, 0.39, rib, 'rotation="0 0 -25"') +
        P.box(0.06, 0.014, 0.2, -0.07, 0.165, 0.5, rib, 'rotation="0 25 0"') + P.box(0.06, 0.014, 0.2, 0.07, 0.165, 0.5, rib, 'rotation="0 -25 0"') +
        P.sph(0.055, 0, 0.215, 0.39, rib)));
  },
  openBox: () => toy('empty',
    P.box(0.7, 0.05, 0.7, 0, 0.03, 0, '#C9B79C') + P.box(0.7, 0.4, 0.05, 0, 0.2, 0.33, '#C9B79C') + P.box(0.7, 0.4, 0.05, 0, 0.2, -0.33, '#C9B79C') +
    P.box(0.05, 0.4, 0.7, 0.33, 0.2, 0, '#C9B79C') + P.box(0.05, 0.4, 0.7, -0.33, 0.2, 0, '#C9B79C')),
  // waves his right arm and his hat hops
  snowman: (scarf = '#D7263D') => {
    const coal = (x, y, z, r = 0.022) => P.sph(r, x, y, z, '#222');
    let smile = '';
    for (let i = 0; i < 5; i++) { const a = Math.PI * (1.2 + i * 0.15); smile += coal((Math.cos(a) * 0.07).toFixed(3), (1.03 + Math.sin(a) * 0.04 + 0.04).toFixed(3), (0.158 - Math.abs(i - 2) * 0.012).toFixed(3), 0.015); }
    const twigs = (side) => P.cyl(0.012, 0.12, side * 0.04, 0.33, 0, '#8B5A2B', `0 0 ${side * 40}`) + P.cyl(0.012, 0.1, -side * 0.035, 0.24, 0, '#8B5A2B', `0 0 ${-side * 40}`);
    // three balls in their own groups so he can melt and be built again, ball by ball
    return toy('snowman',
      P.g('ball1', '0 0 0', P.sph(0.3, 0, 0.3, 0, '#FFFFFF') + coal(0, 0.42, 0.29, 0.032)) +
      P.g('ball2', '0 0 0', P.sph(0.22, 0, 0.74, 0, '#FFFFFF') + coal(0, 0.84, 0.205, 0.03) + coal(0, 0.72, 0.22, 0.03) +
        // scarf with two hanging ends
        P.tor(0.15, 0.042, 0, 0.91, 0, scarf) + P.box(0.07, 0.24, 0.035, 0.07, 0.77, 0.18, scarf, 'rotation="10 0 -8"') + P.box(0.07, 0.2, 0.035, 0.13, 0.79, 0.15, scarf, 'rotation="10 0 12"') +
        // stick arms with little twigs
        P.g('', '-0.18 0.78 0', P.cyl(0.02, 0.45, 0, 0.225, 0, '#8B5A2B') + twigs(-1), '0 0 60') +
        P.g('arm', '0.18 0.78 0', P.cyl(0.02, 0.45, 0, 0.225, 0, '#8B5A2B') + twigs(1), '0 0 -60')) +
      // head: coal eyes with a shine, coal smile
      P.g('ball3', '0 0 0', P.sph(0.16, 0, 1.08, 0, '#FFFFFF') +
        coal(-0.06, 1.14, 0.135, 0.026) + coal(0.06, 1.14, 0.135, 0.026) + P.sph(0.008, -0.052, 1.15, 0.16, '#F8F8F8') + P.sph(0.008, 0.068, 1.15, 0.16, '#F8F8F8') +
        smile + P.g('mouth', '0 1.035 0.145', P.ell(0.07, 0.045, 0.035, 0, 0, 0, '#3A1414')).replace('class="mouth"', 'class="mouth" scale="1 0.05 1"')) +
      // carrot nose
      P.g('nose', '0 1.08 0.23', P.cone(0.04, 0.0, 0.2, 0, 0, 0, '#F28C28', '90 0 0')) +
      // top hat with a red band and a holly leaf
      P.g('hat', '0 1.22 0', P.cyl(0.2, 0.03, 0, 0, 0, '#2B2B2B') + P.cyl(0.12, 0.2, 0, 0.11, 0, '#2B2B2B') + P.cyl(0.123, 0.045, 0, 0.04, 0, '#C8102E') +
        P.ell(0.04, 0.018, 0.012, 0.07, 0.05, 0.1, '#1E8A4C', 'rotation="0 0 30"') + P.sph(0.016, 0.04, 0.06, 0.115, '#E8203A')) +
      // the puddle he becomes in the sun (hidden until then)
      P.cyl(0.55, 0.012, 0, 0.006, 0, '#CFEFFF', '0 0 0', 'class="puddle" scale="0.01 1 0.01"'));
  },
  // the lights are off until you tap: then they switch on and twinkle
  tree: (withStar = true) => {
    let o = P.cone(0.17, 0.13, 0.18, 0, 0.09, 0, '#C8102E') + P.tor(0.17, 0.018, 0, 0.18, 0, '#F5B700') +   // red pot with a gold rim
      P.cyl(0.07, 0.12, 0, 0.22, 0, '#8B5A2B') +
      P.cone(0.48, 0.05, 0.55, 0, 0.5, 0, '#1E8A4C') + P.cone(0.38, 0.04, 0.5, 0, 0.83, 0, '#146B39') + P.cone(0.27, 0.0, 0.45, 0, 1.11, 0, '#1E8A4C') +
      // gold tinsel around each layer
      P.tor(0.335, 0.016, 0, 0.42, 0, '#F5C542') + P.tor(0.262, 0.016, 0, 0.76, 0, '#F5C542') + P.tor(0.168, 0.016, 0, 1.06, 0, '#F5C542') +
      // two presents under the tree
      P.box(0.16, 0.13, 0.16, 0.32, 0.065, 0.22, '#7B4FD6') + P.box(0.035, 0.135, 0.165, 0.32, 0.065, 0.22, '#FFD23F') +
      P.box(0.13, 0.11, 0.13, -0.3, 0.055, 0.25, '#009FD6', 'rotation="0 20 0"') + P.box(0.03, 0.115, 0.135, -0.3, 0.055, 0.25, '#FFFFFF', 'rotation="0 20 0"');
    const cols = ['#FF3B4E', '#FFD23F', '#28C4FF', '#FFFFFF', '#FF8FB1'];   // lights on
    const OFF = ['#6E3A40', '#6E6040', '#3A5A6E', '#7A7A7A', '#6E4A58'];    // lights off
    for (let i = 0; i < 18; i++) {
      const t = i / 18, y = 0.33 + t * 0.88, r = 0.44 * (1 - t * 0.78) + 0.02, a = i * 2.4;
      o += P.sph(0.045, (Math.cos(a) * r).toFixed(3), y.toFixed(3), (Math.sin(a) * r).toFixed(3), OFF[i % 5],
        `class="glow bulb" material="color:${OFF[i % 5]}; emissive:${cols[i % 5]}; emissiveIntensity:0.05; roughness:0.4"`);
    }
    if (withStar) o += P.g('topstar', '0 1.43 0', P.star(0.14, 0, 0, 0, '#F5B700', 'class="glow"'));
    return toy('tree', o);
  },
  // gives a big hug: squeezes and wiggles
  teddy: () => {
    const F = '#A86C3C', M = '#E9C9A3', B = '#D7263D';
    return toy('teddy', P.g('body', '0 0 0',
      // legs with paw pads
      P.ell(0.12, 0.1, 0.15, -0.15, 0.1, 0.08, F) + P.ell(0.12, 0.1, 0.15, 0.15, 0.1, 0.08, F) +
      P.ell(0.07, 0.065, 0.02, -0.15, 0.1, 0.225, M) + P.ell(0.07, 0.065, 0.02, 0.15, 0.1, 0.225, M) +
      // round body with a light tummy
      P.ell(0.27, 0.3, 0.24, 0, 0.38, 0, F) + P.ell(0.17, 0.2, 0.07, 0, 0.35, 0.19, M) +
      // arms
      P.g('armL', '-0.24 0.5 0.03', P.ell(0.08, 0.15, 0.08, -0.04, -0.1, 0.03, F), '0 0 -15') +
      P.g('armR', '0.24 0.5 0.03', P.ell(0.08, 0.15, 0.08, 0.04, -0.1, 0.03, F), '0 0 15') +
      // head, ears with light insides
      P.sph(0.21, 0, 0.8, 0, F) +
      P.sph(0.075, -0.16, 0.97, 0, F) + P.sph(0.075, 0.16, 0.97, 0, F) +
      P.ell(0.045, 0.045, 0.02, -0.16, 0.97, 0.065, M) + P.ell(0.045, 0.045, 0.02, 0.16, 0.97, 0.065, M) +
      // face: muzzle, nose, smile, eyes with a shine
      P.ell(0.1, 0.075, 0.07, 0, 0.74, 0.17, M) + P.ell(0.04, 0.03, 0.025, 0, 0.775, 0.235, '#222') +
      P.tor(0.035, 0.008, 0, 0.73, 0.243, '#222', '0 0 180', 180) +
      P.sph(0.03, -0.075, 0.86, 0.17, '#222') + P.sph(0.03, 0.075, 0.86, 0.17, '#222') +
      P.sph(0.01, -0.067, 0.87, 0.197, '#FFFFFF') + P.sph(0.01, 0.083, 0.87, 0.197, '#FFFFFF') +
      // bow tie
      P.cone(0.06, 0.006, 0.11, -0.06, 0.59, 0.2, B, '0 0 -90') + P.cone(0.06, 0.006, 0.11, 0.06, 0.59, 0.2, B, '0 0 90') + P.sph(0.028, 0, 0.59, 0.21, B)));
  },
  // drives forward and back, wheels turn, smoke puffs
  train: () => {
    const D = '#222', R = '#D7263D', G = '#1E8A4C', Y = '#F5B700', Wn = '#9FD3F2', DK = '#3A3A3A';
    return toy('train', P.g('body', '0 0 0',
      P.box(0.95, 0.1, 0.42, 0, 0.17, 0, D) +
      // boiler with dark bands, a dome, a dark front and a headlight
      P.cyl(0.16, 0.52, -0.13, 0.38, 0, R, '0 0 90') +
      P.tor(0.163, 0.012, -0.3, 0.38, 0, DK, '0 90 0') + P.tor(0.163, 0.012, 0.04, 0.38, 0, DK, '0 90 0') +
      P.cyl(0.165, 0.025, -0.4, 0.38, 0, DK, '0 0 90') +
      P.cyl(0.045, 0.04, -0.425, 0.44, 0, '#FFF3B0', '0 0 90', 'class="glow" material="color:#FFF3B0; emissive:#FFE27A; emissiveIntensity:0.8"') +
      P.sph(0.07, -0.05, 0.53, 0, R) +
      // chimney with a wide top
      P.cyl(0.05, 0.18, -0.28, 0.6, 0, D) + P.cone(0.06, 0.09, 0.06, -0.28, 0.72, 0, D) +
      // cabin with windows, roof
      P.box(0.32, 0.42, 0.42, 0.28, 0.44, 0, G) +
      P.box(0.14, 0.13, 0.425, 0.28, 0.53, 0, Wn) + P.box(0.01, 0.12, 0.12, 0.115, 0.53, 0.1, Wn) + P.box(0.01, 0.12, 0.12, 0.115, 0.53, -0.1, Wn) +
      P.box(0.4, 0.05, 0.5, 0.28, 0.68, 0, D) +
      // cow-catcher and buffers at the front
      P.box(0.1, 0.12, 0.38, -0.5, 0.14, 0, DK, 'rotation="0 0 35"') +
      P.cyl(0.025, 0.06, -0.49, 0.2, 0.12, DK, '0 0 90') + P.cyl(0.025, 0.06, -0.49, 0.2, -0.12, DK, '0 0 90') +
      // wheels with a hub and a spoke; a rod joins them
      [-0.3, -0.05, 0.25].map(x => P.g('wheel', `${x} 0.1 0`, P.cyl(0.1, 0.46, 0, 0, 0, Y, '90 0 0') + P.cyl(0.04, 0.475, 0, 0, 0, DK, '90 0 0') + P.box(0.03, 0.17, 0.47, 0, 0, 0, '#B07D00'))).join('') +
      P.box(0.58, 0.025, 0.02, -0.03, 0.1, 0.245, '#8A8F99') + P.box(0.58, 0.025, 0.02, -0.03, 0.1, -0.245, '#8A8F99') +
      [0, 1, 2].map(i => P.sph(0.07, -0.28, 0.75, 0, '#DDDDDD', `class="puff" scale="0.01 0.01 0.01" material="transparent:true; opacity:0.9"`)).join('')));
  },
  // blasts off and lands again
  rocket: () => {
    const Wt = '#F4F6F8', R = '#D7263D';
    return toy('rocket', P.g('body', '0 0 0',
      P.cyl(0.17, 0.75, 0, 0.5, 0, Wt) + P.cone(0.17, 0, 0.35, 0, 1.05, 0, R) + P.sph(0.022, 0, 1.225, 0, '#C9CED6') +
      // red stripes
      P.tor(0.172, 0.016, 0, 0.3, 0, R) + P.tor(0.172, 0.016, 0, 0.8, 0, R) +
      // porthole: silver frame, blue glass with a shine
      P.tor(0.075, 0.016, 0, 0.6, 0.168, '#AEB6C2', '0 0 0') + P.cyl(0.068, 0.03, 0, 0.6, 0.162, '#009FD6', '90 0 0') + P.sph(0.016, -0.025, 0.625, 0.18, '#FFFFFF') +
      // three fins with a rounded tip
      [0, 120, 240].map(a => `<a-entity rotation="0 ${a} 0">${P.box(0.04, 0.3, 0.22, 0, 0.2, 0.2, R)}</a-entity>`).join('') +
      // engine nozzle and a two-colour flame
      P.cone(0.13, 0.09, 0.1, 0, 0.08, 0, '#7A8494') +
      P.g('flame', '0 0.04 0',
        P.cone(0.1, 0.03, 0.22, 0, -0.1, 0, '#FF8A00', '180 0 0', 'class="glow" material="color:#FF8A00; emissive:#FF5A00; emissiveIntensity:0.9"') +
        P.cone(0.05, 0.01, 0.15, 0, -0.06, 0, '#FFE27A', '180 0 0', 'class="glow" material="color:#FFE27A; emissive:#FFD23F; emissiveIntensity:1"'))));
  },
  // the sticks play a drum roll
  drum: () => {
    let cords = '';
    for (let i = 0; i < 8; i++) {   // zig-zag cords around the drum
      const am = (i * 45 + 22.5), tilt = i % 2 ? 32 : -32;
      cords += `<a-entity rotation="0 ${am} 0">${P.cyl(0.008, 0.44, 0, 0.22, 0.355, '#F2F2F2', `0 0 ${tilt}`)}</a-entity>`;
    }
    let studs = '';
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; studs += P.sph(0.016, (Math.cos(a) * 0.375).toFixed(3), 0.42, (Math.sin(a) * 0.375).toFixed(3), '#F5B700'); }
    return toy('drum',
      P.g('shell', '0 0 0', P.cyl(0.35, 0.42, 0, 0.21, 0, '#D7263D') + P.cyl(0.36, 0.02, 0, 0.43, 0, '#FFFFFF') +
        P.tor(0.36, 0.03, 0, 0.42, 0, '#F5B700') + P.tor(0.36, 0.03, 0, 0.02, 0, '#F5B700') + cords + studs) +
      P.g('stickL', '-0.32 0.48 0.05', P.cyl(0.02, 0.6, 0, 0.3, 0, '#8B5A2B') + P.sph(0.045, 0, 0.6, 0, '#F4E3C3'), '0 0 -40') +
      P.g('stickR', '0.32 0.48 0.05', P.cyl(0.02, 0.6, 0, 0.3, 0, '#8B5A2B') + P.sph(0.045, 0, 0.6, 0, '#F4E3C3'), '0 0 40'));
  },
  // bounces
  ball: (c = '#009FD6') => {
    let stars = '';
    [[0.21, 0.55, 0.22], [-0.24, 0.5, 0.2], [0.24, 0.2, 0.2], [-0.2, 0.17, 0.24]].forEach(([x, y, z], i) => {
      stars += `<a-entity position="${x} ${y} ${z}" rotation="${-20 + i * 10} ${x > 0 ? 40 : -40} 0">${P.star(0.055, 0, 0, 0, '#FFD23F')}</a-entity>`;
    });
    return toy('ball', P.g('body', '0 0 0',
      P.sph(0.35, 0, 0.36, 0, c, 'segments-width="28" segments-height="20"') + P.tor(0.352, 0.03, 0, 0.36, 0, '#FFFFFF', '0 90 0') + P.tor(0.352, 0.03, 0, 0.36, 0, '#F5B700', '90 0 0') +
      stars + P.ell(0.07, 0.045, 0.02, -0.13, 0.55, 0.27, '#FDFDFD', 'rotation="20 -25 30" material="opacity: 0.7; transparent: true"')));
  },
  // spins and shines: a happy star
  bigStar: () => toy('star', P.g('body', '0 0.55 0',
    P.star(0.42, 0, 0, 0, '#F5B700', 'class="glow"') +
    P.sph(0.035, -0.09, 0.06, 0.07, '#222') + P.sph(0.035, 0.09, 0.06, 0.07, '#222') +
    P.sph(0.011, -0.08, 0.07, 0.1, '#FFFFFF') + P.sph(0.011, 0.1, 0.07, 0.1, '#FFFFFF') +
    P.ell(0.04, 0.025, 0.01, -0.15, -0.02, 0.065, '#FF8FB1') + P.ell(0.04, 0.025, 0.01, 0.15, -0.02, 0.065, '#FF8FB1') +
    P.tor(0.06, 0.012, 0, -0.03, 0.07, '#222', '0 0 180', 180))),
  // swings from the top and rings
  bell: () => toy('bell', P.g('swing', '0 0.82 0',
    P.cone(0.32, 0.12, 0.5, 0, -0.47, 0, '#F5B700') + P.sph(0.12, 0, -0.2, 0, '#F5B700') + P.tor(0.32, 0.03, 0, -0.72, 0, '#E09A00') +
    P.g('clapper', '0 -0.6 0', P.sph(0.08, 0, -0.14, 0, '#E09A00')) +
    P.tor(0.1, 0.03, -0.1, -0.04, 0, '#D7263D', '0 0 30') + P.tor(0.1, 0.03, 0.1, -0.04, 0, '#D7263D', '0 0 -30') +
    // holly leaves and berries
    P.ell(0.09, 0.035, 0.015, -0.13, -0.16, 0.09, '#1E8A4C', 'rotation="0 0 25"') + P.ell(0.09, 0.035, 0.015, 0.13, -0.16, 0.09, '#1E8A4C', 'rotation="0 0 -25"') +
    P.sph(0.03, -0.03, -0.14, 0.12, '#E8203A') + P.sph(0.03, 0.03, -0.14, 0.12, '#E8203A') + P.sph(0.03, 0, -0.1, 0.12, '#E8203A'))),
  // hops and twirls
  candyCane: () => {
    let o = '';
    for (let i = 0; i < 8; i++) o += P.cyl(0.07, 0.1, 0.12, 0.05 + i * 0.1, 0, i % 2 ? '#FFFFFF' : '#D7263D');
    // striped hook: short pieces along a half circle
    const cx = -0.02, cy = 0.8, R = 0.14, n = 8;
    for (let k = 0; k < n; k++) {
      const th = (k + 0.5) / n * Math.PI, x = cx + R * Math.cos(th), y = cy + R * Math.sin(th);
      o += P.cyl(0.07, (R * Math.PI / n * 1.12).toFixed(3), x.toFixed(3), y.toFixed(3), 0, k % 2 ? '#D7263D' : '#FFFFFF', `0 0 ${(th * 180 / Math.PI).toFixed(1)}`);
    }
    o += P.sph(0.07, cx - R, cy, 0, '#D7263D');
    // a green bow
    o += P.ell(0.06, 0.035, 0.02, 0.07, 0.62, 0.075, '#1E8A4C', 'rotation="0 0 25"') + P.ell(0.06, 0.035, 0.02, 0.17, 0.62, 0.075, '#1E8A4C', 'rotation="0 0 -25"') + P.sph(0.022, 0.12, 0.62, 0.08, '#146B39');
    return toy('cane', P.g('body', '0 0 0', o));
  },
  // swings and sparkles
  ornament: (c = '#D7263D') => toy('ornament', P.g('swing', '0 0.75 0',
    P.sph(0.3, 0, -0.43, 0, c, 'material="roughness:0.25"') +
    P.tor(0.3, 0.018, 0, -0.43, 0, '#FFFFFF') + P.tor(0.275, 0.012, 0, -0.31, 0, '#F5B700') + P.tor(0.275, 0.012, 0, -0.55, 0, '#F5B700') +
    P.cyl(0.08, 0.08, 0, -0.11, 0, '#F5B700') + P.tor(0.08, 0.01, 0, -0.08, 0, '#C99400') + P.tor(0.05, 0.015, 0, -0.03, 0, '#F5B700', '0 0 0') +
    P.ell(0.06, 0.04, 0.02, -0.12, -0.3, 0.23, '#FFFFFF', 'rotation="20 -25 30" material="opacity: 0.55; transparent: true"') +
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
  play(name, arg) {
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
      drip: () => { for (let i = 0; i < 6; i++) this.tone(1400 - i * 120, i * 0.38, 0.18, 'sine', 0.18, 500); },
      pop: () => { this.tone(500, 0, 0.12, 'sine', 0.25, 1300); },
      rattle: () => { for (let i = 0; i < 7; i++) { this.noise(i * 0.1, 0.07, 0.4, 2200); this.tone(700 + (i % 2) * 200, i * 0.1, 0.05, 'square', 0.05); } },
      giggle: () => { [0, 0.09, 0.18, 0.27, 0.36].forEach((t, i) => this.tone(i % 2 ? 900 : 1150, t, 0.08, 'triangle', 0.12, i % 2 ? 1100 : 850)); },
      throw: () => { this.noise(0, 0.22, 0.25, 900); },
      thud: () => { this.noise(0, 0.12, 0.5, 400); this.tone(160, 0, 0.12, 'sine', 0.3, 70); },
      ouch: () => { this.tone(700, 0.05, 0.12, 'square', 0.08, 1000); this.tone(1000, 0.18, 0.18, 'square', 0.08, 500); },
      splat: () => { this.noise(0, 0.3, 0.6, 600); this.tone(220, 0, 0.25, 'sine', 0.3, 60); },
      hop: () => { this.tone(400, 0, 0.18, 'square', 0.08, 900); this.tone(500, 0.45, 0.18, 'square', 0.08, 1100); },
    };
    if (fx[name]) return fx[name]();
    if (name === 'part') { const f = [523, 587, 659, 784, 880, 1047][Math.min(5, arg || 0)]; this.tone(f, 0, 0.35, 'triangle', 0.25); this.tone(f * 1.5, 0.12, 0.35, 'sine', 0.12); return; }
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
    s.setAttribute('visible', true);
    anim(s, 'grow', 'property: scale; from: 0.01 0.01 0.01; to: 1 1 1; dur: 500; delay: 300; easing: easeOutBack');
    anim(s, 'rise', 'property: position; from: 0 0.25 0; to: 0 1.05 0; dur: 700; delay: 300; easing: easeOutQuad');
    anim(s, 'spin', 'property: rotation; from: 0 0 0; to: 0 720 0; dur: 2000; delay: 300; easing: easeInOutSine');
    setTimeout(() => {
      anim(s, 'grow', 'property: scale; from: 1 1 1; to: 0.01 0.01 0.01; dur: 400; easing: easeInBack');
      anim(s, 'rise', 'property: position; from: 0 1.05 0; to: 0 0.25 0; dur: 500; easing: easeInQuad');
      anim(lid, 'open', 'property: rotation; from: -115 0 0; to: 0 0 0; dur: 500; delay: 350; easing: easeOutQuad');
      setTimeout(() => s.setAttribute('visible', false), 450);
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
  // the sun melts him into a puddle: head first, then the middle, then the bottom; the hat and the carrot fall on the puddle
  melt(t) {
    ['ball3', 'ball2', 'ball1'].forEach((b, i) => anim(t.querySelector('.' + b), 'melt', `property: scale; from: 1 1 1; to: 1.35 0.04 1.35; dur: 1100; delay: ${i * 500}; easing: easeInQuad`));
    anim(t.querySelector('.hat'), 'fall', 'property: position; from: 0 1.22 0; to: 0.2 0.19 0.12; dur: 1400; delay: 300; easing: easeInQuad');
    anim(t.querySelector('.hat'), 'tip', 'property: rotation; from: 0 0 0; to: 0 0 -80; dur: 1400; delay: 300; easing: easeInQuad');
    anim(t.querySelector('.nose'), 'fall', 'property: position; from: 0 1.08 0.23; to: -0.16 0.04 0.3; dur: 1300; delay: 150; easing: easeInQuad');
    anim(t.querySelector('.puddle'), 'grow', 'property: scale; from: 0.01 1 0.01; to: 1 1 1; dur: 2200; delay: 200; easing: easeOutQuad');
    t.dataset.melted = '1';
    SFX.play('drip'); return 2700;
  },
  // snow! he is built again, ball by ball, then the hat and the carrot hop back on
  build(t) {
    const b1 = t.querySelector('.ball1'), b2 = t.querySelector('.ball2'), b3 = t.querySelector('.ball3');
    anim(t.querySelector('.puddle'), 'grow', 'property: scale; from: 1 1 1; to: 0.01 1 0.01; dur: 700; easing: easeInQuad');
    anim(b1, 'melt', 'property: scale; from: 0.3 0.3 0.3; to: 1 1 1; dur: 600; easing: easeOutBack');
    [b2, b3].forEach((b, i) => {
      b.setAttribute('scale', '0.01 0.01 0.01');
      setTimeout(() => {
        b.setAttribute('scale', '1 1 1'); b.removeAttribute('animation__melt');
        anim(b, 'drop', 'property: position; from: 0 1.1 0; to: 0 0 0; dur: 500; easing: easeOutBack'); SFX.play('pop');
      }, 700 + i * 650);
    });
    setTimeout(() => {
      anim(t.querySelector('.hat'), 'fall', 'property: position; from: 0 2 0; to: 0 1.22 0; dur: 500; easing: easeOutBack');
      anim(t.querySelector('.hat'), 'tip', 'property: rotation; from: 0 0 -80; to: 0 0 0; dur: 400');
      anim(t.querySelector('.nose'), 'fall', 'property: position; from: -0.16 0.04 0.3; to: 0 1.08 0.23; dur: 500; delay: 250; easing: easeOutBack');
      SFX.play('pop');
    }, 2000);
    setTimeout(() => { delete t.dataset.melted; SFX.play('hello'); }, 2700);
    return 3000;
  },
  // the blue gift rattles when the iPad is shaken
  rattle(t) {
    anim(t, 'rattle', 'property: rotation; from: 0 0 -8; to: 0 0 8; dur: 90; dir: alternate; loop: 9; easing: easeInOutSine');
    setTimeout(() => anim(t, 'rattle', 'property: rotation; to: 0 0 0; dur: 120'), 900);
    anim(t.querySelector('.lid'), 'hop', 'property: position; from: 0 0.553 -0.39; to: 0 0.63 -0.39; dur: 90; dir: alternate; loop: 9');
    SFX.play('rattle'); return 1100;
  },
  teddy(t) {
    anim(t.querySelector('.body'), 'hug', 'property: scale; from: 1 1 1; to: 1.12 0.9 1.12; dur: 300; dir: alternate; loop: 4; easing: easeInOutSine');
    anim(t.querySelector('.body'), 'wiggle', 'property: rotation; from: 0 0 -10; to: 0 0 10; dur: 300; dir: alternate; loop: 6; easing: easeInOutSine');
    anim(t.querySelector('.armL'), 'hug', 'property: rotation; from: 0 0 -15; to: 0 -60 -15; dur: 300; dir: alternate; loop: 4');
    anim(t.querySelector('.armR'), 'hug', 'property: rotation; from: 0 0 15; to: 0 60 15; dur: 300; dir: alternate; loop: 4');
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
  // any toy: dance to a tune (music button)
  dance(t) {
    anim(t, 'dance', 'property: position; from: 0 0 0; to: 0 0.3 0; dur: 230; dir: alternate; loop: 10; easing: easeOutQuad');
    anim(t, 'wiggle', 'property: rotation; from: 0 -25 0; to: 0 25 0; dur: 460; dir: alternate; loop: 5; easing: easeInOutSine');
    setTimeout(() => anim(t, 'wiggle', 'property: rotation; to: 0 0 0; dur: 250'), 2350);
    SFX.play('jingle'); return 2700;
  },
  // any toy: send love (heart button)
  love(t) {
    anim(t, 'love', 'property: scale; from: 1 1 1; to: 1.18 1.18 1.18; dur: 260; delay: 450; dir: alternate; loop: 6; easing: easeInOutSine');
    SFX.play('hug'); return 2400;
  },
  // a sleeping toy only wiggles
  sleepy(t) {
    anim(t, 'shake', 'property: rotation; from: 0 0 -6; to: 0 0 6; dur: 160; dir: alternate; loop: 4');
    setTimeout(() => anim(t, 'shake', 'property: rotation; to: 0 0 0; dur: 150'), 700);
    SFX.play('oops'); return 900;
  },
};
const LINES = {
  gift: 'Ta-da! A star was inside!', tree: 'The lights are on!', snowman: 'Hello! Wave back!', teddy: 'A big teddy hug!',
  train: 'Choo choo!', rocket: '3, 2, 1... blast off!', drum: 'Ba-dum, ba-dum!', ball: 'Boing, boing!', star: 'Shine bright!',
  bell: 'Ding, dong!', cane: 'Hop, hop, twirl!', ornament: 'Swing and sparkle!', empty: 'Colour your code first!',
  melt: 'Oh no, the sun! I am melting!', build: 'Snow! You built me again!', rattle: 'Something is inside! Tap to open it!',
  dance: 'Dance party!', love: 'Lots of love!', sleepy: 'Zzz... colour me to wake me up!',
};
// effects around each toy when it is tapped (see the fx-burst component below)
const EFFECTS = {
  gift: ['confetti', 'sparkles'], tree: ['snow', 'sparkles'], snowman: ['snow'], teddy: ['hearts'], train: ['sparkles'],
  rocket: ['sparkles', 'smoke'], drum: ['notes'], ball: ['ripple', 'confetti'], star: ['bigsparkles'], bell: ['notes', 'sparkles'],
  cane: ['candy'], ornament: ['sparkles', 'snow'], melt: ['smoke'], build: ['snow'], rattle: [], empty: [], dance: ['notes'], love: ['hearts', 'confetti'], sleepy: [],
};
// add an effect next to a toy; pos (optional) = 'x y z' in the toy's own units
function fx(toyEl, type, pos) {
  const holder = toyEl.parentNode, e = document.createElement('a-entity');
  e.setAttribute('fx-burst', 'type: ' + type);
  if (pos) e.setAttribute('position', pos);
  holder.appendChild(e);
}

// Play the tap action of a toy. Ignores taps while it is still moving. Returns the line Bluro says, or null.
// kind (optional) plays another action on this toy, e.g. 'dance' or 'love'.
function act(toyEl, kind) {
  if (!toyEl || toyEl.dataset.busy) return null;
  kind = kind || toyEl.dataset.kind;
  const f = ACTIONS[kind]; if (!f) return null;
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
    const go = () => { run(); mergeStatic(this.el); };
    this.el.hasLoaded ? setTimeout(go) : this.el.addEventListener('loaded', () => setTimeout(go));
  }
});

// ---------- speed: merge the still parts of a toy ----------
// A detailed toy is made of up to 200 small shapes. Drawing each one separately is slow on an iPad,
// and a slow frame rate makes the camera lose the code. Here every part that never moves on its own
// is joined into one mesh per colour, inside the moving part it belongs to (body, lid, swing...).
// Parts with a class (they move, glow or get their own colour) are left alone.
function mergeStatic(rootEl) {
  const T = AFRAME.THREE, buckets = new Map();
  rootEl.object3D.updateMatrixWorld(true);
  rootEl.object3D.traverse(o => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || !o.material || Array.isArray(o.material)) return;
    const ent = o.el || (o.parent && o.parent.el);
    if (!ent || !ent.classList || ent.classList.length || ent === rootEl) return;
    let g = ent.parentNode;
    while (g && g !== rootEl && !(g.classList && g.classList.length)) g = g.parentNode;
    if (!g || !g.object3D) return;
    const m = o.material;
    const key = [m.type, m.color && m.color.getHex(), m.emissive && m.emissive.getHex(), m.emissiveIntensity, m.opacity, m.transparent, m.side].join('|');
    if (!buckets.has(g)) buckets.set(g, new Map());
    const b = buckets.get(g); if (!b.has(key)) b.set(key, []); b.get(key).push(o);
  });
  let before = 0, after = 0;
  buckets.forEach((byMat, g) => {
    const inv = new T.Matrix4().copy(g.object3D.matrixWorld).invert();
    byMat.forEach(list => {
      before += list.length;
      if (list.length < 2) { after += 1; return; }
      const geos = list.map(o => {
        const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
        const rel = new T.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        const pos = src.attributes.position.clone(); pos.applyMatrix4(rel);
        let nor = null;
        if (src.attributes.normal) { nor = src.attributes.normal.clone(); nor.applyNormalMatrix(new T.Matrix3().getNormalMatrix(rel)); }
        return { pos, nor };
      });
      const n = geos.reduce((s, x) => s + x.pos.count, 0);
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
      let k = 0;
      geos.forEach(({ pos, nor }) => {
        for (let i = 0; i < pos.count; i++, k++) {
          P[k * 3] = pos.getX(i); P[k * 3 + 1] = pos.getY(i); P[k * 3 + 2] = pos.getZ(i);
          if (nor) { N[k * 3] = nor.getX(i); N[k * 3 + 1] = nor.getY(i); N[k * 3 + 2] = nor.getZ(i); }
        }
      });
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3));
      geo.computeBoundingSphere();
      const merged = new T.Mesh(geo, list[0].material);
      merged.userData.merged = list.length;
      g.object3D.add(merged);
      list.forEach(o => { o.parent.remove(o); o.visible = false; });
      after += 1;
    });
  });
  rootEl.dataset.parts = before + '>' + after;
}

// ---------- steadier tracking: keep a toy on screen for a moment when the camera misses its code ----------
// The camera often misses a code for a few frames (a hand, a shadow, a crayon mark). Without this the toy
// blinks off and on, which looks like a glitch. mk.__live tells the code whether the card is really seen now.
const HOLD_MS = 450;
function holdMarkers(scene) {
  const marks = [...document.querySelectorAll('a-marker')];
  scene.object3D.onBeforeRender = () => {
    if (window.__fixDepth) window.__fixDepth();
    const now = performance.now();
    marks.forEach(mk => {
      const a = mk.components['arjs-anchor'] && mk.components['arjs-anchor']._arAnchor;
      const live = a ? a.object3d.visible : mk.object3D.visible;
      mk.__live = live;
      if (live) mk.__seenAt = now;
      else if (mk.__seenAt && now - mk.__seenAt < HOLD_MS) mk.object3D.visible = true;
    });
  };
}
// AR.js gives the camera a depth range of 0.1 to 1000. The toys are 1 to 30 units away, so that wastes most of the
// depth precision, and on an iPad two close surfaces can flicker. Narrow it to 0.5 - 120 (x/y on screen do not change).
function depthRange(scene, n = 0.5, f = 120) {
  const fix = () => {
    const m = scene.camera && scene.camera.projectionMatrix; if (!m || m.elements[11] !== -1) return;   // a normal perspective matrix only
    const want10 = -(f + n) / (f - n), want14 = -2 * f * n / (f - n);
    if (Math.abs(m.elements[10] - want10) > 1e-6 || Math.abs(m.elements[14] - want14) > 1e-6) {
      m.elements[10] = want10; m.elements[14] = want14;
      if (scene.camera.projectionMatrixInverse) scene.camera.projectionMatrixInverse.copy(m).invert();
    }
  };
  window.__fixDepth = fix;   // run before every frame (holdMarkers), in case AR.js sets the matrix again
  fix();
}
const isLive = (mk) => mk.__live !== undefined ? mk.__live : mk.object3D.visible;

// ---------- scene builder ----------
// slow turn of a toy, only while its card is in view (no work at all for the cards nobody is looking at)
AFRAME.registerComponent('spin', {
  schema: { dur: { default: 9000 } },
  tick(t, dt) {
    if (this.el.__noSpin) return;
    const mk = this.el.parentNode; if (mk && mk.object3D && !mk.object3D.visible) return;
    this.el.object3D.rotation.y += Math.min(dt, 50) / this.data.dur * Math.PI * 2;
  },
});
function markerHTML(id, inner, scale = 1, pos = '0 0 0', spin = true, smooth = 5) {
  scale = +(scale * 0.85).toFixed(3); // a bit smaller than the original models, so the whole toy stays on screen
  return `<a-marker type="barcode" value="${id}" id="m${id}" smooth="true" smoothCount="${smooth}" smoothTolerance="0.01" smoothThreshold="5" emitevents="true">
    <a-entity class="model" soft-lit position="${pos}" scale="${scale} ${scale} ${scale}" ${spin ? 'spin' : ''}>${inner}</a-entity>
  </a-marker>`;
}

function buildScene(markers) {
  return `<a-scene embedded vr-mode-ui="enabled: false" loading-screen="enabled: false"
      arjs="sourceType: webcam; cameraParametersUrl: data/camera_para.dat; detectionMode: mono_and_matrix; matrixCodeType: 3x3; patternRatio: 0.5; debugUIEnabled: false;"
      renderer="antialias: true; alpha: true; precision: high; maxCanvasWidth: 1440; maxCanvasHeight: 1080"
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
    scene.addEventListener('loaded', () => { fitCamera(scene); depthRange(scene); holdMarkers(scene); listenTaps(scene); after && after(scene); });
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
    if (window.PAINTING) return;
    if (window.tapHook) { window.tapHook(x, y); return; }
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
    best.fn(x, y);
  };
  document.addEventListener('pointerup', e => {
    if (e.target.closest && e.target.closest('button, .overlay, .hud img.head, #start, #splat, #sbScore')) return;
    handle(e.clientX, e.clientY);
  });
}


// ---------- tap effects: little particles around the toy (plain three.js, removed when done) ----------
// Shapes and colours are made once and shared by every particle, so a burst costs almost nothing to create.
(function () {
  const T = AFRAME.THREE, rnd = (a, b) => a + Math.random() * (b - a);
  const shape = (pts) => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; };
  const G = {
    star: new T.ExtrudeGeometry(shape([...Array(10)].map((_, i) => { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.45 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; })), { depth: 0.3, bevelEnabled: false }).center(),
    heart: (() => { const s = new T.Shape(); s.moveTo(0, -1); s.bezierCurveTo(1.4, -0.1, 0.9, 1.1, 0, 0.45); s.bezierCurveTo(-0.9, 1.1, -1.4, -0.1, 0, -1); return new T.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }).center(); })(),
    box: new T.BoxGeometry(0.07, 0.07, 0.012), ball: new T.SphereGeometry(1, 8, 6), puff: new T.SphereGeometry(1, 10, 8),
    ring: new T.TorusGeometry(0.35, 0.025, 8, 40),
    noteHead: new T.SphereGeometry(0.045, 10, 8), noteStem: new T.CylinderGeometry(0.01, 0.01, 0.2, 6), noteFlag: new T.BoxGeometry(0.06, 0.025, 0.01),
  };
  const MATS = {};
  const mat = (c) => MATS[c] || (MATS[c] = new T.MeshBasicMaterial({ color: c, side: T.DoubleSide }));
  const fadeMat = (c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, transparent: true });   // own material: it fades out
  const mesh = (g, m, s = 1) => { const o = new T.Mesh(g, m); o.userData.base = s; return o; };
  const note = (m) => { const g = new T.Group(); const h = new T.Mesh(G.noteHead, m); h.scale.set(1.25, 1, 1); const st = new T.Mesh(G.noteStem, m); st.position.set(0.045, 0.1, 0); const fl = new T.Mesh(G.noteFlag, m); fl.position.set(0.07, 0.19, 0); fl.rotation.z = -0.5; g.add(h, st, fl); g.userData.base = 1; return g; };
  const PAL = ['#FF3B4E', '#FFD23F', '#28C4FF', '#3DDC84', '#FF8FB1', '#B388FF'];
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  // each type: how many, how long (s), and how to make one particle {mesh, p (start), v (speed), g (gravity), spin, delay, sway, grow}
  const TYPES = {
    confetti: { n: 26, dur: 2.0, make: () => ({ mesh: mesh(G.box, mat(pick(PAL))), p: [rnd(-0.15, 0.15), 0.7, rnd(-0.15, 0.15)], v: [rnd(-1.1, 1.1), rnd(1.4, 2.4), rnd(-1.1, 1.1)], g: -3.2, spin: [rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)], delay: rnd(0, 0.15) }) },
    candy: { n: 22, dur: 2.0, make: (i) => ({ mesh: mesh(G.box, mat(i % 2 ? '#FFFFFF' : '#E8203A')), p: [0, 0.9, 0], v: [rnd(-1, 1), rnd(1.3, 2.2), rnd(-1, 1)], g: -3.2, spin: [rnd(-9, 9), rnd(-9, 9), 0], delay: rnd(0, 0.2) }) },
    snow: { n: 30, dur: 2.8, make: () => { const a = rnd(0, 6.3), r = rnd(0.15, 1.0); return { mesh: mesh(G.ball, mat('#FFFFFF'), rnd(0.025, 0.045)), p: [Math.cos(a) * r, rnd(1.8, 2.4), Math.sin(a) * r], v: [0, rnd(-1.0, -0.7), 0], g: 0, sway: rnd(0.05, 0.15), delay: rnd(0, 0.9) }; } },
    sparkles: { n: 14, dur: 1.5, make: () => { const a = rnd(0, 6.3); return { mesh: mesh(G.star, mat(Math.random() < 0.6 ? '#FFD23F' : '#FFFFFF'), rnd(0.05, 0.08)), p: [0, rnd(0.4, 0.9), 0], v: [Math.cos(a) * rnd(0.6, 1.1), rnd(0.2, 0.8), Math.sin(a) * rnd(0.6, 1.1)], g: -0.6, spin: [0, rnd(4, 9), rnd(-3, 3)], delay: rnd(0, 0.3) }; } },
    bigsparkles: { n: 20, dur: 1.8, make: () => { const a = rnd(0, 6.3); return { mesh: mesh(G.star, mat(Math.random() < 0.7 ? '#FFD23F' : '#FFFFFF'), rnd(0.07, 0.11)), p: [0, 0.55, 0], v: [Math.cos(a) * rnd(0.8, 1.4), rnd(-0.4, 0.9), Math.sin(a) * rnd(0.8, 1.4)], g: 0, spin: [0, rnd(4, 9), rnd(-3, 3)], delay: rnd(0, 0.4) }; } },
    hearts: { n: 10, dur: 2.4, make: () => ({ mesh: mesh(G.heart, mat(Math.random() < 0.6 ? '#FF3B6B' : '#FF8FB1'), rnd(0.06, 0.09)), p: [rnd(-0.4, 0.4), rnd(0.4, 0.8), rnd(-0.3, 0.3)], v: [0, rnd(0.28, 0.45), 0], g: 0, sway: rnd(0.08, 0.16), delay: rnd(0, 0.6) }) },
    notes: { n: 8, dur: 2.4, make: () => ({ mesh: note(mat(pick(['#1B2A5C', '#E8203A', '#0F8F5A', '#7B4FD6']))), p: [rnd(-0.45, 0.45), rnd(0.5, 0.8), rnd(-0.3, 0.3)], v: [0, rnd(0.3, 0.5), 0], g: 0, sway: rnd(0.08, 0.15), delay: rnd(0, 0.7) }) },
    smoke: { n: 10, dur: 1.8, make: () => { const a = rnd(0, 6.3); return { mesh: mesh(G.puff, fadeMat('#E6E9EE'), rnd(0.08, 0.13)), own: true, p: [0, 0.05, 0], v: [Math.cos(a) * rnd(0.5, 0.9), rnd(0, 0.15), Math.sin(a) * rnd(0.5, 0.9)], g: 0, grow: 2.2, delay: rnd(0, 0.2) }; } },
    partsparkle: { n: 10, dur: 1.1, make: () => { const a = rnd(0, 6.3), e = rnd(-0.8, 0.8); return { mesh: mesh(G.star, mat(Math.random() < 0.6 ? '#FFD23F' : '#FFFFFF'), rnd(0.04, 0.07)), p: [0, 0, 0], v: [Math.cos(a) * rnd(0.4, 0.8), e, Math.sin(a) * rnd(0.4, 0.8)], g: 0, spin: [0, rnd(4, 9), 0], delay: rnd(0, 0.15) }; } },
    ripple: { n: 3, dur: 1.9, make: (i) => ({ mesh: mesh(G.ring, fadeMat(['#28C4FF', '#FFFFFF', '#FFD23F'][i])), own: true, p: [0, 0.03, 0], v: [0, 0, 0], g: 0, rotX: Math.PI / 2, grow: 3.2, delay: i * 0.6 }) },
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
        const s = m.userData.base * base * Math.min(1, tt / 0.15) * (k > 0.75 ? Math.max(0.01, (1 - k) / 0.25) : 1);
        m.scale.set(s, s, s);
        if (q.own) m.material.opacity = Math.max(0, 1 - k);
      }
      if (this.age > this.dur + 0.1) this.el.parentNode && this.el.parentNode.removeChild(this.el);
    },
    remove() {
      this.parts.forEach(q => { if (q.own) q.mesh.material.dispose(); this.el.object3D.remove(q.mesh); });   // shared shapes and colours stay
      this.parts = [];
    },
  });
  window.FX_SHARED = { G, mat };
})();
