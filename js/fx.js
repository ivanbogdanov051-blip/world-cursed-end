'use strict';
(function (G) {
  const V = THREE.Vector3, C3 = THREE.Color;
  const F = G.fx = { trauma: 0, zones: [], flashA: 0 };
  const _c = new C3(), _c2 = new C3(), _v = new V(), _v2 = new V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V();

  const VS = `attribute float size; attribute float alpha; attribute vec3 col; varying vec3 vC; varying float vA; uniform float uScale;
    #include <fog_pars_vertex>
    void main(){ vC=col; vec4 mvPosition=modelViewMatrix*vec4(position,1.0);
      vA=alpha*(size>0.8?smoothstep(0.4,2.2,-mvPosition.z):1.0); // a big cloud right in front of the eyes fades out, it would fill the whole screen
      gl_PointSize = vA<=0.002 ? 0.0 : size*uScale/max(-mvPosition.z,0.25);
      gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`;
  const FSN = `varying vec3 vC; varying float vA;
    #include <fog_pars_fragment>
    void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p); if(d>0.5) discard; float a=vA*smoothstep(0.5,0.08,d);
      gl_FragColor=vec4(vC,a);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
      #include <fog_fragment>
    }`;
  const FSA = `uniform float uGain; varying vec3 vC; varying float vA;
    void main(){ vec2 p=gl_PointCoord-0.5; float d=length(p); if(d>0.5) discard; float a=vA*pow(smoothstep(0.5,0.0,d),1.6);
      gl_FragColor=vec4(vC*a*uGain,a);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }`;
  function PSys(cap, additive) {
    this.cap = cap; this.next = 0; this.hi = 0;
    this.pos = new Float32Array(cap * 3); this.col = new Float32Array(cap * 3); this.size = new Float32Array(cap); this.alpha = new Float32Array(cap);
    this.vel = new Float32Array(cap * 3); this.life = new Float32Array(cap); this.max = new Float32Array(cap); this.grav = new Float32Array(cap); this.drag = new Float32Array(cap); this.grow = new Float32Array(cap); this.a0 = new Float32Array(cap); this.fade = new Uint8Array(cap);
    const geo = new THREE.BufferGeometry();
    const mk = (a, n) => { const b = new THREE.BufferAttribute(a, n); b.setUsage(THREE.DynamicDrawUsage); return b; };
    geo.setAttribute('position', this.aPos = mk(this.pos, 3)); geo.setAttribute('col', this.aCol = mk(this.col, 3));
    geo.setAttribute('size', this.aSize = mk(this.size, 1)); geo.setAttribute('alpha', this.aAlpha = mk(this.alpha, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uScale: { value: 500 }, uGain: { value: G.post && G.post.on ? 2.2 : 1 } }]),
      vertexShader: VS, fragmentShader: additive ? FSA : FSN, transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: !additive
    });
    this.pts = new THREE.Points(geo, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = additive ? 3 : 2;
    this.colDirty = false;
  }
  PSys.prototype.spawn = function (x, y, z, vx, vy, vz, c, size, life, grav, drag, grow, alpha, fade) {
    const i = this.hi < this.cap ? this.hi++ : this.next++ % this.cap; // full: the oldest one makes room
    const i3 = i * 3;
    this.pos[i3] = x; this.pos[i3 + 1] = y; this.pos[i3 + 2] = z;
    this.vel[i3] = vx; this.vel[i3 + 1] = vy; this.vel[i3 + 2] = vz;
    this.col[i3] = c.r; this.col[i3 + 1] = c.g; this.col[i3 + 2] = c.b;
    this.size[i] = size; this.life[i] = life; this.max[i] = life; this.grav[i] = grav || 0; this.drag[i] = drag || 0; this.grow[i] = grow || 0; this.a0[i] = alpha == null ? 1 : alpha; this.fade[i] = fade || 0;
    this.alpha[i] = fade ? 0 : this.a0[i];
    this.colDirty = true;
  };
  // Living particles are kept packed at the front, in order, so the cost follows what is in the air right now and not what has ever been.
  PSys.prototype.update = function (dt, wind) {
    const P = this.pos, Vv = this.vel, L = this.life, C = this.col, all = [this.size, this.alpha, L, this.max, this.grav, this.drag, this.grow, this.a0, this.fade];
    const wx = wind.x * dt * 0.6, wz = wind.z * dt * 0.6, n = this.hi; let w = 0;
    for (let i = 0; i < n; i++) {
      L[i] -= dt; if (L[i] <= 0) continue;
      const i3 = w * 3;
      if (w !== i) { const j = i * 3; for (let k = 0; k < 3; k++) { P[i3 + k] = P[j + k]; Vv[i3 + k] = Vv[j + k]; C[i3 + k] = C[j + k]; } for (let k = 0; k < 9; k++) all[k][w] = all[k][i]; this.colDirty = true; }
      const dk = Math.max(0, 1 - this.drag[w] * dt);
      Vv[i3] = Vv[i3] * dk + wx; Vv[i3 + 1] = Vv[i3 + 1] * dk - this.grav[w] * dt; Vv[i3 + 2] = Vv[i3 + 2] * dk + wz;
      P[i3] += Vv[i3] * dt; P[i3 + 1] += Vv[i3 + 1] * dt; P[i3 + 2] += Vv[i3 + 2] * dt;
      if (P[i3 + 1] < 0.02 && this.grav[w] > 0) { P[i3 + 1] = 0.02; Vv[i3 + 1] *= -0.3; Vv[i3] *= 0.6; Vv[i3 + 2] *= 0.6; }
      this.size[w] = Math.max(0.01, this.size[w] + this.grow[w] * dt);
      const k = L[w] / this.max[w];
      this.alpha[w] = this.fade[w] ? this.a0[w] * Math.min(1, (1 - k) * 6) * k : this.a0[w] * k;
      w++;
    }
    this.hi = w; this.next = 0; this.pts.geometry.setDrawRange(0, w); if (!w) return;
    const up = a => { a.updateRange.count = w * a.itemSize; a.needsUpdate = true; };
    up(this.aPos); up(this.aSize); up(this.aAlpha); if (this.colDirty) { up(this.aCol); this.colDirty = false; }
  };

  F.init = function () {
    if (F.N) return;
    const hi = G.quality > 0;
    F.N = new PSys(hi ? 5000 : 900, false); F.A = new PSys(hi ? 6000 : 1400, true);
    G.scene.add(F.N.pts); G.scene.add(F.A.pts);
    // tracers
    F.TC = 500;
    const tg = new THREE.BufferGeometry();
    F.tPos = new Float32Array(F.TC * 6); F.tCol = new Float32Array(F.TC * 6); F.tLife = new Float32Array(F.TC); F.tMax = new Float32Array(F.TC); F.tBase = new Float32Array(F.TC * 3); F.tNext = 0;
    tg.setAttribute('position', F.tPA = new THREE.BufferAttribute(F.tPos, 3)); tg.setAttribute('color', F.tCA = new THREE.BufferAttribute(F.tCol, 3));
    F.tPA.setUsage(THREE.DynamicDrawUsage); F.tCA.setUsage(THREE.DynamicDrawUsage);
    F.lines = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    F.lines.frustumCulled = false; F.lines.renderOrder = 4; G.scene.add(F.lines);
    // rings
    F.rings = [];
    const rg = new THREE.RingGeometry(0.82, 1, 48); rg.rotateX(-Math.PI / 2);
    for (let i = 0; i < 10; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); m.visible = false; m.userData = { t: 0, d: 1, r: 1 }; G.scene.add(m); F.rings.push(m); }
    // flash lights
    F.lights = [];
    for (let i = 0; i < (hi ? 4 : 1); i++) { const l = new THREE.PointLight(0xffaa55, 0, 30, 2); l.userData = { t: 0, d: 1, i: 0 }; G.scene.add(l); F.lights.push(l); }
    G.scene.add(G.world.room = new THREE.PointLight(0xffd2a0, 0, 24, 1.6)); // lamp for rooms. All lights exist from the start: one more light later means preparing every surface again
    F.lightN = 0;
    // scorch decals
    const cg = new THREE.CircleGeometry(1, 18); cg.rotateX(-Math.PI / 2);
    F.scorchM = G.mkInst(cg, new THREE.MeshBasicMaterial({ color: 0x0a0806, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 120, false);
    F.scorchM.count = 0; F.scorchN = 0; G.scene.add(F.scorchM);
    // bullet holes and tyre marks
    const hole = document.createElement('canvas'); hole.width = hole.height = 64; { const g = hole.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(4,4,4,1)'); gr.addColorStop(0.28, 'rgba(12,11,10,0.95)'); gr.addColorStop(0.36, 'rgba(150,142,130,0.75)'); gr.addColorStop(0.6, 'rgba(110,104,96,0.35)'); gr.addColorStop(1, 'rgba(90,85,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(15,14,13,0.7)'; for (let i = 0; i < 7; i++) { const a = Math.random() * 6.3, r = 14 + Math.random() * 14; g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); g.stroke(); } }
    F.dec = G.mkInst(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(hole), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 260, false); F.decN = 0; F.decP = []; G.scene.add(F.dec);
    const sg2 = new THREE.PlaneGeometry(0.2, 0.75); sg2.rotateX(-Math.PI / 2);
    F.skidM = G.mkInst(sg2, new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 600, false); F.skidN = 0; G.scene.add(F.skidM);
    // shield bubbles
    F.bubbles = [];
    const bg = new THREE.SphereGeometry(1, 24, 16);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; G.scene.add(m); F.bubbles.push(m); }
    // rain
    F.RN = hi ? 2200 : 800;
    const rgeo = new THREE.BufferGeometry(); F.rPos = new Float32Array(F.RN * 6);
    for (let i = 0; i < F.RN; i++) { F.rPos[i * 6 + 1] = -100; F.rPos[i * 6 + 4] = -100; }
    rgeo.setAttribute('position', F.rPA = new THREE.BufferAttribute(F.rPos, 3)); F.rPA.setUsage(THREE.DynamicDrawUsage);
    F.rain = new THREE.LineSegments(rgeo, new THREE.LineBasicMaterial({ color: 0xaac4d8, transparent: true, opacity: 0.45, depthWrite: false }));
    F.rain.frustumCulled = false; F.rain.visible = false; G.scene.add(F.rain);
    const sgeo = new THREE.BufferGeometry(); F.sPos = new Float32Array(F.RN * 3);
    sgeo.setAttribute('position', F.sPA = new THREE.BufferAttribute(F.sPos, 3)); F.sPA.setUsage(THREE.DynamicDrawUsage);
    F.snow = new THREE.Points(sgeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false }));
    F.snow.frustumCulled = false; F.snow.visible = false; G.scene.add(F.snow);
    F.weatherInit = false;
    F.onResize();
  };
  F.onResize = function () {
    if (!F.N) return;
    const s = G.renderer.domElement.height / (2 * Math.tan(G.camera.fov * Math.PI / 360));
    F.N.mat.uniforms.uScale.value = s; F.A.mat.uniforms.uScale.value = s;
  };

  // ---------- emitters ----------
  const rs = s => (Math.random() - 0.5) * 2 * s;
  F.q = () => G.quality > 0 ? 1 : 0.45;
  F.spark = function (p, n, color, speed, size) {
    _c.set(color == null ? 0xffd27a : color); n = Math.ceil(n * F.q()); speed = speed || 10;
    for (let i = 0; i < n; i++) { _v.set(rs(1), rs(1) + 0.4, rs(1)).normalize().multiplyScalar(speed * (0.3 + Math.random())); F.A.spawn(p.x, p.y, p.z, _v.x, _v.y, _v.z, _c, (size || 0.12) * (0.6 + Math.random()), 0.25 + Math.random() * 0.5, 18, 1.5, -0.05, 1); }
  };
  F.smoke = function (p, n, size, color, up) {
    _c.set(color == null ? 0x555555 : color); n = Math.ceil(n * F.q()); size = size || 2;
    for (let i = 0; i < n; i++) { _c2.copy(_c).multiplyScalar(0.8 + Math.random() * 0.4); F.N.spawn(p.x + rs(0.4), p.y + rs(0.3), p.z + rs(0.4), rs(0.8), (up == null ? 1.6 : up) + Math.random(), rs(0.8), _c2, size * (0.6 + Math.random() * 0.5), 2 + Math.random() * 2.5, -0.2, 0.6, size * 0.5, 0.55, 1); }
  };
  F.fire = function (p, n, size) {
    n = Math.ceil(n * F.q()); size = size || 1;
    for (let i = 0; i < n; i++) {
      _c.setHSL(0.03 + Math.random() * 0.09, 1, 0.5 + Math.random() * 0.15);
      F.A.spawn(p.x + rs(size * 0.4), p.y + rs(0.2), p.z + rs(size * 0.4), rs(0.6), 2 + Math.random() * 2.5, rs(0.6), _c, size * (0.7 + Math.random() * 0.6), 0.35 + Math.random() * 0.45, -1, 1, -size * 0.8, 0.9, 1);
    }
    if (Math.random() < 0.3) F.smoke(_v.set(p.x, p.y + size, p.z), 1, size * 1.5, 0x2a2624);
  };
  F.dust = function (p, n, size) {
    _c.set(0x9a8f80); n = Math.ceil(n * F.q()); size = size || 2;
    for (let i = 0; i < n; i++) F.N.spawn(p.x + rs(size), p.y + Math.random() * 0.5, p.z + rs(size), rs(2), 0.5 + Math.random(), rs(2), _c, size * (0.6 + Math.random()), 1.5 + Math.random() * 1.5, -0.1, 1.2, size * 0.6, 0.5, 1);
  };
  F.puff = function (p, color, n, size) {
    _c.set(color); n = Math.ceil(n * F.q());
    for (let i = 0; i < n; i++) F.N.spawn(p.x, p.y, p.z, rs(3), rs(3) + 1, rs(3), _c, (size || 0.25) * (0.6 + Math.random()), 0.4 + Math.random() * 0.4, 9, 2, 0.2, 0.9);
  };
  F.confetti = function (p, n, spread) {
    n = Math.ceil(n * F.q()); spread = spread || 7;
    for (let i = 0; i < n; i++) { _c.setHSL(Math.random(), 0.9, 0.6); F.N.spawn(p.x, p.y, p.z, rs(spread), Math.random() * spread * 1.2, rs(spread), _c, 0.14 + Math.random() * 0.1, 2.5 + Math.random() * 2, 5, 1.8, 0, 1); }
  };
  F.sparkle = function (p, r, color, n) {
    _c.set(color); n = Math.ceil(n * F.q());
    for (let i = 0; i < n; i++) F.A.spawn(p.x + rs(r), p.y + rs(r), p.z + rs(r), rs(0.5), 1 + Math.random() * 2, rs(0.5), _c, 0.25 + Math.random() * 0.3, 0.8 + Math.random() * 0.8, -0.5, 0.5, -0.1, 1);
  };
  F.glint = function (p, c) { F.A.spawn(p.x + rs(0.25), p.y + rs(0.3), p.z + rs(0.25), 0, 1.2, 0, c, 0.22, 0.7, 0, 0, -0.2, 1); };
  F.trail = function (p, color, size, life) { _c.set(color); F.A.spawn(p.x, p.y, p.z, rs(0.3), rs(0.3), rs(0.3), _c, size || 0.3, life || 0.3, 0, 1, -(size || 0.3), 1); };
  F.muzzle = function (p, d, color) {
    _c.set(color || 0xffc46b);
    F.A.spawn(p.x, p.y, p.z, d.x * 2, d.y * 2, d.z * 2, _c, 0.55, 0.06, 0, 0, 0, 1);
    for (let i = 0; i < 4; i++) F.A.spawn(p.x, p.y, p.z, d.x * 8 + rs(2), d.y * 8 + rs(2), d.z * 8 + rs(2), _c, 0.12, 0.1, 0, 4, 0, 1);
    F.flash(p, color || 0xffb060, 2.5, 10, 0.06);
  };
  F.firework = function (p) {
    _c.setHSL(Math.random(), 1, 0.6); const n = Math.ceil(70 * F.q());
    for (let i = 0; i < n; i++) { _v.set(rs(1), rs(1), rs(1)).normalize().multiplyScalar(10 + Math.random() * 6); F.A.spawn(p.x, p.y, p.z, _v.x, _v.y, _v.z, _c, 0.35, 1.3 + Math.random() * 0.8, 4, 1.2, -0.1, 1); }
    F.flash(p, _c.getHex(), 6, 60, 0.4); G.sfx('firework', p, 1.2);
  };

  // ---------- tracers / bolts ----------
  F.tracer = function (a, b, color, life) {
    const i = F.tNext; F.tNext = (i + 1) % F.TC; const i6 = i * 6;
    F.tPos[i6] = a.x; F.tPos[i6 + 1] = a.y; F.tPos[i6 + 2] = a.z; F.tPos[i6 + 3] = b.x; F.tPos[i6 + 4] = b.y; F.tPos[i6 + 5] = b.z;
    _c.set(color == null ? 0xffe0a0 : color);
    F.tBase[i * 3] = _c.r; F.tBase[i * 3 + 1] = _c.g; F.tBase[i * 3 + 2] = _c.b;
    F.tLife[i] = F.tMax[i] = life || 0.07;
  };
  F.bolt = function (a, b, color, branches) {
    color = color == null ? 0xbfd8ff : color;
    const n = 10, prev = a.clone(), d = _v2.subVectors(b, a), len = d.length();
    for (let i = 1; i <= n; i++) {
      const p = a.clone().addScaledVector(d, i / n);
      if (i < n) p.add(new V(rs(1), rs(1), rs(1)).multiplyScalar(len * 0.06));
      F.tracer(prev, p, color, 0.18); F.tracer(prev, p, 0xffffff, 0.08);
      if (branches && Math.random() < 0.3) { const q = p.clone().add(new V(rs(1), -Math.random(), rs(1)).multiplyScalar(len * 0.15)); F.tracer(p, q, color, 0.14); }
      prev.copy(p);
    }
    F.spark(b, 10, color, 8, 0.15);
  };

  // ---------- rings / lights / decals ----------
  F.ring = function (p, r, color, dur) {
    const m = F.rings.find(x => !x.visible) || F.rings[0];
    m.visible = true; m.position.copy(p); m.position.y = Math.max(p.y, 0.1); m.material.color.set(color == null ? 0xffd0a0 : color);
    m.userData.t = 0; m.userData.d = dur || 0.5; m.userData.r = r; m.scale.setScalar(0.1);
  };
  F.flash = function (p, color, intensity, dist, dur) {
    if (!F.lights.length) return;
    if (p.distanceToSquared(G.camera.position) > 10000) return;
    const l = F.lights[F.lightN++ % F.lights.length];
    l.position.copy(p); l.color.set(color); l.distance = dist; l.userData.i = intensity; l.userData.t = 0; l.userData.d = dur; l.intensity = intensity;
  };
  F.scorch = function (p, r) {
    const i = F.scorchN++ % 120;
    _q.setFromAxisAngle(G.UP, Math.random() * 6);
    _m.compose(_v.set(p.x, Math.max(0.03, Math.min(p.y, 0.05)), p.z), _q, _s.set(r, 1, r * (0.8 + Math.random() * 0.4)));
    F.scorchM.setMatrixAt(i, _m); F.scorchM.count = Math.max(F.scorchM.count, i + 1); F.scorchM.instanceMatrix.needsUpdate = true;
  };
  const Z1 = new V(0, 0, 1);
  F.hole = function (p, n, s) {
    const i = F.decN++ % 260; _q.setFromUnitVectors(Z1, n); _m.compose(_v.copy(p).addScaledVector(n, 0.012), _q, _s.set(s, s, s));
    F.dec.setMatrixAt(i, _m); F.decP[i] = p.clone(); F.dec.count = Math.max(F.dec.count, i + 1); F.dec.instanceMatrix.needsUpdate = true;
  };
  F.clearDecals = function (b) { if (!F.decP) return; let any = false; F.decP.forEach((p, i) => { if (p && Math.abs(p.x - b.x) < b.w / 2 + 0.6 && Math.abs(p.z - b.z) < b.d / 2 + 0.6) { F.dec.setMatrixAt(i, G.world.ZERO); F.decP[i] = null; any = true; } }); if (any) F.dec.instanceMatrix.needsUpdate = true; };
  F.skid = function (p, yaw) { const i = F.skidN++ % 600; _q.setFromAxisAngle(G.UP, yaw); _m.compose(_v.set(p.x, 0.025, p.z), _q, _s.set(1, 1, 1)); F.skidM.setMatrixAt(i, _m); F.skidM.count = Math.max(F.skidM.count, i + 1); F.skidM.instanceMatrix.needsUpdate = true; };
  // falling glass: bright tumbling splinters plus a few solid pieces
  const GL = new C3(0xcfe6ea);
  F.shards = function (p, wx, wz, d, n) {
    n = Math.ceil(n * F.q());
    for (let i = 0; i < n; i++) { const k = d ? 3 + Math.random() * 5 : 1; F.N.spawn(p.x + rs(wx / 2), p.y + rs(0.9), p.z + rs(wz / 2), (d ? d.x * k : 0) + rs(1.6), rs(1.2) + 0.6, (d ? d.z * k : 0) + rs(1.6), GL, 0.05 + Math.random() * 0.1, 1.2 + Math.random() * 1.4, 18, 0.4, 0, 0.85); if (i % 3 === 0) F.A.spawn(p.x + rs(wx / 2), p.y + rs(0.9), p.z + rs(wz / 2), rs(2), rs(1), rs(2), GL, 0.09, 0.35, 12, 0, 0, 0.8); }
    if (F.q() > 0.5 && G.phys) for (let i = 0; i < 4; i++) G.phys.addDebris(new V(p.x + rs(wx / 2), p.y + rs(0.7), p.z + rs(wz / 2)), new V((d ? d.x * 4 : 0) + rs(1.5), rs(1), (d ? d.z * 4 : 0) + rs(1.5)), new V(0.12 + Math.random() * 0.3, 0.12 + Math.random() * 0.3, 0.015), 0xbfd6da, 4, 0.1);
  };
  F.shake = function (a) { F.trauma = Math.min(1, F.trauma + a); };
  F.whiteFlash = function (a) { F.flashA = Math.max(F.flashA, a); };

  // ---------- zones (fire, poison, heal) ----------
  F.zone = function (type, p, r, dur, dmg, owner) {
    if (F.zones.length > 40) F.zones.shift();
    F.zones.push({ type, p: p.clone(), r, t: dur, dmg: dmg || 0, owner: owner || null, tick: 0 });
  };

  // ---------- explosion ----------
  F.explode = function (p, r, dmg, owner, opt) {
    opt = opt || {};
    const q = F.q(), cam = G.camera.position, dist = p.distanceTo(cam);
    _c.set(0xfff4d6); F.A.spawn(p.x, p.y, p.z, 0, 0, 0, _c, r * 2.4, 0.16, 0, 0, r * 4, 1);
    const n = Math.ceil((18 + r * 4) * q);
    for (let i = 0; i < n; i++) {
      _v.set(rs(1), rs(1) * 0.7 + 0.3, rs(1)).normalize().multiplyScalar(r * (1.5 + Math.random() * 3));
      _c.setHSL(0.02 + Math.random() * 0.1, 1, 0.45 + Math.random() * 0.2);
      if (opt.color && Math.random() < 0.5) _c.set(opt.color);
      F.A.spawn(p.x, p.y, p.z, _v.x, _v.y, _v.z, _c, r * (0.45 + Math.random() * 0.55), 0.35 + Math.random() * 0.5, -1, 4, r * 0.3, 1);
    }
    const ns = Math.ceil((10 + r * 2) * q);
    for (let i = 0; i < ns; i++) {
      _v.set(rs(1), Math.random(), rs(1)).normalize().multiplyScalar(r * (0.5 + Math.random()));
      _c.setScalar(0.12 + Math.random() * 0.15);
      F.N.spawn(p.x + _v.x * 0.3, p.y + _v.y * 0.3, p.z + _v.z * 0.3, _v.x, _v.y + 2, _v.z, _c, r * (0.7 + Math.random() * 0.8), 2 + Math.random() * 3, -0.4, 1.5, r * 0.5, 0.75, 1);
    }
    F.spark(p, 16 + r * 3, 0xffc070, r * 4, 0.14);
    if (q > 0.5) for (let i = 0; i < 3; i++) G.phys.addDebris(p.clone().add(_v.set(rs(0.5), 0.3, rs(0.5))), new V(rs(8), 6 + Math.random() * 8, rs(8)), new V(0.3, 0.2, 0.3), 0x2a2522, 5);
    F.ring(p, r * 2.6, opt.color || 0xffc89a, 0.45);
    F.flash(p, opt.color || 0xff9a40, 10, r * 8, 0.35);
    if (p.y < 1.5) F.scorch(p, r * 0.8);
    G.sfx(r > 8 ? 'bigboom' : 'boom', p, Math.min(2.5, 0.8 + r * 0.15));
    F.shake(G.clamp(r * 1.6 / (dist + 2), 0, 0.9));
    if (G.life) G.life.scare(p, 45, 7);
    // embers and dirt thrown up by the blast
    for (let i = 0; i < 12 * q; i++) { _c.setHSL(0.06 + Math.random() * 0.04, 1, 0.55); F.A.spawn(p.x, p.y + 0.3, p.z, rs(r * 2.2), 4 + Math.random() * r * 2.4, rs(r * 2.2), _c, 0.1 + Math.random() * 0.12, 1 + Math.random() * 1.8, 14, 0.6, 0, 1); if (p.y < 2) { _c.setScalar(0.12 + Math.random() * 0.12); F.N.spawn(p.x, p.y + 0.2, p.z, rs(r * 1.6), 5 + Math.random() * r * 2, rs(r * 1.6), _c, 0.1 + Math.random() * 0.22, 1.2 + Math.random(), 20, 0.3, 0, 1); } }
    G.chars.explosion(p, r, dmg, owner, opt);
    G.phys.impulse(p, r * 2.2, 14 + r * 2, 6 + r, owner);
    if (!opt.noBld) G.world.damageArea(p, r * 1.1, dmg * (owner ? 1.8 : 0.8), p, owner);
  };
  F.collapseCloud = function (b) {
    const n = Math.ceil(70 * F.q());
    for (let i = 0; i < n; i++) {
      _c.setRGB(0.55, 0.5, 0.44).multiplyScalar(0.7 + Math.random() * 0.4);
      const x = b.x + rs(b.w / 2), z = b.z + rs(b.d / 2), y = Math.random() * b.h;
      F.N.spawn(x, y, z, (x - b.x) * 0.4 + rs(1), Math.random() * 2, (z - b.z) * 0.4 + rs(1), _c, 4 + Math.random() * 5, 3 + Math.random() * 4, 0.6, 0.8, 2.5, 0.65, 1);
    }
  };

  // ---------- frame update ----------
  F.update = function (dt) {
    const wind = G.mods.wind;
    F.N.update(dt, wind); F.A.update(dt, wind);
    // tracers
    let anyT = false;
    for (let i = 0; i < F.TC; i++) {
      if (F.tLife[i] <= 0) continue; anyT = true;
      F.tLife[i] -= dt; const k = Math.max(0, F.tLife[i] / F.tMax[i]), i6 = i * 6, i3 = i * 3;
      for (let j = 0; j < 2; j++) { F.tCol[i6 + j * 3] = F.tBase[i3] * k; F.tCol[i6 + j * 3 + 1] = F.tBase[i3 + 1] * k; F.tCol[i6 + j * 3 + 2] = F.tBase[i3 + 2] * k; }
      if (F.tLife[i] <= 0) for (let j = 0; j < 6; j++) F.tCol[i6 + j] = 0;
    }
    if (anyT || F._tDirty) { F.tPA.needsUpdate = true; F.tCA.needsUpdate = true; F._tDirty = anyT; }
    for (const m of F.rings) { if (!m.visible) continue; const u = m.userData; u.t += dt; const k = u.t / u.d; if (k >= 1) { m.visible = false; continue; } m.scale.setScalar(u.r * (1 - Math.pow(1 - k, 3))); m.material.opacity = (1 - k) * 0.9; }
    for (const l of F.lights) { const u = l.userData; if (l.intensity <= 0) continue; u.t += dt; l.intensity = Math.max(0, u.i * (1 - u.t / u.d)); }
    // zones
    for (let i = F.zones.length - 1; i >= 0; i--) {
      const z = F.zones[i]; z.t -= dt; if (z.t <= 0) { F.zones.splice(i, 1); continue; }
      const near = z.p.distanceToSquared(G.camera.position) < 14400;
      if (z.type === 'fire') { if (near) for (let k = 0; k < Math.ceil(z.r * 0.8); k++) F.fire(_v.set(z.p.x + rs(z.r * 0.8), z.p.y + 0.2, z.p.z + rs(z.r * 0.8)), 1, 0.9 + Math.random() * 0.6); if (Math.random() < dt * 2) G.sfx('flame', z.p, 0.6); }
      else if (z.type === 'poison') { if (near && Math.random() < 0.6) F.smoke(_v.set(z.p.x + rs(z.r), z.p.y + 0.3, z.p.z + rs(z.r)), 1, z.r * 0.8, 0x6dbb2a, 0.3); }
      else if (z.type === 'heal') { if (near) F.sparkle(_v.set(z.p.x, z.p.y + 0.5, z.p.z), z.r * 0.7, 0x7bff9a, 1); }
      z.tick -= dt;
      if (z.tick <= 0) { z.tick = 0.3; G.chars.zoneTick(z); }
    }
    // weather
    const m = G.mods, cam = G.camera.position;
    F.rain.visible = m.rain > 0.01;
    if (F.rain.visible) {
      F.rain.material.opacity = 0.45 * Math.min(1, m.rain); F.rain.material.color.set(m.rainCol);
      const P = F.rPos, wx = m.wind.x * 0.04, wz = m.wind.z * 0.04;
      for (let i = 0; i < F.RN; i++) {
        const o = i * 6; let x = P[o], y = P[o + 1], z = P[o + 2];
        y -= 32 * dt; x += m.wind.x * dt * 0.5; z += m.wind.z * dt * 0.5;
        if (y < Math.max(0, m.water) || y < cam.y - 25 || Math.abs(x - cam.x) > 35 || Math.abs(z - cam.z) > 35) { x = cam.x + rs(35); z = cam.z + rs(35); y = cam.y + 5 + Math.random() * 25; }
        P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = x - wx; P[o + 4] = y + 0.7; P[o + 5] = z - wz;
      }
      F.rPA.needsUpdate = true;
    }
    F.snow.visible = m.snow > 0.01;
    if (F.snow.visible) {
      const P = F.sPos;
      for (let i = 0; i < F.RN; i++) {
        const o = i * 3; let x = P[o], y = P[o + 1], z = P[o + 2];
        y -= 2.5 * dt; x += (m.wind.x * 0.5 + Math.sin(G.time + i) * 0.6) * dt; z += (m.wind.z * 0.5 + Math.cos(G.time * 0.8 + i) * 0.6) * dt;
        if (y < 0 || y < cam.y - 20 || Math.abs(x - cam.x) > 30 || Math.abs(z - cam.z) > 30) { x = cam.x + rs(30); z = cam.z + rs(30); y = cam.y + Math.random() * 22; }
        P[o] = x; P[o + 1] = y; P[o + 2] = z;
      }
      F.sPA.needsUpdate = true;
    }
    F.trauma = Math.max(0, F.trauma - dt * 1.4);
    F.flashA = Math.max(0, F.flashA - dt * 0.7);
    // bubbles drawn by chars each frame
    F.bubN = 0;
  };
  F.bubble = function (p, r, color) {
    if (F.bubN >= F.bubbles.length) return;
    const m = F.bubbles[F.bubN++]; m.visible = true; m.position.copy(p); m.scale.setScalar(r); m.material.color.set(color || 0x66ccff); m.material.opacity = 0.18 + Math.sin(G.time * 8) * 0.04;
  };
  F.bubblesEnd = function () { for (let i = F.bubN; i < F.bubbles.length; i++) F.bubbles[i].visible = false; };
})(window.G);
