'use strict';
(function (G) {
  const V = THREE.Vector3;
  const P = G.phys = { bodies: [] };
  const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V(), _p = new V(), _c = new THREE.Color(), _v = new V(), _w = new V(), _e = new THREE.Euler(), _m3 = new THREE.Matrix4(), _c2 = new THREE.Color(), ZT = [0, 0, 0, 0];
  const CAR_COLS = [0xb3261e, 0x1f4e8c, 0xe8e4da, 0x1c1c1e, 0x6d7378, 0x2f6b3a, 0xd4a017, 0x7a2048, 0xc45a1a, 0x3d8fb8];

  P.init = function () {
    if (P.debMesh) return;
    const box = new THREE.BoxGeometry(1, 1, 1);
    P.cap = G.quality > 0 ? 420 : 200;
    P.debMesh = G.mkInst(box, G.worldMat(new THREE.MeshStandardMaterial({ roughness: 0.92 }), 'vec3 an = abs(vWN); vec2 q = an.y>0.5 ? vWP.xz : an.x>0.5 ? vWP.zy : vWP.xy; float L = vSd < 0.45 ? 0.0 : 3.0; vec3 tn = TN(q*0.5+vSd*9.0,L); diffuseColor.rgb *= TX(q*0.5+vSd*9.0,L)/uMean[int(L)]*(0.6+0.6*nn(q*1.3+vSd*5.0)); normal = normalize(normal+(viewMatrix*vec4(tn.x-0.5,tn.y-0.5,tn.x-0.5,0.0)).xyz);'), P.cap, true);
    P.cars = [carGeo(0), carGeo(1)].map(g => { const a = new THREE.InstancedBufferAttribute(new Float32Array(120 * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aD', a); const m = G.mkInst(g, carMat(), 120, true); m.userData.aD = a; return m; });
    P.looks = {}; for (const k in LOOKS) { const L = LOOKS[k], m = G.mkInst(L.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: L.rough || 0.6, metalness: L.metal || 0.1 }), 90, true); P.looks[k] = m; G.scene.add(m); }
    const wg = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 20); wg.rotateZ(Math.PI / 2);
    P.rim = G.mkInst(rimGeo(), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.3, metalness: 0.75 }), 480, false);
    // headlight pools on the road, only drawn at night
    const bc = document.createElement('canvas'); bc.width = 64; bc.height = 128; const bx = bc.getContext('2d'), im = bx.createImageData(64, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const v = 1 - y / 127, w = 0.16 + v * 0.8, a = Math.max(0, 1 - Math.abs(x / 63 * 2 - 1) / w), o = (y * 64 + x) * 4, k = Math.min(1, v * 8) * Math.pow(1 - v, 1.5) * a * a * (3 - 2 * a) * 255; im.data[o] = k; im.data[o + 1] = k * 0.92; im.data[o + 2] = k * 0.75; im.data[o + 3] = 255; }
    bx.putImageData(im, 0, 0);
    const bg = new THREE.PlaneGeometry(6.5, 15); bg.rotateX(-Math.PI / 2); bg.rotateY(Math.PI); bg.translate(0, 0, 9.6);
    P.beam = G.mkInst(bg, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(bc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.8 }), 40, false);
    P.wheel = G.mkInst(wg, new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 }), 480, true);
    P.lights = G.mkInst(box, new THREE.MeshBasicMaterial({ color: 0xffffff }), 240, false);
    P.barrel = G.mkInst(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 14), new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.4 }), 80, true);
    for (const m of [P.debMesh, ...P.cars, P.wheel, P.rim, P.lights, P.beam, P.barrel]) G.scene.add(m);
  };
  P.clear = function () { P.bodies.length = solid.length = 0; P.pid = 0; };

  // ---------- car shape ----------
  // Cross-sections lofted along the length, so panels curve like pressed metal. Paint, glass, seams and lights are drawn in the shader from the local position.
  const tab = (t, z) => { if (z >= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (z >= t[i][0]) { const k = (z - t[i][0]) / (t[i - 1][0] - t[i][0]); return t[i][1] + (t[i - 1][1] - t[i][1]) * k; } return t[t.length - 1][1]; };
  function loft(zs, ring, part, out) {
    const o = out.pos.length / 3; let n = 0;
    for (const z of zs) { const h = ring(z), full = h.concat(h.slice(0, -1).reverse().map(p => [-p[0], p[1]])); n = full.length; for (const p of full) { out.pos.push(p[0], p[1], z); out.part.push(part ? 1 + G.clamp((p[1] - 0.2) / (part - 0.2), 0, 1) : 0); } }
    for (let i = 0; i < zs.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = o + i * n + j, b = a + 1, c = a + n, d = c + 1; out.idx.push(a, b, c, b, d, c); }
    for (const [i, f] of [[0, 1], [zs.length - 1, 0]]) { const a = o + i * n; for (let j = 1; j < n - 1; j++) f ? out.idx.push(a, a + j + 1, a + j) : out.idx.push(a, a + j, a + j + 1); }
  }
  function carGeo(suv) {
    const out = { pos: [], part: [], idx: [] }, top = suv ? [[2.2, 0.02], [2.1, 0.12], [1.8, 0.2], [1.3, 0.26], [0.9, 0.28], [-2.0, 0.28], [-2.2, 0.2]] : [[2.2, -0.08], [2.08, 0.02], [1.8, 0.1], [1.3, 0.17], [0.9, 0.21], [-0.9, 0.23], [-1.6, 0.24], [-2.0, 0.2], [-2.2, 0.1]];
    const hwT = [[2.2, 0.72], [2.12, 0.82], [1.9, 0.89], [1.5, 0.925], [0.5, 0.93], [-1.4, 0.93], [-1.9, 0.89], [-2.12, 0.83], [-2.2, 0.74]];
    loft([2.2, 2.16, 2.08, 1.9, 1.6, 1.3, 0.9, 0.3, -0.4, -1.0, -1.5, -1.85, -2.06, -2.16, -2.2], z => {
      const w = tab(hwT, z), t = tab(top, z), e = G.clamp((Math.abs(z) - 2.06) / 0.14, 0, 1), b = -0.47 + 0.1 * e;
      return [[0, b], [w * 0.8, b], [w * 0.95, b + 0.05], [w, b + 0.17], [w * 0.985, b + 0.3], [w, t - 0.15], [w * 0.975, t - 0.06], [w * 0.9, t - 0.01], [w * 0.6, t + 0.02], [0, t + 0.035]];
    }, 0, out);
    const R = suv ? 0.9 : 0.71, rf = suv ? [[1.06, 0.2], [0.98, 0.28], [0.36, 0.74], [0.12, 0.84], [-0.3, 0.9], [-1.4, 0.88], [-1.85, 0.8], [-2.06, 0.34], [-2.1, 0.22]] : [[1.1, 0.16], [1.0, 0.23], [0.28, 0.6], [0.05, 0.68], [-0.3, 0.71], [-0.7, 0.69], [-0.95, 0.63], [-1.6, 0.29], [-1.7, 0.2]];
    loft(suv ? [1.06, 0.98, 0.7, 0.36, 0.2, 0.08, -0.3, -0.9, -1.4, -1.72, -1.85, -1.95, -2.06, -2.1] : [1.1, 1.0, 0.65, 0.28, 0.14, 0.02, -0.3, -0.7, -0.85, -0.98, -1.3, -1.6, -1.7], z => {
      const h = tab(rf, z), k = (h - 0.14) / (R - 0.14), wb = 0.84, wr = 0.84 - 0.2 * k;
      return [[wb, 0.12], [G.lerp(wb, wr, 0.45), 0.14 + (h - 0.14) * 0.45], [wr + 0.01, 0.14 + (h - 0.14) * 0.86], [wr - 0.05, 0.14 + (h - 0.14) * 0.97], [wr * 0.55, h + 0.012], [0, h + 0.02]];
    }, R, out);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(out.part, 1)); g.setIndex(out.idx); g.computeVertexNormals();
    // make sure the surface faces outward
    const n = g.attributes.normal, p = g.attributes.position; let s = 0; for (let i = 0; i < n.count; i++) s += n.getX(i) * p.getX(i); if (s < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); }
    return g;
  }
  function carMat() {
    const m = G.worldMat(new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.25 }), `
      vec3 lp = vLP, ln = normalize(vLN); float ax = abs(lp.x), snx = abs(ln.x), dmg = vD.x, burnt = vD.w; vec3 col = diffuseColor.rgb; float rough = 0.3, mt = 0.25, glass = 0.0, aw = fwidth(lp.z)+fwidth(lp.y)+0.004;
      if(vD.z > 1.5 && vD.z < 2.5 && vPt < 0.5 && snx > 0.5 && lp.z < 0.85 && lp.z > -1.05) col = vec3(0.75); // police doors
      if(vPt > 0.5){ float k = vPt-1.0; float pil = smoothstep(0.10,0.06,abs(snx-0.40)); float side = step(0.5,snx);
        pil = max(pil, side*max(smoothstep(0.055,0.045,abs(lp.z+0.22)), smoothstep(0.05,0.04,abs(lp.z+1.13))));
        glass = step(0.07,k)*step(k,0.84)*(1.0-pil); if(ln.y > 0.93) glass = 0.0; float rub = step(0.04,k)*step(k,0.87)*(1.0-glass); if(side > 0.5 || k < 0.1) col = mix(col, vec3(0.012), rub*0.85);
        if(glass > 0.5){ col = vec3(0.012,0.015,0.017); rough = 0.05; mt = 0.0; } }
      else {
        float seam = 0.0; if(snx > 0.5 && lp.y > -0.36){ for(int i=0;i<3;i++){ float sz = i==0 ? 0.86 : i==1 ? -0.22 : -1.12; seam = max(seam, smoothstep(0.008+aw,0.004,abs(lp.z-sz))); } seam = max(seam, smoothstep(0.006+aw,0.003,abs(lp.y+0.34))*step(abs(lp.z+0.13),1.0)); seam *= step(abs(lp.z),1.14);
          if(lp.y > 0.055 && lp.y < 0.09 && (abs(lp.z+0.06) < 0.09 || abs(lp.z+0.96) < 0.09)){ col = vec3(0.5); rough = 0.2; mt = 0.8; } }
        if(ln.y > 0.6) seam = max(seam, max(smoothstep(0.008+aw,0.004,abs(lp.z-(lp.z>0.0?1.0:-1.66))), smoothstep(0.008+aw,0.004,abs(ax-0.72))*step(1.0,abs(lp.z+0.3))));
        col *= 1.0-0.85*seam;
        if(lp.y < -0.36){ col = vec3(0.016); rough = 0.8; mt = 0.0; }
        if(lp.z > 2.0){ if(ax < 0.5 && lp.y > -0.30 && lp.y < -0.10){ col = vec3(0.01)+0.12*step(0.6,fract(lp.y*28.0)); rough = 0.4; } if(lp.y > -0.36 && lp.y < -0.30) col = vec3(0.02); }
        if(lp.z > 1.84 && ax > 0.50 && lp.y > -0.14 && lp.y < (vD.z==1.0?0.06:0.02)){ float c = smoothstep(0.10,0.06,length(vec2(ax-0.66,lp.y+0.05))); col = vec3(0.55,0.57,0.6)*(0.35+0.65*c); rough = 0.08; mt = 0.4; if(burnt < 0.5) totalEmissiveRadiance += vec3(1.0,0.9,0.72)*(uNight*(1.5+9.0*c)+0.10); }
        if(lp.z < -1.98 && ax > 0.46 && lp.y > -0.06 && lp.y < 0.11){ col = vec3(0.25,0.008,0.006); rough = 0.12; if(burnt < 0.5) totalEmissiveRadiance += vec3(1.0,0.03,0.015)*(uNight*1.6+vD.y*5.0+0.02)*(0.5+0.5*step(0.35,fract(lp.y*22.0))); }
        if(abs(lp.z) > 2.08 && ax < 0.26 && abs(lp.y+0.2) < 0.06){ col = vec3(0.62); rough = 0.5; mt = 0.0; if(abs(lp.y+0.2) < 0.035 && fract(ax*16.0+0.2) < 0.6 && ax < 0.22) col = vec3(0.04,0.05,0.12); }
        float wa = min(length(vec2(lp.z-1.35,lp.y+0.4)),length(vec2(lp.z+1.35,lp.y+0.4))); if(ax > 0.5){ col = mix(col, vec3(0.006), smoothstep(0.45,0.435,wa)); if(wa < 0.45) { rough = 1.0; mt = 0.0; } }
      }
      float dn = nn(lp.zy*2.6+vSd*30.0+lp.x*2.0)*0.65+nn(lp.zy*11.0+lp.x*7.0)*0.35; float grime = smoothstep(0.35,-0.5,lp.y)*(0.25+0.6*nn(lp.zy*3.0+vSd*9.0)); if(glass < 0.5){ col = mix(col, vec3(0.13,0.11,0.085), grime*0.4); rough = mix(rough,0.75,grime*0.6); }
      float scr = smoothstep(0.72-dmg*0.4,0.78-dmg*0.4,dn)*step(0.03,dmg); if(glass > 0.5){ float ck = step(0.35,dmg)*smoothstep(0.04,0.0,abs(fract(atan(lp.y-0.45,lp.z+lp.x)*2.5+nn(lp.zy*8.0)*0.5)-0.5)); col += ck*0.4; } else { col = mix(col, vec3(0.16,0.15,0.14), scr*0.85); rough = mix(rough,0.7,scr); }
      if(burnt > 0.5){ col = mix(vec3(0.02), vec3(0.11,0.055,0.03), smoothstep(0.4,0.7,dn)); rough = 0.95; mt = 0.0; }
      else { vec3 vd = normalize(vWP-cameraPosition); float F = glass > 0.5 ? 0.10 : 0.045; F += (1.0-F)*pow(1.0-clamp(-dot(vd,vWN),0.0,1.0),5.0); if(vPt > 0.5 || lp.y > -0.36) totalEmissiveRadiance += cityRef(reflect(vd,vWN), vWP.xz)*F*(1.0-rough*0.9)*mix(0.9,0.6,uNight); }
      float sn = uSnow*smoothstep(0.6,0.9,vWN.y); col = mix(col, vec3(0.8,0.84,0.9), sn*0.85); rough = mix(rough,0.85,sn);
      diffuseColor.rgb = col; roughnessFactor = mix(rough, 0.12, uWet*0.5*(1.0-sn)); metalnessFactor = mt;`,
      'vLP = position; vLN = normal; vPt = aP; vD = aD; { float s1 = sin(position.z*3.1+instanceColor.r*40.0)*cos(position.y*7.0+instanceColor.g*31.0+position.x*2.3), s2 = sin(position.x*5.0+position.z*6.7+instanceColor.b*57.0); transformed -= normal*max(0.0,s1*0.7+s2*0.5+0.2)*aD.x*0.17; }');
    const ob = m.onBeforeCompile; m.onBeforeCompile = sh => { ob(sh); const v = 'varying vec3 vLP, vLN; varying float vPt; varying vec4 vD;\n'; sh.vertexShader = v + 'attribute float aP; attribute vec4 aD;\n' + sh.vertexShader; sh.fragmentShader = v + sh.fragmentShader; };
    return m;
  }
  // ---------- merged shapes ----------
  const mv = (g, x, y, z) => { g.translate(x, y, z); return g; };
  const BX = (w, h, d, x, y, z, c) => [mv(new THREE.BoxGeometry(w, h, d), x, y, z), c], CY = (r0, r1, h, x, y, z, c, n) => [mv(new THREE.CylinderGeometry(r0, r1, h, n || 14), x, y, z), c];
  function merge(list) {
    const P0 = [], N0 = [], C0 = [], I0 = []; for (const [g, c] of list) { const o = P0.length / 3, p = g.attributes.position.array, n = g.attributes.normal.array; _c.set(c); for (let i = 0; i < p.length; i++) { P0.push(p[i]); N0.push(n[i]); } for (let i = 0; i < p.length / 3; i++) C0.push(_c.r, _c.g, _c.b); for (const i of g.index.array) I0.push(i + o); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N0, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C0, 3)); g.setIndex(I0); return g;
  }
  P.merge = merge; P.BX = BX; P.CY = CY;
  function rimGeo() {
    const a = []; const hub = new THREE.CylinderGeometry(0.07, 0.07, 0.262, 10); a.push([hub, 0xffffff]); const ring = new THREE.CylinderGeometry(0.235, 0.235, 0.245, 18); a.push([ring, 0xffffff]);
    for (let i = 0; i < 5; i++) { const s = new THREE.BoxGeometry(0.05, 0.258, 0.2); s.translate(0, 0, 0.13); s.rotateY(i * 1.2566); a.push([s, 0xffffff]); }
    const g = merge(a); g.deleteAttribute('color'); g.rotateZ(Math.PI / 2); return g;
  }
  const LOOKS = {
    bin: { half: [0.3, 0.5, 0.3], hp: 22, mass: 0.7, sfx: 'metal', geo: () => merge([CY(0.28, 0.25, 0.82, 0, -0.08, 0, 0x2f4a3a), CY(0.31, 0.31, 0.07, 0, 0.34, 0, 0x22352a), CY(0.2, 0.3, 0.12, 0, 0.43, 0, 0x22352a), ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => BX(0.04, 0.74, 0.04, Math.cos(i * 0.785) * 0.275, -0.08, Math.sin(i * 0.785) * 0.275, 0x3d5f4b))]) },
    hydrant: { half: [0.2, 0.42, 0.2], hp: 30, mass: 2.5, sfx: 'metal', geo: () => merge([CY(0.13, 0.15, 0.6, 0, -0.08, 0, 0xa3231a), CY(0.2, 0.2, 0.06, 0, -0.39, 0, 0x7d1a14), CY(0.17, 0.17, 0.05, 0, 0.2, 0, 0x7d1a14), CY(0.05, 0.14, 0.15, 0, 0.3, 0, 0xa3231a), CY(0.05, 0.05, 0.08, 0, 0.4, 0, 0xc9a13a, 6), BX(0.42, 0.11, 0.11, 0, 0.04, 0, 0x8a1d16), BX(0.1, 0.13, 0.36, 0, 0.0, 0.06, 0x8a1d16)]) },
    news: { half: [0.28, 0.55, 0.24], hp: 25, mass: 0.9, sfx: 'metal', geo: () => merge([BX(0.5, 0.72, 0.44, 0, 0.12, 0, 0x1f4e8c), BX(0.4, 0.3, 0.02, 0, 0.24, 0.225, 0xcfd4d6), BX(0.4, 0.12, 0.02, 0, -0.06, 0.225, 0xe8d9a8), BX(0.06, 0.34, 0.06, -0.18, -0.38, 0, 0x222428), BX(0.06, 0.34, 0.06, 0.18, -0.38, 0, 0x222428), BX(0.54, 0.05, 0.48, 0, 0.5, 0, 0x173c6d)]) },
    mail: { half: [0.32, 0.62, 0.3], hp: 40, mass: 1.6, sfx: 'metal', geo: () => merge([BX(0.6, 0.78, 0.54, 0, 0.0, 0, 0x1d3f74), (() => { const g = new THREE.CylinderGeometry(0.27, 0.27, 0.6, 14, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2); g.rotateX(0); return mv(g, 0, 0.38, 0) && [g, 0x1d3f74]; })(), BX(0.36, 0.05, 0.03, 0, 0.34, 0.27, 0x0d1a30), BX(0.3, 0.16, 0.01, 0, 0.05, 0.276, 0xd8dade), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(q => BX(0.07, 0.24, 0.07, q[0] * 0.24, -0.5, q[1] * 0.2, 0x14264a))]) },
    bench: { half: [0.9, 0.42, 0.3], hp: 30, mass: 1.2, sfx: 'punch', rough: 0.8, geo: () => merge([...[-0.2, -0.07, 0.06, 0.19].map(z => BX(1.76, 0.04, 0.11, 0, 0.03, z, 0x7a5230)), ...[0.16, 0.29, 0.42].map((y, i) => BX(1.76, 0.1, 0.035, 0, y, -0.25 - i * 0.025, 0x7a5230)), ...[-0.72, 0.72].flatMap(x => [BX(0.06, 0.42, 0.06, x, -0.21, 0.18, 0x1c1e20), BX(0.06, 0.86, 0.06, x, 0.0, -0.22, 0x1c1e20), BX(0.06, 0.05, 0.46, x, 0.0, 0, 0x1c1e20)])]) },
    cone: { half: [0.2, 0.36, 0.2], hp: 1e9, mass: 0.35, sfx: 'click', rough: 0.7, geo: () => merge([BX(0.4, 0.05, 0.4, 0, -0.33, 0, 0x1a1a1a), CY(0.13, 0.17, 0.2, 0, -0.21, 0, 0xe0521a), CY(0.095, 0.13, 0.16, 0, -0.03, 0, 0xe6e6e2), CY(0.035, 0.095, 0.28, 0, 0.19, 0, 0xe0521a)]) }
  };
  P.addProp = function (look, pos, yaw) {
    const L = LOOKS[look], b = body('prop', pos, new V(...L.half), { mass: L.mass, bounce: 0.3, fric: 4, hp: L.hp, look }); b.pos.y += L.half[1]; b.q.setFromAxisAngle(G.UP, yaw || 0); b.sleep = 2; return b;
  };

  function body(kind, pos, half, opt) {
    const b = { kind, pos: pos.clone(), vel: new V(), q: new THREE.Quaternion(), av: new V(), half: half.clone(), r: half.length(), mass: 1, bounce: 0.25, fric: 5, sleep: 0, hp: 100, color: new THREE.Color(0x888888), life: -1, dead: false, hurtT: 0 };
    Object.assign(b, opt || {});
    P.bodies.push(b); return b;
  }
  P.addDebris = function (pos, vel, size, color, life, mass) {
    let n = 0, oldest = null;
    for (const b of P.bodies) if (b.kind === 'deb' && !b.dead) { n++; if (!oldest || b.life < oldest.life) oldest = b; }
    if (n >= P.cap && oldest) oldest.dead = true;
    const b = body('deb', pos, _v.copy(size).multiplyScalar(0.5), { life: life || 12, mass: mass || 0.6, bounce: 0.3 });
    b.vel.copy(vel); b.color.set(color);
    b.av.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    b.q.setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3));
    return b;
  };
  P.addCar = function (pos, yaw, color) {
    const b = body('car', pos, new V(0.95, 0.75, 2.15), { mass: 5, bounce: 0.15, fric: 3, hp: 160 });
    b.q.setFromAxisAngle(G.UP, yaw);
    b.color.set(color != null ? color : CAR_COLS[Math.floor(Math.random() * CAR_COLS.length)]);
    b.sleep = 2; b.ty = (P.pid * 7 + 3) % 10 < 3 ? 1 : 0; b.liv = 0; b.pid = P.pid++; b.tilt = [0, 0, 0, 0]; b.hp0 = 160;
    return b;
  };
  P.addBarrel = function (pos) {
    const b = body('barrel', pos, new V(0.4, 0.55, 0.4), { mass: 1.2, bounce: 0.3, fric: 4, hp: 25 });
    b.color.set(0xb3261e); b.sleep = 2;
    return b;
  };
  // ---------- traffic ----------
  // Cars follow right-hand lanes and turn at crossings until something knocks them off course.
  const LANE = { z: [3.9, 7.2], x: [6.1, 2.6] }; // offset inside the road for + and - direction
  const lanePos = (ax, dir, i) => -G.world.half + i * 40 + LANE[ax][dir > 0 ? 0 : 1];
  function spawnTraffic(any) {
    const w = G.world, N = w.N, ax = Math.random() < 0.5 ? 'x' : 'z', dir = Math.random() < 0.5 ? 1 : -1, i = Math.floor(Math.random() * N), al = -w.half + Math.floor(Math.random() * N) * 40 + 14 + Math.random() * 20, c = lanePos(ax, dir, i);
    const pos = ax === 'x' ? new V(al, 0.77, c) : new V(c, 0.77, al), pp = G.camera.position, d = Math.hypot(pos.x - pp.x, pos.z - pp.z);
    if (!any && (d < 60 || d > 190)) return;
    for (const b of P.bodies) if (b.kind === 'car' && Math.abs(b.pos.x - pos.x) < (ax === 'x' ? 8 : 2) && Math.abs(b.pos.z - pos.z) < (ax === 'z' ? 8 : 2)) return;
    const yaw = ax === 'x' ? dir * Math.PI / 2 : dir > 0 ? 0 : Math.PI, b = P.addCar(pos, yaw, null);
    const sp = Math.random(); if (sp < 0.14) { b.liv = 1; b.ty = 0; b.color.set(0xe0a010); } else if (sp < 0.2) { b.liv = 2; b.ty = 1; b.color.set(0x14161a); } b.pid = -1;
    b.sleep = 0; b.drv = { ax, dir, lane: c, yaw, spd: 8, max: 9 + Math.random() * 5, vx: 0, vz: 0, turn: null, wait: 0, push: 0, rude: Math.random() < 0.25, last: null, honk: 0 };
    b.vel.set(Math.sin(yaw) * 8, 0, Math.cos(yaw) * 8); b.drv.vx = b.vel.x; b.drv.vz = b.vel.z;
  }
  P.trafficT = 0;
  P.traffic = function (dt) {
    const w = G.world, want = G.quality > 0 ? 16 : 7; let n = 0, cars = 0;
    for (const b of P.bodies) if (b.kind === 'car' && !b.dead) { cars++; if (b.drv) n++; }
    P.trafficT -= dt;
    if (P.trafficT <= 0 && n < want) { P.trafficT = 0.5; if (cars < 104) spawnTraffic(false); else { const pp = G.camera.position; const old = P.bodies.find(b => b.kind === 'car' && !b.drv && b.pos.distanceToSquared(pp) > 10000); if (old) old.dead = true; } }
    const sg = w.sigState ? { x: w.sigState('x'), z: w.sigState('z') } : null, off = G.mods.gravity < 0.5 || G.mods.gravity > 3 || G.mods.water > 0.7 || G.mods.wind.lengthSq() > 260;
    for (const b of P.bodies) {
      const d = b.drv; if (!d || b.dead) continue;
      const dvx = b.vel.x - d.vx, dvz = b.vel.z - d.vz;
      if (off || b.burnt || b.pos.y > 1.3 || dvx * dvx + dvz * dvz > 14) { b.drv = null; continue; }
      const X = d.ax === 'x', al = X ? b.pos.x : b.pos.z, la = X ? b.pos.z : b.pos.x;
      // pick a way through the next crossing
      const ci = Math.round((al + w.half - 5) / 40), cc = -w.half + ci * 40 + 5, toC = (cc - al) * d.dir;
      if (toC > 0 && toC < 9 && d.last !== ci) {
        d.last = ci; const opts = [], li = Math.round((la + w.half - 5) / 40);
        const okStraight = d.dir > 0 ? ci < w.N - 1 : ci > 0; if (okStraight) opts.push(null, null);
        if (li < w.N - 1) opts.push(1); if (li > 0) opts.push(-1);
        const p = opts[Math.floor(Math.random() * opts.length)]; d.turn = p ? { dir: p, at: lanePos(X ? 'z' : 'x', p, ci) } : null;
      }
      if (d.turn && (d.turn.at - al) * d.dir < 2.6) { d.ax = X ? 'z' : 'x'; d.dir = d.turn.dir; d.lane = d.turn.at; d.turn = null; d.last = null; d.slow = 1.2; const nal = d.ax === 'x' ? b.pos.x : b.pos.z; d.last = Math.round((nal + w.half - 5) / 40); }
      // look ahead for cars and people
      const fx = Math.sin(d.yaw), fz = Math.cos(d.yaw); let gap = 99, person = false;
      for (const o of P.bodies) { if (o === b || o.dead || o.kind !== 'car') continue; const dx = o.pos.x - b.pos.x, dz = o.pos.z - b.pos.z, f = dx * fx + dz * fz; if (f < 1 || f > 13 || Math.abs(dx * fz - dz * fx) > 1.75) continue; gap = Math.min(gap, f - 4.6); }
      if (!d.rude) for (const c of G.chars.list) { if (c.removed || c.team === 'enemy' || c.pos.y > 2) continue; const dx = c.pos.x - b.pos.x, dz = c.pos.z - b.pos.z, f = dx * fx + dz * fz; if (f < 1 || f > 12 || Math.abs(dx * fz - dz * fx) > 1.5) continue; if (f - 3.2 < gap) { gap = f - 3.2; person = true; } }
      d.push = Math.max(0, d.push - dt); if (d.push > 0) gap = 99;
      let v = d.max; if (d.slow > 0) { d.slow -= dt; v = 5.5; } else if (d.turn) v = 6.5; if (gap < 8) v = Math.min(v, Math.max(0, gap * 1.4));
      if (sg && sg[d.ax] !== 2 && toC > 6.6 && toC < 17 && !(d.rude && sg[d.ax] === 1) && b.liv !== 2 && !(G.danger && G.danger.t > 0)) v = Math.min(v, Math.max(0, (toC - 8.4) * 1.5));
      if (v < 0.6) { d.wait += dt; d.honk -= dt; if (person && d.honk <= 0 && d.wait > 1) { d.honk = 2 + Math.random() * 2; G.sfx('horn', b.pos, 0.9, 0.85 + (b.color.r + b.color.g) * 0.2); } if (d.wait > 5) { d.wait = 0; d.push = 2; } } else d.wait = 0;
      if (G.danger && G.danger.t > 0 && b.pos.distanceToSquared(G.danger.p) < 1600) v = Math.max(v, gap < 3 ? 0 : d.max * 1.6); // people floor it when things explode
      const sp0 = d.spd; d.spd += G.clamp(v - d.spd, -22 * dt, 5 * dt); b.brake = v < sp0 - 0.6 || d.spd < 0.5 ? 1 : 0;
      const base = d.ax === 'x' ? d.dir * Math.PI / 2 : d.dir > 0 ? 0 : Math.PI, off2 = (d.lane - (d.ax === 'x' ? b.pos.z : b.pos.x));
      const steer = G.clamp(off2 * 0.35, -0.7, 0.7) * (d.ax === 'x' ? -d.dir : d.dir); let e = base + steer - d.yaw; while (e > Math.PI) e -= 6.28319; while (e < -Math.PI) e += 6.28319;
      b.steer = G.damp(b.steer || 0, G.clamp(e * 2, -0.5, 0.5), 8, dt); const ty = G.clamp(e * 5, -2.6, 2.6) * Math.min(1, d.spd / 4); d.yaw += ty * dt;
      d.vx = Math.sin(d.yaw) * d.spd; d.vz = Math.cos(d.yaw) * d.spd; b.vel.x = d.vx; b.vel.z = d.vz; b.av.set(0, 0, 0); b.q.setFromAxisAngle(G.UP, d.yaw); b.sleep = 0; b.roll = (b.roll || 0) + d.spd * dt / 0.37;
      if (Math.max(Math.abs(b.pos.x), Math.abs(b.pos.z)) > w.half + 30) b.dead = true;
    }
  };
  P.seedTraffic = function () { for (let i = 0; i < (G.quality > 0 ? 26 : 10); i++) spawnTraffic(true); };

  P.wake = b => { b.sleep = 0; };

  P.impulse = function (c, r, str, up, src) {
    for (const b of P.bodies) {
      if (b.dead) continue;
      _v.subVectors(b.pos, c); const d = _v.length(); if (d > r) continue;
      const k = (1 - d / r) * str / b.mass;
      _v.normalize(); b.vel.addScaledVector(_v, k); b.vel.y += (up || 0) * (1 - d / r) / Math.sqrt(b.mass);
      b.av.x += (Math.random() - 0.5) * k * 0.8; b.av.z += (Math.random() - 0.5) * k * 0.8; b.av.y += (Math.random() - 0.5) * k * 0.4;
      b.sleep = 0;
      if (b.kind !== 'deb' && str > 6) P.damage(b, str * (1 - d / r) * 2, src);
    }
  };
  P.pull = function (c, r, str, dt) {
    for (const b of P.bodies) {
      if (b.dead) continue;
      _v.subVectors(c, b.pos); const d = _v.length(); if (d > r || d < 0.5) continue;
      b.vel.addScaledVector(_v.normalize(), str * dt * (1 - d / r * 0.5) / Math.sqrt(b.mass)); b.sleep = 0;
    }
  };
  P.damage = function (b, dmg, src) {
    if (b.dead) return;
    b.hp -= dmg; b.sleep = 0; b.hurtT = b.kind === 'car' ? 0 : 0.1;
    if (b.hp <= 0) {
      if (b.kind === 'prop') { P.breakProp(b); return; }
      if (b.kind === 'barrel') { b.dead = true; G.fx.explode(b.pos.clone(), 5, 60, src || null, { color: 0xff7a2a }); }
      else if (b.kind === 'car' && !b.burnt) { b.burnt = true; b.vel.y += 6; b.av.set((Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 7); const pl = b.pilot; if (pl) { P.exitCar(pl); G.chars.push(pl, _v.set((Math.random() - 0.5) * 8, 9, (Math.random() - 0.5) * 8), true, 2.5); } G.fx.explode(b.pos.clone(), 6, 55, src || null, { color: 0xff8a3a }); b.hp = 1e9; }
    }
  };
  P.breakProp = function (b) {
    b.dead = true; const p = b.pos, col = { bin: 0x2f4a3a, hydrant: 0xa3231a, news: 0x1f4e8c, mail: 0x1d3f74, bench: 0x7a5230 }[b.look];
    for (let i = 0; i < 5; i++) P.addDebris(p.clone().add(_v.set((Math.random() - 0.5) * b.half.x, (Math.random() - 0.5) * b.half.y, (Math.random() - 0.5) * b.half.z)), b.vel.clone().add(new V((Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 6)), b.look === 'bench' ? new V(1.2, 0.06, 0.12) : new V(0.3, 0.3, 0.05), col, 12, 0.4);
    G.sfx('metal', p, 1); if (G.life) { if (b.look === 'hydrant') G.life.jet(p.clone().setY(0)); else if (b.look !== 'bench') G.life.papers(p, b.look === 'bin' ? 8 : 22); }
  };
  P.raycast = function (o, d, maxD) {
    let best = maxD, bb = null;
    for (const b of P.bodies) {
      if (b.dead || b.kind === 'deb') continue;
      const r = b.kind === 'car' ? 1.6 : 0.6;
      _v.subVectors(b.pos, o); const t = _v.dot(d); if (t < 0 || t > best) continue;
      const d2 = _v.lengthSq() - t * t; if (d2 > r * r) continue;
      const th = t - Math.sqrt(r * r - d2); if (th < best) { best = th; bb = b; }
    }
    return bb ? { b: bb, t: best } : null;
  };
  // character standing on / pushed by cars & barrels
  P.charVs = function (c, r, h) {
    let ground = false, lo = 0, up = solid.length; const x0 = c.pos.x - 5; // sorted along x by the last update
    while (lo < up) { const m = (lo + up) >> 1; if (solid[m]._x < x0) lo = m + 1; else up = m; }
    for (; lo < solid.length && solid[lo]._x < x0 + 10; lo++) {
      const b = solid[lo], dx0 = c.pos.x - b.pos.x, dz0 = c.pos.z - b.pos.z;
      if (dx0 * dx0 + dz0 * dz0 > 12 || b.dead || b.kind === 'deb') continue;
      // car local frame (yaw only)
      _v.set(0, 0, 1).applyQuaternion(b.q); const yaw = Math.atan2(_v.x, _v.z);
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const lx = dx0 * cs - dz0 * sn, lz = dx0 * sn + dz0 * cs;
      const hx = b.half.x + r, hz = b.half.z + r, top = b.pos.y + b.half.y, bot = b.pos.y - b.half.y;
      if (Math.abs(lx) > hx || Math.abs(lz) > hz) continue;
      if (c.pos.y >= top - 0.05) { if (c.pos.y - top < 0.08 && c.vel.y <= 0.01) ground = true; continue; }
      if (c.pos.y + h < bot) continue;
      if (top - c.pos.y < 0.7 && c.vel.y <= 0) { c.pos.y = top; c.vel.y = 0; ground = true; continue; }
      const px = hx - Math.abs(lx), pz = hz - Math.abs(lz);
      let ox = 0, oz = 0;
      if (px < pz) ox = Math.sign(lx) * px; else oz = Math.sign(lz) * pz;
      // back to world
      c.pos.x += ox * cs + oz * sn; c.pos.z += -ox * sn + oz * cs;
      const rv = c.vel.length();
      if (b.kind === 'prop' && rv > 3) { const k = Math.min(1.6, 0.9 / b.mass); b.vel.x += c.vel.x * k * 0.5; b.vel.z += c.vel.z * k * 0.5; b.vel.y += rv * 0.08 * k; b.av.set(c.vel.z * 0.4 * k, 0, -c.vel.x * 0.4 * k); if (b.sleep > 0) G.sfx(LOOKS[b.look].sfx, b.pos, 0.5); b.sleep = 0; }
      if (rv > 6 && b.kind === 'car') { b.vel.x += c.vel.x * 0.15; b.vel.z += c.vel.z * 0.15; b.sleep = 0; }
    }
    return ground;
  };

  // ---------- driving ----------
  P.nearCar = function (c, r) { let best = null, bd = r || 4; for (const b of P.bodies) { if (b.kind !== 'car' || b.dead || b.burnt || b.pilot) continue; const d = Math.hypot(b.pos.x - c.pos.x, b.pos.z - c.pos.z); if (d < bd && Math.abs(b.pos.y - c.pos.y) < 2.5) { bd = d; best = b; } } return best; };
  P.enterCar = function (c, b) {
    if (c.car || b.pilot || b.burnt || c.rag || c.dead) return; if (c.hold) G.chars.release(c, 0);
    if (b.drv) { // the driver gets thrown out
      const s = new V(1, 0, 0).applyQuaternion(b.q), n = G.chars.spawn('civilian', b.pos.clone().addScaledVector(s, 1.7).setY(0)); G.chars.push(n, s.multiplyScalar(5).setY(3), true, 1.5); n.scared = 8; G.sfx('scream', n.pos, 0.8); b.drv = null;
    }
    c.car = b; b.pilot = c; b.owner = c; b.sleep = 0; b.inp = { f: 0, s: 0, hb: false }; b.steer = 0; c.act = null; c.emote = -1; G.sfx('door', b.pos, 0.9);
  };
  P.exitCar = function (c) {
    const b = c.car; if (!b) return; c.car = null; b.pilot = null; b.inp = null; setTimeout(() => { if (!b.pilot) b.owner = null; }, 1500);
    _v.set(1, 0, 0).applyQuaternion(b.q).setY(0).normalize(); c.pos.copy(b.pos).addScaledVector(_v, 1.5); c.pos.y = Math.max(0, b.pos.y - 0.7); c.vel.copy(b.vel).multiplyScalar(0.5); c.onGround = false; c._pv = null;
    if (b.vel.lengthSq() > 90) G.chars.push(c, b.vel.clone().multiplyScalar(0.2).setY(3), true, 1.2); // bailing out at speed hurts
    G.sfx('door', b.pos, 0.9); G.chars.setPoseNow(c);
    if ((c === G.player || c.kind === 'bot') && G.net) G.net.send({ f: c.id, t: 'cx', p: [b.pos.x, b.pos.y, b.pos.z], y: P.yawOf(b), c: b.color.getHex(), ty: b.ty, lv: b.liv, hp: b.hp, bu: b.burnt ? 1 : 0, pid: b.pid });
  };
  P.yawOf = b => { _w.set(0, 0, 1).applyQuaternion(b.q); return Math.atan2(_w.x, _w.z); };
  function drive(b, dt) {
    const I = b.inp, up = _w.set(0, 1, 0).applyQuaternion(b.q).y; if (up < 0.55 || b.pos.y > b.half.y + 0.6) { b.skid = 0; return; }
    const yaw = P.yawOf(b), fx = Math.sin(yaw), fz = Math.cos(yaw), rx = fz, rz = -fx; let vf = b.vel.x * fx + b.vel.z * fz, vl = b.vel.x * rx + b.vel.z * rz; const grip = Math.min(1, G.mods.friction);
    b.steer = G.damp(b.steer, I.s * 0.55, I.s ? 6 : 9, dt); b.brake = 0;
    if (I.f > 0) { if (vf < -0.5) { vf += 34 * dt; b.brake = 1; } else vf += 17 * I.f * Math.max(0, 1 - vf / (36 * Math.min(1.5, G.mods.speed))) * (0.4 + 0.6 * grip) * dt; }
    else if (I.f < 0) { if (vf > 0.8) { vf = Math.max(0, vf - 32 * grip * dt); b.brake = 1; } else vf = Math.max(-11, vf - 11 * dt); }
    else vf *= Math.exp(-0.45 * dt);
    if (I.hb) { vf *= Math.exp(-0.9 * dt); b.brake = 1; }
    const tr = b.steer / 0.55 * G.clamp(vf / 5, -1, 1) * (I.hb ? 2.7 : 2.05) / (1 + Math.abs(vf) * 0.028); b.yr = G.damp(b.yr || 0, tr, 8, dt);
    vl *= Math.exp(-(I.hb ? 1.3 : 6.5) * grip * dt); b.skid = Math.abs(vl) > 3.2 || (b.brake && Math.abs(vf) > 9) ? 1 : 0;
    const ny = yaw + b.yr * dt; const nfx = Math.sin(ny), nfz = Math.cos(ny); b.vel.x = nfx * vf + rx * vl; b.vel.z = nfz * vf + rz * vl; b.q.setFromAxisAngle(G.UP, ny); b.av.set(0, 0, 0); b.roll = (b.roll || 0) + vf * dt / 0.36; b.sleep = 0; b.vf = vf;
    if (b.skid) { for (const s of [-1, 1]) { _v.set(b.pos.x - nfx * 1.35 + rx * 0.8 * s, 0.05, b.pos.z - nfz * 1.35 + rz * 0.8 * s); G.fx.skid(_v, ny); if (Math.random() < 0.5) G.fx.smoke(_v, 1, 0.7, 0xbcbcbc, 0.3); } if (Math.random() < dt * 8) G.sfx('skid', b.pos, 0.5); }
    // nose and tail hit walls
    const v0 = b.vel.length(); for (const k of [1.25, -1.25]) { _v.set(b.pos.x + nfx * k, b.pos.y, b.pos.z + nfz * k); const x = _v.x, z = _v.z; if (v0 > 6) G.world.breakNear(_v.x, _v.z, 1.4, b.vel); if (G.world.sphereCollide(_v, 0.95, b.vel, 0.2)) { b.pos.x += _v.x - x; b.pos.z += _v.z - z; } }
    if (crash(b, v0 - b.vel.length())) { b.vel.set(nfx * v0 * 0.6, b.vel.y, nfz * v0 * 0.6); } // smashed through a wall: keep going
  }
  function crash(b, dv) {
    if (dv < 5) return; G.sfx('crash', b.pos, Math.min(1.5, dv / 12)); G.fx.spark(_v.copy(b.pos).addScaledVector(_w.set(0, 0, 1).applyQuaternion(b.q), 1.9), 14, 0xffd080, 8); G.fx.shards(_v, 0.8, 0.8, null, 10);
    const bl = G.world.buildingAt(_w.set(b.pos.x + Math.sin(P.yawOf(b)) * 3.2, 1, b.pos.z + Math.cos(P.yawOf(b)) * 3.2)); let thru = false; if (bl) { G.world.breakGlass(b.pos.x, 1, b.pos.z, 4.5); const n0 = bl.panels.reduce((s, q) => s + (q.off ? 1 : 0), 0), me = b.pilot || b.owner; if (dv > 8) G.world.blastWalls(bl, _v.set(b.pos.x + Math.sin(P.yawOf(b)) * 2.3, 1, b.pos.z + Math.cos(P.yawOf(b)) * 2.3).clone(), 2.1, dv * 11); G.world.hurt(bl, dv * 4, b.pos.clone(), me); thru = bl.panels.reduce((s, q) => s + (q.off ? 1 : 0), 0) > n0; }
    if (b.pilot === G.player) G.fx.shake(Math.min(0.7, dv / 25)); if (b.pilot && dv > 17) G.chars.damage(b.pilot, (dv - 15) * 1.6, null); P.damage(b, dv * (thru ? 1.1 : 2.4), null); return thru;
  }

  P.update = function (dt) {
    P.traffic(dt);
    const g = 22 * G.mods.gravity, wl = G.mods.water, wind = G.mods.wind;
    for (let i = P.bodies.length - 1; i >= 0; i--) {
      const b = P.bodies[i];
      if (b.dead) { P.bodies.splice(i, 1); continue; }
      if (b.life > 0) { b.life -= dt; if (b.life <= 0) { b.dead = true; continue; } }
      if (b.hurtT > 0) b.hurtT -= dt;
      if (b.pilot) drive(b, dt);
      if (b.kind === 'car' && !b.burnt && b.hp < 60 && Math.random() < dt * 10) { _p.set(0, 0.35, 1.6).applyQuaternion(b.q).add(b.pos); G.fx.smoke(_p, 1, 0.9, b.hp < 30 ? 0x222222 : 0x999999, 1.2); if (b.hp < 30) G.fx.fire(_p, 1, 0.6); }
      if (b.burnt && Math.random() < dt * 6) G.fx.smoke(_p.copy(b.pos).setY(b.pos.y + 1), 1, 2.5, 0x222222);
      if (b.sleep > 1 && wl < b.pos.y - 1 && G.mods.gravity > 0.5 && wind.lengthSq() < 30) continue;
      b.vel.y -= g * dt;
      if (wind.lengthSq() > 0) b.vel.addScaledVector(wind, dt * (b.kind === 'deb' ? 0.35 : 0.12) / b.mass);
      if (b.pos.y < wl) { b.vel.y += g * 1.5 * dt + (wl - b.pos.y) * 4 * dt; b.vel.multiplyScalar(1 - 1.4 * dt); }
      if (b.magnet) { _v.subVectors(b.magnet, b.pos); const d = _v.length(); if (d > 1.5) b.vel.addScaledVector(_v.normalize(), 60 * dt); b.magnet = null; }
      b.pos.addScaledVector(b.vel, dt);
      _q.set(b.av.x * dt * 0.5, b.av.y * dt * 0.5, b.av.z * dt * 0.5, 0).multiply(b.q);
      b.q.x += _q.x; b.q.y += _q.y; b.q.z += _q.z; b.q.w += _q.w; b.q.normalize();
      _m.makeRotationFromQuaternion(b.q); const e = _m.elements;
      const hy = Math.abs(e[1]) * b.half.x + Math.abs(e[5]) * b.half.y + Math.abs(e[9]) * b.half.z;
      let ground = false;
      if (b.pos.y - hy < 0) {
        b.pos.y = hy;
        if (b.vel.y < 0) { const imp = -b.vel.y; b.vel.y = imp > 2.5 ? imp * b.bounce * (1 + G.mods.bounce * 2) : 0; if (imp > 9 && b.kind !== 'deb') G.sfx('land', b.pos, 0.8); if (imp > 6 && b.kind === 'deb' && Math.random() < 0.3) G.fx.dust(b.pos, 1, 3); }
        if (!b.drv && !b.pilot) { const f = Math.max(0, 1 - dt * b.fric * G.mods.friction); b.vel.x *= f; b.vel.z *= f; }
        if (b.kind === 'car' && !b.drv && !b.pilot && b.vel.lengthSq() > 60 && Math.random() < dt * 25) G.fx.spark(_p.copy(b.pos).setY(0.15), 3, 0xffc070, 5);
        b.av.multiplyScalar(Math.max(0, 1 - dt * 4));
        // cars & barrels right themselves slowly
        if (b.kind !== 'deb') { _v.set(0, 1, 0).applyQuaternion(b.q); if (_v.y > 0.3) { _w.crossVectors(_v, G.UP); b.av.addScaledVector(_w, dt * 30); } }
        ground = true;
      }
      if (b.kind === 'deb') { if (W().sphereCollide(b.pos, Math.min(b.half.x, b.half.y, b.half.z) + 0.2, b.vel, b.bounce)) b.av.multiplyScalar(0.85); }
      else if (b.drv || b.pilot ? false : (b.kind === 'car' && b.vel.lengthSq() > 49 && (W().breakNear(b.pos.x, b.pos.z, 2, b.vel), false)) || W().sphereCollide(b.pos, b.kind === 'car' ? 1.0 : b.kind === 'prop' ? Math.max(b.half.x, b.half.z) * 0.8 : 0.45, b.vel, b.bounce)) b.av.multiplyScalar(0.85);
      const sp2 = b.vel.lengthSq();
      if (ground && sp2 < 0.04 && b.av.lengthSq() < 0.05) b.sleep += dt; else b.sleep = 0;
      if (sp2 > 70 && b.mass >= 0.5) G.chars.bodyHit(b, Math.sqrt(sp2));
      if (b.kind !== 'deb' && !b.drv && !b.pilot && sp2 > 400 && ground) P.damage(b, 5, null);
    }
    // body-body: cars push each other (cheap)
    // everything sorted along x, so each one only looks at its neighbours (with no gravity every bin and car in town is awake)
    solid.length = 0; for (const b of P.bodies) if (b.kind !== 'deb' && !b.dead) { b._x = b.pos.x; solid.push(b); }
    solid.sort((a, b) => a._x - b._x); let from = 0;
    for (const a of solid) {
      while (solid[from]._x < a._x - 5) from++;
      if (!(a.sleep < 1)) continue;
      for (let i = from; i < solid.length; i++) {
      const b = solid[i]; if (b._x > a._x + 5) break;
      if (a === b || b.dead || Math.abs(b.pos.z - a.pos.z) > 3.4 || Math.abs(b.pos.y - a.pos.y) > 3.4) continue;
      _v.subVectors(b.pos, a.pos); const d = _v.length(), rr = (a.drv || b.drv) && a.kind === 'car' && b.kind === 'car' ? 2.05 : b.kind === 'prop' || a.kind === 'prop' ? 1.5 : (a.kind === 'car' ? 1.7 : 0.5) + (b.kind === 'car' ? 1.7 : 0.5);
      if (d < rr && d > 0.01) { _v.multiplyScalar((rr - d) / d * 0.5); b.pos.add(_v); a.pos.sub(_v); const rv = a.vel.clone().sub(b.vel).dot(_v.normalize()); if (rv > 0) { if (rv > 7 && (a.kind === 'car' || b.kind === 'car')) { for (const q of [a, b]) if (!(q.hitT > G.time)) { q.hitT = G.time + 0.4; if (q.kind === 'car') { const o = q === a ? b : a; if (o.kind === 'car') { crash(q, rv * 0.7); if (q.drv) q.drv = null; } } else { P.damage(q, rv * 3, a.owner || null); q.vel.y += rv * 0.3; q.av.set(Math.random() * 8 - 4, 0, Math.random() * 8 - 4); } } } const ma = a.mass, mb = b.mass, ka = 2 * mb / (ma + mb), kb = 2 * ma / (ma + mb); if (ma !== mb) { b.vel.addScaledVector(_v, rv * 0.6 * kb); a.vel.addScaledVector(_v, -rv * 0.6 * ka); b.sleep = 0; continue; } b.vel.addScaledVector(_v, rv * 0.6); a.vel.addScaledVector(_v, -rv * 0.6); b.sleep = 0; } }
      }
    }
  };
  const solid = [], W = () => G.world;

  P.render = function () {
    let nd = 0, nw = 0, nl = 0, nb = 0, nh = 0; const nc = [0, 0], np = {}; for (const k in P.looks) np[k] = 0;
    const drawCar = (b, m, color, ty, liv, dmg, burnt, brake, roll, steer, yaw, lit, tilt) => {
      const M = P.cars[ty], n = nc[ty]; if (n >= 120) return; nc[ty]++;
      // body rolls on its springs while the wheels stay on the road
      _m2.makeRotationFromEuler(_e.set(tilt[0], 0, tilt[1])).premultiply(m); M.setMatrixAt(n, _m2); M.setColorAt(n, color); const D = M.userData.aD.array; D[n * 4] = dmg; D[n * 4 + 1] = brake; D[n * 4 + 2] = liv; D[n * 4 + 3] = burnt ? 1 : 0;
      if (liv && !burnt && nl < 236) { const y = ty ? 0.97 : 0.8; if (liv === 1) { _m3.makeTranslation(0, y, -0.3).scale(_s.set(0.5, 0.15, 0.2)).premultiply(_m2); P.lights.setMatrixAt(nl, _m3); P.lights.setColorAt(nl++, G.env.night > 0.4 ? _c.setRGB(2.2, 1.6, 0.5) : _c.setRGB(0.7, 0.55, 0.2)); } else { const f = Math.floor(G.time * 5) % 2; for (let k = 0; k < 2; k++) { _m3.makeTranslation(k ? 0.3 : -0.3, y, -0.2).scale(_s.set(0.55, 0.13, 0.22)).premultiply(_m2); P.lights.setMatrixAt(nl, _m3); P.lights.setColorAt(nl++, k === f ? (k ? _c.setRGB(7, 0.2, 0.2) : _c.setRGB(0.3, 0.8, 9)) : (k ? _c.setRGB(0.2, 0.01, 0.01) : _c.setRGB(0.01, 0.03, 0.25))); } } }
      for (let k = 0; k < 4 && nw < 480; k++) { _m2.makeRotationFromEuler(_e.set(roll || 0, k < 2 ? (steer || 0) : 0, 0, 'YXZ')); _m2.setPosition(k % 2 ? 0.83 : -0.83, -0.39, k < 2 ? 1.35 : -1.35); _m2.premultiply(m); P.rim.setMatrixAt(nw, _m2); P.wheel.setMatrixAt(nw++, _m2); }
      if (lit && nh < 40) { _m2.makeTranslation(m.elements[12], 0.06, m.elements[14]).multiply(_m3.makeRotationY(yaw)); P.beam.setMatrixAt(nh++, _m2); }
    };
    const lamps = G.env.night > 0.4 ? 18 : 3;
    for (const b of P.bodies) {
      if (b.dead || !(b.kind === 'car' ? G.seen(b.pos, b.drv || b.pilot ? lamps : 3, 220) : G.seen(b.pos, b.kind === 'deb' ? b.half.length() : 1.6, 95))) continue;
      if (b.kind === 'deb') {
        if (nd >= P.cap) continue;
        _m.compose(b.pos, b.q, _s.copy(b.half).multiplyScalar(2));
        if (b.life < 2) _m.scale(_s.setScalar(Math.max(b.life / 2, 0.01)));
        P.debMesh.setMatrixAt(nd, _m); P.debMesh.setColorAt(nd, b.color); nd++;
      } else if (b.kind === 'car') {
        // springs: nose dips under braking, the body leans out of corners
        const T = b.tilt || (b.tilt = [0, 0, 0, 0]);
        if (b.sleep < 1) { const pv = b._pv || (b._pv = b.vel.clone()), dt = Math.max(0.004, G.rdt || 0.016), y = P.yawOf(b), s = Math.sin(y), c = Math.cos(y), ax = (b.vel.x - pv.x) / dt, az = (b.vel.z - pv.z) / dt; pv.copy(b.vel); const fa = G.clamp(ax * s + az * c, -30, 30), la = G.clamp(ax * c - az * s, -30, 30); T[2] += (-fa * 0.0022 - T[0]) * 90 * dt - T[2] * 8 * dt; T[3] += (la * 0.0035 - T[1]) * 90 * dt - T[3] * 8 * dt; T[0] = G.clamp(T[0] + T[2] * dt, -0.09, 0.09); T[1] = G.clamp(T[1] + T[3] * dt, -0.1, 0.1); }
        _m.compose(b.pos, b.q, _s.set(1, 1, 1));
        drawCar(b, _m, b.color, b.ty || 0, b.liv || 0, b.burnt ? 1 : G.clamp(1 - b.hp / 160, 0, 1), b.burnt, b.brake && (b.drv || b.pilot) ? 1 : 0, b.roll, b.steer, b.drv ? b.drv.yaw : b.pilot ? P.yawOf(b) : 0, G.env.night > 0.4 && !b.burnt && (b.drv || b.pilot), T);
      } else if (b.kind === 'prop') {
        const M = P.looks[b.look], n = np[b.look]; if (n >= 90) continue; np[b.look]++;
        _m.compose(b.pos, b.q, _s.set(1, 1, 1)); M.setMatrixAt(n, _m); M.setColorAt(n, b.hurtT > 0 ? _c.set(0xffffff) : _c.setRGB(1, 1, 1));
      } else if (b.kind === 'barrel') {
        if (nb >= 80) continue;
        _m.compose(b.pos, b.q, _s.set(1, 1, 1)); P.barrel.setMatrixAt(nb, _m); P.barrel.setColorAt(nb, b.hurtT > 0 ? _c.set(0xffffff) : b.color); nb++;
      }
    }
    // cars other players are driving
    for (const c of G.chars.list) if (c.carNet && !c.removed) { const n = c.carNet; _q.set(n.q[0], n.q[1], n.q[2], n.q[3]).normalize(); if (!c.carQ) c.carQ = _q.clone(); c.carQ.slerp(_q, 0.3); _m.compose(_p.set(c.pos.x, c.pos.y, c.pos.z), c.carQ, _s.set(1, 1, 1)); c.carRoll = (c.carRoll || 0) + n.vf * (G.rdt || 0.016) / 0.36; _w.set(0, 0, 1).applyQuaternion(c.carQ); drawCar(null, _m, _c2.set(n.c), n.ty ? 1 : 0, n.lv, G.clamp(n.d, 0, 1), false, n.b, c.carRoll, n.s, Math.atan2(_w.x, _w.z), G.env.night > 0.4, ZT); }
    for (const k in P.looks) { const M = P.looks[k]; M.count = np[k]; G.upload(M); }
    P.cars.forEach((M, i) => { M.count = nc[i]; G.upload(M, M.userData.aD); });
    P.debMesh.count = nd; P.wheel.count = nw; P.rim.count = nw; P.beam.count = nh; P.lights.count = nl; P.barrel.count = nb;
    for (const m of [P.debMesh, P.wheel, P.rim, P.lights, P.beam, P.barrel]) G.upload(m);
  };
})(window.G);
