'use strict';
(function (G) {
  const V = THREE.Vector3;
  const W = G.world = { cols: [], grid: new Map(), cell: 8, stamp: 1, buildings: [], pickups: [], spawns: [], meshes: [] };
  const key = (cx, cz) => (cx + 4096) * 8192 + (cz + 4096);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V(), _p = new V(), _c = new THREE.Color();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  W.ZERO = ZERO;

  G.mkInst = function (geo, mat, cap, shadow) {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.setColorAt(0, _c.set(0xffffff));
    m.count = 0; m.userData.cap = cap; m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (shadow) { m.castShadow = G.quality > 0; m.receiveShadow = G.quality > 0; }
    return m;
  };
  function inst(mesh, x, y, z, sx, sy, sz, color, list, yaw) {
    if (mesh.count >= mesh.userData.cap) return -1;
    const i = mesh.count++;
    _q.set(0, 0, 0, 1); if (yaw) _q.setFromAxisAngle(G.UP, yaw);
    _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    mesh.setMatrixAt(i, _m); mesh.setColorAt(i, _c.set(color));
    if (list) list.push({ mesh, i, m: _m.clone() });
    return i;
  }
  W.inst = inst;

  // ---------- collision grid ----------
  W.addCol = function (minx, miny, minz, maxx, maxy, maxz, owner) {
    const c = { minx, miny, minz, maxx, maxy, maxz, owner: owner || null, dead: false, s: 0 };
    W.cols.push(c);
    const cs = W.cell;
    for (let cx = Math.floor(minx / cs); cx <= Math.floor(maxx / cs); cx++)
      for (let cz = Math.floor(minz / cs); cz <= Math.floor(maxz / cs); cz++) {
        const k = key(cx, cz); let a = W.grid.get(k); if (!a) { a = []; W.grid.set(k, a); } a.push(c);
      }
    return c;
  };
  W.query = function (minx, minz, maxx, maxz, out) {
    out.length = 0; const st = ++W.stamp, cs = W.cell;
    const ax = Math.floor(minx / cs), bx = Math.floor(maxx / cs), az = Math.floor(minz / cs), bz = Math.floor(maxz / cs);
    for (let cx = ax; cx <= bx; cx++) for (let cz = az; cz <= bz; cz++) {
      const a = W.grid.get(key(cx, cz)); if (!a) continue;
      for (let i = 0; i < a.length; i++) { const c = a[i]; if (!c.dead && c.s !== st) { c.s = st; out.push(c); } }
    }
    return out;
  };
  const qa = [], qb = [];
  W.sphereCollide = function (p, r, vel, bounce) {
    const arr = W.query(p.x - r, p.z - r, p.x + r, p.z + r, qa); let hit = false;
    for (let i = 0; i < arr.length; i++) {
      const c = arr[i];
      const cx = G.clamp(p.x, c.minx, c.maxx), cy = G.clamp(p.y, c.miny, c.maxy), cz = G.clamp(p.z, c.minz, c.maxz);
      const dx = p.x - cx, dy = p.y - cy, dz = p.z - cz, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= r * r) continue;
      hit = true;
      let nx, ny, nz, pen;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; nz = dz / d; pen = r - d; }
      else {
        const e = [p.x - c.minx, c.maxx - p.x, p.y - c.miny, c.maxy - p.y, p.z - c.minz, c.maxz - p.z];
        let mi = 0; for (let k = 1; k < 6; k++) if (e[k] < e[mi]) mi = k;
        nx = mi === 0 ? -1 : mi === 1 ? 1 : 0; ny = mi === 2 ? -1 : mi === 3 ? 1 : 0; nz = mi === 4 ? -1 : mi === 5 ? 1 : 0; pen = e[mi] + r;
      }
      p.x += nx * pen; p.y += ny * pen; p.z += nz * pen;
      if (vel) { const vn = vel.x * nx + vel.y * ny + vel.z * nz; if (vn < 0) { const k = (1 + (bounce || 0)) * vn; vel.x -= k * nx; vel.y -= k * ny; vel.z -= k * nz; } }
    }
    return hit;
  };
  // vertical cylinder vs boxes. returns true if standing on something
  W.charCollide = function (p, v, r, h, py0) {
    let ground = false;
    const arr = W.query(p.x - r, p.z - r, p.x + r, p.z + r, qb);
    for (let i = 0; i < arr.length; i++) {
      const c = arr[i];
      const qx = G.clamp(p.x, c.minx, c.maxx), qz = G.clamp(p.z, c.minz, c.maxz);
      let dx = p.x - qx, dz = p.z - qz; const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (p.y >= c.maxy - 0.01) { if (p.y - c.maxy < 0.06 && v.y <= 0.01) ground = true; continue; }
      if (p.y + h <= c.miny) continue;
      if (c.maxy - p.y <= 0.55 || (py0 !== undefined && py0 >= c.maxy - 0.05 && v.y <= 0)) { p.y = c.maxy; if (v.y < 0) v.y = 0; ground = true; continue; }
      if (v.y > 0 && (p.y + h) - c.miny < 0.45 && d2 < 1e-6) { p.y = c.miny - h; v.y = 0; continue; }
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k;
        const nx = dx / d, nz = dz / d, vn = v.x * nx + v.z * nz; if (vn < 0) { v.x -= vn * nx; v.z -= vn * nz; }
      } else {
        const e0 = p.x - c.minx, e1 = c.maxx - p.x, e2 = p.z - c.minz, e3 = c.maxz - p.z, mn = Math.min(e0, e1, e2, e3);
        if (mn === e0) { p.x = c.minx - r; v.x = Math.min(v.x, 0); } else if (mn === e1) { p.x = c.maxx + r; v.x = Math.max(v.x, 0); }
        else if (mn === e2) { p.z = c.minz - r; v.z = Math.min(v.z, 0); } else { p.z = c.maxz + r; v.z = Math.max(v.z, 0); }
      }
    }
    return ground;
  };
  function slab(o, d, c, maxT, res) {
    let t0 = 0, t1 = maxT, ax = -1, sg = 0;
    const mins = [c.minx, c.miny, c.minz], maxs = [c.maxx, c.maxy, c.maxz], os = [o.x, o.y, o.z], ds = [d.x, d.y, d.z];
    for (let k = 0; k < 3; k++) {
      if (Math.abs(ds[k]) < 1e-9) { if (os[k] < mins[k] || os[k] > maxs[k]) return false; continue; }
      let ta = (mins[k] - os[k]) / ds[k], tb = (maxs[k] - os[k]) / ds[k], s = -1;
      if (ta > tb) { const t = ta; ta = tb; tb = t; s = 1; }
      if (ta > t0) { t0 = ta; ax = k; sg = s; }
      if (tb < t1) t1 = tb;
      if (t0 > t1) return false;
    }
    if (ax < 0) return false;
    res.t = t0; res.ax = ax; res.sg = sg; return true;
  }
  const sr = { t: 0, ax: 0, sg: 0 };
  W.raycast = function (o, d, maxD, out) {
    out = out || {}; out.point = out.point || new V(); out.normal = out.normal || new V();
    let best = maxD, bc = null, bax = 1, bsg = 1;
    if (d.y < -1e-6) { const t = -o.y / d.y; if (t >= 0 && t < best) { best = t; bc = 'ground'; bax = 1; bsg = 1; } }
    const st = ++W.stamp, cs = W.cell, step = cs * 0.4;
    for (let s = 0; s <= best + step; s += step) {
      const px = o.x + d.x * s, pz = o.z + d.z * s;
      const a = W.grid.get(key(Math.floor(px / cs), Math.floor(pz / cs))); if (!a) continue;
      for (let i = 0; i < a.length; i++) {
        const c = a[i]; if (c.dead || c.s === st) continue; c.s = st;
        if (slab(o, d, c, best, sr) && sr.t < best) { best = sr.t; bc = c; bax = sr.ax; bsg = sr.sg; }
      }
    }
    out.t = best; out.col = bc; out.point.copy(o).addScaledVector(d, best);
    out.normal.set(bax === 0 ? bsg : 0, bax === 1 ? bsg : 0, bax === 2 ? bsg : 0);
    return bc !== null;
  };
  W.covered = function (p) { const r = W.raycast(_p.set(p.x, p.y + 2, p.z), G.UP, 80, W._cr || (W._cr = {})); return !!r && W._cr.col && W._cr.col !== 'ground'; };

  // ---------- materials ----------
  function initMats() {
    if (W.facadeMat) return;
    W.facadeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.05 });
    W.facadeMat.onBeforeCompile = sh => {
      sh.uniforms.uNight = { value: 0.15 }; W.facadeMat.userData.u = sh.uniforms;
      sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wpp = vec4(transformed,1.0); vec3 wnn = objectNormal;
        #ifdef USE_INSTANCING
          wpp = instanceMatrix*wpp; wnn = mat3(instanceMatrix)*wnn;
        #endif
        wpp = modelMatrix*wpp; vWP = wpp.xyz; vWN = normalize(mat3(modelMatrix)*wnn);`);
      sh.fragmentShader = 'uniform float uNight; varying vec3 vWP; varying vec3 vWN;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 an = abs(vWN);
          if(an.y < 0.5){
            float u = an.x > 0.5 ? vWP.z : vWP.x;
            vec2 cell = vec2(u/2.7, (vWP.y-0.4)/3.6);
            vec2 f = fract(cell); vec2 id = floor(cell);
            float win = step(0.2,f.x)*step(f.x,0.8)*step(0.3,f.y)*step(f.y,0.84)*step(0.0,vWP.y-0.9);
            float hsh = fract(sin(dot(id+floor(vWP.xz*0.013)*17.0+an.x*3.0, vec2(12.9898,78.233)))*43758.5453);
            vec3 glass = mix(vec3(0.05,0.08,0.11), vec3(0.30,0.40,0.50), hsh*0.6);
            diffuseColor.rgb = mix(diffuseColor.rgb, glass, win);
            roughnessFactor = mix(roughnessFactor, 0.1, win);
            float lit = step(0.5, hsh) * uNight;
            totalEmissiveRadiance += win * lit * mix(vec3(1.0,0.76,0.42), vec3(0.65,0.82,1.0), step(0.86,hsh)) * 1.4;
            float ledge = step(0.9, f.y) * (1.0 - win);
            diffuseColor.rgb *= 1.0 - ledge*0.22;
          } else if (vWN.y > 0.5) { diffuseColor.rgb *= 0.8; } }`);
    };
    W.plainMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    W.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffd68a, emissiveIntensity: 0.3 });
    W.box = new THREE.BoxGeometry(1, 1, 1);
    // ground texture: one 40 m block
    const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const g = cv.getContext('2d'); const s = 1024 / 40;
    g.fillStyle = '#2b2d30'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 26000; i++) { const v = 28 + Math.random() * 34 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},0.35)`; g.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2); }
    for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(15,15,15,0.5)'; g.lineWidth = 1.5; g.beginPath(); let x = Math.random() * 10 * s, y = Math.random() * 1024; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = '#8b8882'; g.fillRect(10 * s, 10 * s, 30 * s, 30 * s);
    g.strokeStyle = 'rgba(0,0,0,0.14)'; g.lineWidth = 1;
    for (let k = 10; k <= 40; k += 1.5) { g.beginPath(); g.moveTo(k * s, 10 * s); g.lineTo(k * s, 40 * s); g.stroke(); g.beginPath(); g.moveTo(10 * s, k * s); g.lineTo(40 * s, k * s); g.stroke(); }
    g.fillStyle = '#76736c'; g.fillRect(12.5 * s, 12.5 * s, 25 * s, 25 * s);
    for (let i = 0; i < 9000; i++) { const v = 100 + Math.random() * 40 | 0; g.fillStyle = `rgba(${v},${v - 3},${v - 8},0.25)`; g.fillRect(12.5 * s + Math.random() * 25 * s, 12.5 * s + Math.random() * 25 * s, 2, 2); }
    g.strokeStyle = '#bdb7ab'; g.lineWidth = 5; g.strokeRect(10 * s + 2.5, 10 * s + 2.5, 30 * s - 5, 30 * s - 5);
    g.fillStyle = '#d9b23a'; for (let x = 12; x < 40; x += 4) { g.fillRect(x * s, 4.85 * s, 2 * s, 0.3 * s); g.fillRect(4.85 * s, x * s, 0.3 * s, 2 * s); }
    g.fillStyle = 'rgba(225,225,225,0.85)'; for (let k = 0.6; k < 10; k += 1.2) { g.fillRect(10.5 * s, k * s, 1.5 * s, 0.6 * s); g.fillRect(k * s, 10.5 * s, 0.6 * s, 1.5 * s); g.fillRect(38.2 * s, k * s, 1.5 * s, 0.6 * s); g.fillRect(k * s, 38.2 * s, 0.6 * s, 1.5 * s); }
    g.fillStyle = 'rgba(240,240,240,0.7)'; g.fillRect(9.7 * s, 0, 0.12 * s, 10 * s); g.fillRect(0, 9.7 * s, 10 * s, 0.12 * s); g.fillRect(0.2 * s, 0, 0.12 * s, 10 * s); g.fillRect(0, 0.2 * s, 10 * s, 0.12 * s);
    const tex = W.groundTex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = Math.min(8, G.renderer.capabilities.getMaxAnisotropy());
    W.groundMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.93, metalness: 0, emissive: 0x000000 });
    W.waterMat = new THREE.MeshStandardMaterial({ color: 0x1d5f7a, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.78 });
    W.pkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.2, emissive: 0x222222 });
  }

  const PAL = ['#8c8a85', '#a39e93', '#b5a58a', '#9b5f4b', '#7d4b3b', '#6e7f86', '#c2b8a3', '#5f6b73', '#a07c5a', '#d0c7b4', '#7a8a7a', '#94573f', '#4f5a62', '#b9b1a6', '#8f9ba3', '#a86a4f'];

  W.clear = function () {
    for (const m of W.meshes) { G.scene.remove(m); if (m.isInstancedMesh) m.dispose(); }
    W.meshes = []; W.cols = []; W.grid = new Map(); W.buildings = []; W.pickups = []; W.spawns = [];
  };
  function add(m) { G.scene.add(m); W.meshes.push(m); return m; }

  W.build = function (seed) {
    initMats(); W.clear();
    W.seed = seed; const rng = G.mulberry(seed); W.rng = rng;
    const N = W.N = G.quality > 0 ? 8 : 6, B = W.B = 40, RD = W.RD = 10, half = W.half = N * B / 2;
    const M = N + 8, size = M * B;
    W.groundTex.repeat.set(M, M);
    W.ground = add(new THREE.Mesh(new THREE.PlaneGeometry(size, size), W.groundMat));
    W.ground.rotation.x = -Math.PI / 2; W.ground.receiveShadow = G.quality > 0;
    W.water = add(new THREE.Mesh(new THREE.PlaneGeometry(size, size), W.waterMat)); W.water.rotation.x = -Math.PI / 2; W.water.position.y = -6; W.water.visible = false;
    W.facade = add(G.mkInst(W.box, W.facadeMat, 2600, true));
    W.plain = add(G.mkInst(W.box, W.plainMat, 4200, true));
    W.trunk = add(G.mkInst(new THREE.CylinderGeometry(0.16, 0.24, 1, 6), new THREE.MeshStandardMaterial({ color: 0x5b4030, roughness: 1 }), 500, true));
    W.crown = add(G.mkInst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), 500, true));
    W.pole = add(G.mkInst(new THREE.CylinderGeometry(0.09, 0.12, 1, 6), new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.5, metalness: 0.7 }), 300, true));
    W.lamp = add(G.mkInst(W.box, W.lampMat, 300, false));
    W.pk = add(G.mkInst(new THREE.OctahedronGeometry(0.17), W.pkMat, 800, false));

    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x0 = -half + i * B, z0 = -half + j * B;
      const lx0 = x0 + RD + 1.5, lx1 = x0 + B - 1.5, lz0 = z0 + RD + 1.5, lz1 = z0 + B - 1.5;
      W.spawns.push(new V(x0 + 5, 0, z0 + 5), new V(x0 + 5, 0, z0 + 25), new V(x0 + 25, 0, z0 + 5));
      // street lamps & sidewalk trees
      lampAt(x0 + RD + 0.9, z0 + RD + 0.9);
      if (rng() < 0.5) lampAt(x0 + B - 0.9, z0 + RD + 0.9);
      for (let k = 0; k < 2; k++) if (rng() < 0.55) tree(x0 + RD + 0.9, z0 + RD + 6 + rng() * 20, 0.8 + rng() * 0.5, rng);
      for (let k = 0; k < 2; k++) if (rng() < 0.55) tree(x0 + RD + 6 + rng() * 20, z0 + RD + 0.9, 0.8 + rng() * 0.5, rng);
      // parked cars
      if (G.phys) {
        if (rng() < 0.7) G.phys.addCar(new V(x0 + 1.7, 0.75, z0 + RD + 3 + rng() * 22), 0, null);
        if (rng() < 0.6) G.phys.addCar(new V(x0 + RD + 3 + rng() * 22, 0.75, z0 + 8.3), Math.PI / 2, null);
        if (rng() < 0.35) G.phys.addBarrel(new V(x0 + RD + 1.2 + rng() * 2, 0.6, z0 + RD + 1.2 + rng() * 26));
      }
      const r = rng();
      const dc = Math.hypot(x0 + B / 2, z0 + B / 2) / half;
      if (r < 0.1) { park(lx0, lz0, lx1, lz1, rng); continue; }
      let rects;
      if (r < 0.35) rects = [[lx0, lz0, lx1, lz1]];
      else if (r < 0.7) {
        if (rng() < 0.5) { const m = G.lerp(lx0, lx1, 0.38 + rng() * 0.24); rects = [[lx0, lz0, m - 0.8, lz1], [m + 0.8, lz0, lx1, lz1]]; }
        else { const m = G.lerp(lz0, lz1, 0.38 + rng() * 0.24); rects = [[lx0, lz0, lx1, m - 0.8], [lx0, m + 0.8, lx1, lz1]]; }
      } else {
        const mx = (lx0 + lx1) / 2, mz = (lz0 + lz1) / 2;
        rects = [[lx0, lz0, mx - 0.8, mz - 0.8], [mx + 0.8, lz0, lx1, mz - 0.8], [lx0, mz + 0.8, mx - 0.8, lz1], [mx + 0.8, mz + 0.8, lx1, lz1]];
      }
      for (const [a, b2, c, d] of rects) {
        const w = Math.max(6, (c - a) - rng() * 2.2), dd = Math.max(6, (d - b2) - rng() * 2.2);
        const cx = (a + c) / 2, cz = (b2 + d) / 2;
        let floors = 1 + Math.floor(Math.pow(rng(), 2.2) * 12 + (1 - dc) * rng() * 7);
        if (G.quality === 0) floors = Math.min(floors, 9);
        const h = 4.2 + floors * 3.6;
        const ds = [cx - w / 2 - (x0 + RD), (x0 + B) - (cx + w / 2), cz - dd / 2 - (z0 + RD), (z0 + B) - (cz + dd / 2)];
        let side = 0; for (let k = 1; k < 4; k++) if (ds[k] < ds[side]) side = k;
        building(cx, cz, w, dd, h, side, rng);
      }
    }
    for (const m of [W.facade, W.plain, W.trunk, W.crown, W.pole, W.lamp]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    W.pkTimer = 0;
  };

  function lampAt(x, z) {
    inst(W.pole, x, 3.2, z, 1, 6.4, 1, 0xffffff);
    inst(W.lamp, x, 6.35, z, 0.6, 0.18, 0.6, 0xffffff);
    W.addCol(x - 0.12, 0, z - 0.12, x + 0.12, 6.4, z + 0.12, null);
  }
  function tree(x, z, s, rng) {
    const h = 2.2 * s + rng();
    inst(W.trunk, x, h / 2, z, s, h, s, 0xffffff);
    const hue = 0.22 + rng() * 0.1;
    _c.setHSL(hue, 0.45, 0.22 + rng() * 0.1);
    inst(W.crown, x, h + 1.1 * s, z, 1.6 * s, 1.5 * s + rng() * 0.6, 1.6 * s, _c.getHex());
    W.addCol(x - 0.22, 0, z - 0.22, x + 0.22, h, z + 0.22, null);
  }
  function park(x0, z0, x1, z1, rng) {
    inst(W.plain, (x0 + x1) / 2, 0.04, (z0 + z1) / 2, x1 - x0, 0.08, z1 - z0, 0x4f6b35);
    inst(W.plain, (x0 + x1) / 2, 0.06, (z0 + z1) / 2, 2.4, 0.08, z1 - z0, 0x9b9283);
    for (let i = 0; i < 9; i++) tree(G.lerp(x0 + 2, x1 - 2, rng()), G.lerp(z0 + 2, z1 - 2, rng()), 0.9 + rng() * 0.8, rng);
    for (let i = 0; i < 3; i++) { const x = (x0 + x1) / 2 + 2, z = G.lerp(z0 + 3, z1 - 3, i / 2); inst(W.plain, x, 0.45, z, 0.6, 0.12, 2, 0x6b4a2e); inst(W.plain, x + 0.25, 0.75, z, 0.1, 0.5, 2, 0x6b4a2e); W.addCol(x - 0.3, 0, z - 1, x + 0.3, 0.5, z + 1, null); }
    W.spawnPickup(G.items.randomItem(rng), new V((x0 + x1) / 2, 0.6, (z0 + z1) / 2));
  }
  function building(cx, cz, w, d, h, side, rng) {
    const col = PAL[Math.floor(rng() * PAL.length)];
    const b = { id: W.buildings.length, x: cx, z: cz, w, d, h, side, alive: true, parts: [], cols: [], rubble: [], color: col, smoke: 0 };
    b.maxHp = b.hp = 220 + w * d * h * 0.05;
    const T = 0.35, FH = 4.2, DW = 2.4, DH = 2.9;
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    _c.set(col); const roofCol = _c.clone().multiplyScalar(0.55).getHex();
    const floorCol = [0x5a4c40, 0x3f4a52, 0x6b6258, 0x4a3b36][Math.floor(rng() * 4)];
    inst(W.plain, cx, 0.03, cz, w - 0.2, 0.06, d - 0.2, floorCol, b.parts);
    const piece = (px, py, pz, sx, sy, sz) => { inst(W.facade, px, py, pz, sx, sy, sz, col, b.parts); b.cols.push(W.addCol(px - sx / 2, py - sy / 2, pz - sz / 2, px + sx / 2, py + sy / 2, pz + sz / 2, b)); };
    const wallX = (zc, door) => {
      if (!door) piece(cx, FH / 2, zc, w, FH, T);
      else { const a = cx - DW / 2, bb = cx + DW / 2; piece((x0 + a) / 2, FH / 2, zc, a - x0, FH, T); piece((bb + x1) / 2, FH / 2, zc, x1 - bb, FH, T); piece(cx, (DH + FH) / 2, zc, DW, FH - DH, T); }
    };
    const wallZ = (xc, door) => {
      if (!door) piece(xc, FH / 2, cz, T, FH, d);
      else { const a = cz - DW / 2, bb = cz + DW / 2; piece(xc, FH / 2, (z0 + a) / 2, T, FH, a - z0); piece(xc, FH / 2, (bb + z1) / 2, T, FH, z1 - bb); piece(xc, (DH + FH) / 2, cz, T, FH - DH, DW); }
    };
    wallZ(x0 + T / 2, side === 0); wallZ(x1 - T / 2, side === 1); wallX(z0 + T / 2, side === 2); wallX(z1 - T / 2, side === 3);
    piece(cx, (FH + h) / 2, cz, w, h - FH, d);
    inst(W.plain, cx, h + 0.15, cz, w + 0.3, 0.3, d + 0.3, roofCol, b.parts);
    b.cols.push(W.addCol(x0 - 0.15, h, z0 - 0.15, x1 + 0.15, h + 0.3, z1 + 0.15, b));
    const nu = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < nu; i++) {
      const sx = 1.4 + rng() * 2, sz = 1.4 + rng() * 2, sy = 0.8 + rng() * 1.6;
      const ux = cx + (rng() - 0.5) * (w - sx - 1), uz = cz + (rng() - 0.5) * (d - sz - 1);
      inst(W.plain, ux, h + 0.3 + sy / 2, uz, sx, sy, sz, 0x8d9093, b.parts);
      b.cols.push(W.addCol(ux - sx / 2, h + 0.3, uz - sz / 2, ux + sx / 2, h + 0.3 + sy, uz + sz / 2, b));
    }
    // awning
    const awc = ['#b23a2e', '#2e6fb2', '#2f8a5a', '#c9a227', '#6a3fa0'][Math.floor(rng() * 5)];
    if (side === 0) inst(W.plain, x0 - 0.8, DH + 0.35, cz, 1.6, 0.12, DW + 1.6, awc, b.parts);
    if (side === 1) inst(W.plain, x1 + 0.8, DH + 0.35, cz, 1.6, 0.12, DW + 1.6, awc, b.parts);
    if (side === 2) inst(W.plain, cx, DH + 0.35, z0 - 0.8, DW + 1.6, 0.12, 1.6, awc, b.parts);
    if (side === 3) inst(W.plain, cx, DH + 0.35, z1 + 0.8, DW + 1.6, 0.12, 1.6, awc, b.parts);
    // interior: shelves on the wall opposite the door, a counter
    const sc = 0x5d4a3a;
    const shelf = (px, pz, sx, sz) => { inst(W.plain, px, 0.9, pz, sx, 1.8, sz, sc, b.parts); b.cols.push(W.addCol(px - sx / 2, 0, pz - sz / 2, px + sx / 2, 1.8, pz + sz / 2, b)); };
    if (side === 0) shelf(x1 - T - 0.4, cz, 0.7, d * 0.55);
    if (side === 1) shelf(x0 + T + 0.4, cz, 0.7, d * 0.55);
    if (side === 2) shelf(cx, z1 - T - 0.4, w * 0.55, 0.7);
    if (side === 3) shelf(cx, z0 + T + 0.4, w * 0.55, 0.7);
    if (w > 8 && d > 8) { const px = cx + (side < 2 ? 0 : (rng() < 0.5 ? -1 : 1) * w * 0.25), pz = cz + (side < 2 ? (rng() < 0.5 ? -1 : 1) * d * 0.25 : 0); inst(W.plain, px, 0.5, pz, 1.6, 1.0, 1.6, 0x3b3330, b.parts); b.cols.push(W.addCol(px - 0.8, 0, pz - 0.8, px + 0.8, 1.0, pz + 0.8, b)); }
    W.buildings.push(b);
    const np = 1 + Math.floor(rng() * 2.6);
    for (let i = 0; i < np; i++) W.spawnPickup(G.items.randomItem(rng), new V(cx + (rng() - 0.5) * w * 0.35, 0.6, cz + (rng() - 0.5) * d * 0.35));
    return b;
  }

  W.destroyBuilding = function (b, src, fromNet) {
    if (!b || !b.alive) return;
    b.alive = false; b.hp = 0;
    for (const p of b.parts) p.mesh.setMatrixAt(p.i, ZERO);
    for (const c of b.cols) c.dead = true;
    const cen = new V(b.x, b.h * 0.4, b.z);
    const n = G.quality > 0 ? G.clamp(Math.round(b.w * b.d * b.h / 220), 16, 48) : G.clamp(Math.round(b.w * b.d * b.h / 400), 8, 20);
    const s = src || cen;
    for (let i = 0; i < n; i++) {
      const p = new V(b.x + (Math.random() - 0.5) * b.w, Math.random() * b.h, b.z + (Math.random() - 0.5) * b.d);
      const v = new V(p.x - s.x, 0, p.z - s.z).normalize().multiplyScalar(2 + Math.random() * 7); v.y = Math.random() * 5;
      const sz = new V(1 + Math.random() * 2.6, 0.8 + Math.random() * 2, 1 + Math.random() * 2.6);
      G.phys.addDebris(p, v, sz, b.color, 22 + Math.random() * 18, 1);
    }
    for (let i = 0; i < 6; i++) {
      const sx = 1.5 + Math.random() * b.w * 0.4, sz = 1.5 + Math.random() * b.d * 0.4, sy = 0.4 + Math.random() * 1.4;
      const px = b.x + (Math.random() - 0.5) * (b.w - sx), pz = b.z + (Math.random() - 0.5) * (b.d - sz);
      const idx = inst(W.plain, px, sy / 2, pz, sx, sy, sz, i % 2 ? b.color : 0x6d655c, null, Math.random());
      if (idx >= 0) b.rubble.push({ i: idx, c: W.addCol(px - sx / 2, 0, pz - sz / 2, px + sx / 2, sy * 0.85, pz + sz / 2, null) });
    }
    W.plain.instanceMatrix.needsUpdate = true; W.plain.instanceColor.needsUpdate = true; W.facade.instanceMatrix.needsUpdate = true;
    G.fx.collapseCloud(b);
    G.sfx('crumble', cen, 2);
    const dist = cen.distanceTo(G.camera.position);
    G.fx.shake(G.clamp(1.2 - dist / 120, 0, 1));
    G.chars.areaHit(cen, Math.max(b.w, b.d) * 0.7, 35, null, 9, true);
    if (!fromNet && G.net) G.net.send({ t: 'bd', b: b.id });
  };
  W.rebuildAll = function () {
    let any = false;
    for (const b of W.buildings) {
      if (b.alive) { b.hp = b.maxHp; continue; }
      any = true; b.alive = true; b.hp = b.maxHp;
      for (const p of b.parts) p.mesh.setMatrixAt(p.i, p.m);
      for (const c of b.cols) c.dead = false;
      for (const r of b.rubble) { W.plain.setMatrixAt(r.i, ZERO); r.c.dead = true; }
      b.rubble = [];
      G.fx.sparkle(new V(b.x, b.h / 2, b.z), Math.max(b.w, b.d, b.h) / 2, 0x9fe8ff, 40);
    }
    if (any) { W.plain.instanceMatrix.needsUpdate = true; W.facade.instanceMatrix.needsUpdate = true; }
  };
  W.damageArea = function (p, r, dmg, src) {
    for (const b of W.buildings) {
      if (!b.alive) continue;
      const dx = Math.max(Math.abs(p.x - b.x) - b.w / 2, 0), dz = Math.max(Math.abs(p.z - b.z) - b.d / 2, 0), dy = Math.max(p.y - b.h, 0);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > r) continue;
      b.hp -= dmg * (1 - d / r * 0.7);
      if (b.hp <= 0) W.destroyBuilding(b, src || p);
    }
  };
  W.buildingAt = function (p) {
    for (const b of W.buildings) if (b.alive && Math.abs(p.x - b.x) < b.w / 2 && Math.abs(p.z - b.z) < b.d / 2 && p.y < b.h + 0.5) return b;
    return null;
  };
  W.randomStreet = function (rng) { rng = rng || Math.random; const s = W.spawns[Math.floor(rng() * W.spawns.length)]; return new V(s.x + (rng() - 0.5) * 6, 0, s.z + (rng() - 0.5) * 6); };
  W.randomBuilding = function (rng) { rng = rng || Math.random; const a = W.buildings.filter(b => b.alive); return a.length ? a[Math.floor(rng() * a.length)] : null; };

  // ---------- pickups ----------
  W.spawnPickup = function (item, pos, vy) {
    let pk = W.pickups.find(p => !p.act);
    if (!pk) { if (W.pickups.length >= 780) return null; pk = { p: new V() }; W.pickups.push(pk); }
    pk.item = item; pk.p.copy(pos); pk.vy = vy || 0; pk.act = true; pk.t = Math.random() * 6; pk.age = 0;
    return pk;
  };
  W.nearestPickup = function (pos, r) {
    let best = null, bd = r * r;
    for (const pk of W.pickups) { if (!pk.act) continue; const d = pk.p.distanceToSquared(pos); if (d < bd) { bd = d; best = pk; } }
    return best;
  };
  const RCOL = [];
  W.update = function (dt) {
    if (!RCOL.length) for (const r of G.items.RAR) RCOL.push(new THREE.Color(r.c));
    let n = 0; const cam = G.camera.position;
    for (const pk of W.pickups) {
      if (!pk.act) continue;
      pk.t += dt; pk.age += dt;
      if (pk.vy) {
        pk.p.y += pk.vy * dt;
        if (pk.p.y <= 0.6) { pk.p.y = 0.6; pk.vy = 0; }
        else if (W.sphereCollide(pk.p, 0.35, null)) pk.vy = 0;
      }
      if (G.mods.water > pk.p.y - 0.3) pk.p.y = Math.min(pk.p.y + dt * 2, G.mods.water + 0.3);
      if (pk.mag) { pk.p.lerp(pk.mag, Math.min(1, dt * 4)); pk.mag = null; }
      const it = G.items.ITEMS[pk.item]; const rar = it.rar;
      _q.setFromAxisAngle(G.UP, pk.t * 1.8);
      const s = 0.8 + rar * 0.12;
      _m.compose(_p.set(pk.p.x, pk.p.y + Math.sin(pk.t * 2.5) * 0.12, pk.p.z), _q, _s.set(s, s * 1.3, s));
      W.pk.setMatrixAt(n, _m); W.pk.setColorAt(n, RCOL[rar]);
      n++;
      if (rar >= 2 && Math.random() < dt * (1 + rar) && pk.p.distanceToSquared(cam) < 2500) G.fx.glint(pk.p, RCOL[rar]);
    }
    W.pk.count = n; W.pk.instanceMatrix.needsUpdate = true; if (W.pk.instanceColor) W.pk.instanceColor.needsUpdate = true;
    // respawn loot over time
    W.pkTimer += dt;
    if (W.pkTimer > 15) {
      W.pkTimer = 0;
      if (n < W.buildings.length * 1.4) for (let i = 0; i < 6; i++) { const b = W.randomBuilding(); if (b) W.spawnPickup(G.items.randomItem(), new V(b.x + (Math.random() - 0.5) * b.w * 0.4, 0.6, b.z + (Math.random() - 0.5) * b.d * 0.4)); }
    }
    // damaged buildings smoke
    for (const b of W.buildings) {
      if (!b.alive || b.hp > b.maxHp * 0.6) continue;
      b.smoke += dt;
      if (b.smoke > 0.25) { b.smoke = 0; G.fx.smoke(new V(b.x + (Math.random() - 0.5) * b.w, b.h, b.z + (Math.random() - 0.5) * b.d), 1, 3, 0x3a3634); if (b.hp < b.maxHp * 0.3) G.fx.fire(new V(b.x + (Math.random() - 0.5) * b.w, b.h * Math.random(), b.z + (Math.random() - 0.5) * b.d), 2, 1.5); }
    }
    // water & lava visuals
    const wl = G.mods.water;
    W.water.visible = wl > -0.5; W.water.position.y = G.damp(W.water.position.y, wl, 1.5, dt);
    const lv = G.mods.lava;
    W.groundMat.emissive.setRGB(lv * (0.9 + Math.sin(G.time * 3) * 0.15), lv * 0.22, 0);
    W.groundMat.roughness = G.mods.rain > 0 ? 0.35 : 0.93;
  };
})(window.G);
