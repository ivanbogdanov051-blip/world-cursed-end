'use strict';
// How items look: on the ground, in the hand and in flight. Everything is drawn with a few instanced meshes (one per
// basic shape), so many detailed items stay cheap. The parts of an item can move by themselves (MOVES), the surface of
// a part (wood, steel, leather, glass...) is worked out in the shader, and the glow takes the colour of the rarity.
(function (G) {
  const V = THREE.Vector3, M4 = THREE.Matrix4, Q = THREE.Quaternion, Col = THREE.Color, It = G.items, X = It.x, PI = Math.PI, TAU = PI * 2;
  const L = G.look = {}, TYPES = ['b', 'c', 't', 's', 'k', 'd', 'r', 'a', 'g', 'l', 'j', 'o'], CAP = { o: 500, b: 7000, c: 5000, t: 700, s: 4000, k: 900, d: 2200, r: 3000, a: 900, g: 1300, l: 600, j: 700 };
  const RC = It.RAR.map(r => new Col(r.c)), GLOW = [0.16, 0.34, 0.6, 0.85, 1.15, 1.45, 1.9]; // how strong each rarity shines
  const _m = new M4(), _m2 = new M4(), _m3 = new M4(), _a = new M4(), _p = new V(), _s = new V(), _v = new V(), _w = new V(), _q = new Q(), _q2 = new Q(), _e = new THREE.Euler(), _c = new Col(), RX = new M4().makeRotationX(-PI / 2), RIGHT = new V(1, 0, 0), FWD = new V(0, 0, 1), ZERO = new M4().makeScale(0, 0, 0);
  const rnd = a => (Math.random() - 0.5) * 2 * a;

  // ---------- basic shapes ----------
  // aB: which way a corner moves in to round the edges (xyz), and how to find those edges later (w: 0 box, 1 round, 2 none, 3 the ground sides of a blade)
  function geo(t) {
    const g = new THREE.BufferGeometry(), pos = [], nor = [], bev = [], idx = [];
    const put = (x, y, z, a, b, c, u, v, w, k) => { pos.push(x, y, z); nor.push(a, b, c); bev.push(u, v, w, k); return pos.length / 3 - 1; };
    if (t === 'b') { // rounded box: 24 corners, the edges between them share the normals of their sides
      const id = {}, sg = [-1, 1];
      for (let ax = 0; ax < 3; ax++) for (const x of sg) for (const y of sg) for (const z of sg) { const s = [x, y, z], n = [0, 0, 0], k = [x, y, z]; n[ax] = s[ax]; k[ax] = 0; id[ax + '' + s] = put(x / 2, y / 2, z / 2, ...n, ...k, 0); }
      const tri = (a, b, c) => { const P = i => [0, 1, 2].map(k => pos[i * 3 + k] - bev[i * 4 + k] * 0.1), A = P(a), B = P(b), C = P(c), u = B.map((q, i) => q - A[i]), v = C.map((q, i) => q - A[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; n[0] * (A[0] + B[0] + C[0]) + n[1] * (A[1] + B[1] + C[1]) + n[2] * (A[2] + B[2] + C[2]) > 0 ? idx.push(a, b, c) : idx.push(a, c, b); };
      const quad = (a, b, c, d) => { tri(a, b, c); tri(b, d, c); };
      for (let ax = 0; ax < 3; ax++) { const u = (ax + 1) % 3, v = (ax + 2) % 3, at = (f, i, j, k) => { const s = []; s[ax] = i; s[u] = j; s[v] = k; return id[f + '' + s]; };
        for (const i of sg) quad(at(ax, i, -1, -1), at(ax, i, 1, -1), at(ax, i, -1, 1), at(ax, i, 1, 1)); // the side
        for (const j of sg) for (const k of sg) quad(at(u, -1, j, k), at(u, 1, j, k), at(v, -1, j, k), at(v, 1, j, k)); } // edges along ax
      for (const x of sg) for (const y of sg) for (const z of sg) tri(id['0' + [x, y, z]], id['1' + [x, y, z]], id['2' + [x, y, z]]);
    } else if (t === 'c' || t === 't') {
      const N = G.quality > 0 ? 16 : 10, top = t === 't' ? 0.66 : 1, nz = t === 't' ? 0.3 : 0;
      for (let i = 0; i <= N; i++) { const a = i / N * TAU, x = Math.cos(a), y = Math.sin(a); put(x, y, -0.5, x, y, nz, 0, 0, -1, 1); put(x * top, y * top, 0.5, x, y, nz, 0, 0, 1, 1); put(x, y, -0.5, 0, 0, -1, x, y, 0, 1); put(x * top, y * top, 0.5, 0, 0, 1, x, y, 0, 1); }
      const p = put(0, 0, -0.5, 0, 0, -1, 0, 0, 0, 1), q = put(0, 0, 0.5, 0, 0, 1, 0, 0, 0, 1);
      for (let i = 0; i < N; i++) { const a = i * 4, b = a + 4; idx.push(a, b, a + 1, b, b + 1, a + 1, a + 2, b + 2, a, b + 2, b, a, a + 1, b + 1, a + 3, b + 1, b + 3, a + 3, p, b + 2, a + 2, q, a + 3, b + 3); }
    } else if (t === 'l' || t === 'j') { // blades: the sides are ground down to a sharp edge
      const P = t === 'l' ? [[0, 0.5], [-0.5, 0.2], [-0.5, -0.2], [0, -0.5], [0.5, -0.2], [0.5, 0.2]] : [[0.4, 0.5], [-0.4, 0.5], [-0.5, 0.1], [0, -0.5], [0.5, 0.1]], n = P.length;
      for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], l = Math.hypot(b[1] - a[1], b[0] - a[0]), nx = (b[1] - a[1]) / l, ny = (a[0] - b[0]) / l, k = put(a[0], a[1], -0.5, nx, ny, 0, 0, 0, 0, 3); put(b[0], b[1], -0.5, nx, ny, 0, 0, 0, 0, 3); put(a[0], a[1], 0.5, nx, ny, 0, 0, 0, 0, 3); put(b[0], b[1], 0.5, nx, ny, 0, 0, 0, 0, 3); idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      for (const z of [-0.5, 0.5]) { const k = pos.length / 3; for (const a of P) put(a[0], a[1], z, 0, 0, Math.sign(z), 0, 0, 0, 2); for (let i = 1; i < n - 1; i++) z > 0 ? idx.push(k, k + i, k + i + 1) : idx.push(k, k + i + 1, k + i); }
    } else {
      const hi = G.quality > 0; let q;
      if (t === 's') q = new THREE.SphereGeometry(1, hi ? 16 : 10, hi ? 12 : 8);
      if (t === 'k') q = new THREE.ConeGeometry(1, 1, hi ? 16 : 10).rotateX(PI / 2);
      if (t === 'd') q = new THREE.ConeGeometry(0.7071, 1, 4).rotateY(PI / 4).rotateX(PI / 2);
      if (t === 'r') q = new THREE.TorusGeometry(1, 0.14, hi ? 8 : 5, hi ? 22 : 14);
      if (t === 'a') q = new THREE.TorusGeometry(1, 0.14, hi ? 8 : 5, 12, PI);
      if (t === 'g') q = new THREE.OctahedronGeometry(1);
      if (t === 'o') q = new THREE.CylinderGeometry(1, 1, 1, 8).rotateX(PI / 2);
      if (t === 'd' || t === 'g' || t === 'o') { q = q.index ? q.toNonIndexed() : q; q.computeVertexNormals(); } // sharp edges
      q.deleteAttribute('uv'); const n = q.attributes.position.count, e = new Float32Array(n * 4); for (let i = 0; i < n; i++) e[i * 4 + 3] = 2; q.setAttribute('aB', new THREE.BufferAttribute(e, 4)); return q;
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(bev, 4)); g.setIndex(idx); return g;
  }
  const GEO = {}, gbox = t => { const g = GEO[t] || (GEO[t] = geo(t)); if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox; };

  // ---------- surfaces ----------
  // 0 paint, 1 polished steel, 2 dark steel, 3 wood, 4 rubber, 5 leather or cord, 6 gold, 7 glass or gem, 8 glowing, 9 cloth, paper or bone, 10 wet skin, 11 rust, 12 scales, 13 soft plastic
  const SURF = { k: 2, m: 1, w: 3, x: 4, st: 1, dk: 2, br: 6, cu: 6, le: 5, gl: 7, wl: 3, tn: 9, am: 7, f: 10, bt: 7, pu: 9, cb: 9, bw: 9, sk: 10, pi: 10, e: 8 };
  // what the three main colours of every theme in arsenal.js are made of
  const FIN = { Rusty: [11, 3, 11], Toy: [13, 13, 13], Pirate: [3, 2, 6], Jungle: [3, 3, 9], Bone: [9, 9, 5], Candy: [13, 13, 13], Frost: [7, 1, 7], Venom: [2, 4, 0], Samurai: [1, 5, 6], Cyber: [2, 4, 0], Crystal: [7, 2, 7], Storm: [2, 2, 6], Phantom: [1, 2, 1], Solar: [6, 2, 6], Lunar: [1, 2, 1], Royal: [6, 5, 6], Dragon: [12, 4, 6], Angel: [0, 6, 6], Demon: [12, 4, 0], Void: [2, 2, 1] };
  const uT = { value: 0 };
  function surfaces(mat) {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uT = uT;
      sh.vertexShader = `attribute vec4 aB; attribute vec2 aM; varying vec3 vO, vLN; varying vec3 vK;\n` + sh.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
        vec3 iS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        transformed -= aB.xyz * min(min(iS.x, min(iS.y, iS.z)) * 0.24, 0.009) / max(iS, vec3(1e-4));
        vO = position * iS; vLN = normal; vK = vec3(aM, aB.w);`);
      sh.fragmentShader = `uniform float uT; varying vec3 vO, vLN; varying vec3 vK;
        float h3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
        float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float sK, sE, sH, sR, sM, sP;\n` + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
        { sK = floor(vK.x+.5); sP = length(fwidth(vO)); sH = 0.; sR = .45; sM = .1; vec3 an = abs(normalize(vLN)), q = vO + vK.y*7.; 
          sE = vK.z > 1.5 ? 0. : smoothstep(.03, .25, 1. - (vK.z > .5 ? max(an.z, length(an.xy)) : max(an.x, max(an.y, an.z))));
          vec3 c = diffuseColor.rgb; float big = n3(q*38.), fine = 1.-smoothstep(.0012,.005,sP), mid = 1.-smoothstep(.004,.016,sP);
          if(sK == 1.){ float st = mix(.5, n3(vec3(q.xy*1100., q.z*26.)), fine); sM = .95; sR = .2+.2*st+.12*big; c = mix(c, vec3(.82,.84,.87), .3)*(.86+.2*st); c = mix(c, vec3(.95), sE*.5); }
          else if(sK == 2.){ float st = mix(.5, n3(q*700.), fine); sM = .6; sR = .36+.16*st; c *= .9+.3*big; c = mix(c, vec3(.56,.58,.62), sE*.6*smoothstep(.2,.6,big)); sR -= sE*.16; }
          else if(sK == 3.){ float gr = mix(.5, n3(vec3(q.xy*150., q.z*7.)+n3(q*22.)*1.6), mid), ln = mix(.5, n3(vec3(q.xy*520., q.z*16.)), fine); c *= .52+.62*gr+.2*ln; c = mix(c, c*1.5+.04, sE*.5); sR = .42+.22*ln; sM = 0.; sH = gr*.0004*mid; }
          else if(sK == 4.){ vec2 u = an.x > max(an.y,an.z) ? vO.yz : an.y > an.z ? vO.xz : vO.xy; u = vec2(u.x+u.y, u.x-u.y)*190.; float k = abs(sin(u.x)*sin(u.y)); float f = 1.-smoothstep(.002,.0065,sP); sH = k*.0011*f; c *= mix(.85, .62+.5*k, f); sR = .78; sM = 0.; c += sE*.05; }
          else if(sK == 5.){ float w = abs(sin(vO.z*210.+(vO.x+vO.y)*90.)), f = 1.-smoothstep(.003,.009,sP); sH = w*.0014*f; c *= mix(.8, .5+.6*w, f)*(.85+.3*big); sR = .62; sM = 0.; c = mix(c, c*1.6+.03, sE*.4); }
          else if(sK == 6.){ float st = mix(.5, n3(vec3(q.xy*900., q.z*40.)), fine); sM = 1.; sR = .16+.16*st+.14*big; c *= .9+.2*big; c = mix(c, min(c*1.5+.08, vec3(1.)), sE*.6); }
          else if(sK == 7.){ sR = .07; sM = .05; c *= .55+.25*big; }
          else if(sK == 8.){ sR = .5; sM = 0.; }
          else if(sK == 9.){ float w = mix(.5, n3(q*620.), fine); c *= .78+.2*w+.2*big; sR = .9; sM = 0.; sH = w*.0005*fine; }
          else if(sK == 10.){ float f = 1.-smoothstep(.003,.01,sP); vec2 u = vec2(vO.z*120., vO.y*120.); u.x += step(1., mod(u.y, 2.))*.5; float s = length(fract(u)-.5); sH = (1.-s)*.0007*f; c *= mix(1., .72+.5*(1.-s), f)*(.85+.3*big); sR = .2; sM = .12; }
          else if(sK == 11.){ float ru = smoothstep(.34,.62, n3(q*60.)*.65+n3(q*260.)*.35); c = mix(c*.9+.05, vec3(.36,.16,.07)*(.6+.8*n3(q*340.)), ru); sM = .7*(1.-ru); sR = .42+.48*ru; sH = ru*.0006*mid; }
          else if(sK == 12.){ float f = 1.-smoothstep(.004,.012,sP); vec2 u = an.x > an.y ? vO.zy : vO.zx; u *= vec2(70., 90.); u.y += mod(floor(u.x), 2.)*.5; vec2 w = fract(u)-vec2(.1,.5); float s = clamp(1.1-length(w*vec2(1.,1.5)),0.,1.); sH = s*.0024*f; c *= mix(.9, .4+.9*s, f); sR = .36; sM = .35; }
          else if(sK == 13.){ sR = .3; sM = 0.; c *= .94+.1*big; c = mix(c, c*1.3+.05, sE*.5); }
          else { float ch = sE*smoothstep(.45,.62,n3(q*170.)); sR = .33+.12*big; sM = .12; c *= .93+.12*big; c = mix(c, vec3(.5,.52,.55), ch*.8); sM = mix(sM, .9, ch); }
          if(vK.z > 2.5 && sK != 7. && sK != 8.){ float g = step(.06, 1.-max(an.x, an.y)); float st = mix(.5, n3(vec3(q.z*900., q.xy*40.)), fine); c = mix(c, mix(c, vec3(.7,.72,.76), .72)*(.85+.25*st), g); sM = mix(sM, .95, g); sR = mix(sR, .16+.16*st, g); }
          diffuseColor.rgb = c; }`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(sR, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sM;')
        .replace('#include <normal_fragment_maps>', G.quality > 0 ? `if(sH != 0.){ vec3 P = -vViewPosition, sx = dFdx(P), sy = dFdy(P), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1) * faceDirection; vec3 gr = sign(dt)*(dFdx(sH)*r1 + dFdy(sH)*r2); vec3 nn2 = abs(dt)*normal - gr; float nl = dot(nn2, nn2); if(nl > 1e-24 && nl < 1e24) normal = nn2/sqrt(nl); }` : '')
        .replace('#include <emissivemap_fragment>', `{ float fc = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
          if(sK == 8.){ float pu = .9+.14*sin(uT*3.1+vO.z*16.+vK.y*9.); totalEmissiveRadiance += mix(diffuseColor.rgb, vec3(1.), pow(fc, 3.)*.38)*1.3*pu; diffuseColor.rgb *= .08; }
          if(sM > .5){ // the open sky alone makes dull metal: add the darker street and a bright band to what it mirrors
            vec3 rf = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix); float up = rf.y, az = rf.x*.8+rf.z*.6;
            float b = .26 + .75*smoothstep(-.08,.1,up) - .45*smoothstep(.12,.3,up)*(1.-smoothstep(.42,.6,up)) + .55*smoothstep(.55,.8,up) + .35*smoothstep(.45,.6,az)*(1.-smoothstep(.7,.8,az));
            diffuseColor.rgb *= mix(vec3(1.), b*vec3(1.1,1.02,.9), sM); }
          if(sK == 7.) totalEmissiveRadiance += diffuseColor.rgb*(.12+.75*pow(1.-fc, 2.)); }`);
    };
    mat.customProgramCacheKey = () => 'item' + (G.quality > 0); return mat;
  }

  // turn one part into a matrix; grow makes it a little bigger on all sides, for the glow shell
  const FULL = { b: 1, d: 1, l: 1, j: 1 }, real = (c, e) => { c.r = Math.pow(c.r, e); c.g = Math.pow(c.g, e); c.b = Math.pow(c.b, e); const m = (c.r + c.g + c.b) / 3; c.r += (m - c.r) * 0.1; c.g += (m - c.g) * 0.1; c.b += (m - c.b) * 0.1; return c; };
  function place(p, grow, out) {
    const v = p[0] === 'v', t = p[0]; let sx = p[1], sy = v ? p[3] : p[2], sz = v ? p[2] : p[3];
    if (t === 'r' || t === 'a') sz = p[1] * p[3] / 0.28;
    const f = FULL[t]; sx += grow * (f ? 2 : 1); sy += grow * (f ? 2 : 1); sz += t === 's' || t === 'g' ? grow : t === 'r' || t === 'a' ? 0 : grow * 2;
    _q.setFromEuler(_e.set(p[8] || 0, p[9] || 0, p[10] || 0)); out.compose(_p.set(p[4], p[5], p[6]), _q, _s.set(1, 1, 1));
    if (v) out.multiply(RX); return out.scale(_s.set(sx, sy, sz));
  }
  // a list of parts ready to draw: centre, size and one matrix per part
  function compile(sh, it, thick) {
    const box = new THREE.Box3(), fin = it && it.pal && (FIN[it.m.n] || X.FIN2[it.m.n]), tint = it && it.m && it.m.k !== 'none' && !it.pal && it.col;
    const parts = sh.map((p, i) => {
      const t = p[0] === 'v' ? 'c' : p[0], m = place(p, 0, new M4()), bb = gbox(t).clone().applyMatrix4(m); if (!(p[11] && p[11][0] === 'saw')) box.union(bb);
      const [k, f] = String(p[7]).split(':'); let c, kind = f ? +f : null;
      if (k === 'a' || k === 'e') c = it.m && it.m.k === 'none' ? new Col(k === 'a' ? 0xb8341f : /Molotov|Flame|Jetpack|Rocket/.test(it.b.n) ? 0xff8a2a : 0x52d6ff) : it.col.clone(); else if (it && it.pal && it.pal[k] != null) c = real(new Col(it.pal[k]), 1.35); else { c = real(new Col(X.COL[k] == null ? 0x9aa0a8 : X.COL[k]), 1.6); if (tint && (SURF[k] === 1 || SURF[k] === 2)) c.lerp(tint, 0.16); }
      if (kind == null) kind = fin && 'ABC'.includes(k) ? fin['ABC'.indexOf(k)] : SURF[k] || 0;
      if (kind === 8 && k === 'e') { const hi = Math.max(c.r, c.g, c.b); if (hi < 0.55) c.multiplyScalar(0.55 / Math.max(0.05, hi)); }
      const z = bb.getSize(new V());
      return { t, m, o: null, p, c, k: kind, sd: (i * 0.618) % 1, mv: p[11] || null, x: p[4], y: p[5], z: p[6], q: Math.max(z.x, z.y, z.z) };
    });
    if (box.isEmpty()) box.set(new V(-0.1, -0.1, -0.1), new V(0.1, 0.1, 0.1));
    const ctr = box.getCenter(new V()), sz = box.getSize(new V()), big = Math.max(sz.x, sz.y, sz.z);
    for (const p of parts) if (p.q > big * 0.17 && p.t !== 'r' && p.t !== 'a') p.o = place(p.p, thick || 0.0001, new M4());
    return { parts, ctr, big, low: box.min.y - ctr.y, z0: box.min.z, z1: box.max.z };
  }
  L.make = (sh, it) => compile(sh, it, 0);
  const LOOKS = new Map(), SHOTS = new Map();
  const look = L.of = function (id) {
    let a = LOOKS.get(id); if (a) return a; const it = It.ITEMS[id], sh = it.sh || it.b.sh, q = compile(sh, it, 0);
    a = compile(sh, it, G.clamp(q.big * 0.016, 0.004, 0.014) * (1 + it.rar * 0.1)); a.s = G.clamp(0.95 / a.big, 0.72, 2.8); a.el = it.extra && it.extra[0] || it.trait || it.m.k;
    LOOKS.set(id, a); if (LOOKS.size > 500) LOOKS.delete(LOOKS.keys().next().value); return a;
  };

  // ---------- moving parts ----------
  // st: t time, k kick (1 right after a shot, then 0), dn seconds since the last shot, sp how far fast parts have turned,
  //     h how busy it is (0-1), n shots fired (smooth), rl reload (0-1, or -1), sx sz how liquids lean
  const sw = Math.sin, rotZ = (o, x, y, a) => { const c = Math.cos(a), s = Math.sin(a), e = o.identity().elements; e[0] = c; e[1] = s; e[4] = -s; e[5] = c; e[12] = x - c * x + s * y; e[13] = y - s * x - c * y; };
  const rotX = (o, y, z, a) => { const c = Math.cos(a), s = Math.sin(a), e = o.identity().elements; e[5] = c; e[6] = s; e[9] = -s; e[10] = c; e[13] = y - c * y + s * z; e[14] = z - s * y - c * z; };
  const rotY = (o, x, z, a) => { const c = Math.cos(a), s = Math.sin(a), e = o.identity().elements; e[0] = c; e[2] = -s; e[8] = s; e[10] = c; e[12] = x - c * x - s * z; e[14] = z + s * x - c * z; };
  const grow = (o, p, x, y, z) => { const e = o.identity().elements; e[0] = x; e[5] = y; e[10] = z; e[12] = p.x * (1 - x); e[13] = p.y * (1 - y); e[14] = p.z * (1 - z); };
  const step = (a, b, x) => { x = G.clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const MOVES = {
    spin: (o, m, st) => rotZ(o, m[1], m[2], st.t * m[3] + st.sp * m[4]), spinx: (o, m, st) => rotX(o, m[1], m[2], st.t * m[3] + st.sp * m[4]), spiny: (o, m, st) => rotY(o, m[1], m[2], st.t * m[3] + st.sp * m[4]),
    drum: (o, m, st) => rotZ(o, m[1], m[2], st.n * TAU / m[3] + (st.rl >= 0 ? step(0.5, 0.95, st.rl) * TAU : 0)), slide: (o, m, st) => o.makeTranslation(0, 0, -m[1] * Math.max(st.k, st.rl >= 0 ? step(0.78, 0.86, st.rl) * (1 - step(0.9, 0.96, st.rl)) : 0)),
    pump: (o, m, st) => o.makeTranslation(0, 0, -m[1] * (step(0.14, 0.26, st.dn) * (1 - step(0.32, 0.46, st.dn)) + (st.rl >= 0 ? step(0.8, 0.87, st.rl) * (1 - step(0.91, 0.98, st.rl)) : 0))),
    mag: (o, m, st) => { if (st.rl < 0) o.identity(); else if (st.rl > 0.24 && st.rl < 0.5) o.copy(ZERO); else o.makeTranslation(0, -m[1] * 1.5 * (st.rl < 0.3 ? step(0.06, 0.24, st.rl) : 1 - step(0.5, 0.74, st.rl)), 0); },
    trig: (o, m, st) => rotX(o, m[1], m[2], 0.5 * Math.min(1, st.k * 1.6)), ham: (o, m, st) => rotX(o, m[1], m[2], -0.75 * st.k), nod: (o, m, st) => rotX(o, m[1], m[2], m[3] * (0.4 + st.h) * sw(st.t * m[4])),
    flap: (o, m, st) => rotZ(o, m[1], m[2], m[3] * (1 + st.h) * sw(st.t * m[4]) + st.sx * 0.6), sweep: (o, m, st) => rotY(o, m[1], m[2], m[3] * sw(st.t * 1.3)), wag: (o, m, st) => rotY(o, 0, m[1], m[2] * (0.7 + st.h + st.k * 2) * sw(st.t * 7 - m[1] * 5)),
    pull: (o, m, st) => o.makeTranslation(0, 0, -m[1] * st.k), boing: (o, m, st) => o.makeTranslation(0, m[1] * (0.016 * sw(st.t * 5) + 0.05 * st.k), 0), wob: (o, m, st, p) => { rotX(o, p.y - 0.02, p.z, 0.3 * sw(st.t * 2.3 * m[1])); },
    rise: (o, m, st) => o.makeTranslation(0, m[2] * ((st.t * 0.35 + m[1]) % 1), 0), bounce: (o, m, st) => o.makeTranslation(0, m[1] * Math.abs(sw(st.t * 4)), 0), hover: (o, m, st) => o.makeTranslation(0, m[1] * sw(st.t * 2.2 + (m[2] || 0)), 0),
    slosh: (o, m, st, p) => { _q.setFromEuler(_e.set(st.sz + 0.05 * sw(st.t * 2.1), 0, st.sx + 0.06 * sw(st.t * 1.7))); o.makeRotationFromQuaternion(_q); const e = o.elements, x = p.x, y = p.y, z = p.z; e[12] = x - e[0] * x - e[4] * y - e[8] * z; e[13] = y - e[1] * x - e[5] * y - e[9] * z; e[14] = z - e[2] * x - e[6] * y - e[10] * z; },
    flick: (o, m, st, p) => { const f = 1 + 0.22 * sw(st.t * 23 + p.z * 40) + 0.16 * sw(st.t * 37) + st.h * 0.9; grow(o, p, 0.8 + 0.2 * f, f, f); }, throb: (o, m, st, p) => { const f = 1 + m[1] * sw(st.t * 4.2 + p.z * 9) + st.k * m[1] * 1.5; grow(o, p, f, f, f); },
    chase: (o, m, st, p) => { const f = 0.45 + 0.8 * Math.pow(0.5 + 0.5 * sw((st.t * 0.9 + st.sp * 2 - m[1]) * TAU), 3); grow(o, p, f, f, f); }, blink: (o, m, st) => (st.t * m[1]) % 1 < 0.5 || st.h > 0.6 ? o.identity() : o.copy(ZERO), buzz: (o, m, st) => o.makeTranslation(0, 0, st.h * 0.012 * sw(st.t * 90)),
    saw: (o, m, st) => { // along a straight, round the tip and back
      const l = m[1], R = m[2] / 2, per = 2 * l + TAU * R; let u = ((m[3] + st.t * 0.02 + st.sp * 2.6) % 1) * per, y, z, a;
      if (u < l) { y = R; z = u - l / 2; a = 0; } else if (u < l + PI * R) { a = (u - l) / R; y = R * Math.cos(a); z = l / 2 + R * Math.sin(a); } else if (u < 2 * l + PI * R) { a = PI; y = -R; z = l / 2 - (u - l - PI * R); } else { a = PI + (u - 2 * l - PI * R) / R; y = R * Math.cos(a); z = -l / 2 + R * Math.sin(a); }
      o.makeRotationX(a).setPosition(0, y + m[4], z + m[5]);
    }
  };

  // ---------- batches ----------
  const B = {}; let halo, pool, beam;
  function tex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return new THREE.CanvasTexture(c); }
  L.init = function () {
    if (halo) return;
    const lit = surfaces(new THREE.MeshStandardMaterial({ color: 0xffffff, envMapIntensity: 1.35 })), add = o => Object.assign(new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }), o);
    const shell = add({ side: THREE.BackSide }), put = (g, m, n, o, sh) => { const k = G.mkInst(g, m, n, sh); k.renderOrder = o || 0; G.scene.add(k); return k; };
    for (const t of TYPES) {
      gbox(t); const aM = new THREE.InstancedBufferAttribute(new Float32Array(CAP[t] * 2), 2); aM.setUsage(THREE.DynamicDrawUsage); GEO[t].setAttribute('aM', aM);
      B[t] = { lit: put(GEO[t], lit, CAP[t], 0, true), shell: put(GEO[t], shell, CAP[t] >> 2, 3), aM, n: [0, 0] };
    }
    const round = tex(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.42)'); g.addColorStop(0.7, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
    const ray = tex(32, 64, x => { for (let i = 0; i < 32; i++) { const a = Math.pow(1 - Math.abs(i - 15.5) / 16, 2.2), g = x.createLinearGradient(0, 0, 0, 64); for (const [s, k] of [[0, 0], [0.5, 0.3], [0.9, 1], [1, 0.5]]) { const v = Math.round(255 * a * k); g.addColorStop(s, `rgb(${v},${v},${v})`); } x.fillStyle = g; x.fillRect(i, 0, 1, 64); } });
    const plane = new THREE.PlaneGeometry(1, 1);
    halo = put(plane, add({ map: round }), 1600, 2); beam = put(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), add({ map: ray, side: THREE.DoubleSide }), 500, 2);
    pool = put(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), add({ map: round, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 500, 1);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', ribP = new THREE.BufferAttribute(new Float32Array(RN * RS * 6), 3)); rg.setAttribute('color', ribC = new THREE.BufferAttribute(new Float32Array(RN * RS * 6), 3)); ribP.setUsage(THREE.DynamicDrawUsage); ribC.setUsage(THREE.DynamicDrawUsage);
    const ix = []; for (let r = 0; r < RN; r++) for (let i = 0; i < RS - 1; i++) { const a = (r * RS + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    rg.setIndex(ix); ribM = new THREE.Mesh(rg, add({ vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true })); ribM.frustumCulled = false; ribM.renderOrder = 3; ribM.visible = false; G.scene.add(ribM);
  };
  function push(m, i, M, c) { if (i >= m.userData.cap) return false; M.toArray(m.instanceMatrix.array, i * 16); c.toArray(m.instanceColor.array, i * 3); return true; }
  function flush(m, n, aM) { m.count = n; m.visible = n > 0; if (!n) return; m.instanceMatrix.updateRange.count = n * 16; m.instanceMatrix.needsUpdate = true; m.instanceColor.updateRange.count = n * 3; m.instanceColor.needsUpdate = true; if (aM) { aM.updateRange.count = n * 2; aM.needsUpdate = true; } }
  const IDLE = { t: 0, k: 0, dn: 9, sp: 0, h: 0, n: 0, rl: -1, sx: 0, sz: 0 };
  // draws one item: M places it, st says what its parts are doing, min is the smallest part worth drawing
  function draw(a, M, shellCol, st, min) {
    for (const p of a.parts) {
      if (p.q < min) continue; let W = M;
      if (p.mv && MOVES[p.mv[0]]) { MOVES[p.mv[0]](_a, p.mv, st || IDLE, p); W = _m3.multiplyMatrices(M, _a); }
      const b = B[p.t], n = b.n; _m2.multiplyMatrices(W, p.m); if (push(b.lit, n[0], _m2, p.c)) { b.aM.array[n[0] * 2] = p.k; b.aM.array[n[0] * 2 + 1] = p.sd; n[0]++; }
      if (shellCol && p.o) { _m2.multiplyMatrices(W, p.o); if (push(b.shell, n[1], _m2, shellCol)) n[1]++; }
    }
  }
  const fr = new THREE.Frustum(), sp = new THREE.Sphere(), yq = new Q(), base = new M4(), sc = new Col(), hc = new Col();
  const reach = () => G.quality > 0 ? 55 : 34, detail = () => G.quality > 0 ? 0.0045 : 0.009;
  L.shows = pj => !!(X.PDEF[pj.type].look && halo && pj.p.distanceToSquared(G.camera.position) < 4900);

  // ---------- the element an item is made of leaks out of it ----------
  const EC = { fire: new Col(0xff7a1e), fire2: new Col(0xffc84a), ice: new Col(0xcdf2ff), shock: new Col(0xa98cff), toxic: new Col(0x9cf03a), boom: new Col(0xff5a2a), grav: new Col(0xa060ff), vamp: new Col(0xe0203a), spook: new Col(0xc8d8ff), thunder: new Col(0xfff0a0), gold: new Col(0xffd24a), other: new Col(0xffffff) };
  function aura(el, p, col) { // one particle near p
    const A = G.fx.A, x = p.x + rnd(0.05), y = p.y + rnd(0.05), z = p.z + rnd(0.05);
    switch (el) {
      case 'fire': A.spawn(x, y, z, rnd(0.15), 0.5 + Math.random() * 0.7, rnd(0.15), Math.random() < 0.5 ? EC.fire : EC.fire2, 0.06 + Math.random() * 0.06, 0.35 + Math.random() * 0.25, -0.6, 1, -0.12, 0.8); break;
      case 'ice': G.fx.N.spawn(x, y, z, rnd(0.12), -0.18, rnd(0.12), EC.ice, 0.07, 0.9, 0, 1, 0.12, 0.22, 1); break;
      case 'shock': case 'thunder': A.spawn(x, y, z, rnd(1.6), rnd(1.6), rnd(1.6), EC[el], 0.045, 0.1 + Math.random() * 0.08, 0, 3, 0, 1); break;
      case 'toxic': case 'glue': G.fx.N.spawn(x, y, z, rnd(0.05), -0.1, rnd(0.05), el === 'glue' ? col : EC.toxic, 0.04, 0.7, 5, 0, 0, 0.9); break;
      case 'boom': A.spawn(x, y, z, rnd(0.4), 0.3 + Math.random() * 0.8, rnd(0.4), EC.boom, 0.035, 0.6, 0.4, 0.5, 0, 1); break;
      case 'grav': case 'chaos': case 'swap': { const a = Math.random() * TAU, r = 0.3; A.spawn(x + Math.cos(a) * r, y + rnd(0.2), z + Math.sin(a) * r, -Math.cos(a) * 0.8 - Math.sin(a) * 0.7, 0, -Math.sin(a) * 0.8 + Math.cos(a) * 0.7, el === 'grav' ? EC.grav : col, 0.05, 0.4, 0, 0, -0.06, 0.9); break; }
      case 'vamp': A.spawn(x, y, z, rnd(0.1), 0.35, rnd(0.1), EC.vamp, 0.06, 0.6, 0, 1, -0.06, 0.7); break;
      case 'spook': G.fx.N.spawn(x, y, z, rnd(0.15), 0.35, rnd(0.15), EC.spook, 0.08, 0.9, 0, 1, 0.14, 0.16, 1); break;
      case 'party': _c.setHSL(Math.random(), 0.9, 0.6); G.fx.N.spawn(x, y, z, rnd(0.5), 0.8, rnd(0.5), _c, 0.04, 0.8, 2.5, 1, 0, 1); break;
      case 'gold': A.spawn(x, y, z, 0, 0.1, 0, EC.gold, 0.1, 0.3, 0, 0, -0.2, 1); break;
      default: A.spawn(x, y, z, rnd(0.2), rnd(0.2) + 0.15, rnd(0.2), col, 0.045, 0.45, 0, 1, -0.05, 0.8);
    }
  }
  const alive = (it, a) => a.el && a.el !== 'none' && it.m.k !== 'none' && it.rar > 0; // does something come out of it at all

  // ---------- in the hand ----------
  // chars.js only moves an empty point around; the item is drawn there. hold() adds the weight of the item.
  It.model = () => new THREE.Object3D();
  const held = [], drops = [], grabs = [], KICK = { m: 0, x: 0.35, t: 0.2 }, after = (t, fn) => It.timers.push({ t, fn });
  const state = c => c.wa || (c.wa = { t: Math.random() * 9, k: 0, dn: 9, sp: 0, h: 0, n: 0, nt: 0, rl: -1, sx: 0, sz: 0, id: null, eq: -9, yaw: 0, pit: 0, ly: 0, lp: 0, rt: -9, left: 0, hot: 0, last: null });
  // an item was used: guns kick, throw out a case, get hot
  L.used = function (c, id) {
    const w = state(c), it = It.ITEMS[id], b = it.b, now = G.time; if (w.last != null && now - w.last < 0.03) return;
    if (w.id !== id) { w.left = it.ammo; w.n = w.nt = 0; w.id = id; w.eq = now; }
    w.last = now; w.dn = 0; w.nt++; w.k = b.c === 'g' ? 1 : KICK[b.c]; if (b.c !== 'g') return; w.hot = Math.min(1, w.hot + 0.5 / Math.max(1.5, it.rate) + 0.05);
    if (c.kind === 'remote' && it.ammo && --w.left <= 0) { w.left = it.ammo; w.rt = now; }
    if (!b.proj && !b.beam && !b.gf && !b.chain && !b.cone && c.model && b.n !== 'Revolver') after(b.pel > 2 && b.rate < 3 ? 0.2 : 0.02, () => drop(c, 'case', b.pel > 2));
  };
  const CASE = [], MAGS = new Map();
  function drop(c, kind, big) {
    if (!c.model || c.held == null || c.removed || c.pts[6].distanceToSquared(G.camera.position) > 500) return; const a = look(c.held); let d;
    if (kind === 'case') {
      const i = big ? 1 : 0, A = CASE[i] || (CASE[i] = compile(i ? [['c', 0.011, 0.011, 0.05, 0, 0, 0.01, 'r:13'], ['c', 0.0115, 0.0115, 0.016, 0, 0, -0.02, 'br']] : [['c', 0.0065, 0.0065, 0.028, 0, 0, 0, 'br'], ['c', 0.0072, 0.0072, 0.003, 0, 0, -0.015, 'br']], null, 0));
      d = { a: A, p: new V(-0.04, 0.08, 0.12).multiplyScalar(c.scale).applyQuaternion(c.model.quaternion).add(c.model.position), v: new V(-1, 0, 0).applyQuaternion(c.model.quaternion).multiplyScalar(1.6 + Math.random()).add(_w.set(rnd(0.3), 1.8 + Math.random(), rnd(0.3))), s: c.scale * 1.15 };
    } else {
      let A = MAGS.get(c.held); if (!A) { const ps = a.parts.filter(p => p.mv && p.mv[0] === 'mag'); if (!ps.length) return; A = { parts: ps.map(p => Object.assign({}, p, { mv: null, o: null })), ctr: new V(ps[0].x, ps[0].y - 0.05, ps[0].z), mag: 1 }; MAGS.set(c.held, A); if (MAGS.size > 80) MAGS.delete(MAGS.keys().next().value); }
      d = { a: A, p: A.ctr.clone().multiplyScalar(c.scale).applyQuaternion(c.model.quaternion).add(c.model.position), v: new V(rnd(0.4), -0.6, rnd(0.4)), s: c.scale };
    }
    d.v.x += c.vel.x * 0.7; d.v.z += c.vel.z * 0.7; d.q = c.model.quaternion.clone(); d.w = new V(rnd(14), rnd(14), rnd(14)); d.t = 0; d.f = c.pos.y; d.n = 0; drops.push(d); if (drops.length > 70) drops.shift();
  }
  const qh = new Q(), off = new V(), pf = new V();
  const TRAIL = { swing: 1, swing2: 1, stab: 1, whirl: 1, smash: 1 }, RN = 10, RS = 14, ribs = []; let ribP, ribC, ribM;
  L.hold = function (c, fpv) {
    const w = state(c), m = c.model, it = It.ITEMS[c.held], b = it.b, dt = Math.min(0.05, G.rdt || 0.016), now = G.time, s = c.scale, gun = b.c === 'g';
    if (w.id !== c.held) { w.id = c.held; w.eq = now; w.n = w.nt = 0; w.left = it.ammo; w.last = null; w.rt = -9; w.hot = 0; }
    w.t += dt; w.dn = w.last == null ? 9 : now - w.last; w.k = Math.max(0, w.k - dt * (gun ? Math.max(6, Math.min(16, it.rate * 1.6)) : 5));
    const busy = w.last != null && w.dn < Math.max(0.12, 1.25 / it.rate) && (b.auto || w.k > 0.2); w.h = G.damp(w.h, busy ? 1 : 0, busy ? 9 : 2.2, dt); w.sp += w.h * dt; w.hot = Math.max(0, w.hot - dt * 0.22); w.n = G.damp(w.n, w.nt, 18, dt);
    const slot = c.inv && c.inv[c.sel] && c.inv[c.sel].id === c.held ? c.inv[c.sel] : null, was = w.rl; w.rl = slot && slot.rl > 0 ? 1 - slot.rl / 1.3 : now - w.rt < 1.3 ? (now - w.rt) / 1.3 : -1;
    if (w.rl > 0.24 && was >= 0 && was <= 0.24) drop(c, 'mag');
    // the item lags behind when its owner turns, and liquids lean with it
    const yaw = fpv ? G.game.camYaw : c.yaw, pit = fpv ? G.game.camPitch : c.pitch || 0; let dy = yaw - w.ly; dy -= Math.round(dy / TAU) * TAU; const dp = pit - w.lp; w.ly = yaw; w.lp = pit;
    w.yaw = G.damp(G.clamp(w.yaw - dy * (fpv ? 0.55 : 0.4), -0.28, 0.28), 0, 9, dt); w.pit = G.damp(G.clamp(w.pit + dp * 0.5, -0.2, 0.2), 0, 9, dt);
    w.sx = G.damp(w.sx, G.clamp(w.yaw * 2.2, -0.5, 0.5), 5, dt); w.sz = G.damp(w.sz, G.clamp(-w.pit * 2 - w.k * 0.3, -0.5, 0.5), 5, dt);
    const e = Math.pow(1 - G.clamp((now - w.eq) / 0.34, 0, 1), 2), rl = w.rl >= 0 ? sw(PI * G.clamp(w.rl, 0, 1)) : 0, r2 = w.rl >= 0 ? step(0.5, 0.74, w.rl) * (1 - step(0.74, 0.82, w.rl)) : 0, shake = b.auto && (b.saw || b.cone || it.rate > 13) ? w.h * 0.004 : 0, calm = c.act ? 0 : 1;
    const br = calm * (1 - (fpv ? (c._ads || 0) * 0.8 : 0));
    if (gun || b.c === 'x') {
      _e.set(-w.k * (gun ? Math.min(0.24, 0.05 + (it.kb || 2) * 0.012) : 0.12) + e * 0.95 + rl * 0.2 + w.pit + sw(w.t * 1.7) * 0.007 * br, w.yaw + sw(w.t * 1.1) * 0.006 * br + rl * 0.18, rl * (fpv ? 0.6 : 0.45) + w.yaw * 0.7 + sw(w.t * 0.9) * 0.008 * br);
      off.set(rnd(shake), -e * 0.2 - rl * 0.03 + r2 * 0.02 + rnd(shake) + sw(w.t * 1.7) * 0.0022 * br, -w.k * (gun ? Math.min(0.07, 0.016 + (it.kb || 2) * 0.004) : 0.02) - e * 0.06);
    } else { _e.set(e * 0.9 + sw(w.t * 1.5) * 0.025 * br + w.pit, w.yaw + sw(w.t * 1.05) * 0.02 * br, e * 0.5); off.set(rnd(shake), rnd(shake), 0); }
    m.position.addScaledVector(off.applyQuaternion(m.quaternion), s); m.quaternion.multiply(qh.setFromEuler(_e)); m.updateMatrix(); m.matrixWorld.copy(m.matrix);
    if (!m.visible) return; held.push(c);
    const a = look(c.held), dc = m.position.distanceToSquared(G.camera.position);
    if (dc < 400 && calm) { // what comes out of it: its element, smoke from a hot barrel
      if (alive(it, a) && Math.random() < dt * (G.quality > 0 ? 9 + it.rar * 3 : 5)) aura(a.el, pf.set(0, a.ctr.y * 0.6 + 0.03, G.lerp(a.z0, a.z1, 0.25 + Math.random() * 0.75)).applyMatrix4(m.matrix), it.col);
      if (gun && w.hot > 0.4 && Math.random() < dt * 22 * w.hot) { pf.set(0, 0.07, a.z1).applyMatrix4(m.matrix); G.fx.N.spawn(pf.x, pf.y, pf.z, rnd(0.1), 0.45, rnd(0.1), _c.set(0x8c8c8c), 0.05, 0.8, -0.1, 1, 0.22, 0.16 * w.hot, 1); }
    }
    if (c.act && TRAIL[c.act.k] && b.c === 'm' && dc < 900) { // a swing leaves a streak in the air
      const tp = new V(0, a.ctr.y, a.z1).applyMatrix4(m.matrix), bs = new V(0, a.ctr.y * 0.5, G.lerp(a.z0, a.z1, 0.5)).applyMatrix4(m.matrix); let r = c.rib;
      if (!r || now - r.t > 0.12) { r = c.rib = { p: [], t: now, c: it.rar ? it.col : EC.other, g: it.rar ? 0.5 + it.rar * 0.12 : 0.28 }; ribs.push(r); if (ribs.length > RN) ribs.shift(); }
      r.t = now; r.p.unshift({ a: tp, b: bs, t: now }); if (r.p.length > RS) r.p.pop();
    }
  };
  L.dip = c => { const w = c.wa; return w && w.rl >= 0 && c.held === w.id ? sw(PI * G.clamp(w.rl, 0, 1)) : 0; }; // first person: the hands come down a little to reload
  function drawRibs() {
    for (let i = ribs.length - 1; i >= 0; i--) if (G.time - ribs[i].t > 0.2) ribs.splice(i, 1);
    ribM.visible = ribs.length > 0; if (!ribs.length) return; const P = ribP.array, C = ribC.array; C.fill(0);
    ribs.forEach((r, ri) => { for (let i = 0; i < RS; i++) { const q = r.p[Math.min(i, r.p.length - 1)], o = (ri * RS + i) * 6; if (!q) continue; q.a.toArray(P, o); q.b.toArray(P, o + 3); const k = i < r.p.length ? Math.max(0, 1 - (G.time - q.t) / 0.2) * r.g * Math.min(1, i * 0.5 + 0.4) : 0; C[o] = r.c.r * k; C[o + 1] = r.c.g * k; C[o + 2] = r.c.b * k; } });
    ribP.needsUpdate = ribC.needsUpdate = true;
  }
  // somebody picked it up: it flies into the hand
  L.grab = (pk, c) => { if (halo && pk.p.distanceToSquared(G.camera.position) < 1600) grabs.push({ id: pk.item, p: pk.p.clone(), c, t: 0, a: pk.t * 0.8 }); };
  for (const k of ['fire', 'gadget']) { const f = It[k]; It[k] = function (c, s) { if (c && c.pts) L.used(c, k === 'fire' ? s : s.id); return f.apply(It, arguments); }; }
  { const f = It.npcShoot; It.npcShoot = function (c) { if (c.held != null) L.used(c, c.held); return f.apply(It, arguments); }; }

  // something worn (gear.js), drawn once this frame
  const worn = []; let nWorn = 0;
  L.wear = (id, m) => { const q = worn[nWorn] || (worn[nWorn] = { m: new M4() }); nWorn++; q.id = id; q.m.copy(m); };

  // ---------- every frame ----------
  L.render = function () {
    L.init(); const cam = G.camera, cp = cam.position, t = G.time, dt = Math.min(0.05, G.rdt || 0.016), det = detail(); uT.value = t; cam.updateMatrixWorld(); fr.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const k of TYPES) B[k].n[0] = B[k].n[1] = 0; RC[6].setHSL((t * 0.16) % 1, 1, 0.6); // Ultra shimmers through every colour
    let nh = 0, np = 0, nb = 0; const far = reach(), far2 = far * far, hf2 = far2 * 3.2, near = G.game && G.game.nearPk;
    // in the hand first, so that these are never left out
    for (const c of held) {
      const m = c.model; if (!m || !m.visible || c.held == null) continue; const d2 = m.position.distanceToSquared(cp); if (d2 > 10000) continue; sp.center.copy(m.position); sp.radius = 2 * c.scale; if (!fr.intersectsSphere(sp)) continue;
      const it = It.ITEMS[c.held], a = look(c.held), rar = it.rar; draw(a, m.matrix, d2 < 900 ? sc.copy(RC[rar]).multiplyScalar(GLOW[rar] * 0.36 * (rar > 2 ? 1 + 0.3 * sw(t * 3.2) : 1)) : null, c.wa, Math.sqrt(d2) * det / c.scale);
    }
    held.length = 0;
    for (let i = 0; i < nWorn; i++) { const q = worn[i]; _p.setFromMatrixPosition(q.m); sp.center.copy(_p); sp.radius = 3; if (!fr.intersectsSphere(sp)) continue; IDLE.t = t; IDLE.h = IDLE.sp = IDLE.sx = IDLE.sz = 0; draw(typeof q.id === 'number' ? look(q.id) : q.id, q.m, null, IDLE, _p.distanceTo(cp) * det); } nWorn = 0;
    // things on the ground
    for (const pk of G.world.pickups) {
      if (!pk.act) continue; const d2 = pk.p.distanceToSquared(cp); if (d2 > hf2) continue;
      sp.center.copy(pk.p); sp.radius = 2; if (!fr.intersectsSphere(sp)) continue;
      pk.fo = G.damp(pk.fo || 0, pk === near ? 1 : 0, 9, dt);
      const it = It.ITEMS[pk.item], rar = it.rar, dist = Math.sqrt(d2), ht = pk.t, air = !!pk.vy, pulse = rar > 2 ? 1 + 0.22 * sw(ht * 3.4) : 1, y = pk.p.y + (air ? 0 : sw(ht * 1.9) * 0.06 + pk.fo * 0.16), born = Math.min(1, pk.age / 0.38), pop = born < 1 ? Math.max(0.02, born * (1 + 1.8 * (1 - born) * born)) : 1;
      hc.copy(RC[rar]).multiplyScalar(GLOW[rar] * pulse * 0.42 * (1 + pk.fo * 0.5) * G.clamp((Math.sqrt(hf2) - dist) / 18, 0, 1));
      if (pk.shop) hc.multiplyScalar(0.3); // on the counter: do not outshine the seller
      const hs = (0.95 + rar * 0.17) * (dist > far ? 0.75 : 1) * pop;
      if (push(halo, nh, _m.compose(_p.set(pk.p.x, y, pk.p.z), cam.quaternion, _s.set(hs, hs, hs)), hc)) nh++;
      if (d2 > far2) continue;
      if (d2 < far2 * 0.5 && !air && !pk.shop) { hc.copy(RC[rar]).multiplyScalar(GLOW[rar] * pulse * 0.55); const w = (1.1 + rar * 0.22) * pop; if (push(pool, np, _m.compose(_p.set(pk.p.x, pk.p.y - 0.54, pk.p.z), _q.identity(), _s.set(w, 1, w)), hc)) np++; }
      if (rar > 1 && !pk.shop) { hc.copy(RC[rar]).multiplyScalar(0.16 + 0.11 * (rar - 1) * pulse); const w = 0.28 + rar * 0.07, h = (1.2 + rar * 0.28) * pop; if (push(beam, nb, _m.compose(_p.set(pk.p.x, pk.p.y - 0.5, pk.p.z), _q.setFromAxisAngle(G.UP, Math.atan2(cp.x - pk.p.x, cp.z - pk.p.z)), _s.set(w, h, 1)), hc)) nb++; }
      const a = look(pk.item), cls = it.b.c; let yaw = ht * 0.8;
      if (pk.fo > 0.01) { let d = Math.atan2(cp.x - pk.p.x, cp.z - pk.p.z) + PI / 2 - yaw; d -= Math.round(d / TAU) * TAU; yaw += d * pk.fo * pk.fo; } // the one you can take shows its side
      yq.setFromAxisAngle(G.UP, yaw); _q2.setFromAxisAngle(RIGHT, air && pk.tum ? pk.age * pk.tum : (cls === 'm' ? -0.75 : cls === 'g' ? -0.16 : 0) + sw(ht * 1.3) * 0.05); yq.multiply(_q2);
      const s = a.s * pop * (1 + pk.fo * 0.14) * (pk.shop ? 0.75 : 1); base.compose(_p.set(pk.p.x, y, pk.p.z), yq, _s.setScalar(s)); base.multiply(_m.makeTranslation(-a.ctr.x, -a.ctr.y, -a.ctr.z));
      IDLE.t = ht; IDLE.sp = ht * 0.02; IDLE.h = pk.fo * 0.35; IDLE.sx = sw(ht * 1.3) * 0.12; IDLE.sz = sw(ht) * 0.1;
      draw(a, base, dist < far * 0.55 ? sc.copy(RC[rar]).multiplyScalar(GLOW[rar] * pulse * (0.5 + pk.fo * 0.35)) : null, IDLE, dist * det / s);
      if (d2 < 260 && alive(it, a) && Math.random() < dt * (G.quality > 0 ? 7 : 3)) aura(a.el, pf.set(a.ctr.x, a.ctr.y, G.lerp(a.z0, a.z1, Math.random())).applyMatrix4(base), it.col);
    }
    // on the way into a hand
    for (let i = grabs.length - 1; i >= 0; i--) {
      const g = grabs[i]; g.t += dt / 0.2; if (g.t >= 1 || g.c.removed) { grabs.splice(i, 1); continue; } const a = look(g.id), k = g.t * g.t * (3 - 2 * g.t), s = G.lerp(a.s, 0.9 * g.c.scale, k);
      _p.copy(g.p).lerp(g.c.pts[6], k); _p.y += sw(k * PI) * 0.25; base.compose(_p, yq.setFromAxisAngle(G.UP, g.a + k * 5), _s.setScalar(s)); base.multiply(_m.makeTranslation(-a.ctr.x, -a.ctr.y, -a.ctr.z)); draw(a, base, sc.copy(RC[It.ITEMS[g.id].rar]).multiplyScalar(0.6), null, 0);
    }
    // empty cases and magazines
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]; d.t += dt; if (d.t > 3.2) { drops.splice(i, 1); continue; }
      if (d.n < 4) {
        d.v.y -= 15 * dt; d.p.addScaledVector(d.v, dt); const l = d.w.length(); if (l > 0.1) d.q.premultiply(_q.setFromAxisAngle(_v.copy(d.w).divideScalar(l), l * dt));
        if (d.p.y < d.f + 0.02 && d.v.y < 0) { d.p.y = d.f + 0.02; d.v.y *= -0.38; d.v.x *= 0.6; d.v.z *= 0.6; d.w.multiplyScalar(0.5); d.n++; }
      }
      base.compose(d.p, d.q, _s.setScalar(d.s * Math.min(1, (3.2 - d.t) * 3))); if (d.a.mag) base.multiply(_m.makeTranslation(-d.a.ctr.x, -d.a.ctr.y, -d.a.ctr.z)); draw(d.a, base, null, null, 0);
    }
    // things in the air
    for (const pj of It.projs) {
      const D = X.PDEF[pj.type]; if (!D.look || !L.shows(pj)) continue; const it = pj.it && pj.it.id != null ? pj.it : null; let a;
      if (D.look === 'item') { if (!it) continue; a = look(it.id); }
      else { const key = pj.type + (it ? it.id : ''); a = SHOTS.get(key); if (!a) { a = compile(D.look, it || { col: pj.col }, 0.008); SHOTS.set(key, a); if (SHOTS.size > 400) SHOTS.delete(SHOTS.keys().next().value); } }
      const q = pj.q || (pj.q = new Q());
      if (!pj.stuck) { const l = pj.v.length(); if (D.spin === 1) q.setFromAxisAngle(G.UP, pj.age * 22); else if (D.spin === 2) q.setFromEuler(_e.set(pj.age * 7, pj.age * 4, 0)); else if (l > 0.1) { q.setFromUnitVectors(FWD, _p.copy(pj.v).divideScalar(l)); if (D.spin === 3) q.multiply(_q.setFromAxisAngle(RIGHT, pj.age * 16)); } }
      IDLE.t = pj.age; IDLE.h = 1; IDLE.sp = pj.age; IDLE.sx = IDLE.sz = 0;
      base.compose(pj.p, q, _s.setScalar((pj.opt.big || 1) * (D.look === 'item' ? 1.15 : 1))); base.multiply(_m.makeTranslation(-a.ctr.x, -a.ctr.y, -a.ctr.z)); draw(a, base, it && it.rar > 0 ? sc.copy(RC[it.rar]).multiplyScalar(GLOW[it.rar] * 0.6) : null, IDLE, pj.p.distanceTo(cp) * det);
    }
    for (const k of TYPES) { const b = B[k]; flush(b.lit, b.n[0], b.aM); flush(b.shell, b.n[1]); }
    flush(halo, nh); flush(pool, np); flush(beam, nb); drawRibs();
  };
  L.stats = () => TYPES.map(k => k + ' ' + B[k].n).join(', ') + ', drops ' + drops.length;
})(window.G);
