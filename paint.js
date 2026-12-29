// Digital colouring: a child paints a toy on the screen (the printed page does not change).
// The brush button floats above the toy in view. In paint mode the toy leaves the paper and stays still in the middle
// of the screen, turns white, and every tap on a part fills it with the chosen crayon. Swipe to turn the toy.
// Done puts it back on its card with the new colours (a colouring page keeps them until "my paper colours").
const CRAYONS = [
  ['red', '#E8203A'], ['orange', '#F28C28'], ['yellow', '#FFD23F'], ['green', '#3DBB5A'], ['blue', '#2F6FD6'],
  ['purple', '#8E44C9'], ['pink', '#FF8FB1'], ['brown', '#8B5A2B'], ['white', '#FFFFFF'],
];
const PAINT = { on: false };
window.PAINTING = false;

// every part of the toy that can be painted: the paper regions of a colouring page, then one group per colour
function paintGroups(code, model) {
  const groups = [], byMesh = new Map(), byHex = {};
  const usable = (o) => {
    if (!o.isMesh || !o.visible || !o.material || !o.material.color || o.material.type !== 'MeshStandardMaterial' || o.userData.noPaint) return false;
    const ent = o.el || (o.parent && o.parent.el);
    if (ent && ent.closest && ent.closest('.surprise')) return false;       // the gift's hidden surprise
    if (ent && ent.classList && ent.classList.contains('glow') && !ent.classList.contains('inner')) return false;   // lights and stars keep shining
    return true;
  };
  model.object3D.traverse(o => { if (o.isMesh && o.material && o.material.color && !o.userData.origHex) o.userData.origHex = o.material.color.getHexString(); });
  if (COLOUR_PAGES[code]) {
    const st = cmState(code);
    Object.entries(st.regions).forEach(([name, reg]) => {
      const g = { name, meshes: reg.meshes.filter(usable), reg };
      if (!g.meshes.length) return;
      groups.push(g); g.meshes.forEach(m => byMesh.set(m, g));
    });
  }
  model.object3D.traverse(o => {
    if (!usable(o) || byMesh.has(o)) return;
    const hex = o.userData.origHex;
    if (!byHex[hex]) { byHex[hex] = { name: hex, meshes: [] }; groups.push(byHex[hex]); }
    byHex[hex].meshes.push(o); byMesh.set(o, byHex[hex]);
  });
  return { groups, byMesh };
}
function setMesh(m, hex) {
  const c = new AFRAME.THREE.Color(hex), k = m.userData.shade || 1;
  m.material.color.setRGB(c.r * k, c.g * k, c.b * k);
  if (m.material.emissive && !m.userData.shade) m.material.emissive.copy(m.material.color).multiplyScalar(0.28);
}
const snap = (meshes) => meshes.map(m => [m, m.material.color.getHex(), m.material.emissive ? m.material.emissive.getHex() : null]);
const restore = (list) => list.forEach(([m, c, e]) => { m.material.color.setHex(c); if (e !== null && m.material.emissive) m.material.emissive.setHex(e); });
const isDark = (hex) => { const c = new AFRAME.THREE.Color('#' + hex); return (c.r * 0.3 + c.g * 0.59 + c.b * 0.11) < 0.24; };

