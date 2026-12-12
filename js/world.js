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
    const hi = G.quality > 0;
    W.u = { uNight: { value: 0 }, uWet: { value: 0 }, uSnow: { value: 0 }, uTime: { value: 0 }, uWind: { value: 0.3 }, uHalf: { value: 160 } };
    const NOISE = 'float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}\nfloat nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}\n';
    // adds world position, world normal and the shared weather uniforms to a standard material
    const worldMat = G.worldMat = function (mat, frag, vert) {
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, W.u);
        sh.vertexShader = 'varying vec3 vWP; varying vec3 vWN; varying float vSd; uniform float uTime, uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (vert || '')).replace('#include <project_vertex>', `#include <project_vertex>
          vec4 wpp = vec4(transformed,1.0); vec3 wnn = objectNormal; vSd = 0.5;
          #ifdef USE_INSTANCING
            wpp = instanceMatrix*wpp; wnn = mat3(instanceMatrix)*(objectNormal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));
          #endif
          #ifdef USE_INSTANCING_COLOR
            vSd = fract(dot(instanceColor, vec3(71.3,37.7,91.1)));
          #endif
          wpp = modelMatrix*wpp; vWP = wpp.xyz; vWN = normalize(mat3(modelMatrix)*wnn);`);
        sh.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; varying float vSd; uniform float uNight, uWet, uSnow, uTime, uHalf;\n' + NOISE + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{' + frag + '}');
      };
      mat.customProgramCacheKey = () => frag.length + '_' + (vert || '').length + frag.slice(0, 40);
      return mat;
    };
    const SNOW = 'float sn = smoothstep(0.5,0.85,vWN.y)*uSnow; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82,0.86,0.92)*(0.9+0.1*nn(vWP.xz*3.0)), sn*0.92); roughnessFactor = mix(roughnessFactor, 0.8, sn);';
    W.facadeMat = worldMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0 }), `
      vec3 an = abs(vWN);
      if(an.y < 0.5){
        bool xw = an.x > 0.5; float u = xw ? vWP.z : vWP.x; vec3 T = xw ? vec3(0,0,1) : vec3(1,0,0);
        vec2 cell = vec2(u/2.7, (vWP.y-0.4)/3.6), f = fract(cell), id = floor(cell);
        float fw = max(fwidth(u), fwidth(vWP.y)), near = 1.0-smoothstep(0.012,0.06,fw);
        float ho = step(0.2,f.x)*step(f.x,0.8)*step(0.3,f.y)*step(f.y,0.84)*step(0.0,vWP.y-0.9);
        float hsh = hh(id+floor(vWP.xz*0.013)*17.0+an.x*3.0);
        vec3 col = diffuseColor.rgb; vec2 nb = vec2(0.0);
        // wall surface: brick, concrete panels or plaster depending on the building
        if(vSd < 0.5){ vec2 b = vec2(u/0.26, vWP.y/0.085); b.x += 0.5*mod(floor(b.y),2.0); vec2 bf = fract(b), bi = floor(b);
          float m = max(smoothstep(0.88,0.97,bf.y), smoothstep(0.95,0.985,bf.x)); float bn = hh(bi);
          col *= mix(0.97, 0.80+0.36*bn, near); col = mix(col, vec3(0.42,0.40,0.37), m*near*0.55); nb += (vec2(smoothstep(0.9,1.0,bf.x)-smoothstep(0.1,0.0,bf.x), smoothstep(0.8,1.0,bf.y)-smoothstep(0.2,0.0,bf.y)))*0.3*near; }
        else if(vSd < 0.75){ vec2 pn = fract(vec2(u/2.7+0.5, vWP.y/1.8)); float g = max(smoothstep(0.012,0.0,min(pn.x,1.0-pn.x)), smoothstep(0.016,0.0,min(pn.y,1.0-pn.y))); col *= 1.0-0.5*g; col *= 0.93+0.12*hh(floor(vec2(u/2.7+0.5,vWP.y/1.8))); col *= 1.0-0.10*nn(vec2(u,vWP.y)*9.0)*near; }
        else { col *= 0.93+0.10*nn(vec2(u,vWP.y)*5.0)*near; nb += (vec2(nn(vec2(u,vWP.y)*26.0),nn(vec2(vWP.y,u)*26.0))-0.5)*0.22*near; }
        // dirt, rain streaks and a darker base
        float gr = nn(vec2(u*0.35,vWP.y*0.22)+vSd*40.0)*0.6+nn(vec2(u*2.6,vWP.y*0.16))*0.4; col *= mix(0.70,1.08,smoothstep(0.15,0.75,gr));
        col *= mix(0.62,1.0,smoothstep(0.0,1.3,vWP.y+nn(vec2(u*1.5,3.0))*0.5));
        float band = step(0.93,f.y)*step(1.0,vWP.y); col = mix(col, col*1.18+0.02, band); nb.y += (smoothstep(0.925,0.94,f.y)*(1.0-smoothstep(0.94,0.955,f.y)))*-0.6;
        // window surround
        vec2 wm = vec2(min(f.x-0.2,0.8-f.x)*2.7, min(f.y-0.3,0.84-f.y)*3.6); float ed = min(wm.x,wm.y);
        float trim = (1.0-ho)*step(-0.11,ed)*step(0.6,vWP.y); col = mix(col, mix(vec3(0.62,0.60,0.56),diffuseColor.rgb*1.25,0.35), trim*0.85);
        float und = step(0.17,f.x)*step(f.x,0.83)*smoothstep(0.12,0.27,f.y)*step(f.y,0.27); col *= 1.0-und*0.22*nn(vec2(u*9.0,vWP.y*0.6));
        float rough = roughnessFactor;
        if(ho > 0.5){
          float fr = max(step(ed,0.06), max(step(abs(f.x-0.5)*2.7,0.028), step(abs(f.y-0.66)*3.6,0.025)));
          if(fr > 0.5){ col = vSd > 0.4 ? vec3(0.045,0.047,0.05) : vec3(0.62,0.61,0.58); rough = 0.45; nb *= 0.0; }
          else if(id.y < 0.5){ discard; }
          else {
            vec3 vd = normalize(vWP-cameraPosition); vec3 d = vec3(dot(vd,T), vd.y, max(0.04,-dot(vd,vWN)));
            vec3 p = vec3(f.x*2.7, f.y*3.6, 0.0); float D = 3.2+hsh*1.6;
            float tx = ((d.x>0.0?2.7:0.0)-p.x)/(abs(d.x)<1e-4?1e-4:d.x), ty = ((d.y>0.0?3.6:0.0)-p.y)/(abs(d.y)<1e-4?1e-4:d.y), tz = D/d.z, t = min(tx,min(ty,tz));
            vec3 h = p+d*t; vec3 wall = mix(vec3(0.52,0.43,0.33), vec3(0.36,0.42,0.48), hh(id*1.7+5.0)); vec3 rc = wall;
            if(t == ty) rc = d.y>0.0 ? vec3(0.72) : vec3(0.20,0.13,0.08); else if(t == tz){ float fu = hh(id+9.0); if(h.y < 0.9+fu*1.3 && h.x > 0.3+fu && h.x < 1.6+fu) rc = mix(vec3(0.22,0.12,0.06), vec3(0.10,0.16,0.22), step(0.5,fu)); else if(abs(h.y-2.2)<0.35 && abs(h.x-1.2)<0.45) rc = vec3(hh(id+1.0),hh(id+2.0),hh(id+3.0))*0.6; }
            rc *= mix(1.0, 0.45, h.z/D) ; float lit = step(0.52,hsh);
            vec3 lamp = mix(vec3(1.0,0.62,0.28), vec3(0.62,0.82,1.0), step(0.88,hsh));
            float bl = step(0.62,hh(id+21.0))*step(0.84-f.y, 0.1+0.34*hh(id+31.0)); rc = mix(rc, vec3(0.68,0.62,0.52), bl); // blinds
            totalEmissiveRadiance += rc*(0.13*(1.0-uNight) + lit*uNight*lamp*(1.7+bl*0.4));
            float sh = smoothstep(0.0,0.35,wm.y)*smoothstep(0.0,0.12,wm.x);
            col = vec3(0.50,0.58,0.62)*mix(0.35,1.0,sh); rough = 0.04+0.03*hsh; metalnessFactor = 0.42; nb = (vec2(nn(vec2(u,vWP.y)*0.9+hsh*9.0),nn(vec2(vWP.y,u)*0.9+hsh*5.0))-0.5)*0.035;
          }
        }
        diffuseColor.rgb = col; roughnessFactor = mix(rough, rough*0.7, uWet*(1.0-ho));
        normal = normalize(normal + (viewMatrix*vec4(T*nb.x+vec3(0,1,0)*nb.y,0.0)).xyz);
      } else { diffuseColor.rgb *= 0.7; }`);
    W.plainMat = worldMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), `
      vec2 q = abs(vWN.y)>0.5 ? vWP.xz : (abs(vWN.x)>0.5 ? vWP.zy : vWP.xy);
      float g = nn(q*1.3)*0.5+nn(q*7.0)*0.3+nn(q*38.0)*0.2; diffuseColor.rgb *= 0.72+0.5*g; roughnessFactor = mix(roughnessFactor, 0.35, uWet*step(0.5,vWN.y)*step(5.0,vWP.y)); ` + SNOW);
    W.lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0xffc98a, emissiveIntensity: 0.3 });
    W.signMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    W.leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: hi ? THREE.DoubleSide : THREE.FrontSide, flatShading: !hi });
    if (hi) { W.leafMat.map = leafTex(); W.leafMat.alphaTest = 0.45; }
    worldMat(W.leafMat, 'diffuseColor.rgb *= 0.75+0.5*nn(vWP.xz*1.7+vWP.y); totalEmissiveRadiance += diffuseColor.rgb*0.05*(1.0-uNight); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8,0.85,0.9), uSnow*smoothstep(0.1,0.7,vWN.y)*0.8);',
      '#ifdef USE_INSTANCING\n float sw = sin(uTime*1.7+instanceMatrix[3].x*0.7+position.y*2.0)+0.5*sin(uTime*4.3+instanceMatrix[3].z+position.x*5.0); transformed.xz += sw*0.06*uWind*(0.6+position.y*0.4);\n#endif');
    if (hi) { const ob = W.leafMat.onBeforeCompile; W.leafMat.onBeforeCompile = sh => { ob(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); }; }
    W.box = new THREE.BoxGeometry(1, 1, 1);
    // ground texture: one 40 m block
    const cv = document.createElement('canvas'), k2 = hi ? 2 : 1; cv.width = cv.height = 1024 * k2; const g = cv.getContext('2d'); g.scale(k2, k2); const s = 1024 / 40;
    g.fillStyle = '#3a3a3b'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 26000; i++) { const v = 38 + Math.random() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},0.35)`; g.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2); }
    for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(15,15,15,0.5)'; g.lineWidth = 1.5; g.beginPath(); let x = Math.random() * 10 * s, y = Math.random() * 1024; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(18,18,20,0.45)'; const w = (1 + Math.random() * 2.5) * s, h = (1 + Math.random() * 4) * s; const on = Math.random() < 0.5; g.fillRect(on ? Math.random() * 7 * s : Math.random() * 36 * s, on ? Math.random() * 36 * s : Math.random() * 7 * s, on ? w : h, on ? h : w); }
    for (const c of [3.0, 4.8, 6.3, 8.1]) { g.fillStyle = 'rgba(10,10,12,0.16)'; g.fillRect((c - 0.22) * s, 0, 0.44 * s, 1024); g.fillRect(0, (c - 0.22) * s, 1024, 0.44 * s); }
    for (const [mx, mz] of [[5.8, 22], [4.1, 33], [22, 4.2], [31, 6.4]]) { g.fillStyle = '#3c3d3f'; g.beginPath(); g.arc(mx * s, mz * s, 0.42 * s, 0, 6.3); g.fill(); g.strokeStyle = '#17181a'; g.lineWidth = 2; g.stroke(); g.beginPath(); for (let q = -3; q <= 3; q++) { g.moveTo((mx - 0.3) * s, (mz + q * 0.1) * s); g.lineTo((mx + 0.3) * s, (mz + q * 0.1) * s); } g.lineWidth = 1; g.stroke(); }
    g.fillStyle = '#85827c'; g.fillRect(10 * s, 10 * s, 30 * s, 30 * s);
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
    tex.anisotropy = Math.min(hi ? 8 : 2, G.renderer.capabilities.getMaxAnisotropy());
    W.groundMat = worldMat(new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color(1.55, 1.5, 1.42), roughness: 0.93, metalness: 0, emissive: 0x000000 }), `
      vec2 q = vWP.xz, b = mod(q, 40.0); float road = 1.0-step(10.0,b.x)*step(10.0,b.y); float fw = fwidth(q.x)+fwidth(q.y), near = 1.0-smoothstep(0.02,0.12,fw);
      float big = nn(q*0.11)*0.6+nn(q*0.43)*0.4, fine = nn(q*42.0); diffuseColor.rgb *= (0.78+0.42*big)*(1.0+(fine-0.5)*0.55*near*mix(0.5,1.0,road));
      normal = normalize(normal + (viewMatrix*vec4(nn(q*42.0+3.0)-0.5,0.0,nn(q*42.0+9.0)-0.5,0.0)).xyz*0.35*near*(1.0-uWet*0.7));
      float pud = smoothstep(0.50,0.62,nn(q*0.23+4.0)*0.75+nn(q*1.1)*0.25)*uWet*mix(0.55,1.0,road);
      diffuseColor.rgb *= 1.0-uWet*0.42; roughnessFactor = mix(roughnessFactor, 0.42, uWet); roughnessFactor = mix(roughnessFactor, 0.03, pud); diffuseColor.rgb *= 1.0-pud*0.55;
      if(pud > 0.05 && near > 0.0){ vec2 rp = q*2.2; vec2 ri = floor(rp), rf = fract(rp)-0.5; float ph = fract(uTime*1.3+hh(ri)); float rd = length(rf); float wv = sin((rd-ph*0.5)*46.0)*smoothstep(0.09,0.0,abs(rd-ph*0.5))*(1.0-ph); normal = normalize(normal*1.0 + (viewMatrix*vec4(rf.x/(rd+0.01)*wv,0.0,rf.y/(rd+0.01)*wv,0.0)).xyz*0.18*pud); }
      float sn = uSnow*smoothstep(0.15,0.5,0.55+big-0.35*road*step(abs(abs(min(b.x,b.y)-5.5)-1.6),0.35)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80,0.84,0.90)*(0.93+0.07*fine), sn*0.93); roughnessFactor = mix(roughnessFactor,0.85,sn);
      float inC = step(abs(q.x),uHalf)*step(abs(q.y),uHalf); float ld = length(b-10.9); // pools of street light
      totalEmissiveRadiance += diffuseColor.rgb*vec3(1.0,0.66,0.34)*uNight*inC*(1.5*exp(-ld*ld*0.035)+0.10);`);
    W.waterMat = worldMat(new THREE.MeshStandardMaterial({ color: 0x1a5063, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.86 }), `
      vec2 q = vWP.xz; float t = uTime; vec2 n = vec2(nn(q*0.7+t*0.6)-nn(q*0.7+vec2(0.4,0.0)+t*0.6), nn(q*0.7+t*0.6)-nn(q*0.7+vec2(0.0,0.4)+t*0.6))*0.7+vec2(nn(q*2.6-t*1.1)-0.5, nn(q*2.6+7.0-t*1.1)-0.5)*0.16;
      normal = normalize(normal + (viewMatrix*vec4(n.x,0.0,n.y,0.0)).xyz); diffuseColor.rgb *= 0.8+0.5*nn(q*0.3);`);
    W.pkMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.2, emissive: 0x222222 });
  }

  W.initMats = initMats;
  function leafTex() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.clearRect(0, 0, 256, 256);
    for (let i = 0; i < 210; i++) {
      const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 104, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, v = 120 + Math.random() * 135 | 0;
      g.save(); g.translate(x, y); g.rotate(Math.random() * 6.283); g.fillStyle = 'rgb(' + (v * 0.95 | 0) + ',' + v + ',' + (v * 0.78 | 0) + ')'; g.beginPath(); g.ellipse(0, 0, 13, 5.5, 0, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(40,50,20,0.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-12, 0); g.lineTo(12, 0); g.stroke(); g.restore();
    }
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; return t;
  }
  function crownGeo() {
    if (G.quality < 1) return new THREE.IcosahedronGeometry(1, 1);
    const r = G.mulberry(5), pos = [], nor = [], uv = [], idx = [], n = 44, a = new V(), b = new V(), c = new V(), d = new V(), q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      const y = 1 - 2 * (i + 0.5) / n, an = i * 2.39996, rr = Math.sqrt(1 - y * y), R = 0.55 + r() * 0.35; c.set(Math.cos(an) * rr, y, Math.sin(an) * rr); d.copy(c).multiplyScalar(R);
      q.setFromEuler(new THREE.Euler(r() * 6.3, r() * 6.3, r() * 6.3)); const s = 0.5 + r() * 0.22; a.set(s, 0, 0).applyQuaternion(q); b.set(0, s, 0).applyQuaternion(q); const o = pos.length / 3;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const x = d.x + a.x * u + b.x * v, yy = d.y + a.y * u + b.y * v, z = d.z + a.z * u + b.z * v; pos.push(x, yy, z); const l = Math.hypot(x, yy + 0.25, z) || 1; nor.push(x / l, (yy + 0.25) / l, z / l); uv.push((u + 1) / 2, (v + 1) / 2); }
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }

  const PAL = ['#8c8a85', '#a39e93', '#b5a58a', '#9b5f4b', '#7d4b3b', '#6e7f86', '#c2b8a3', '#5f6b73', '#a07c5a', '#d0c7b4', '#7a8a7a', '#94573f', '#4f5a62', '#b9b1a6', '#8f9ba3', '#a86a4f'];

  W.clear = function () {
    for (const m of W.meshes) { G.scene.remove(m); if (m.isInstancedMesh) m.dispose(); }
    W.meshes = []; W.cols = []; W.grid = new Map(); W.buildings = []; W.pickups = []; W.spawns = []; W.props = []; W.rubFree = [];
  };
  function add(m) { G.scene.add(m); W.meshes.push(m); return m; }

  W.build = function (seed) {
    initMats(); W.clear();
    W.seed = seed; const rng = G.mulberry(seed); W.rng = rng;
    const N = W.N = G.quality > 0 ? 8 : 6, B = W.B = 40, RD = W.RD = 10, half = W.half = N * B / 2;
    W.u.uHalf.value = half;
    const M = N + 8, size = M * B;
    W.groundTex.repeat.set(M, M);
    W.ground = add(new THREE.Mesh(new THREE.PlaneGeometry(size, size), W.groundMat));
    W.ground.rotation.x = -Math.PI / 2; W.ground.receiveShadow = G.quality > 0;
    W.water = add(new THREE.Mesh(new THREE.PlaneGeometry(size, size), W.waterMat)); W.water.receiveShadow = G.quality > 0; W.water.rotation.x = -Math.PI / 2; W.water.position.y = -6; W.water.visible = false;
    W.facade = add(G.mkInst(W.box, W.facadeMat, 2600, true));
    W.plain = add(G.mkInst(W.box, W.plainMat, 6000, true));
    W.trunk = add(G.mkInst(new THREE.CylinderGeometry(0.16, 0.24, 1, 6), new THREE.MeshStandardMaterial({ color: 0x5b4030, roughness: 1 }), 500, true));
    W.crown = add(G.mkInst(W.crownG || (W.crownG = crownGeo()), W.leafMat, 1500, true));
    W.pole = add(G.mkInst(new THREE.CylinderGeometry(0.09, 0.12, 1, 6), new THREE.MeshStandardMaterial({ color: 0x2c3036, roughness: 0.5, metalness: 0.7 }), 300, true));
    W.lamp = add(G.mkInst(W.box, W.lampMat, 700, false));
    W.sign = add(G.mkInst(W.box, W.signMat, 1300, false));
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
    // solid skyline around the playable city so it never ends in empty ground
    for (let i = -2; i < N + 2; i++) for (let j = -2; j < N + 2; j++) {
      if (i >= 0 && i < N && j >= 0 && j < N) continue;
      const x0 = -half + i * B + RD + 2, z0 = -half + j * B + RD + 2, two = rng() < 0.5;
      for (let k = 0; k < (two ? 2 : 1); k++) {
        const w = two ? 12 : 26, d = 26, cx = x0 + (two ? 6 + k * 14 : 13), cz = z0 + 13, h = 14 + Math.floor(rng() * rng() * 14) * 3.6, col = PAL[Math.floor(rng() * PAL.length)];
        inst(W.facade, cx, h / 2, cz, w, h, d, col); inst(W.plain, cx, 2.1, cz, w - 0.5, 4, d - 0.5, 0x15171a); inst(W.plain, cx, h + 0.2, cz, w + 0.4, 0.5, d + 0.4, 0x55524d);
        W.addCol(cx - w / 2, 0, cz - d / 2, cx + w / 2, h + 0.4, cz + d / 2, null);
      }
    }
    for (const m of [W.facade, W.plain, W.trunk, W.crown, W.pole, W.lamp, W.sign]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    W.pkTimer = 0;
  };

  function prop(kind, x, z, h, parts, r, color) { W.props.push({ kind, x, z, h, parts, color, alive: true, col: W.addCol(x - r, 0, z - r, x + r, h, z + r, null) }); }
  function lampAt(x, z) {
    const L = [];
    inst(W.pole, x, 3.2, z, 1, 6.4, 1, 0xffffff, L);
    inst(W.plain, x - 0.55, 6.42, z - 0.55, 1.5, 0.08, 0.09, 0x2c3036, L, -Math.PI / 4);
    inst(W.lamp, x - 1.05, 6.34, z - 1.05, 0.62, 0.1, 0.3, 0xffffff, L, -Math.PI / 4);
    prop('lamp', x, z, 6.4, L, 0.12, 0x2c3036);
  }
  function tree(x, z, s, rng) {
    const L = [], h = 2.2 * s + rng();
    inst(W.trunk, x, h / 2 + 0.3, z, s, h + 0.6, s, 0xffffff, L);
    _c.setHSL(0.2 + rng() * 0.09, 0.5, G.quality > 0 ? 0.2 + rng() * 0.12 : 0.1 + rng() * 0.05); const hx = _c.getHex();
    if (G.quality > 0) { const n = 3; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + rng() * 2, o = 0.55 * s; inst(W.crown, x + Math.cos(a) * o, h + (0.8 + rng() * 0.7) * s, z + Math.sin(a) * o, 1.25 * s, (1.05 + rng() * 0.3) * s, 1.25 * s, hx, L, rng() * 6); } }
    else inst(W.crown, x, h + 1.1 * s, z, 1.6 * s, 1.5 * s + rng() * 0.6, 1.6 * s, hx, L);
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
    // parapet around the roof, a ledge above the shop floor and a ceiling lamp inside
    for (const [px, pz, sx, sz] of [[cx, z0, w + 0.3, 0.25], [cx, z1, w + 0.3, 0.25], [x0, cz, 0.25, d + 0.3], [x1, cz, 0.25, d + 0.3]]) { inst(W.plain, px, h + 0.6, pz, sx, 0.7, sz, col, b.parts); inst(W.plain, px, FH + 0.1, pz, sx === 0.25 ? 0.5 : w + 0.5, 0.28, sz === 0.25 ? 0.5 : d + 0.5, roofCol, b.parts); }
    inst(W.lamp, cx, FH - 0.04, cz, Math.min(2.4, w * 0.3), 0.06, 0.5, 0xffffff, b.parts);
    const nu = 1 + Math.floor(rng() * 3);
    for (let i = 0; i < nu; i++) {
      const sx = 1.4 + rng() * 2, sz = 1.4 + rng() * 2, sy = 0.8 + rng() * 1.6;
      const ux = cx + (rng() - 0.5) * (w - sx - 1), uz = cz + (rng() - 0.5) * (d - sz - 1);
      inst(W.plain, ux, h + 0.3 + sy / 2, uz, sx, sy, sz, 0x8d9093, b.parts);
      b.cols.push(W.addCol(ux - sx / 2, h + 0.3, uz - sz / 2, ux + sx / 2, h + 0.3 + sy, uz + sz / 2, b));
    }
    // awning
    const awc = ['#b23a2e', '#2e6fb2', '#2f8a5a', '#c9a227', '#6a3fa0'][Math.floor(rng() * 5)];
    // lit shop sign over the door
    const sgc = ['#ff3b4e', '#3bd5ff', '#ffb62e', '#6bff7a', '#ff5fd0', '#fff0c8'][Math.floor(rng() * 6)], sx1 = side === 0 ? x0 - 0.12 : x1 + 0.12, sz1 = side === 2 ? z0 - 0.12 : z1 + 0.12;
    for (let i = 0; i < 4; i++) { const o = (i - 1.5) * 0.75, sh = 0.28 + rng() * 0.3; if (side < 2) inst(W.sign, sx1, FH + 0.62, cz + o, 0.08, sh, 0.5, sgc, b.parts); else inst(W.sign, cx + o, FH + 0.62, sz1, 0.5, sh, 0.08, sgc, b.parts); }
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
  function flush() { for (const m of [W.plain, W.facade, W.lamp, W.sign, W.pole, W.trunk, W.crown]) m.instanceMatrix.needsUpdate = true; }
  function raise(b) {
    b.alive = true; b.hp = b.maxHp;
    for (const p of b.parts) p.mesh.setMatrixAt(p.i, p.m);
    for (const c of b.cols) c.dead = false;
    for (const r of b.rubble) { W.plain.setMatrixAt(r.i, ZERO); r.c.dead = true; W.rubFree.push(r.i); }
    b.rubble = [];
    G.fx.sparkle(new V(b.x, b.h / 2, b.z), Math.max(b.w, b.d, b.h) / 2, 0x9fe8ff, 40);
  }
  W.restoreBuilding = function (b, fromNet) { if (!b || b.alive) return; raise(b); flush(); if (!fromNet && G.net) G.net.send({ t: 'br', b: b.id }); };
  // the city slowly rebuilds itself where nobody is standing, so long games never run out of buildings
  let regT = 0;
  W.regrow = function (dt) {
    regT += dt; if (regT < 5) return; regT = 0;
    const ps = G.chars.list.filter(c => c.team === 'player');
    const far = (x, z, r) => ps.every(p => Math.hypot(p.pos.x - x, p.pos.z - z) > r);
    for (const p of W.props) if (!p.alive && Math.random() < 0.15 && far(p.x, p.z, 30)) { p.alive = true; p.col.dead = false; for (const q of p.parts) q.mesh.setMatrixAt(q.i, q.m); flush(); }
    if (G.net && !G.net.isAuthority()) return;
    const dead = W.buildings.filter(b => !b.alive); if (dead.length < W.buildings.length * 0.12) return;
    const b = dead[Math.floor(Math.random() * dead.length)]; if (far(b.x, b.z, 45)) W.restoreBuilding(b);
  };
  W.rebuildAll = function () {
    let any = false;
    for (const b of W.buildings) {
      if (b.alive) { b.hp = b.maxHp; continue; }
      any = true; raise(b);
    }
    for (const p of W.props) if (!p.alive) { any = true; p.alive = true; p.col.dead = false; for (const q of p.parts) q.mesh.setMatrixAt(q.i, q.m); }
    if (any) flush();
  };
  W.damageArea = function (p, r, dmg, src) {
    if (p.y < 8 && dmg > 1) for (const q of W.props) if (q.alive && (q.x - p.x) * (q.x - p.x) + (q.z - p.z) * (q.z - p.z) < r * r * 0.6) W.breakProp(q, _p.set(q.x - p.x, 0, q.z - p.z).clone().multiplyScalar(2));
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
    W.regrow(dt);
    // ceiling light of the building the camera is in or next to
    if (!W.room) { W.room = new THREE.PointLight(0xffd2a0, 0, 24, 1.6); G.scene.add(W.room); }
    const q = G.camTarget || cam; let rb = null; for (const b of W.buildings) if (b.alive && Math.abs(q.x - b.x) < b.w / 2 + 7 && Math.abs(q.z - b.z) < b.d / 2 + 7 && q.y < 5) { const bd = Math.hypot(q.x - b.x, q.z - b.z); if (!rb || bd < W._rd) { rb = b; W._rd = bd; } }
    if (rb && rb !== W._rb) { W._rb = rb; W.room.position.set(rb.x, 3.6, rb.z); W.room.intensity = 0; }
    W.room.intensity = G.damp(W.room.intensity, rb ? 0.5 + G.env.night * 1.4 : 0, 5, dt);
  };
})(window.G);
