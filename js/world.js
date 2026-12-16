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
    m.count = 0; m.userData.cap = cap; m.frustumCulled = m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (shadow) { m.castShadow = G.shadows; m.receiveShadow = G.shadows; }
    return m;
  };
  // surface of the next instances: texture layer (+10 for a glass tower) and a random seed
  const CT = [3, 0.5];
  const surf = W.surf = (layer, seed) => { CT[0] = layer; if (seed != null) CT[1] = seed; };
  G.mkSurf = function (geo, mat, cap, shadow) {
    const g = geo.clone(), a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', a);
    const m = G.mkInst(g, mat, cap, shadow); m.userData.aT = a; return m;
  };
  function inst(mesh, x, y, z, sx, sy, sz, color, list, yaw) {
    if (mesh.count >= mesh.userData.cap) return -1;
    const i = mesh.count++;
    _q.set(0, 0, 0, 1); if (yaw) _q.setFromAxisAngle(G.UP, yaw);
    _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    mesh.setMatrixAt(i, _m); mesh.setColorAt(i, _c.set(color));
    const at = mesh.userData.aT; if (at) { const a = at.array, o = i * 4; a[o] = CT[0]; a[o + 1] = CT[1]; a[o + 2] = 0; a[o + 3] = 0; }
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
  // the openings in ground floor walls let shots and sight through; shatter: also break the panes the ray goes through
  const inPane = (y, u) => { if (y < 1.5 || y > 3.4) return false; const f = u / 2.7 - Math.floor(u / 2.7); return f > 0.21 && f < 0.79; };
  W.raycast = function (o, d, maxD, out, shatter) {
    let pn = null;
    out = out || {}; out.point = out.point || new V(); out.normal = out.normal || new V();
    let best = maxD, bc = null, bax = 1, bsg = 1;
    if (d.y < -1e-6) { const t = -o.y / d.y; if (t >= 0 && t < best) { best = t; bc = 'ground'; bax = 1; bsg = 1; } }
    const st = ++W.stamp, cs = W.cell, step = cs * 0.4;
    for (let s = 0; s <= best + step; s += step) {
      const px = o.x + d.x * s, pz = o.z + d.z * s;
      const a = W.grid.get(key(Math.floor(px / cs), Math.floor(pz / cs))); if (!a) continue;
      for (let i = 0; i < a.length; i++) {
        const c = a[i]; if (c.dead || c.s === st) continue; c.s = st;
        if (slab(o, d, c, best, sr) && sr.t < best) {
          if (c.win && sr.ax === c.win - 1) { const y = o.y + d.y * sr.t, u = c.win === 1 ? o.z + d.z * sr.t : o.x + d.x * sr.t; if (inPane(y, u)) { if (shatter) (pn || (pn = [])).push(c, u, sr.t); continue; } }
          best = sr.t; bc = c; bax = sr.ax; bsg = sr.sg;
        }
      }
    }
    out.t = best; out.col = bc; out.point.copy(o).addScaledVector(d, best);
    out.normal.set(bax === 0 ? bsg : 0, bax === 1 ? bsg : 0, bax === 2 ? bsg : 0);
    if (pn) for (let i = 0; i < pn.length; i += 3) if (pn[i + 2] < best) { const p = pn[i].panes && pn[i].panes.get(Math.floor(pn[i + 1] / 2.7)); if (p) W.shatter(p, d); }
    return bc !== null;
  };
  // ---------- window glass ----------
  W.shatter = function (p, d, quiet) {
    if (!p.on) return; p.on = false; W.glass.setMatrixAt(p.i, ZERO); W.glass.instanceMatrix.needsUpdate = true;
    if (quiet) return;
    const cam = G.camera.position; if ((p.x - cam.x) ** 2 + (p.z - cam.z) ** 2 > 6400) return;
    const at = new V(p.x, 2.4, p.z); G.sfx('glass', at, 0.9, 0.9 + Math.random() * 0.3); G.fx.shards(at, p.ax === 1 ? 0 : p.w, p.ax === 1 ? p.w : 0, d || null, 26);
  };
  W.breakGlass = function (x, y, z, r) {
    if (y > r + 4) return;
    for (const b of W.buildings) { if (!b.alive || Math.abs(b.x - x) > b.w / 2 + r || Math.abs(b.z - z) > b.d / 2 + r) continue; for (const p of b.panes) if (p.on && (p.x - x) ** 2 + (p.z - z) ** 2 < r * r) W.shatter(p, new V(p.x - x, 0, p.z - z).normalize()); }
  };
  W.covered = function (p) { const r = W.raycast(_p.set(p.x, p.y + 2, p.z), G.UP, 80, W._cr || (W._cr = {})); return !!r && W._cr.col && W._cr.col !== 'ground'; };

  // ---------- materials ----------
  function initMats() {
    if (W.facadeMat) return;
    const hi = G.quality > 0;
    W.u = { uNight: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 }, uTime: { value: 0 }, uWind: { value: 0.3 }, uHalf: { value: 160 }, uRain: { value: 0 }, uHor: { value: new THREE.Color(0xb4cbe0) }, uTop: { value: new THREE.Color(0x2a64b4) }, uTx: { value: null }, uTn: { value: null }, uMean: { value: [] } };
    loadTex();
    const cheap = G.renderer.capabilities.isWebGL2; // read the noise from a small texture, that is one step instead of four
    if (cheap) { const r = G.mulberry(11), d = new Uint8Array(65536); for (let i = 0; i < 65536; i++) d[i] = r() * 256; const t = new THREE.DataTexture(d, 256, 256, THREE.RedFormat); t.unpackAlignment = 1; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; W.u.uNz = { value: t }; }
    const NOISE = 'float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\n' + (cheap ? 'uniform sampler2D uNz;\nfloat nn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.0-2.0*f);return textureLod(uNz,(i+f+0.5)*0.00390625,0.0).r;}\n' : 'float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}\n');
    // adds world position, world normal and the shared weather uniforms to a standard material
    const TNF = 'vec3 TN(vec2 p,float l){return vec3(0.5,0.5,0.9);}\n';
    const TEXF = G.soft ? 'uniform vec3 uMean[10];\nvec3 TX(vec2 p,float l){return uMean[int(l)];}\n' + TNF : G.renderer.capabilities.isWebGL2 ? 'precision highp sampler2DArray; uniform sampler2DArray uTx, uTn; uniform vec3 uMean[10];\nvec3 TX(vec2 p,float l){return texture(uTx,vec3(p,l)).rgb;}\n' + 'vec3 TN(vec2 p,float l){return texture(uTn,vec3(p,l)).rgb;}\n' : 'uniform vec3 uMean[10];\nvec3 TX(vec2 p,float l){return vec3(0.2);}\n' + TNF;
    // what a window reflects: sky above a made-up row of buildings
    const CITY = 'uniform vec3 uHor, uTop;\nvec3 cityRef(vec3 r, vec2 at){ float az = atan(r.z,r.x)*6.0, i = floor(az); vec2 bk = floor(at/40.0); float h = 0.10+0.42*hh(vec2(i,bk.x+bk.y*7.0)); vec3 sky = mix(uHor,uTop,sqrt(clamp(r.y,0.0,1.0))); vec3 bl = uHor*(0.14+0.2*hh(vec2(i,9.0)))*(0.7+0.5*step(0.45,fract(az*9.0))*step(0.4,fract(r.y*34.0))); return mix(bl,sky,smoothstep(h-0.012,h+0.012,r.y)); }\n';
    const worldMat = G.worldMat = function (mat, frag, vert, plain) {
      if (G.soft && plain) frag = plain; // few dots and no graphics chip: just the colours
      const sf = frag.includes('vT');
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, W.u);
        sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN; varying float vSd; varying vec4 vT; uniform float uTime, uWind;\n' + (sf ? 'attribute vec4 aT;\n' : '') + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (vert || '')).replace('#include <project_vertex>', `#include <project_vertex>
          vec4 wpp = vec4(transformed,1.0); vec3 wnn = objectNormal; vSd = 0.5; vT = ${sf ? 'aT' : 'vec4(0.0)'};
          #ifdef USE_INSTANCING
            wpp = instanceMatrix*wpp; wnn = mat3(instanceMatrix)*(objectNormal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));
          #endif
          #ifdef USE_INSTANCING_COLOR
            vSd = fract(dot(instanceColor, vec3(71.3,37.7,91.1)));
          #endif
          wpp = modelMatrix*wpp; vWP = wpp.xyz; vWN = normalize(mat3(modelMatrix)*wnn);`);
        sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; varying float vSd; varying vec4 vT; uniform float uNight, uWet, uSnow, uTime, uHalf, uRain;\n' + NOISE + TEXF + CITY + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{' + frag + '}');
      };
      mat.customProgramCacheKey = () => frag.length + '_' + (vert || '').length + frag.slice(0, 40);
      return mat;
    };
    const SNOW = 'float sn = smoothstep(0.5,0.85,vWN.y)*uSnow; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82,0.86,0.92)*(0.9+0.1*nn(vWP.xz*3.0)), sn*0.92); roughnessFactor = mix(roughnessFactor, 0.8, sn);';
    W.facadeMat = worldMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 }), `
      vec3 an = abs(vWN);
      if(an.y < 0.5){
        bool xw = an.x > 0.5; float wy = vWP.y-vT.w, u = xw ? vWP.z : vWP.x; vec3 T = xw ? vec3(0,0,1) : vec3(1,0,0);
        float seed = vT.y, dmg = vT.z, L = floor(mod(vT.x+0.5,10.0)); bool tower = vT.x > 9.5;
        vec2 cell = vec2(u/2.7, (wy-0.4)/3.6), f = fract(cell), id = floor(cell);
        float fw = max(fwidth(u), fwidth(wy)), near = 1.0-smoothstep(0.012,0.06,fw);
        bool gt = tower && id.y > 0.5;
        vec2 lo = gt ? vec2(0.015,0.235) : vec2(0.2,0.3), hi = gt ? vec2(0.985,0.985) : vec2(0.8,0.84);
        float ho = step(lo.x,f.x)*step(f.x,hi.x)*step(lo.y,f.y)*step(f.y,hi.y)*step(0.0,wy-0.9);
        float hsh = hh(id+floor(vWP.xz*0.013)*17.0+an.x*3.0);
        vec2 q = vec2(u,wy)*(L < 2.5 ? 0.46 : 0.31)+seed*7.0;
        vec3 tint = diffuseColor.rgb, col = tint*TX(q,L)/uMean[int(L)], tn = TN(q,L); vec2 nb = (tn.xy*2.0-1.0)*1.1*near; float rough = mix(0.72,1.0,tn.z);
        // dirt, rain streaks under the sills, darker base
        float gr = nn(vec2(u*0.35,wy*0.22)+seed*40.0)*0.6+nn(vec2(u*2.6,wy*0.16))*0.4; col *= mix(0.66,1.1,smoothstep(0.15,0.75,gr));
        col *= mix(0.5,1.0,smoothstep(0.0,1.4,wy+nn(vec2(u*1.5,3.0))*0.6));
        float und = step(0.17,f.x)*step(f.x,0.83)*smoothstep(0.02,0.27,f.y)*step(f.y,0.27); col *= 1.0-und*0.4*nn(vec2(u*9.0,wy*0.5));
        if(!gt){ float band = step(0.93,f.y)*step(1.0,wy); col = mix(col, tint*(0.95+0.25*TX(q*1.3,3.0).r), band*0.8); nb.y += (smoothstep(0.925,0.94,f.y)*(1.0-smoothstep(0.94,0.955,f.y)))*-0.8; col *= 1.0-0.35*smoothstep(0.87,0.93,f.y)*(1.0-band); }
        vec2 wm = vec2(min(f.x-lo.x,hi.x-f.x)*2.7, min(f.y-lo.y,hi.y-f.y)*3.6); float ed = min(wm.x,wm.y);
        // stone surround and sill
        if(!gt){ float trim = (1.0-ho)*step(-0.09,ed)*step(0.6,wy), sill = step(0.18,f.x)*step(f.x,0.82)*step(0.262,f.y)*step(f.y,0.3)*step(0.6,wy); col = mix(col, mix(vec3(0.30,0.285,0.255),tint,0.45)*(0.75+0.5*TX(q*0.7,3.0).g/uMean[3].g), max(trim*0.8,sill)); nb = mix(nb, vec2(0.0), trim*0.6); nb.y += sill*0.5; col *= 1.0-0.45*step(0.235,f.y)*step(f.y,0.262)*step(0.19,f.x)*step(f.x,0.81)*step(0.6,wy); }
        else if(ho < 0.5){ col = f.y < 0.235 ? mix(vec3(0.035,0.04,0.045), tint*0.25, 0.4) : vec3(0.10); rough = 0.35; nb = vec2(0.0); metalnessFactor = 0.5; }
        if(ho > 0.5){
          float fr = gt ? max(step(wm.x,0.03), step(wm.y,0.03)) : max(step(ed,0.055), max(step(abs(f.x-0.5)*2.7,0.024), step(abs(f.y-0.66)*3.6,0.022)));
          if(fr > 0.5){ col = gt ? vec3(0.06) : seed > 0.35 || fw > 0.07 ? vec3(0.03,0.031,0.033) : vec3(0.42,0.40,0.37); rough = 0.42; nb = vec2(0.0); }
          else if(id.y < 0.5){ discard; }
          else {
            vec3 vd = normalize(vWP-cameraPosition); vec3 d = vec3(dot(vd,T), vd.y, max(0.04,-dot(vd,vWN)));
            vec3 p = vec3(f.x*2.7, f.y*3.6, 0.0); float D = 3.2+hsh*1.6;
            float tx = ((d.x>0.0?2.7:0.0)-p.x)/(abs(d.x)<1e-4?1e-4:d.x), ty = ((d.y>0.0?3.6:0.0)-p.y)/(abs(d.y)<1e-4?1e-4:d.y), tz = D/d.z, t = min(tx,min(ty,tz));
            vec3 h = p+d*t; vec3 rc = mix(vec3(0.46,0.38,0.29), vec3(0.32,0.37,0.42), hh(id*1.7+5.0));
            if(t == ty) rc = d.y>0.0 ? vec3(0.66) : vec3(0.17,0.10,0.06); else if(t == tz){ float fu = hh(id+9.0); if(h.y < 0.9+fu*1.3 && h.x > 0.3+fu && h.x < 1.6+fu) rc = mix(vec3(0.20,0.11,0.06), vec3(0.09,0.13,0.18), step(0.5,fu)); else if(abs(h.y-2.2)<0.35 && abs(h.x-1.2)<0.45) rc = vec3(hh(id+1.0),hh(id+2.0),hh(id+3.0))*0.5; }
            rc *= mix(1.0, 0.4, h.z/D); float lit = step(0.5,hsh);
            vec3 lamp = mix(vec3(1.0,0.60,0.27), vec3(0.62,0.82,1.0), step(gt?0.6:0.9,hsh));
            float bl = step(0.55,hh(id+21.0))*step(hi.y-f.y, 0.08+0.36*hh(id+31.0)); rc = mix(rc, vec3(0.50,0.46,0.39)*(0.85+0.15*step(0.5,fract(wy*14.0))), bl);
            // glass: wavy panes that mirror the sky and the buildings across the street
            vec2 wv = (vec2(nn(vec2(u,wy)*0.8+hsh*9.0),nn(vec2(wy,u)*0.8+hsh*5.0))-0.5)*0.05; vec3 gn = normalize(vWN+T*wv.x+vec3(0,1,0)*wv.y+(T*(hsh-0.5)+vec3(0,1,0)*(hh(id+3.0)-0.5))*0.02);
            wv *= 0.4; gn = normalize(mix(gn,vWN,0.55)); float F = 0.09+0.91*pow(1.0-clamp(-dot(vd,gn),0.0,1.0),4.0); if(gt) F = 0.28+0.72*F;
            float brk = step(hh(id+seed*91.0), dmg*1.15-0.12), crk = brk*smoothstep(0.03,0.0,abs(fract(atan(f.y-0.6,f.x-0.5)*2.2+hsh*4.0+nn(f*9.0)*0.35)-0.5)); if(brk > 0.5 && nn(f*7.0+hsh*20.0) > 0.45){ F = 0.0; bl = 0.0; rc *= 0.5; }
            float sh = smoothstep(0.0,0.35,wm.y)*smoothstep(0.0,0.12,wm.x);
            totalEmissiveRadiance += rc*mix(0.3,1.0,sh)*(0.16*(1.0-uNight) + lit*uNight*lamp*(1.5+bl*0.4))*(1.0-F) + cityRef(reflect(vd,gn), vWP.xz)*F*mix(0.85,0.6,uNight) + crk*0.25*(1.0-uNight*0.8);
            col = vec3(0.012); rough = 0.07; nb = wv*0.5;
          }
        }
        // damage: soot, cracks and plaster knocked off the bricks
        if(dmg > 0.02 && ho < 0.5){ float dn = nn(vec2(u,wy)*0.55+seed*30.0)*0.7+nn(vec2(u,wy)*2.7)*0.3; float op = smoothstep(0.98-dmg*0.62,1.04-dmg*0.62,dn);
          col = mix(col, vec3(0.20,0.085,0.05)*TX(vec2(u,wy)*0.46,0.0)/uMean[0]*0.8, op); nb = mix(nb,(TN(vec2(u,wy)*0.46,0.0).xy*2.0-1.0)*1.3,op);
          float ck = smoothstep(0.028,0.0,abs(nn(vec2(u,wy)*0.8+seed*9.0)+0.18*nn(vec2(u,wy)*4.5)-0.59))*smoothstep(0.08,0.4,dmg); col *= 1.0-0.85*ck; col *= 1.0-0.6*dmg*smoothstep(0.35,0.8,nn(vec2(u*0.5,wy*0.25)+seed*5.0)); }
        diffuseColor.rgb = col; roughnessFactor = mix(rough, rough*0.6, uWet*(1.0-ho));
        normal = normalize(normal + (viewMatrix*vec4(T*nb.x+vec3(0,1,0)*nb.y,0.0)).xyz);
      } else { diffuseColor.rgb *= 0.7; if(vWN.y < 0.0 && vWP.y < 5.0 && vWP.y > 3.0){ diffuseColor.rgb = vec3(0.62,0.6,0.56); totalEmissiveRadiance += vec3(0.62,0.55,0.44)*(0.16+0.45*uNight); } }`, '', `
      vec3 an = abs(vWN);
      if(an.y < 0.5){ float wy = vWP.y-vT.w, u = an.x > 0.5 ? vWP.z : vWP.x; bool gt = vT.x > 9.5 && wy > 4.0; vec2 cell = vec2(u/2.7,(wy-0.4)/3.6), f = fract(cell), id = floor(cell), lo = gt ? vec2(0.015,0.235) : vec2(0.2,0.3), hi = gt ? vec2(0.985,0.985) : vec2(0.8,0.84);
        if(f.x > lo.x && f.x < hi.x && f.y > lo.y && f.y < hi.y && wy > 0.9){ if(id.y < 0.5) discard; float h = hh(id+floor(vWP.xz*0.013)*17.0); totalEmissiveRadiance += mix(uHor*(0.12+0.16*h), vec3(1.0,0.66,0.35)*step(0.5,h)*0.8, uNight); diffuseColor.rgb = vec3(0.02); }
        else diffuseColor.rgb *= (gt ? 0.3 : 0.85)*(1.0-0.5*vT.z); }
      else { diffuseColor.rgb *= 0.7; if(vWN.y < 0.0 && vWP.y < 5.0 && vWP.y > 3.0) totalEmissiveRadiance += vec3(0.2,0.18,0.15); }`);
    W.plainMat = worldMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), `
      vec3 an = abs(vWN); vec2 q = an.y>0.5 ? vWP.xz : (an.x>0.5 ? vWP.zy : vWP.xy); q.y -= an.y>0.5 ? 0.0 : vT.w; float L = vT.x < 0.0 ? -1.0 : floor(mod(vT.x+0.5,20.0));
      if(L >= 0.0){ float sc = L > 8.5 ? 0.42 : L > 6.5 && L < 7.5 ? 0.3 : 0.36; diffuseColor.rgb *= TX(q*sc+vT.y*5.0,L)/uMean[int(L)]; vec3 tn = TN(q*sc+vT.y*5.0,L); roughnessFactor *= mix(0.7,1.0,tn.z); vec2 nb = tn.xy*2.0-1.0; vec3 T = an.x>0.5 ? vec3(0,0,1) : vec3(1,0,0), B = an.y>0.5 ? vec3(0,0,-1) : vec3(0,1,0); normal = normalize(normal+(viewMatrix*vec4((T*nb.x+B*nb.y)*0.9,0.0)).xyz); }
      float g = nn(q*0.7)*0.6+nn(q*3.0)*0.4; diffuseColor.rgb *= (0.72+0.5*g)*(1.0-0.55*vT.z*g); roughnessFactor = mix(roughnessFactor, 0.35, uWet*step(0.5,vWN.y)*step(5.0,vWP.y)); if(vT.x > 19.0 && uWet >= 0.0) totalEmissiveRadiance += diffuseColor.rgb*vec3(1.0,0.86,0.68)*(0.30+0.62*uNight); ` + SNOW.replace('*uSnow;', '*uSnow*(vT.x > 19.0 ? 0.0 : 1.0);'), '', 'diffuseColor.rgb *= 0.95-0.4*vT.z; if(vT.x > 19.0) totalEmissiveRadiance += diffuseColor.rgb*vec3(1.0,0.86,0.68)*(0.30+0.62*uNight); else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82,0.86,0.92), step(0.5,vWN.y)*uSnow*0.9);');
    W.trunkMat = worldMat(new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: 1 }), 'vec2 q = vec2(atan(vWN.z,vWN.x)*0.32, vWP.y*0.5); diffuseColor.rgb *= TX(q,8.0)/uMean[8]; vec2 nb = TN(q,8.0).xy*2.0-1.0; normal = normalize(normal+(viewMatrix*vec4(cross(vec3(0,1,0),vWN)*nb.x*1.4+vec3(0,1,0)*nb.y,0.0)).xyz); diffuseColor.rgb *= 0.55+0.45*smoothstep(0.0,0.8,vWP.y);');
    W.glassMat = new THREE.MeshStandardMaterial({ color: 0x9fb4b8, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.17, depthWrite: false });
    W.grassMat = worldMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide, map: bladeTex(), alphaTest: 0.4 }), 'normal = normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); diffuseColor.rgb *= (0.45+0.75*clamp(vWP.y*2.4,0.0,1.0))*(0.7+0.6*nn(vWP.xz*0.6)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8,0.85,0.9), uSnow*0.75);',
      'float sw = sin(uTime*2.1+instanceMatrix[3].x*0.9+instanceMatrix[3].z*0.6)+0.4*sin(uTime*5.3+instanceMatrix[3].z*2.0); transformed.x += sw*0.5*uWind*position.y*position.y; transformed.z += sw*0.3*uWind*position.y*position.y;');
    W.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffc98a, emissiveIntensity: 0.3 });
    W.signMat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: signTex() });
    W.signMat.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec4 aT;\n' + sh.vertexShader.replace('#include <uv_vertex>', 'vUv = vec2(uv.x, (uv.y + aT.x) / 16.0);'); };
    W.leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide, map: leafTex(), alphaTest: 0.45 });
    worldMat(W.leafMat, 'diffuseColor.rgb *= 0.6+0.75*nn(vWP.xz*1.7+vWP.y); totalEmissiveRadiance += diffuseColor.rgb*0.10*(1.0-uNight); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8,0.85,0.9), uSnow*smoothstep(0.1,0.7,vWN.y)*0.8);',
      '#ifdef USE_INSTANCING\n float sw = sin(uTime*1.7+instanceMatrix[3].x*0.7+position.y*2.0)+0.5*sin(uTime*4.3+instanceMatrix[3].z+position.x*5.0); transformed.xz += sw*0.06*uWind*(0.6+position.y*0.4);\n#endif');
    { const ob = W.leafMat.onBeforeCompile; W.leafMat.onBeforeCompile = sh => { ob(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; }
    W.box = new THREE.BoxGeometry(1, 1, 1);
    // ground texture: one 40 m block
    const cv = document.createElement('canvas'), k2 = hi ? 2 : 1; cv.width = cv.height = 1024 * k2; const g = cv.getContext('2d'); g.scale(k2, k2); const s = 1024 / 40;
    // markings only: red = white paint, green = yellow paint, blue = cracks, patches and covers. The surface itself is a photo texture in the shader.
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(0,0,255,0.6)'; g.lineWidth = 0.5 + Math.random() * 0.5; g.beginPath(); const on = Math.random() < 0.5; let x = on ? Math.random() * 10 * s : Math.random() * 1024, y = on ? Math.random() * 1024 : Math.random() * 10 * s; g.moveTo(x, y); let da = Math.random() * 6.3; for (let k = 0; k < 40; k++) { da += (Math.random() - 0.5) * 1.1; x += Math.cos(da) * 4.5; y += Math.sin(da) * 4.5; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(0,0,255,0.22)'; const w = (1 + Math.random() * 2.2) * s, h = (1 + Math.random() * 4) * s, on = Math.random() < 0.5; g.fillRect(on ? Math.random() * 7 * s : Math.random() * 36 * s, on ? Math.random() * 36 * s : Math.random() * 7 * s, on ? w : h, on ? h : w); }
    for (const c of [3.0, 4.8, 6.3, 8.1]) for (const [w, a] of [[0.5, 0.05], [0.26, 0.07]]) { g.fillStyle = 'rgba(0,0,255,' + a + ')'; g.fillRect((c - w / 2) * s, 0, w * s, 1024); g.fillRect(0, (c - w / 2) * s, 1024, w * s); }
    for (const [mx, mz] of W.MANHOLES) { g.fillStyle = 'rgba(0,0,255,0.35)'; g.beginPath(); g.arc(mx * s, mz * s, 0.42 * s, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(0,0,255,0.9)'; g.lineWidth = 2; g.stroke(); g.beginPath(); for (let q = -3; q <= 3; q++) { const hw = Math.sqrt(0.14 - q * q * 0.01); g.moveTo((mx - hw) * s, (mz + q * 0.1) * s); g.lineTo((mx + hw) * s, (mz + q * 0.1) * s); } g.lineWidth = 1.2; g.stroke(); }
    g.fillStyle = '#0f0'; for (let x = 14; x < 36; x += 4) { g.fillRect(x * s, 4.9 * s, 2 * s, 0.14 * s); g.fillRect(4.9 * s, x * s, 0.14 * s, 2 * s); }
    g.fillStyle = '#f00'; for (let k = 0.6; k < 9.6; k += 1.2) { g.fillRect(10.5 * s, k * s, 2.4 * s, 0.55 * s); g.fillRect(k * s, 10.5 * s, 0.55 * s, 2.4 * s); g.fillRect(37.1 * s, k * s, 2.4 * s, 0.55 * s); g.fillRect(k * s, 37.1 * s, 0.55 * s, 2.4 * s); }
    for (const [x, y, w, h] of [[13.6, 0.4, 0.35, 4.3], [36.1, 5.4, 0.35, 4.2]]) { g.fillRect(x * s, y * s, w * s, h * s); g.fillRect(y * s, x * s, h * s, w * s); }
    for (let x = 15; x < 35; x += 5.5) { g.fillRect(x * s, 8.9 * s, 0.1 * s, 0.9 * s); g.fillRect(0.2 * s, x * s, 0.9 * s, 0.1 * s); }
    const tex = W.groundTex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; 
    tex.anisotropy = Math.min(hi ? 4 : 2, G.renderer.capabilities.getMaxAnisotropy());
    W.groundMat = worldMat(new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.93, metalness: 0, emissive: 0x000000 }), `
      vec2 q = vWP.xz, b = mod(q, 40.0); float road = 1.0-step(10.0,b.x)*step(10.0,b.y); float fw = fwidth(q.x)+fwidth(q.y), near = 1.0-smoothstep(0.02,0.14,fw);
      vec4 mk = vec4(diffuseColor.rgb,1.0); // painted mask: white lines, yellow lines, cracks and patches
      float big = nn(q*0.11)*0.6+nn(q*0.43)*0.4; vec2 qr = mat2(0.8,0.6,-0.6,0.8)*q;
      vec3 as = mix(TX(q*0.31,5.0), TX(qr*0.113,5.0), 0.4)/uMean[5], an3 = TN(q*0.31,5.0); vec3 col = vec3(0.150,0.146,0.140)*pow(as,vec3(1.2))*(0.74+0.5*big); float rough = mix(0.8,1.0,an3.z); vec2 nb = (an3.xy*2.0-1.0)*1.1;
      if(road < 0.5){ vec3 pv = TX(q*0.3333,6.0)/uMean[6], pn = TN(q*0.3333,6.0); vec2 e2 = min(b-10.0, 40.0-b); float ed = min(e2.x,e2.y); col = vec3(0.300,0.288,0.265)*pv*(0.72+0.5*big); rough = mix(0.75,1.0,pn.z); nb = (pn.xy*2.0-1.0);
        float kerb = step(ed,0.28); col = mix(col, vec3(0.36,0.35,0.33)*(0.75+0.5*TX(q*0.5,3.0).g/uMean[3].g), kerb); nb *= 1.0-kerb*0.7; col *= 1.0-0.5*smoothstep(0.05,0.0,abs(ed-0.28)); if(ed < 0.06) col *= 0.45; }
      else { float gt = min(min(b.x < 10.0 ? min(b.x,10.0-b.x) : 9.0, b.y < 10.0 ? min(b.y,10.0-b.y) : 9.0), 9.0); col *= mix(0.62,1.0,smoothstep(0.0,0.55,gt+nn(q*1.7)*0.2));
        float wear = smoothstep(0.30,0.62,nn(q*3.1)*0.55+as.g*0.32+nn(q*0.6)*0.2); col = mix(col, vec3(0.50,0.49,0.46)*(0.6+0.4*as), smoothstep(0.35,0.65,mk.r)*wear*0.92); col = mix(col, vec3(0.50,0.31,0.05)*(0.6+0.4*as), smoothstep(0.35,0.65,mk.g)*wear*0.92); nb *= 1.0-0.4*max(mk.r,mk.g);
        float oil = smoothstep(0.66,0.8,nn(q*0.55+31.0)*0.7+nn(q*2.2)*0.3); col *= 1.0-oil*0.5; rough = mix(rough,0.55,oil*0.5); }
      col *= 1.0-0.62*mk.b*(0.5+0.5*nn(q*1.9));
      diffuseColor.rgb = col; roughnessFactor = rough;
      normal = normalize(normal + (viewMatrix*vec4(nb.x,0.0,-nb.y,0.0)).xyz*near*(1.0-uWet*0.6));
      float pud = smoothstep(0.50,0.60,nn(q*0.23+4.0)*0.75+nn(q*1.1)*0.25-0.05*(as.g-1.0))*uWet*mix(0.55,1.0,road);
      diffuseColor.rgb *= 1.0-uWet*0.45; roughnessFactor = mix(roughnessFactor, 0.36, uWet); roughnessFactor = mix(roughnessFactor, 0.03, pud); diffuseColor.rgb *= 1.0-pud*0.6;
      normal = normalize(mix(normal, normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz), pud));
      if(pud > 0.05 && near > 0.0){ vec2 rp = q*2.2; vec2 ri = floor(rp), rf = fract(rp)-0.5; float ph = fract(uTime*1.3+hh(ri)); float rd = length(rf); float wv = sin((rd-ph*0.5)*46.0)*smoothstep(0.09,0.0,abs(rd-ph*0.5))*(1.0-ph)*uRain; normal = normalize(normal + (viewMatrix*vec4(rf.x/(rd+0.01)*wv,0.0,rf.y/(rd+0.01)*wv,0.0)).xyz*0.18*pud); }
      float sn = uSnow*smoothstep(0.15,0.5,0.55+big-0.35*road*step(abs(abs(min(b.x,b.y)-5.5)-1.6),0.35)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80,0.84,0.90)*(0.9+0.1*as.g), sn*0.93); roughnessFactor = mix(roughnessFactor,0.85,sn);
      float inC = step(abs(q.x),uHalf)*step(abs(q.y),uHalf); float ld = length(b-10.9); // pools of street light
      totalEmissiveRadiance += diffuseColor.rgb*vec3(1.0,0.66,0.34)*uNight*inC*(2.2*exp(-ld*ld*0.035)+0.14);`, '', `
      vec2 b = mod(vWP.xz,40.0); float road = 1.0-step(10.0,b.x)*step(10.0,b.y); vec3 mk = diffuseColor.rgb;
      vec3 col = mix(vec3(0.27,0.26,0.24), vec3(0.14,0.137,0.13), road); col = mix(col, vec3(0.46), road*mk.r*0.8); col = mix(col, vec3(0.48,0.3,0.05), road*mk.g*0.8);
      diffuseColor.rgb = mix(col*(1.0-uWet*0.4), vec3(0.80,0.84,0.90), uSnow*0.85); float ld = length(b-10.9); totalEmissiveRadiance += diffuseColor.rgb*vec3(1.0,0.66,0.34)*uNight*(2.2*exp(-ld*ld*0.035)+0.14);`);
    W.waterMat = worldMat(new THREE.MeshStandardMaterial({ color: 0x1a5063, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.86 }), `
      vec2 q = vWP.xz; float t = uTime; vec2 n = vec2(nn(q*0.7+t*0.6)-nn(q*0.7+vec2(0.4,0.0)+t*0.6), nn(q*0.7+t*0.6)-nn(q*0.7+vec2(0.0,0.4)+t*0.6))*0.7+vec2(nn(q*2.6-t*1.1)-0.5, nn(q*2.6+7.0-t*1.1)-0.5)*0.16;
      normal = normalize(normal + (viewMatrix*vec4(n.x,0.0,n.y,0.0)).xyz); diffuseColor.rgb *= 0.8+0.5*nn(q*0.3);`);
  }

  W.initMats = initMats;
  W.MANHOLES = [[5.8, 22], [4.1, 33], [22, 4.2], [31, 6.4]];
  // photo textures: one array texture for colour, one for bumps and roughness
  function loadTex() {
    const T = window.WCE_TEX || [], N = 10, u = W.u, FALL = [[0.43, 0.19, 0.1], [0.155, 0.1, 0.08], [0.4, 0.28, 0.17], [0.27, 0.24, 0.16], [0.21, 0.17, 0.1], [0.11, 0.11, 0.1], [0.22, 0.18, 0.14], [0.32, 0.24, 0.11], [0.13, 0.1, 0.06], [0.25, 0.1, 0.03]];
    for (let i = 0; i < N; i++) u.uMean.value.push(new V(...(G.renderer.capabilities.isWebGL2 ? T[i] ? T[i].m : FALL[i] : [0.2, 0.2, 0.2])));
    if (!G.renderer.capabilities.isWebGL2 || G.soft) return;
    const s8 = v => Math.round(255 * (v < 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
    const mk = (d, s, srgb) => { const t = new THREE.DataArrayTexture(d, s, s, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(G.quality > 0 ? 4 : 2, G.renderer.capabilities.getMaxAnisotropy()); if (srgb) t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; return t; };
    const d0 = new Uint8Array(N * 4), d1 = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { const m = u.uMean.value[i]; d0.set([s8(m.x), s8(m.y), s8(m.z), 255], i * 4); d1.set([128, 128, 220, 255], i * 4); }
    u.uTx.value = mk(d0, 1, true); u.uTn.value = mk(d1, 1, false); // plain colours until the photos are decoded
    if (T.length < N) return;
    const load = async (key, size, uni, srgb) => {
      const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(size * size * 4 * N);
      for (let i = 0; i < N; i++) { const im = new Image(); im.src = T[i][key]; await im.decode(); g.drawImage(im, 0, 0, size, size); data.set(g.getImageData(0, 0, size, size).data, i * size * size * 4); T[i][key] = null; if (key === 'n') await new Promise(r => setTimeout(r, 90)); } // one at a time, the game is already running
      const old = uni.value; uni.value = mk(data, size, srgb); if (old) old.dispose(); W.texReady = (W.texReady || 0) + 1;
    };
    load('a', G.quality > 0 ? 1024 : 512, u.uTx, true).then(() => load('n', G.quality > 0 ? 512 : 256, u.uTn, false)).catch(e => console.warn('Textures not loaded', e));
  }
  const SHOPS = ['CAFE LUNA', 'PIZZA', 'BOOKS', 'HOTEL', 'CITY BANK', 'DELI', 'BAR 24', 'GYM', 'PHARMACY', 'TOYS', 'MUSIC', 'CINEMA', 'BAKERY', 'NOODLES', 'FLOWERS', 'HARDWARE'];
  function signTex() {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 1536; const g = cv.getContext('2d'); g.fillStyle = '#16181b'; g.fillRect(0, 0, 512, 1536); g.textAlign = 'center'; g.textBaseline = 'middle';
    SHOPS.forEach((n, i) => { const y = 1536 - (i + 1) * 96; g.strokeStyle = '#5a5a5a'; g.lineWidth = 4; g.strokeRect(5, y + 5, 502, 86); g.fillStyle = '#fff'; g.font = (i % 3 === 0 ? '700 58px Georgia, serif' : i % 3 === 1 ? '800 60px Arial, sans-serif' : 'italic 700 60px Georgia, serif'); g.fillText(n, 256, y + 51, 450); });
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function bladeTex() {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const g = cv.getContext('2d');
    for (let i = 0; i < 46; i++) { const x = 4 + Math.random() * 120, h = 26 + Math.random() * 36, b = (Math.random() - 0.5) * 22, v = 130 + Math.random() * 110 | 0; g.fillStyle = 'rgb(' + (v * 0.72 | 0) + ',' + v + ',' + (v * 0.4 | 0) + ')'; g.beginPath(); g.moveTo(x - 1.8, 64); g.quadraticCurveTo(x, 64 - h * 0.6, x + b, 64 - h); g.quadraticCurveTo(x + 1.5, 64 - h * 0.6, x + 1.8, 64); g.fill(); }
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t;
  }
  function leafTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 430; i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 104, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, v = 120 + Math.random() * 135 | 0;
      g.save(); g.translate(x, y); g.rotate(Math.random() * 6.283); g.fillStyle = 'rgb(' + (v * 0.95 | 0) + ',' + v + ',' + (v * 0.78 | 0) + ')'; g.beginPath(); g.ellipse(0, 0, 8.5, 3.8, 0, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(40,50,20,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-8, 0); g.lineTo(8, 0); g.stroke(); g.restore();
    }
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t;
  }
  function crownGeo() {
    const r = G.mulberry(5), pos = [], nor = [], uv = [], idx = [], n = 44, a = new V(), b = new V(), c = new V(), d = new V(), q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + 0.5) / n, an = i * 2.39996, rr = Math.sqrt(1 - y * y), R = 0.55 + r() * 0.35; c.set(Math.cos(an) * rr, y, Math.sin(an) * rr); d.copy(c).multiplyScalar(R);
      q.setFromEuler(new THREE.Euler(r() * 6.3, r() * 6.3, r() * 6.3)); const s = 0.5 + r() * 0.22; a.set(s, 0, 0).applyQuaternion(q); b.set(0, s, 0).applyQuaternion(q); const o = pos.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = d.x + a.x * u + b.x * v, yy = d.y + a.y * u + b.y * v, z = d.z + a.z * u + b.z * v; pos.push(x, yy, z); const l = Math.hypot(x, yy + 0.25, z) || 1; nor.push(x / l, (yy + 0.25) / l, z / l); uv.push((u + 1) / 2, (v + 1) / 2); }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }

  // believable wall colours for each material: three bricks, concrete, plaster
  const PAL = [['#9a5a45', '#8a4c3c', '#a86c52'], ['#6b4a42', '#5c4742', '#775a4e'], ['#b29a76', '#a58d6c', '#c0aa86'], ['#9b988f', '#8a8d8d', '#aba79a', '#76797a'], ['#cdc4b0', '#c2b495', '#b5b9b6', '#b98a6c', '#d6cfc2', '#9da495', '#a9896a']];
  const wall = rng => { const r = rng(), l = r < 0.24 ? 0 : r < 0.4 ? 1 : r < 0.54 ? 2 : r < 0.76 ? 3 : 4; return [l, PAL[l][Math.floor(rng() * PAL[l].length)]]; };

  W.clear = function () {
    for (const m of W.meshes) { G.scene.remove(m); if (m.isInstancedMesh) m.dispose(); }
    W.meshes = []; W.cols = []; W.grid = new Map(); W.buildings = []; W.pickups = []; W.spawns = []; W.props = []; W.rubFree = []; W.sigs = []; sigL = [-1, -1]; views = [];
  };
  // ---------- traffic lights: 2 green, 1 yellow, 0 red ----------
  let sigL = [-1, -1];
  W.sigState = ax => { const t = G.time % 20, k = ax === 'z' ? t : (t + 10) % 20; return k < 7.6 ? 2 : k < 9 ? 1 : 0; };
  const SC = [[[5, 0.12, 0.06], [4.5, 2.2, 0.1], [0.15, 4.2, 0.7]], [[0.09, 0.01, 0.01], [0.08, 0.05, 0.01], [0.01, 0.07, 0.03]]];
  function signals() {
    const s = [W.sigState('x'), W.sigState('z')]; if (s[0] === sigL[0] && s[1] === sigL[1]) return; sigL = s;
    for (const q of W.sigs) for (let k = 0; k < 3; k++) { const on = s[q.ax] === 2 - k ? 0 : 1, c = SC[on][k === 0 ? 2 : k === 1 ? 1 : 0]; W.sig.setColorAt(q.i[k], _c.setRGB(c[0], c[1], c[2])); }
    W.sig.instanceColor.needsUpdate = true;
  }
  function signalAt(x, z, ax) { // ax 1 controls cars driving along z, 0 along x; the arm hangs over the road
    const L = [], D = 0x23272b; surf(-1); inst(W.pole, x, 3.1, z, 1.1, 6.2, 1.1, 0xffffff, L);
    const ex = ax ? 2.6 : 0, ez = ax ? 0 : 2.6; inst(W.plain, x + ex, 6.05, z + ez, ax ? 5.4 : 0.1, 0.1, ax ? 0.1 : 5.4, D, L); const hx = x + ex * 1.85, hz = z + ez * 1.85;
    inst(W.plain, hx, 5.5, hz, ax ? 0.36 : 0.26, 1.04, ax ? 0.26 : 0.36, 0x15181a, L);
    for (const sd of [1, -1]) { const i = []; for (let k = 0; k < 3; k++) i.push(inst(W.sig, hx + (ax ? 0 : 0.14 * sd), 5.2 + k * 0.3, hz + (ax ? 0.14 * sd : 0), ax ? 0.2 : 0.04, 0.2, ax ? 0.04 : 0.2, 0x111111, L)); W.sigs.push({ ax, i }); }
    prop('lamp', x, z, 6.2, L, 0.12, D);
  }
  function add(m) { G.scene.add(m); W.meshes.push(m); return m; }

  W.build = function (seed) {
    initMats(); W.clear();
    W.seed = seed; const rng = G.mulberry(seed); W.rng = rng;
    const N = W.N = 8, B = W.B = 40, RD = W.RD = 10, half = W.half = N * B / 2;
    W.u.uHalf.value = half;
    const M = N + 8, size = M * B;
    W.groundTex.repeat.set(M, M);
    W.ground = add(new THREE.Mesh(new THREE.PlaneGeometry(size, size), W.groundMat));
    W.ground.rotation.x = -Math.PI / 2; W.ground.receiveShadow = G.shadows;
    W.water = add(new THREE.Mesh(new THREE.PlaneGeometry(size, size), W.waterMat)); W.water.receiveShadow = G.shadows; W.water.rotation.x = -Math.PI / 2; W.water.position.y = -6; W.water.visible = false;
    W.facade = add(G.mkSurf(W.box, W.facadeMat, 7500, true));
    W.plain = add(G.mkSurf(W.box, W.plainMat, 7000, true));
    W.glass = add(G.mkInst(W.box, W.glassMat, 5000, false)); W.glass.renderOrder = 1;
    if (!W.bladeG) {
      const a = [], uv = [], ix = []; for (let k = 0; k < 3; k++) { const c = Math.cos(k * 1.047) * 0.5, s = Math.sin(k * 1.047) * 0.5, o = k * 4; a.push(-c, 0, -s, c, 0, s, c, 0.42, s, -c, 0.42, -s); uv.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      const g = W.bladeG = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    }
    W.grass = add(G.mkInst(W.bladeG, W.grassMat, 5000, false)); W.grass.receiveShadow = G.shadows;
    W.trunk = add(G.mkInst(new THREE.CylinderGeometry(0.13, 0.24, 1, 9), W.trunkMat, 500, true));
    W.crown = add(G.mkInst(W.crownG || (W.crownG = crownGeo()), W.leafMat, 1500, true));
    W.ladder = add(G.mkInst(W.ladG || (W.ladG = ladderGeo()), W.ladMat || (W.ladMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.35 })), 2800, false)); W.ladder.receiveShadow = G.shadows;
    W.pole = add(G.mkInst(new THREE.CylinderGeometry(0.09, 0.12, 1, 6), new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.5, metalness: 0.7 }), 300, true));
    W.lamp = add(G.mkInst(W.box, W.lampMat, 700, false));
    W.sign = add(G.mkSurf(W.box, W.signMat, 400, false));
    W.sig = add(G.mkInst(W.sigG || (W.sigG = G.quality > 0 ? new THREE.SphereGeometry(0.5, 10, 8) : new THREE.SphereGeometry(0.5, 6, 4)), W.sigMat || (W.sigMat = new THREE.MeshBasicMaterial({ color: 0xffffff })), 800, false));

    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x0 = -half + i * B, z0 = -half + j * B;
      const lx0 = x0 + RD + 1.5, lx1 = x0 + B - 1.5, lz0 = z0 + RD + 1.5, lz1 = z0 + B - 1.5;
      W.spawns.push(new V(x0 + 5, 0, z0 + 5), new V(x0 + 5, 0, z0 + 25), new V(x0 + 25, 0, z0 + 5));
      // street lamps & sidewalk trees
      lampAt(x0 + RD + 0.9, z0 + RD + 0.9); signalAt(x0 - 0.8, z0 + RD + 0.8, 1); signalAt(x0 + RD + 0.8, z0 - 0.8, 0);
      if (rng() < 0.5) lampAt(x0 + B - 0.9, z0 + RD + 0.9);
      for (let k = 0; k < 2; k++) if (rng() < 0.55) tree(x0 + RD + 0.9, z0 + RD + 6 + rng() * 20, 0.8 + rng() * 0.5, rng);
      for (let k = 0; k < 2; k++) if (rng() < 0.55) tree(x0 + RD + 6 + rng() * 20, z0 + RD + 0.9, 0.8 + rng() * 0.5, rng);
      // street furniture
      if (G.phys) {
        const pr = (k, x, z, y) => G.phys.addProp(k, new V(x, 0, z), y);
        if (rng() < 0.6) pr('bin', x0 + RD + 0.8, z0 + RD + 3 + rng() * 3, 0); if (rng() < 0.45) pr('hydrant', x0 + RD + 0.6, z0 + RD + 14 + rng() * 5, 0);
        if (rng() < 0.4) pr('news', x0 + RD + 4 + rng() * 3, z0 + RD + 0.7, Math.PI); if (rng() < 0.4) pr('bench', x0 + RD + 15 + rng() * 6, z0 + RD + 0.9, Math.PI); if (rng() < 0.3) pr('mail', x0 + RD + 0.8, z0 + RD + 24, -Math.PI / 2);
        if (rng() < 0.16) for (let k = 0; k < 4; k++) pr('cone', x0 + 1.2 + k * 0.35, z0 + 18 + k * 1.6, 0);
      }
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
        let floors = Math.max(1, 1 + Math.floor(Math.pow(rng(), 2.2) * 12 + (1 - dc) * rng() * 7));
        const h = 4.2 + floors * 3.6;
        const ds = [cx - w / 2 - (x0 + RD), (x0 + B) - (cx + w / 2), cz - dd / 2 - (z0 + RD), (z0 + B) - (cz + dd / 2)];
        let side = 0; for (let k = 1; k < 4; k++) if (ds[k] < ds[side]) side = k;
        building(cx, cz, w, dd, h, side, rng, ds);
      }
    }
    // solid skyline around the playable city so it never ends in empty ground
    for (let i = -2; i < N + 2; i++) for (let j = -2; j < N + 2; j++) {
      if (i >= 0 && i < N && j >= 0 && j < N) continue;
      const x0 = -half + i * B + RD + 2, z0 = -half + j * B + RD + 2, two = rng() < 0.5;
      for (let k = 0; k < (two ? 2 : 1); k++) {
        const w = two ? 12 : 26, d = 26, cx = x0 + (two ? 6 + k * 14 : 13), cz = z0 + 13, h = 14 + Math.floor(rng() * rng() * 14) * 3.6, [wl, col] = wall(rng); surf(wl + (h > 34 && rng() < 0.6 ? 10 : 0), rng());
        inst(W.facade, cx, h / 2, cz, w, h, d, col); surf(-1); inst(W.plain, cx, 2.1, cz, w - 0.5, 4, d - 0.5, 0x15171a); inst(W.plain, cx, h + 0.2, cz, w + 0.4, 0.5, d + 0.4, 0x55524d);
        W.addCol(cx - w / 2, 0, cz - d / 2, cx + w / 2, h + 0.4, cz + d / 2, null);
      }
    }
    for (const m of [W.facade, W.plain, W.trunk, W.crown, W.pole, W.lamp, W.sign, W.sig, W.glass, W.grass, W.ladder]) { if (m.userData.aT) m.userData.aT.needsUpdate = true; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    W.pkTimer = 0; makeViews(); makeCast();
  };

  // ---------- drawing only what is in view ----------
  // The meshes above stay the truth for the whole city. What gets drawn is a copy holding just the blocks in front of the
  // camera, nearest first, made again when the camera has turned or moved a little or something in the city changed.
  const FAR = { trunk: 190, crown: 260, ladder: 80, pole: 150, sig: 150, glass: 100, sign: 190, lamp: 260 }, CN = 20, CS = 40;
  const vCam = new THREE.PerspectiveCamera(), vF = new THREE.Frustum(), vB = new THREE.Box3(), vP = new V(1e9, 0, 0), vQ = new THREE.Quaternion(), rank = new Int16Array(CN * CN), dist = new Float32Array(CN * CN), start = new Int32Array(CN * CN + 1), slot = new Int16Array(7500), order = [];
  let views = [], tick = 0, vFov = 0, vAsp = 0;
  function makeViews() {
    views = []; vP.set(1e9, 0, 0);
    const hi = G.quality > 0; W.ground.renderOrder = 0.5; // most of it is hidden behind the houses, so it comes after them
    for (const k of ['facade', 'plain', 'glass', 'trunk', 'crown', 'ladder', 'pole', 'lamp', 'sign', 'sig', 'grass']) {
      const b = W[k], aT = b.userData.aT, v = add(aT ? G.mkSurf(b.geometry, b.material, b.userData.cap, false) : G.mkInst(b.geometry, b.material, b.userData.cap, false));
      v.renderOrder = b.renderOrder; v.receiveShadow = b.receiveShadow; b.visible = false; views.push({ b, v, far: hi ? k === 'grass' ? 130 : 1e9 : FAR[k] || 1e9, small: !hi && k === 'plain', ver: -1, at: -9 });
    }
  }
  W.cull = function () {
    if (!views.length) return; const c = G.camera; tick++;
    const all = c.position.distanceToSquared(vP) > 9 || Math.abs(c.quaternion.dot(vQ)) < 0.9986 || c.fov > vFov + 4 || c.fov < vFov - 20 || c.aspect !== vAsp; // 3 m or 6 degrees
    if (all) {
      vP.copy(c.position); vQ.copy(c.quaternion); vFov = c.fov; vAsp = c.aspect;
      vCam.fov = Math.min(150, c.fov + 22); vCam.aspect = vAsp; vCam.near = 0.1; vCam.far = 900; vCam.position.copy(vP); vCam.quaternion.copy(vQ); vCam.updateProjectionMatrix(); vCam.updateMatrixWorld();
      vF.setFromProjectionMatrix(_m.multiplyMatrices(vCam.projectionMatrix, vCam.matrixWorldInverse)); order.length = 0;
      const pad = W.buildings.some(b => b.fall) ? 34 : 8;
      for (let i = 0; i < CN * CN; i++) {
        const x = (i % CN - CN / 2) * CS, z = (Math.floor(i / CN) - CN / 2) * CS; rank[i] = -1;
        vB.min.set(x - pad, -60, z - pad); vB.max.set(x + CS + pad, 110, z + CS + pad); if (!vF.intersectsBox(vB)) continue;
        dist[i] = Math.hypot(Math.max(x - vP.x, 0, vP.x - x - CS), Math.max(z - vP.z, 0, vP.z - z - CS), Math.max(0, vP.y - 60)); order.push(i);
      }
      order.sort((a, b) => dist[a] - dist[b]); order.forEach((i, n) => { rank[i] = n; });
    }
    for (const w of views) {
      const b = w.b, aT = b.userData.aT, ver = b.instanceMatrix.version + b.instanceColor.version + (aT ? aT.version : 0); if (!all && (ver === w.ver || tick - w.at < 3)) continue; w.ver = ver; w.at = tick; // while a building falls: every third frame
      const M = b.instanceMatrix.array, C = b.instanceColor.array, n = b.count, v = w.v, VM = v.instanceMatrix.array, VC = v.instanceColor.array, A = aT && aT.array, VA = aT && v.userData.aT.array;
      start.fill(0, 0, order.length + 1);
      for (let i = 0, o = 0; i < n; i++, o += 16) {
        slot[i] = -1; if (M[o + 5] === 0 && M[o] === 0) continue;
        const cx = Math.floor(M[o + 12] / CS) + CN / 2, cz = Math.floor(M[o + 14] / CS) + CN / 2; if (cx < 0 || cz < 0 || cx >= CN || cz >= CN) continue;
        const k = cz * CN + cx, r = rank[k]; if (r < 0) continue;
        const d = dist[k]; if (d > w.far || (G.soft && d > 45 && w.b !== W.facade && M[o + 5] < 5) || (w.small && d > 110 && Math.abs(M[o]) + Math.abs(M[o + 2]) < 5 && Math.abs(M[o + 8]) + Math.abs(M[o + 10]) < 5 && M[o + 5] < 5)) continue;
        slot[i] = r; start[r + 1]++;
      }
      for (let r = 0; r < order.length; r++) start[r + 1] += start[r];
      v.count = start[order.length];
      for (let i = 0; i < n; i++) {
        const r = slot[i]; if (r < 0) continue; const j = start[r]++;
        for (let k = 0, a = j * 16, o = i * 16; k < 16; k++) VM[a + k] = M[o + k];
        VC[j * 3] = C[i * 3]; VC[j * 3 + 1] = C[i * 3 + 1]; VC[j * 3 + 2] = C[i * 3 + 2];
        if (A) { VA[j * 4] = A[i * 4]; VA[j * 4 + 1] = A[i * 4 + 1]; VA[j * 4 + 2] = A[i * 4 + 2]; VA[j * 4 + 3] = A[i * 4 + 3]; }
      }
      v.visible = v.count > 0; G.upload(v, v.userData.aT);
    }
  };

  // ---------- what throws shadows ----------
  // Copies of the blocks that can reach the shadow map around you. They are only switched on while the shadow map is drawn, so
  // neither the far side of the city nor anything hidden from the camera is ever drawn for nothing.
  const CAST = ['facade', 'plain', 'trunk', 'crown', 'pole']; let castL = [], castT = 0; const cAt = new V(1e9, 0, 0), cR = new V(), cU = new V();
  function makeCast() {
    castL = []; cAt.set(1e9, 0, 0); if (!G.shadows) return;
    for (const k of CAST) { const b = W[k], v = add(G.mkInst(b.geometry, b.material, k === 'crown' ? 700 : 2600, false)); b.castShadow = false; v.castShadow = true; v.visible = false; v.userData.cast = true; if (k === 'facade' || k === 'plain') v.material = W.boxM || (W.boxM = new THREE.MeshBasicMaterial()); castL.push({ b, v, ver: -1, at: -99, small: k === 'plain' }); }
  }
  W.casters = on => { for (const w of castL) w.v.visible = on && w.v.count > 0; };
  W.cast = function (p, R, U) {
    castT++; const all = p.distanceToSquared(cAt) > 25 || R.dot(cR) < 0.9995 || U.dot(cU) < 0.9995; if (all) { cAt.copy(p); cR.copy(R); cU.copy(U); }
    const e = G.shadowR + 5.5, pr = cAt.dot(cR), pu = cAt.dot(cU), lo = G.quality < 1;
    for (const w of castL) {
      const b = w.b, ver = b.instanceMatrix.version; if (!all && (ver === w.ver || castT - w.at < 4)) continue; w.ver = ver; w.at = castT;
      const A = b.instanceMatrix.array, B = w.v.instanceMatrix.array, cap = w.v.userData.cap; let n = 0;
      for (let i = 0, o = 0, N = b.count; i < N && n < cap; i++, o += 16) {
        const sy = Math.abs(A[o + 5]); if (sy === 0 && A[o] === 0) continue; const sx = Math.abs(A[o]) + Math.abs(A[o + 8]), sz = Math.abs(A[o + 2]) + Math.abs(A[o + 10]);
        if (w.small && (sx * sy + sz * sy + sx * sz < (lo ? 0.5 : 0.06))) continue; // too small to leave a shadow
        const x = A[o + 12], y = A[o + 13], z = A[o + 14], r = (sx + sy + sz) * 0.5 + 0.3; // half size, generous
        if (Math.abs(x * cR.x + y * cR.y + z * cR.z - pr) > e + r || Math.abs(x * cU.x + y * cU.y + z * cU.z - pu) > e + r) continue;
        for (let k = 0, a = n * 16; k < 16; k++) B[a + k] = A[o + k]; n++;
      }
      w.v.count = n; w.v.instanceMatrix.updateRange.count = n * 16; w.v.instanceMatrix.needsUpdate = true;
    }
  };

  function prop(kind, x, z, h, parts, r, color) { W.props.push({ kind, x, z, h, parts, color, alive: true, col: W.addCol(x - r, 0, z - r, x + r, h, z + r, null) }); }
  function lampAt(x, z) {
    const L = []; surf(-1);
    inst(W.pole, x, 3.2, z, 1, 6.4, 1, 0xffffff, L);
    inst(W.plain, x - 0.55, 6.42, z - 0.55, 1.5, 0.08, 0.09, 0x2c3036, L, -Math.PI / 4);
    inst(W.lamp, x - 1.05, 6.34, z - 1.05, 0.62, 0.1, 0.3, 0xffffff, L, -Math.PI / 4);
    prop('lamp', x, z, 6.4, L, 0.12, 0x2c3036);
  }
  function tree(x, z, s, rng) {
    const L = [], h = 2.2 * s + rng();
    inst(W.trunk, x, h / 2 + 0.3, z, s, h + 0.6, s, 0xffffff, L);
    _c.setHSL(0.19 + Math.random() * 0.09, 0.36 + Math.random() * 0.1, 0.26 + Math.random() * 0.12); const hx = _c.getHex();
    { const n = G.quality > 0 ? 3 : 2; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + Math.random() * 2, o = 0.55 * s; inst(W.crown, x + Math.cos(a) * o, h + (0.8 + Math.random() * 0.7) * s, z + Math.sin(a) * o, 1.25 * s, (1.05 + Math.random() * 0.3) * s, 1.25 * s, hx, L, Math.random() * 6); } }
    prop('tree', x, z, h, L, 0.22, 0x5b4030);
  }
  W.breakProp = function (p, dir) {
    if (!p.alive) return; p.alive = false; p.col.dead = true;
    for (const q of p.parts) { q.mesh.setMatrixAt(q.i, ZERO); q.mesh.instanceMatrix.needsUpdate = true; }
    const at = new V(p.x, 0, p.z), v = dir ? dir.clone().setY(0).clampLength(0, 12) : new V();
    for (let i = 0; i < 3; i++) { const d = G.phys.addDebris(at.clone().setY(p.h * (i + 0.5) / 3), v.clone().multiplyScalar(0.3 + i * 0.25).setY(2 + Math.random() * 2), p.kind === 'lamp' ? new V(0.16, p.h / 3, 0.16) : new V(0.35, p.h / 3, 0.35), p.color, 25, 0.8); d.q.identity(); d.av.set(v.z * 0.25, 0, -v.x * 0.25); }
    at.y = p.h;
    if (p.kind === 'lamp') { G.fx.spark(at, 24, 0xffe0a0, 8); G.sfx('zap', at, 0.7); } else { G.fx.puff(at, 0x3f6b2a, 34, 0.3); G.sfx('crumble', at, 0.5); }
  };
  W.breakNear = function (x, z, r, dir) { for (const p of W.props) if (p.alive && Math.abs(p.x - x) < r && Math.abs(p.z - z) < r) W.breakProp(p, dir); };
  function park(x0, z0, x1, z1, rng) {
    surf(7, rng());
    inst(W.plain, (x0 + x1) / 2, 0.04, (z0 + z1) / 2, x1 - x0, 0.08, z1 - z0, 0x4a5a30); surf(6);
    if (G.quality > 0) for (let i = 0; i < 620; i++) { const gx = G.lerp(x0 + 0.5, x1 - 0.5, Math.random()), gz = G.lerp(z0 + 0.5, z1 - 0.5, Math.random()); if (Math.abs(gx - (x0 + x1) / 2) < 1.6) continue; const s = 0.6 + Math.random() * 0.7; _c.setHSL(0.17 + Math.random() * 0.07, 0.34, 0.27 + Math.random() * 0.12); inst(W.grass, gx, 0.06, gz, s * 1.3, s, s * 1.3, _c.getHex(), null, Math.random() * 3); }
    inst(W.plain, (x0 + x1) / 2, 0.06, (z0 + z1) / 2, 2.4, 0.08, z1 - z0, 0x9b9283);
    for (let i = 0; i < 9; i++) tree(G.lerp(x0 + 2, x1 - 2, rng()), G.lerp(z0 + 2, z1 - 2, rng()), 0.9 + rng() * 0.8, rng);
    surf(9);
    for (let i = 0; i < 3; i++) { const x = (x0 + x1) / 2 + 2, z = G.lerp(z0 + 3, z1 - 3, i / 2); inst(W.plain, x, 0.45, z, 0.6, 0.12, 2, 0x6b4a2e); inst(W.plain, x + 0.25, 0.75, z, 0.1, 0.5, 2, 0x6b4a2e); W.addCol(x - 0.3, 0, z - 1, x + 0.3, 0.5, z + 1, null); }
    for (let i = 0; i < 5; i++) W.spawnPickup(G.items.randomItem(rng), new V((x0 + x1) / 2 + (i ? (rng() - 0.5) * (x1 - x0) * 0.7 : 0), 0.6, (z0 + z1) / 2 + (i ? (rng() - 0.5) * (z1 - z0) * 0.7 : 0)));
  }
  // ---------- ladders ----------
  // one 3.6 m section: two rails, nine rungs and the brackets into the wall. Local +z points away from the building.
  function ladderGeo() {
    const p = [], n = [], ix = [];
    const bar = (x0, x1, y0, y1, z0, z1, faces) => { for (const f of faces) { const a = f >> 1, s = f & 1, lo = [x0, y0, z0], hi = [x1, y1, z1], u = (a + 1) % 3, v = (a + 2) % 3, b = p.length / 3; for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const q = [0, 0, 0]; q[a] = s ? hi[a] : lo[a]; q[u] = i ? hi[u] : lo[u]; q[v] = j ? hi[v] : lo[v]; p.push(...q); const nn = [0, 0, 0]; nn[a] = s ? 1 : -1; n.push(...nn); } if (s) ix.push(b, b + 1, b + 2, b, b + 2, b + 3); else ix.push(b, b + 2, b + 1, b, b + 3, b + 2); } };
    for (const s of [-1, 1]) { bar(s * 0.26 - 0.022, s * 0.26 + 0.022, 0, 3.6, -0.035, 0.035, [0, 1, 4, 5]); bar(s * 0.26 - 0.015, s * 0.26 + 0.015, 1.78, 1.82, -0.3, -0.03, [0, 1, 2, 3]); }
    for (let i = 0; i < 9; i++) bar(-0.24, 0.24, 0.185 + i * 0.4, 0.215 + i * 0.4, -0.016, 0.016, [2, 3, 4, 5]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g;
  }
  // pick a spot on a street side that is not the door side, on a solid stretch of wall and away from trees and lamps
  function ladderSpot(cx, cz, w, d, h, side, ds) {
    let k = -1; for (let i = 0; i < 4; i++) if (i !== side && (k < 0 || ds[i] < ds[k])) k = i;
    const nx = k === 0 ? -1 : k === 1 ? 1 : 0, nz = k === 2 ? -1 : k === 3 ? 1 : 0, half = (nx ? d : w) / 2, c = nx ? cz : cx, wx = cx + nx * w / 2, wz = cz + nz * d / 2; let best = c, bs = 1e9;
    for (let i = Math.ceil((c - half + 0.9) / 2.7); i * 2.7 <= c + half - 0.9; i++) { const u = i * 2.7, x = nx ? wx + nx : u, z = nx ? u : wz + nz; let sc = Math.abs(u - (c + half * 0.45)); for (const q of W.props) if (Math.abs(q.x - x) < 1.5 && Math.abs(q.z - z) < 1.5) sc += 100; if (sc < bs) { bs = sc; best = u; } }
    return { x: nx ? wx : best, z: nx ? best : wz, nx, nz, u: best, side: k, top: h + 0.3, b: null };
  }
  // the ladder a person at p can grab; l.at says whether they stand at its top
  W.nearLadder = function (p) {
    for (const b of W.buildings) {
      const l = b.lad; if (!b.alive || b.fall || Math.abs(p.x - l.x) > 1.5 || Math.abs(p.z - l.z) > 1.5) continue;
      const dx = p.x - l.x, dz = p.z - l.z, lat = dx * l.nz - dz * l.nx, out = dx * l.nx + dz * l.nz; if (Math.abs(lat) > 0.6) continue;
      if (Math.abs(p.y - l.top) < 0.35 && out > -1.3 && out < 0.5) { l.at = 1; return l; }
      if (p.y < l.top - 0.2 && out > 0 && out < 1.15) { l.at = 0; return l; }
    }
    return null;
  };
  W.ladderFor = function (p) { for (const b of W.buildings) if (b.alive && !b.fall && p.y > b.h - 0.5 && Math.abs(p.x - b.x) < b.w / 2 + 0.6 && Math.abs(p.z - b.z) < b.d / 2 + 0.6) return b.lad; return null; };
  function building(cx, cz, w, d, h, side, rng, ds) {
    const [wl, col] = wall(rng), sd = rng(), tower = rng() < 0.5 && h > 30, SF = () => surf(wl + (tower ? 10 : 0), sd);
    const b = { lay: wl, panes: [], panels: [], lost: 0, drop: 0, dropV: 0, h0: h, id: W.buildings.length, x: cx, z: cz, w, d, h, side, alive: true, parts: [], cols: [], rubble: [], color: col, smoke: 0 };
    b.maxHp = b.hp = 220 + w * d * h * 0.05;
    const T = 0.35, FH = 4.2, DW = 2.4, DH = 2.9;
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    _c.set(col); const roofCol = _c.clone().multiplyScalar(0.55).getHex();
    const wood = rng() < 0.6, floorCol = wood ? [0x8a5a34, 0x6e4a30, 0x9a7048][Math.floor(rng() * 3)] : [0x8d8a84, 0x6b6e70][Math.floor(rng() * 2)]; surf(wood ? 29 : 26, sd);
    inst(W.plain, cx, 0.03, cz, w - 0.2, 0.06, d - 0.2, floorCol, b.parts);
    const piece = (px, py, pz, sx, sy, sz) => {
      SF(); inst(W.facade, px, py, pz, sx, sy, sz, col, b.parts); const c = W.addCol(px - sx / 2, py - sy / 2, pz - sz / 2, px + sx / 2, py + sy / 2, pz + sz / 2, b); b.cols.push(c);
      if (py > FH) { b.body = { part: b.parts[b.parts.length - 1], col: c }; return; }
      const pn = c.pn = { id: b.panels.length, part: b.parts[b.parts.length - 1], c, hp: 70, x: px, z: pz, y0: py - sy / 2, y1: py + sy / 2, ax: sx === T ? 1 : 3, w: Math.max(sx, sz), panes: null }; b.panels.push(pn);
      if (sy !== FH) return; // ground floor walls have real window openings with a pane of glass
      const ax = sx === T ? 1 : 3, a0 = ax === 1 ? pz - sz / 2 : px - sx / 2, a1 = ax === 1 ? pz + sz / 2 : px + sx / 2; c.win = ax; c.panes = new Map();
      for (let i = Math.floor(a0 / 2.7); i <= Math.floor(a1 / 2.7); i++) {
        const u0 = Math.max(a0, (i + 0.2) * 2.7), u1 = Math.min(a1, (i + 0.8) * 2.7), w2 = u1 - u0; if (w2 < 0.25) continue;
        const u = (u0 + u1) / 2, x = ax === 1 ? px : u, z = ax === 1 ? u : pz, k = inst(W.glass, x, 2.452, z, ax === 1 ? 0.03 : w2, 1.944, ax === 1 ? w2 : 0.03, 0xffffff); if (k < 0) continue;
        const p = { i: k, x, z, w: w2, ax, on: true, m: new THREE.Matrix4() }; W.glass.getMatrixAt(k, p.m); c.panes.set(i, p); b.panes.push(p);
      }
    };
    // walls are made of 2.7 m panels, one window each, that can be blown out one by one
    const strip = (al, at, a0, a1) => { let s = a0; while (s < a1 - 1e-3) { let e = Math.min(a1, (Math.floor(s / 2.7 + 1e-4) + 1) * 2.7); if (e - s < 0.5 && e < a1) e = Math.min(a1, e + 2.7); if (a1 - e < 0.5) e = a1; if (al) piece(at, FH / 2, (s + e) / 2, T, FH, e - s); else piece((s + e) / 2, FH / 2, at, e - s, FH, T); s = e; } };
    const wallX = (zc, door) => {
      if (!door) strip(0, zc, x0, x1);
      else { const a = cx - DW / 2, bb = cx + DW / 2; strip(0, zc, x0, a); strip(0, zc, bb, x1); piece(cx, (DH + FH) / 2, zc, DW, FH - DH, T); }
    };
    const wallZ = (xc, door) => {
      if (!door) strip(1, xc, z0, z1);
      else { const a = cz - DW / 2, bb = cz + DW / 2; strip(1, xc, z0, a); strip(1, xc, bb, z1); piece(xc, (DH + FH) / 2, cz, T, FH - DH, DW); }
    };
    wallZ(x0 + T / 2, side === 0); wallZ(x1 - T / 2, side === 1); wallX(z0 + T / 2, side === 2); wallX(z1 - T / 2, side === 3);
    piece(cx, (FH + h) / 2, cz, w, h - FH, d);
    surf(5, sd); inst(W.plain, cx, h + 0.15, cz, w + 0.3, 0.3, d + 0.3, 0x6a6864, b.parts); surf(wl < 3 ? 3 : wl, sd);
    b.cols.push(W.addCol(x0 - 0.15, h, z0 - 0.15, x1 + 0.15, h + 0.3, z1 + 0.15, b));
    // a ladder up one wall; it starts below the pavement so the rungs line up with the climbing animation
    const lad = b.lad = ladderSpot(cx, cz, w, d, h, side, ds); lad.b = b;
    for (let y = -1.7; y < h + 1.2; y += 3.6) inst(W.ladder, lad.x + lad.nx * 0.3, y, lad.z + lad.nz * 0.3, 1, 1, 1, 0xd0a02c, b.parts, Math.atan2(lad.nx, lad.nz));
    // parapet around the roof (open where the ladder comes up), a ledge above the shop floor and a ceiling lamp inside
    for (const [px, pz, sx, sz] of [[cx, z0, w + 0.3, 0.25], [cx, z1, w + 0.3, 0.25], [x0, cz, 0.25, d + 0.3], [x1, cz, 0.25, d + 0.3]]) {
      const here = lad.nx ? px === lad.x && sx === 0.25 : pz === lad.z && sz === 0.25, al = sx === 0.25, c0 = al ? pz : px, hl = (al ? sz : sx) / 2;
      for (const [a, e] of here ? [[c0 - hl, lad.u - 0.6], [lad.u + 0.6, c0 + hl]] : [[c0 - hl, c0 + hl]]) { const m = (a + e) / 2, L = e - a, X = al ? px : m, Z = al ? m : pz, SX = al ? 0.25 : L, SZ = al ? L : 0.25; inst(W.plain, X, h + 0.6, Z, SX, 0.7, SZ, col, b.parts); b.cols.push(W.addCol(X - SX / 2, h + 0.3, Z - SZ / 2, X + SX / 2, h + 0.95, Z + SZ / 2, b)); }
      inst(W.plain, px, FH + 0.1, pz, sx === 0.25 ? 0.5 : w + 0.5, 0.28, sz === 0.25 ? 0.5 : d + 0.5, roofCol, b.parts); }
    inst(W.lamp, cx, FH - 0.04, cz, Math.min(2.4, w * 0.3), 0.06, 0.5, 0xffffff, b.parts);
    surf(-1, sd); const nu = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < nu; i++) {
      const sx = 1.4 + rng() * 2, sz = 1.4 + rng() * 2, sy = 0.8 + rng() * 1.6;
      const ux = cx + (rng() - 0.5) * (w - sx - 1), uz = cz + (rng() - 0.5) * (d - sz - 1);
      if (Math.abs(ux - lad.x) < sx / 2 + 1.5 && Math.abs(uz - lad.z) < sz / 2 + 1.5) continue; // keep the ladder exit clear
      inst(W.plain, ux, h + 0.3 + sy / 2, uz, sx, sy, sz, 0x8d9093, b.parts);
      b.cols.push(W.addCol(ux - sx / 2, h + 0.3, uz - sz / 2, ux + sx / 2, h + 0.3 + sy, uz + sz / 2, b));
    }
    // awning
    const awc = ['#7c2c24', '#27486b', '#2b5a40', '#8a6f2c', '#4a3a56'][Math.floor(rng() * 5)];
    // lit shop sign over the door
    const sgc = ['#ff3b4e', '#3bd5ff', '#ffb62e', '#6bff7a', '#ff5fd0', '#fff0c8'][Math.floor(rng() * 6)], sx1 = side === 0 ? x0 - 0.12 : x1 + 0.12, sz1 = side === 2 ? z0 - 0.12 : z1 + 0.12;
    { surf(Math.floor(rng() * 16)); const sw = Math.min(3.6, (side < 2 ? d : w) * 0.5); if (side < 2) inst(W.sign, sx1, FH + 0.66, cz, 0.12, 0.66, sw, sgc, b.parts); else inst(W.sign, cx, FH + 0.66, sz1, sw, 0.66, 0.12, sgc, b.parts); surf(-1); }
    if (side === 0) inst(W.plain, x0 - 0.8, DH + 0.35, cz, 1.6, 0.12, DW + 1.6, awc, b.parts);
    if (side === 1) inst(W.plain, x1 + 0.8, DH + 0.35, cz, 1.6, 0.12, DW + 1.6, awc, b.parts);
    if (side === 2) inst(W.plain, cx, DH + 0.35, z0 - 0.8, DW + 1.6, 0.12, 1.6, awc, b.parts);
    if (side === 3) inst(W.plain, cx, DH + 0.35, z1 + 0.8, DW + 1.6, 0.12, 1.6, awc, b.parts);
    // interior: shelves on the wall opposite the door, a counter
    const sc = 0x7a5a3c; surf(29, sd);
    const shelf = (px, pz, sx, sz) => { inst(W.plain, px, 0.9, pz, sx, 1.8, sz, sc, b.parts); b.cols.push(W.addCol(px - sx / 2, 0, pz - sz / 2, px + sx / 2, 1.8, pz + sz / 2, b)); };
    if (side === 0) shelf(x1 - T - 0.4, cz, 0.7, d * 0.55);
    if (side === 1) shelf(x0 + T + 0.4, cz, 0.7, d * 0.55);
    if (side === 2) shelf(cx, z1 - T - 0.4, w * 0.55, 0.7);
    if (side === 3) shelf(cx, z0 + T + 0.4, w * 0.55, 0.7);
    if (w > 8 && d > 8) { const px = cx + (side < 2 ? 0 : (rng() < 0.5 ? -1 : 1) * w * 0.25), pz = cz + (side < 2 ? (rng() < 0.5 ? -1 : 1) * d * 0.25 : 0); inst(W.plain, px, 0.5, pz, 1.6, 1.0, 1.6, 0x3b3330, b.parts); b.cols.push(W.addCol(px - 0.8, 0, pz - 0.8, px + 0.8, 1.0, pz + 0.8, b)); }
    // everything that rides down when the building loses storeys
    for (const p of b.parts) if (p.mesh === W.ladder || p.m.elements[13] > h - 1) { p.roof = true; p.m0 = p.m.clone(); } b.body.part.m0 = b.body.part.m.clone(); b.body.part.roof = false;
    for (const c of b.cols) if (c.miny >= h - 0.01) { c.roof = true; c.y0 = c.miny; c.y1 = c.maxy; }
    W.buildings.push(b);
    const np = 2 + Math.floor(rng() * 3.4);
    for (let i = 0; i < np; i++) W.spawnPickup(G.items.randomItem(rng), new V(cx + (rng() - 0.5) * w * 0.35, 0.6, cz + (rng() - 0.5) * d * 0.35));
    for (const f of [0.9, 0.5]) if (rng() < f) W.spawnPickup(G.items.randomItem(rng), new V(cx + (rng() - 0.5) * w * 0.6, h + 0.9, cz + (rng() - 0.5) * d * 0.6)); // loot on the roof
    return b;
  }

  // ---------- partial destruction ----------
  function rubbleAt(b, px, pz, sx, sy, sz, rc, solid, yaw) {
    let idx; if (W.rubFree.length) { idx = W.rubFree.pop(); _q.setFromAxisAngle(G.UP, yaw); W.plain.setMatrixAt(idx, _m.compose(_p.set(px, sy / 2, pz), _q, _s.set(sx, sy, sz))); W.plain.setColorAt(idx, _c.set(rc)); }
    else idx = inst(W.plain, px, sy / 2, pz, sx, sy, sz, rc, null, yaw);
    if (idx >= 0) b.rubble.push({ i: idx, c: solid ? W.addCol(px - sx / 2, 0, pz - sz / 2, px + sx / 2, sy * 0.85, pz + sz / 2, null) : null });
  }
  function dustAt(x, y, z, vx, vy, vz, s, life) { DUSTC.setRGB(0.5, 0.46, 0.41).multiplyScalar(0.55 + Math.random() * 0.45); G.fx.N.spawn(x, y, z, vx, vy, vz, DUSTC, s, life, -0.03, 1.2, s * 0.8, 0.6, 1); }
  // knock one wall panel out: chunks fly, the pane goes, rubble stays and the hole is really open
  W.breakPanel = function (b, pn, from, fromNet, quiet) {
    if (!b.alive || pn.off || b.shop) return; pn.off = true; pn.hp = 0; pn.c.dead = true; pn.part.mesh.setMatrixAt(pn.part.i, ZERO); pn.part.mesh.instanceMatrix.needsUpdate = true;
    if (pn.c.panes) for (const p of pn.c.panes.values()) W.shatter(p, null, true);
    const nx = pn.ax === 1 ? 1 : 0, nz = 1 - nx, out = Math.sign((pn.x - b.x) * nx + (pn.z - b.z) * nz) || 1, dir = from ? (Math.sign((pn.x - from.x) * nx + (pn.z - from.z) * nz) || -out) : -out;
    for (let i = 0; i < 3; i++) { const u = (Math.random() - 0.5) * pn.w, o = (Math.random() - 0.3) * 1.6 * dir, s = 0.25 + Math.random() * 0.5; rubbleAt(b, pn.x + nx * o + nz * u, pn.z + nz * o + nx * u, s * 1.5, 0.12 + Math.random() * 0.3, s, i ? b.color : 0x6d655c, false, Math.random() * 3); }
    W.plain.instanceMatrix.needsUpdate = true; W.plain.instanceColor.needsUpdate = true;
    const at = new V(pn.x, (pn.y0 + pn.y1) / 2, pn.z);
    if (!quiet && at.distanceToSquared(G.camera.position) < 14400) {
      const n = G.quality > 0 ? 9 : 4; for (let i = 0; i < n; i++) { const u = (Math.random() - 0.5) * pn.w, y = pn.y0 + Math.random() * (pn.y1 - pn.y0), k = dir * (3 + Math.random() * 8); G.phys.addDebris(new V(pn.x + nz * u + nx * dir * 0.4, Math.max(0.3, y), pn.z + nx * u + nz * dir * 0.4), new V(nx * k + (Math.random() - 0.5) * 3, Math.random() * 4, nz * k + (Math.random() - 0.5) * 3), new V(0.25 + Math.random() * 0.6, 0.2 + Math.random() * 0.4, 0.2 + Math.random() * 0.4), b.color, 14 + Math.random() * 10, 0.7); }
      for (let i = 0; i < 8; i++) dustAt(pn.x + nz * (Math.random() - 0.5) * pn.w, pn.y0 + Math.random() * 3, pn.z + nx * (Math.random() - 0.5) * pn.w, nx * dir * Math.random() * 5, Math.random() * 1.5, nz * dir * Math.random() * 5, 1 + Math.random() * 1.6, 1.5 + Math.random() * 2);
      G.sfx('crumble', at, 0.9, 1.2 + Math.random() * 0.3); G.sfx('glass', at, 0.5);
    }
    if (!fromNet && G.net) G.net.send({ t: 'bp', b: b.id, p: pn.id });
    let off = 0; for (const q of b.panels) if (q.off) off++; if (!fromNet && off > b.panels.length * 0.6) W.destroyBuilding(b, from);
  };
  // storeys crumble away from the top; n is how many are gone in total
  W.loseStoreys = function (b, n, fromNet, quiet) {
    n = Math.min(n, Math.round((b.h0 - 4.2) / 3.6) - 1); if (!b.alive || b.fall || n <= b.lost) return;
    const gone = n - b.lost, y = b.h0 - b.lost * 3.6; b.lost = n; if (quiet) { b.drop = n * 3.6 - 0.01; b.dropV = 0.1; }
    else {
      const cen = new V(b.x, y - 1.5, b.z), N = G.quality > 0 ? 16 : 6; G.sfx('crumble', cen, 1.6, 0.9); G.fx.shake(0.45 * G.clamp(1 - cen.distanceTo(G.camera.position) / 90, 0, 1));
      for (let i = 0; i < N * Math.min(2, gone); i++) { const s = Math.floor(Math.random() * 4), o = Math.random() - 0.5, x = b.x + (s < 2 ? (s ? 1 : -1) * (b.w / 2 + 0.4) : o * b.w), z = b.z + (s < 2 ? o * b.d : (s === 3 ? 1 : -1) * (b.d / 2 + 0.4)), k = 1.5 + Math.random() * 5, L = Math.hypot(x - b.x, z - b.z) || 1; G.phys.addDebris(new V(x, y - Math.random() * 3.4, z), new V((x - b.x) / L * k, Math.random() * 3, (z - b.z) / L * k), new V(0.4 + Math.random() * 1.3, 0.3 + Math.random() * 0.8, 0.4 + Math.random() * 1.1), Math.random() < 0.7 ? b.color : 0x6d655c, 18 + Math.random() * 12, 1); }
    }
    if (!fromNet && G.net) G.net.send({ t: 'bs', b: b.id, n });
  };
  function setDrop(b, d) {
    const dd = d - b.drop, was = b.h; b.drop = d; b.h = b.h0 - d; b.lad.top = b.h + 0.3;
    for (const p of b.parts) if (p.roof) { p.m.elements[13] = p.m0.elements[13] - d; p.mesh.setMatrixAt(p.i, p.m); }
    const bp = b.body.part, sy = b.h - 4.2; bp.m.copy(bp.m0); bp.m.elements[5] = sy; bp.m.elements[13] = 4.2 + sy / 2; bp.mesh.setMatrixAt(bp.i, bp.m); b.body.col.maxy = b.h;
    for (const c of b.cols) if (c.roof) { c.miny = c.y0 - d; c.maxy = c.y1 - d; }
    if (dd > 0) for (const k of W.pickups) if (k.act && k.p.y > was && Math.abs(k.p.x - b.x) < b.w / 2 + 1 && Math.abs(k.p.z - b.z) < b.d / 2 + 1) k.p.y -= dd;
    flush();
  }
  function stepDrop(b, dt) {
    const t = b.lost * 3.6; b.dropV += 20 * dt; let d = b.drop + b.dropV * dt; const done = d >= t; if (done) { d = t; if (b.dropV > 3) { G.sfx('land', new V(b.x, b.h, b.z), 1.4, 0.6); G.fx.shake(0.25 * G.clamp(1 - Math.hypot(b.x - G.camera.position.x, b.z - G.camera.position.z) / 70, 0, 1)); } b.dropV = 0; } setDrop(b, d);
    const n = (G.quality > 0 ? 5 : 2) * (done ? 4 : 1); for (let i = 0; i < n; i++) { const s = Math.floor(Math.random() * 4), o = Math.random() - 0.5, x = b.x + (s < 2 ? (s ? 1 : -1) * b.w / 2 : o * b.w), z = b.z + (s < 2 ? o * b.d : (s === 3 ? 1 : -1) * b.d / 2); dustAt(x, b.h - 0.3, z, (x - b.x) * 0.5, Math.random() * 1.5 - 0.5, (z - b.z) * 0.5, 1.6 + Math.random() * 2.2, 2 + Math.random() * 2.5); }
  }
  function mend(b) { // back to the full, undamaged building
    b.hp = b.maxHp; b.lost = 0; b.dropV = 0; for (const p of b.panels) { if (p.off) { p.off = false; p.c.dead = false; p.part.mesh.setMatrixAt(p.part.i, p.part.m); } p.hp = 70; } if (b.drop) setDrop(b, 0);
    for (const r of b.rubble) { W.plain.setMatrixAt(r.i, ZERO); if (r.c) r.c.dead = true; W.rubFree.push(r.i); } b.rubble = [];
  }
  // every kind of damage to a building goes through here
  W.hurt = function (b, dmg, p, owner) {
    if (!b.alive || b.fall || b.shop || !(dmg > 0)) return; b.hp -= dmg * W.armor(b, owner); const me = owner && owner === G.player; if (me) G.home.wronged(b);
    if (b.hp <= 0) { W.destroyBuilding(b, p); if (me) { G.game.addScore(10); G.ui.feed('You brought down a building'); } return; }
    const fl = Math.round((b.h0 - 4.2) / 3.6), want = Math.floor((1 - b.hp / b.maxHp) * fl * 0.75); if (want > b.lost) { W.loseStoreys(b, want); if (me) G.game.addScore(2); }
  };
  W.blastWalls = function (b, p, r, dmg, owner) {
    dmg *= W.armor(b, owner);
    for (const q of b.panels) { if (q.off) continue; const hx = q.ax === 1 ? 0.2 : q.w / 2, hz = q.ax === 1 ? q.w / 2 : 0.2, d = Math.hypot(Math.max(0, Math.abs(p.x - q.x) - hx), Math.max(0, q.y0 - p.y, p.y - q.y1), Math.max(0, Math.abs(p.z - q.z) - hz)); if (d > r) continue; q.hp -= dmg * (1 - d / r); if (q.hp <= 0) W.breakPanel(b, q, p); if (!b.alive) return; }
  };

  W.destroyBuilding = function (b, src, fromNet) {
    if (!b || !b.alive || b.shop) return;
    if (!fromNet && b.hp > 0 && W.armor(b) < 1) { W.hurt(b, b.maxHp * 0.9, src && src.x !== undefined ? src : null); return; } // a reinforced house takes damage instead of coming down at once
    b.alive = false; b.hp = 0;
    for (const c of b.cols) c.dead = true;
    for (const p of b.panes) W.shatter(p, null, true);
    if (src && src.x === undefined) src = null;
    for (const k of W.pickups) if (k.act && k.p.y > 2 && Math.abs(k.p.x - b.x) < b.w / 2 + 1 && Math.abs(k.p.z - b.z) < b.d / 2 + 1) k.vy = -9;
    G.fx.clearDecals(b);
    // the whole building goes down: it drops into its own dust cloud and leans away from the blast
    const fa = src ? Math.atan2(b.x - src.x, b.z - src.z) : Math.random() * 6.28; b.fall = { t: 0, dir: 1, ax: new V(Math.cos(fa), 0, -Math.sin(fa)), lean: 0.08 + Math.random() * 0.2 };
    const cen = new V(b.x, b.h * 0.4, b.z);
    const n = G.quality > 0 ? G.clamp(Math.round(b.w * b.d * b.h / 150), 22, 70) : G.clamp(Math.round(b.w * b.d * b.h / 400), 8, 20);
    const s = src || cen;
    for (let i = 0; i < n; i++) {
      const p = new V(b.x + (Math.random() - 0.5) * b.w, Math.random() * b.h, b.z + (Math.random() - 0.5) * b.d);
      const v = new V(p.x - s.x, 0, p.z - s.z).normalize().multiplyScalar(2 + Math.random() * 9); v.y = Math.random() * 5;
      const bg = Math.random() < 0.25 ? 1.7 : 0.8, sz = new V((0.5 + Math.random() * 1.6) * bg, (0.25 + Math.random() * 0.9) * bg, (0.5 + Math.random() * 1.6) * bg);
      G.phys.addDebris(p, v, sz, b.color, 22 + Math.random() * 18, 1);
    }
    for (let i = 0; i < 6; i++) {
      const sx = 1.5 + Math.random() * b.w * 0.4, sz = 1.5 + Math.random() * b.d * 0.4, sy = 0.4 + Math.random() * 1.4;
      const px = b.x + (Math.random() - 0.5) * (b.w - sx), pz = b.z + (Math.random() - 0.5) * (b.d - sz);
      let idx; const rc = i % 2 ? b.color : 0x6d655c;
      if (W.rubFree.length) { idx = W.rubFree.pop(); _q.setFromAxisAngle(G.UP, Math.random()); W.plain.setMatrixAt(idx, _m.compose(_p.set(px, sy / 2, pz), _q, _s.set(sx, sy, sz))); W.plain.setColorAt(idx, _c.set(rc)); }
      else idx = inst(W.plain, px, sy / 2, pz, sx, sy, sz, rc, null, Math.random());
      if (idx >= 0) b.rubble.push({ i: idx, c: W.addCol(px - sx / 2, 0, pz - sz / 2, px + sx / 2, sy * 0.85, pz + sz / 2, null) });
    }
    flush(); W.plain.instanceColor.needsUpdate = true;
    G.fx.collapseCloud(b); G.sfx('glass', cen, 1.4);
    G.sfx('crumble', cen, 2);
    const dist = cen.distanceTo(G.camera.position);
    G.fx.shake(G.clamp(1.2 - dist / 120, 0, 1));
    G.chars.areaHit(cen, Math.max(b.w, b.d) * 0.7, 35, null, 9, true);
    if (!fromNet && G.net) G.net.send({ t: 'bd', b: b.id });
  };
  function flush() { for (const m of [W.plain, W.facade, W.lamp, W.sign, W.sig, W.pole, W.trunk, W.crown, W.ladder]) m.instanceMatrix.needsUpdate = true; }
  function raise(b) {
    b.alive = true; mend(b);
    b.fall = { t: 0, dir: -1, ax: new V(1, 0, 0), lean: 0 };
    for (const p of b.panes) { p.on = true; W.glass.setMatrixAt(p.i, p.m); } W.glass.instanceMatrix.needsUpdate = true;
    for (const c of b.cols) c.dead = false;
    G.fx.sparkle(new V(b.x, b.h / 2, b.z), Math.max(b.w, b.d, b.h) / 2, 0x9fe8ff, 40);
  }
  const _a = new THREE.Matrix4(), _b = new THREE.Matrix4(), DUSTC = new THREE.Color();
  function setAT(b, k, v) { for (const p of b.parts) { const a = p.mesh.userData.aT; if (a) { a.array[p.i * 4 + k] = v; a.needsUpdate = true; } } }
  function stepFall(b, dt) {
    const f = b.fall; f.t += dt; let y, lean, done = false;
    if (f.dir > 0) { y = -4.2 * f.t * f.t - 1.2 * f.t; lean = Math.min(f.lean, f.t * f.t * 0.05); if (y < -b.h - 4) done = true; }
    else { const k = Math.min(1, f.t / 3.5); y = -(b.h + 1) * Math.pow(1 - k, 2.2); lean = 0; done = k >= 1; }
    if (done && f.dir > 0) for (const p of b.parts) p.mesh.setMatrixAt(p.i, ZERO);
    else {
      _a.makeRotationAxis(f.ax, lean); _a.setPosition(b.x, y, b.z); _b.makeTranslation(-b.x, 0, -b.z); _a.multiply(_b);
      for (const p of b.parts) p.mesh.setMatrixAt(p.i, done ? p.m : _m.multiplyMatrices(_a, p.m));
      for (const p of b.panels) if (p.off) p.part.mesh.setMatrixAt(p.part.i, ZERO);
    }
    setAT(b, 3, done ? 0 : y); if (done) { b.fall = null; b._hd = -1; }
    flush();
    if (!done) { // dust boils out of the base while it moves
      const n = G.quality > 0 ? 5 : 2, k = f.dir > 0 ? 1 : 0.3;
      for (let i = 0; i < n; i++) { const s = Math.floor(Math.random() * 4), o = Math.random() - 0.5, x = b.x + (s < 2 ? (s ? 1 : -1) * b.w / 2 : o * b.w), z = b.z + (s < 2 ? o * b.d : (s === 3 ? 1 : -1) * b.d / 2); DUSTC.setRGB(0.5, 0.46, 0.41).multiplyScalar(0.55 + Math.random() * 0.45); G.fx.N.spawn(x, 0.5 + Math.random() * 2, z, (x - b.x) * 0.8 * k, 1 + Math.random() * 3, (z - b.z) * 0.8 * k, DUSTC, 3 + Math.random() * 3, 2.5 + Math.random() * 3, -0.05, 0.9, 3 * k, 0.6, 1); }
      if (f.dir > 0) G.fx.shake(dt * 1.6 * G.clamp(1.3 - Math.hypot(b.x - G.camera.position.x, b.z - G.camera.position.z) / 70, 0, 1));
    }
  }
  // how much of any damage gets through: the owner can pay for stronger walls (home.js)
  // without an owner it was a disaster or a monster, and the disaster shield helps too
  W.armor = (b, owner) => b.home ? 1 / (1 + 1.2 * b.home.up.w) * (owner ? 1 : G.home.calm(b)) : 1;
  W.repair = function (b) {
    if (!b.alive) { raise(b); flush(); return; } mend(b); for (const p of b.panes) { p.on = true; W.glass.setMatrixAt(p.i, p.m); } W.glass.instanceMatrix.needsUpdate = true; flush(); W.plain.instanceColor.needsUpdate = true;
  };
  W.restoreBuilding = function (b, fromNet) { if (!b || b.alive) return; raise(b); flush(); if (!fromNet && G.net) G.net.send({ t: 'br', b: b.id }); };
  // the city slowly rebuilds itself where nobody is standing, so long games never run out of buildings
  let regT = 0;
  W.regrow = function (dt) {
    regT += dt; if (regT < 5) return; regT = 0;
    const ps = G.chars.list.filter(c => c.team === 'player');
    const far = (x, z, r) => ps.every(p => Math.hypot(p.pos.x - x, p.pos.z - z) > r);
    for (const p of W.props) if (!p.alive && Math.random() < 0.15 && far(p.x, p.z, 30)) { p.alive = true; p.col.dead = false; for (const q of p.parts) q.mesh.setMatrixAt(q.i, q.m); flush(); }
    if (G.net && !G.net.isAuthority()) return;
    const dead = W.buildings.filter(b => !b.alive && !b.home); if (dead.length < W.buildings.length * 0.12) return;
    const b = dead[Math.floor(Math.random() * dead.length)]; if (far(b.x, b.z, 45)) W.restoreBuilding(b);
  };
  W.rebuildAll = function () {
    let any = false;
    for (const b of W.buildings) {
      if (b.alive) { if (b.lost || b.rubble.length) { mend(b); for (const p of b.panes) { p.on = true; W.glass.setMatrixAt(p.i, p.m); } W.glass.instanceMatrix.needsUpdate = true; any = true; } if (!b.shop) b.hp = b.maxHp; continue; }
      any = true; raise(b);
    }
    for (const p of W.props) if (!p.alive) { any = true; p.alive = true; p.col.dead = false; for (const q of p.parts) q.mesh.setMatrixAt(q.i, q.m); }
    if (any) flush();
  };
  W.damageArea = function (p, r, dmg, src, owner) {
    const mine = owner && owner.team === 'player' ? 1.9 : 1;
    if (dmg > 4) W.breakGlass(p.x, p.y, p.z, r * 1.5);
    if (p.y < 8 && dmg > 1) for (const q of W.props) if (q.alive && (q.x - p.x) * (q.x - p.x) + (q.z - p.z) * (q.z - p.z) < r * r * 0.6) W.breakProp(q, _p.set(q.x - p.x, 0, q.z - p.z).clone().multiplyScalar(2));
    if (G.home) G.home.blast(p, r, dmg * mine, owner);
    for (const b of W.buildings) {
      if (!b.alive) continue;
      const dx = Math.max(Math.abs(p.x - b.x) - b.w / 2, 0), dz = Math.max(Math.abs(p.z - b.z) - b.d / 2, 0), dy = Math.max(p.y - b.h, 0);
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > r) continue;
      W.hurt(b, dmg * mine * (1 - d / r * 0.7), src || p, owner); if (b.alive && p.y < 4.2 + r && dmg < 1e5) W.blastWalls(b, p, r * 0.85, dmg * mine, owner);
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
    if (!pk) { if (W.pickups.length >= 1500) return null; pk = { p: new V(), v: new V() }; W.pickups.push(pk); }
    pk.item = item; pk.p.copy(pos); pk.vy = vy || 0; pk.act = true; pk.t = Math.random() * 6; pk.age = 0; pk.fo = 0; pk.tum = 0; pk.mag = null; pk.nid = null; pk.am = null; pk.shop = false;
    return pk;
  };
  // thrown or dropped: flies in a curve, tumbles and bounces until it lies still
  W.tossPickup = function (item, pos, yaw, speed) {
    const pk = W.spawnPickup(item, pos, 4.2 + Math.random() * 1.2); if (!pk) return null; if (yaw == null) yaw = Math.random() * 6.283;
    const s = speed || 1 + Math.random() * 1.2; pk.v.set(Math.sin(yaw) * s, 0, Math.cos(yaw) * s); pk.tum = 6 + Math.random() * 5; pk.p.y = Math.max(0.65, pk.p.y); return pk;
  };
  // one item on open ground, between near and far metres from p
  const _lp = new V(), _ln = new V();
  W.streetLoot = function (p, near, far) {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * 6.283, d = G.lerp(near, far, Math.random()); _lp.set(p.x + Math.sin(a) * d, 0.6, p.z + Math.cos(a) * d);
      if (Math.abs(_lp.x) > W.half || Math.abs(_lp.z) > W.half) continue; _ln.copy(_lp); if (W.sphereCollide(_ln, 0.4, null)) continue;
      return W.spawnPickup(G.items.randomItem(), _lp);
    }
    return null;
  };
  W.nearestPickup = function (pos, r) {
    let best = null, bd = r * r;
    for (const pk of W.pickups) { if (!pk.act || pk.shop) continue; const d = pk.p.distanceToSquared(pos); if (d < bd) { bd = d; best = pk; } }
    return best;
  };
  const RCOL = [];
  W.update = function (dt) {
    if (!RCOL.length) for (const r of G.items.RAR) RCOL.push(new THREE.Color(r.c));
    let n = 0; const cam = G.camera.position; // itemlook.js draws them
    for (const pk of W.pickups) {
      if (!pk.act) continue;
      pk.t += dt; pk.age += dt;
      if (pk.tum) {
        pk.vy -= 14 * dt; const oy = pk.p.y; pk.p.x += pk.v.x * dt; pk.p.y += pk.vy * dt; pk.p.z += pk.v.z * dt; let hit = pk.p.y <= 0.6;
        if (hit) pk.p.y = 0.6; else if (W.sphereCollide(pk.p, 0.35, null)) { hit = pk.vy < 0 && pk.p.y >= oy - 0.05; if (!hit) { pk.v.x *= -0.3; pk.v.z *= -0.3; } }
        if (hit) { if (pk.vy < -2.2) { pk.vy *= -0.38; pk.v.multiplyScalar(0.55); pk.tum *= 0.6; if (pk.p.distanceToSquared(cam) < 400) G.sfx('metal', pk.p, 0.12, 1.5); } else pk.vy = pk.tum = 0; }
        if (pk.age > 6) pk.vy = pk.tum = 0;
      } else if (pk.vy) {
        pk.p.y += pk.vy * dt;
        if (pk.p.y <= 0.6) { pk.p.y = 0.6; pk.vy = 0; }
        else if (W.sphereCollide(pk.p, 0.35, null)) pk.vy = 0;
      }
      if (G.mods.water > pk.p.y - 0.3) pk.p.y = Math.min(pk.p.y + dt * 2, G.mods.water + 0.3);
      if (pk.mag) { pk.p.lerp(pk.mag, Math.min(1, dt * 4)); pk.mag = null; }
      const it = G.items.ITEMS[pk.item]; const rar = it.rar;
      n++;
      if (rar >= 2 && Math.random() < dt * (1 + rar) && pk.p.distanceToSquared(cam) < 2500) G.fx.glint(pk.p, RCOL[rar]);
    }
    // respawn loot over time
    W.pkTimer += dt;
    if (W.pkTimer > 5) {
      W.pkTimer = 0;
      // keep the streets around you stocked, the rest of the city fills up by itself
      const p = G.player; if (p && !p.dead && n < 1300) { let k = 0; for (const pk of W.pickups) if (pk.act && Math.abs(pk.p.x - p.pos.x) < 45 && Math.abs(pk.p.z - p.pos.z) < 45 && pk.p.y < 3) k++; for (let i = 0; k < 30 && i < (W.pickups.full ? 4 : 30); i++, k++) W.streetLoot(p.pos, 12, 42); W.pickups.full = true; }
      if (n < W.buildings.length * 4) for (let i = 0; i < 6; i++) { const b = W.randomBuilding(); if (b) W.spawnPickup(G.items.randomItem(), new V(b.x + (Math.random() - 0.5) * b.w * 0.4, 0.6, b.z + (Math.random() - 0.5) * b.d * 0.4)); if (i < 2 && b) { const r = W.randomBuilding(); if (r) W.spawnPickup(G.items.randomItem(), new V(r.x + (Math.random() - 0.5) * r.w * 0.6, r.h + 0.9, r.z + (Math.random() - 0.5) * r.d * 0.6)); } }
    }
    // damaged buildings smoke
    for (const b of W.buildings) {
      if (b.fall) stepFall(b, dt); else if (b.alive && b.lost && b.drop < b.lost * 3.6) stepDrop(b, dt);
      if (b.alive) { const hd = Math.round((1 - b.hp / b.maxHp) * 20) / 20; if (hd !== b._hd) { b._hd = hd; setAT(b, 2, hd); } }
      if (!b.alive || b.shop || b.hp > b.maxHp * 0.6) continue;
      b.smoke += dt;
      if (b.smoke > 0.25) { b.smoke = 0; G.fx.smoke(new V(b.x + (Math.random() - 0.5) * b.w, b.h, b.z + (Math.random() - 0.5) * b.d), 1, 3, 0x3a3634); if (b.hp < b.maxHp * 0.3) G.fx.fire(new V(b.x + (Math.random() - 0.5) * b.w, b.h * Math.random(), b.z + (Math.random() - 0.5) * b.d), 2, 1.5); }
    }
    // water & lava visuals
    const wl = G.mods.water;
    W.water.visible = wl > -0.5; W.water.position.y = G.damp(W.water.position.y, wl, 1.5, dt);
    const lv = G.mods.lava;
    W.groundMat.emissive.setRGB(lv * (0.9 + Math.sin(G.time * 3) * 0.15), lv * 0.22, 0);
    W.regrow(dt); signals();
    // ceiling light of the building the camera is in or next to
    const q = G.camTarget || cam; let rb = null; for (const b of W.buildings) if (b.alive && Math.abs(q.x - b.x) < b.w / 2 + 7 && Math.abs(q.z - b.z) < b.d / 2 + 7 && q.y < 5) { const bd = Math.hypot(q.x - b.x, q.z - b.z); if (!rb || bd < W._rd) { rb = b; W._rd = bd; } }
    if (rb && rb !== W._rb) { W._rb = rb; W.room.position.set(rb.x, 3.6, rb.z); W.room.distance = Math.max(rb.w, rb.d) * 0.56 + 1; W.room.intensity = 0; }
    W.room.intensity = G.damp(W.room.intensity, rb ? 0.7 + G.env.night * 1.5 : 0, 5, dt);
  };
})(window.G);