function startPaint(scene, say) {
  const T = AFRAME.THREE;
  const ui = document.getElementById('palette'), brush = document.getElementById('brush');
  const camObj = scene.camera.el.object3D;
  let pick = CRAYONS[0][1];

  // the crayon row
  const dots = document.getElementById('crayons');
  dots.innerHTML = CRAYONS.map(([n, c], i) => `<button class="crayon${i ? '' : ' on'}" data-c="${c}" aria-label="${n}" style="background:${c}"></button>`).join('');
  dots.addEventListener('click', e => {
    const b = e.target.closest('.crayon'); if (!b) return;
    dots.querySelectorAll('.crayon').forEach(x => x.classList.toggle('on', x === b));
    pick = b.dataset.c; SFX.play('part', [...dots.children].indexOf(b) % 6);
  });

  function enter(code) {
    const mk = document.getElementById('m' + code), model = mk.querySelector('.model');
    const P0 = { parent: model.object3D.parent, pos: model.object3D.position.clone(), rot: model.object3D.rotation.clone(), scl: model.object3D.scale.clone() };
    // a still place in front of the camera, in the middle of the screen
    const D = 5, studio = new T.Group(), pivot = new T.Group();
    studio.position.set(0, 0, -D); studio.add(pivot); camObj.add(studio);
    pivot.add(model.object3D);
    model.object3D.position.set(0, 0, 0); model.object3D.rotation.set(0, 0, 0); model.object3D.scale.set(1, 1, 1);
    model.__noSpin = true;
    camObj.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(model.object3D), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3());
    const tanV = 1 / scene.camera.projectionMatrix.elements[5], aspect = scene.camera.projectionMatrix.elements[5] / scene.camera.projectionMatrix.elements[0];
    const visH = 2 * D * tanV, k = Math.min(visH * 0.58 / size.y, visH * aspect * 0.55 / Math.max(size.x, size.z));
    camObj.worldToLocal(mid); mid.sub(studio.position);   // the middle of the toy, from the studio
    model.object3D.scale.setScalar(k);
    model.object3D.position.set(-mid.x * k, -mid.y * k, -mid.z * k);
    pivot.position.set(0, visH * 0.03, 0); pivot.rotation.set(0.12, -0.35, 0);
    // the other toys and the camera picture step back
    const others = [...document.querySelectorAll('.model')].filter(m => m !== model).map(m => [m, m.object3D.visible]);
    others.forEach(([m]) => { m.object3D.visible = false; });

    const { groups, byMesh } = paintGroups(code, model);
    Object.assign(PAINT, { on: true, code, mk, model, P0, studio, pivot, others, groups, byMesh, undo: [], toy: mk.querySelector('.toy') });
    window.PAINTING = true;
    document.body.classList.add('painting');
    allWhite(true);
    say('Pick a colour, then tap the toy! Swipe to turn it.');
    SFX.play('sparkle');
  }
  // everything white, like a new drawing (dark parts such as eyes and coal stay)
  function allWhite(first) {
    const touched = PAINT.groups.filter(g => g.reg || !isDark(g.name));
    PAINT.undo.push(snap(touched.flatMap(g => g.meshes)));
    touched.forEach(g => g.meshes.forEach(m => setMesh(m, '#FFFFFF')));
    if (!first) { SFX.play('whoosh'); say('All white again!'); }
  }
  function paperColours() {
    PAINT.undo.push(snap(PAINT.groups.flatMap(g => g.meshes)));
    const st = COLOUR_PAGES[PAINT.code] ? cmState(PAINT.code) : null;
    PAINT.groups.forEach(g => {
      if (g.reg) { const c = g.reg.cur; g.meshes.forEach(m => setMesh(m, '#' + new T.Color(c[0] / 255, c[1] / 255, c[2] / 255).getHexString())); }
      else g.meshes.forEach(m => setMesh(m, '#' + m.userData.origHex));
    });
    PAINT.paper = true;
    say(st ? 'Your paper colours are back!' : 'The first colours are back!'); SFX.play('found');
  }
  function paintAt(x, y) {
    const r = scene.canvas.getBoundingClientRect(), cam = scene.camera;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const rc = new T.Raycaster(), ndc = new T.Vector2((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    rc.setFromCamera(ndc, cam);
    const hit = rc.intersectObject(PAINT.pivot, true).find(h => PAINT.byMesh.has(h.object));
    if (!hit) return;
    const g = PAINT.byMesh.get(hit.object);
    PAINT.undo.push(snap(g.meshes)); if (PAINT.undo.length > 40) PAINT.undo.shift();
    g.meshes.forEach(m => setMesh(m, pick));
    PAINT.paper = false;
    SFX.play('part', CRAYONS.findIndex(c => c[1] === pick) % 6);
    fx(PAINT.toy, 'partsparkle');
  }
  function leave() {
    const { model, P0, studio, others, code } = PAINT;
    P0.parent.add(model.object3D);
    model.object3D.position.copy(P0.pos); model.object3D.rotation.copy(P0.rot); model.object3D.scale.copy(P0.scl);
    model.__noSpin = false;
    camObj.remove(studio);
    others.forEach(([m, v]) => { m.object3D.visible = v; });

    if (COLOUR_PAGES[code]) {
      const st = cmState(code);
      // painted on the screen: these colours stay (the colours button reads the paper again)
      st.digital = !PAINT.paper; if (st.digital) st.locked = true; else cmLook(st, performance.now(), true);
    }
    PAINT.on = false; window.PAINTING = false;
    document.body.classList.remove('painting');
    fx(PAINT.toy, 'bigsparkles'); SFX.play('win');
    say('Your own colours! Tap the toy to play!');
  }

  // tap = paint, swipe = turn the toy
  let down = null;
  document.addEventListener('pointerdown', e => { if (!PAINT.on || e.target.closest('button')) return; down = { x: e.clientX, y: e.clientY, moved: false, rx: PAINT.pivot.rotation.y }; });
  document.addEventListener('pointermove', e => {
    if (!PAINT.on || !down) return;
    const dx = e.clientX - down.x;
    if (Math.abs(dx) > 10 || Math.abs(e.clientY - down.y) > 10) down.moved = true;
    if (down.moved) PAINT.pivot.rotation.y = down.rx + dx * 0.012;
  });
  document.addEventListener('pointerup', e => {
    if (!PAINT.on || !down) return;
    const d = down; down = null;
    if (!d.moved && !e.target.closest('button')) paintAt(e.clientX, e.clientY);
  });
  ui.addEventListener('click', e => {
    const b = e.target.closest('button[data-p]'); if (!b || !PAINT.on) return;
    const w = b.dataset.p;
    if (w === 'undo') { const s = PAINT.undo.pop(); if (s) { restore(s); SFX.play('part', 0); } else say('Nothing to undo!'); }
    if (w === 'white') allWhite(false);
    if (w === 'paper') paperColours();
    if (w === 'done') leave();
  });
  brush.addEventListener('click', () => { if (!PAINT.on && brush.dataset.code) enter(+brush.dataset.code); });
  return { enter, leave };
}
