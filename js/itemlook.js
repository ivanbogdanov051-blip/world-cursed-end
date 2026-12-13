'use strict';
// How items look: on the ground, in the hand and in flight. Everything lying around is drawn with a few instanced
// meshes (one per basic shape), and the glow around an item takes the colour and strength of its rarity.
(function (G) {
  const V = THREE.Vector3, M4 = THREE.Matrix4, Q = THREE.Quaternion, Col = THREE.Color, It = G.items, X = It.x;
  const L = G.look = {}, TYPES = ['b', 'c', 's', 'k', 'd', 'r', 'g'], CAP = { b: 3000, c: 2200, s: 1200, k: 400, d: 1400, r: 900, g: 500 };
  const RC = It.RAR.map(r => new Col(r.c)), GLOW = [0.16, 0.34, 0.6, 0.85, 1.15, 1.45]; // how strong each rarity shines
  const _m = new M4(), _m2 = new M4(), _p = new V(), _s = new V(), _q = new Q(), _q2 = new Q(), _e = new THREE.Euler(), _c = new Col(), RX = new M4().makeRotationX(-Math.PI / 2), RIGHT = new V(1, 0, 0), FWD = new V(0, 0, 1);

  // ---------- basic shapes ----------
  const GEO = {};
  function geo(t) {
    if (GEO[t]) return GEO[t]; let g;
    if (t === 'b') g = new THREE.BoxGeometry(1, 1, 1);
    if (t === 'c') g = new THREE.CylinderGeometry(1, 1, 1, 10).rotateX(Math.PI / 2);
    if (t === 's') g = new THREE.SphereGeometry(1, 10, 8);
    if (t === 'k') g = new THREE.ConeGeometry(1, 1, 10).rotateX(Math.PI / 2);
    if (t === 'd') g = new THREE.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4).rotateX(Math.PI / 2);
    if (t === 'r') g = new THREE.TorusGeometry(1, 0.14, 6, 16);
    if (t === 'g') g = new THREE.OctahedronGeometry(1);
    if (t === 'd' || t === 'g') { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); } // sharp edges
    return GEO[t] = g;
  }
  // turn one part into a matrix; grow makes it a little bigger on all sides, for the glow shell
  function place(p, grow, out) {
    const v = p[0] === 'v', t = p[0]; let sx = p[1], sy = v ? p[3] : p[2], sz = v ? p[2] : p[3];
    if (t === 'r') sz = p[1] * p[3] / 0.28;
    const full = t === 'b' || t === 'd'; sx += grow * (full ? 2 : 1); sy += grow * (full ? 2 : 1); sz += t === 's' || t === 'g' ? grow : t === 'r' ? 0 : grow * 2;
    _q.setFromEuler(_e.set(p[8] || 0, p[9] || 0, p[10] || 0)); out.compose(_p.set(p[4], p[5], p[6]), _q, _s.set(1, 1, 1));
    if (v) out.multiply(RX); return out.scale(_s.set(sx, sy, sz));
  }
  const colour = (it, k) => k === 'a' || k === 'e' ? it.col : it.pal && it.pal[k] != null ? new Col(it.pal[k]) : new Col(X.COL[k] == null ? 0x9aa0a8 : X.COL[k]);
  // a list of parts ready to draw: centre, size and one matrix per part
  function compile(sh, it, thick) {
    const box = new THREE.Box3(), parts = sh.map(p => {
      const m = place(p, 0, new M4()), g = geo(p[0] === 'v' ? 'c' : p[0]); if (!g.boundingBox) g.computeBoundingBox(); box.union(g.boundingBox.clone().applyMatrix4(m));
      return { t: p[0] === 'v' ? 'c' : p[0], m, o: place(p, thick, new M4()), h: place(p, Math.min(0.006, thick * 0.4), new M4()), c: colour(it, p[7]).clone(), glow: p[7] === 'e' };
    });
    const ctr = box.getCenter(new V()), sz = box.getSize(new V()), big = Math.max(sz.x, sz.y, sz.z);
    return { parts, ctr, big, low: box.min.y - ctr.y };
  }
  const LOOKS = new Map(), SHOTS = new Map();
  const look = L.of = function (id) { let a = LOOKS.get(id); if (!a) { const it = It.ITEMS[id], raw = compile(it.sh || it.b.sh, it, 0.0001); a = compile(it.sh || it.b.sh, it, G.clamp(raw.big * 0.022, 0.005, 0.02) * (1 + it.rar * 0.12)); a.s = G.clamp(0.95 / a.big, 0.72, 2.8); LOOKS.set(id, a); } return a; };

  // ---------- in the hand: one mesh, its glowing parts, and the rarity shell ----------
  let litM, glowM; const shellM = [], HAND = new Map();
  function mats() {
    if (litM) return;
    litM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.45 }); glowM = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (let i = 0; i < 6; i++) shellM.push(new THREE.MeshBasicMaterial({ color: RC[i], side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  }
  function merge(parts, key) {
    const pos = [], nor = [], col = [], n3 = new THREE.Matrix3(), v = new V();
    for (const p of parts) {
      const g = geo(p.t).index ? (GEO[p.t + 'n'] || (GEO[p.t + 'n'] = geo(p.t).toNonIndexed())) : geo(p.t), P = g.attributes.position, N = g.attributes.normal; n3.getNormalMatrix(p[key]);
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(p[key]); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); col.push(p.c.r, p.c.g, p.c.b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
  }
  It.model = function (id) {
    mats(); let h = HAND.get(id);
    if (!h) {
      const a = look(id), solid = a.parts.filter(p => !p.glow), lit = a.parts.filter(p => p.glow); h = new THREE.Group();
      if (solid.length) { const m = new THREE.Mesh(merge(solid, 'm'), litM); m.castShadow = true; h.add(m); }
      if (lit.length) h.add(new THREE.Mesh(merge(lit, 'm'), glowM));
      h.add(new THREE.Mesh(merge(a.parts.filter(p => p.t !== 'r'), 'h'), shellM[It.ITEMS[id].rar]));
      HAND.set(id, h); if (HAND.size > 70) { const [k, old] = HAND.entries().next().value; HAND.delete(k); old.children.forEach(m => m.geometry.dispose()); }
    }
    return h.clone();
  };

  // ---------- batches ----------
  const B = {}; let halo, pool, beam;
  function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return new THREE.CanvasTexture(c); }
  L.init = function () {
    if (halo) return; mats();
    const lit = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.35, emissive: 0x141414 }), glow = new THREE.MeshBasicMaterial({ color: 0xffffff }), add = o => Object.assign(new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }), o);
    const shell = add({ side: THREE.BackSide }), put = (g, m, n, o) => { const k = G.mkInst(g, m, n, false); k.renderOrder = o || 0; G.scene.add(k); return k; };
    for (const t of TYPES) B[t] = { lit: put(geo(t), lit, CAP[t]), glow: put(geo(t), glow, CAP[t] >> 1), shell: put(geo(t), shell, CAP[t], 3), n: [0, 0, 0] };
    const round = tex(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.42)'); g.addColorStop(0.7, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    const ray = tex(32, 64, x => { for (let i = 0; i < 32; i++) { const a = Math.pow(1 - Math.abs(i - 15.5) / 16, 2.2), g = x.createLinearGradient(0, 0, 0, 64); for (const [s, k] of [[0, 0], [0.5, 0.3], [0.9, 1], [1, 0.5]]) { const v = Math.round(255 * a * k); g.addColorStop(s, `rgb(${v},${v},${v})`); } x.fillStyle = g; x.fillRect(i, 0, 1, 64); } });
    const plane = new THREE.PlaneGeometry(1, 1);
    halo = put(plane, add({ map: round }), 800, 2); beam = put(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), add({ map: ray, side: THREE.DoubleSide }), 300, 2);
    pool = put(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), add({ map: round, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 300, 1);
  };
  function push(m, i, M, c) { if (i >= m.userData.cap) return false; M.toArray(m.instanceMatrix.array, i * 16); c.toArray(m.instanceColor.array, i * 3); return true; }
  function flush(m, n) { m.count = n; m.visible = n > 0; if (!n) return; m.instanceMatrix.updateRange.count = n * 16; m.instanceMatrix.needsUpdate = true; m.instanceColor.updateRange.count = n * 3; m.instanceColor.needsUpdate = true; }
  function draw(a, M, shellCol) {
    for (const p of a.parts) {
      const b = B[p.t], n = b.n, g = p.glow ? 1 : 0; _m2.multiplyMatrices(M, p.m); if (push(g ? b.glow : b.lit, n[g], _m2, p.c)) n[g]++;
      if (shellCol && p.t !== 'r') { _m2.multiplyMatrices(M, p.o); if (push(b.shell, n[2], _m2, shellCol)) n[2]++; }
    }
  }
  const fr = new THREE.Frustum(), sp = new THREE.Sphere(), yq = new Q(), base = new M4(), sc = new Col(), hc = new Col();
  const reach = () => G.quality > 0 ? 60 : 36;
  L.shows = pj => !!(X.PDEF[pj.type].look && halo && pj.p.distanceToSquared(G.camera.position) < 4900);

  L.render = function () {
    L.init(); const cam = G.camera, cp = cam.position, t = G.time; cam.updateMatrixWorld(); fr.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const k of TYPES) B[k].n[0] = B[k].n[1] = B[k].n[2] = 0;
    let nh = 0, np = 0, nb = 0; const far = reach(), far2 = far * far, hf2 = far2 * 3.2;
    for (let i = 0; i < 6; i++) shellM[i].color.copy(RC[i]).multiplyScalar(GLOW[i] * 0.45 * (i > 2 ? 1 + 0.3 * Math.sin(t * 3.2) : 1));
    // things on the ground
    for (const pk of G.world.pickups) {
      if (!pk.act) continue; const d2 = pk.p.distanceToSquared(cp); if (d2 > hf2) continue;
      sp.center.copy(pk.p); sp.radius = 2; if (!fr.intersectsSphere(sp)) continue;
      const it = It.ITEMS[pk.item], rar = it.rar, dist = Math.sqrt(d2), ht = pk.t, pulse = rar > 2 ? 1 + 0.22 * Math.sin(ht * 3.4) : 1, y = pk.p.y + Math.sin(ht * 1.9) * 0.06;
      hc.copy(RC[rar]).multiplyScalar(GLOW[rar] * pulse * 0.42 * G.clamp((Math.sqrt(hf2) - dist) / 18, 0, 1));
      const hs = (0.95 + rar * 0.17) * (dist > far ? 0.75 : 1);
      if (push(halo, nh, _m.compose(_p.set(pk.p.x, y, pk.p.z), cam.quaternion, _s.set(hs, hs, hs)), hc)) nh++;
      if (d2 > far2) continue;
      if (d2 < far2 * 0.5 && !pk.vy) { hc.copy(RC[rar]).multiplyScalar(GLOW[rar] * pulse * 0.55); const w = 1.1 + rar * 0.22; if (push(pool, np, _m.compose(_p.set(pk.p.x, pk.p.y - 0.54, pk.p.z), _q.identity(), _s.set(w, 1, w)), hc)) np++; }
      if (rar > 1) { hc.copy(RC[rar]).multiplyScalar(0.16 + 0.11 * (rar - 1) * pulse); const w = 0.28 + rar * 0.07, h = 1.2 + rar * 0.28; if (push(beam, nb, _m.compose(_p.set(pk.p.x, pk.p.y - 0.5, pk.p.z), _q.setFromAxisAngle(G.UP, Math.atan2(cp.x - pk.p.x, cp.z - pk.p.z)), _s.set(w, h, 1)), hc)) nb++; }
      const a = look(pk.item), cls = it.b.c; yq.setFromAxisAngle(G.UP, ht * 0.8); _q2.setFromAxisAngle(RIGHT, cls === 'm' ? -0.75 : cls === 'g' ? -0.16 : 0); yq.multiply(_q2);
      base.compose(_p.set(pk.p.x, y, pk.p.z), yq, _s.setScalar(a.s)); base.multiply(_m.makeTranslation(-a.ctr.x, -a.ctr.y, -a.ctr.z));
      draw(a, base, dist < far * 0.62 ? sc.copy(RC[rar]).multiplyScalar(GLOW[rar] * pulse * 0.6) : null);
    }
    // things in the air
    for (const pj of It.projs) {
      const D = X.PDEF[pj.type]; if (!D.look || !L.shows(pj)) continue; const it = pj.it && pj.it.id != null ? pj.it : null; let a;
      if (D.look === 'item') { if (!it) continue; a = look(it.id); }
      else { const key = pj.type + (it ? it.id : ''); a = SHOTS.get(key); if (!a) { a = compile(D.look, it || { col: pj.col }, 0.008); SHOTS.set(key, a); if (SHOTS.size > 400) SHOTS.delete(SHOTS.keys().next().value); } }
      const q = pj.q || (pj.q = new Q());
      if (!pj.stuck) { const l = pj.v.length(); if (D.spin === 1) q.setFromAxisAngle(G.UP, pj.age * 22); else if (D.spin === 2) q.setFromEuler(_e.set(pj.age * 7, pj.age * 4, 0)); else if (l > 0.1) { q.setFromUnitVectors(FWD, _p.copy(pj.v).divideScalar(l)); if (D.spin === 3) q.multiply(_q.setFromAxisAngle(RIGHT, pj.age * 16)); } }
      base.compose(pj.p, q, _s.setScalar(pj.opt.big || 1)); base.multiply(_m.makeTranslation(-a.ctr.x, -a.ctr.y, -a.ctr.z)); draw(a, base, it && it.rar > 0 ? sc.copy(RC[it.rar]).multiplyScalar(GLOW[it.rar] * 0.6) : null);
    }
    for (const k of TYPES) { const b = B[k]; flush(b.lit, b.n[0]); flush(b.glow, b.n[1]); flush(b.shell, b.n[2]); }
    flush(halo, nh); flush(pool, np); flush(beam, nb);
  };
})(window.G);
