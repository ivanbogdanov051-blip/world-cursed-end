'use strict';
window.G = window.G || {};
(function (G) {
  const V = THREE.Vector3;
  const touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  G.isMobile = touch && (matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
  G.quality = G.isMobile ? 0 : 1;
  try { const q = localStorage.getItem('wce_q'); if (q !== null) G.quality = +q; } catch (e) { }

  G.mulberry = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  G.rr = (a, b) => a + (b - a) * Math.random();
  G.ri = (a, b) => Math.floor(a + (b - a + 1) * Math.random());
  G.pick = a => a[Math.floor(Math.random() * a.length)];
  G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
  G.V = V;
  G.UP = new V(0, 1, 0);
  G.time = 0;
  G.esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- per-frame world modifiers (reset every frame, chaos events write into it) ----------
  G.mods = {};
  G.resetMods = function () {
    const m = G.mods;
    m.gravity = 1; m.speed = 1; m.jump = 1; m.friction = 1; m.bounce = 0; m.timeScale = 1;
    m.water = -5; m.lava = 0; m.night = 0; m.fogCol = null; m.fogNear = 70; m.fogFar = 460;
    m.skyTop = null; m.skyHor = null; m.sunCol = null; m.wind = m.wind || new V(); m.wind.set(0, 0, 0);
    m.shake = 0; m.god = false; m.fly = 0; m.fireRate = 1; m.playerScale = 1; m.bigHeads = 1;
    m.css = ''; m.camRoll = 0; m.drunk = 0; m.acid = 0; m.poison = 0; m.cold = 0; m.heal = 0;
    m.enemyDance = false; m.enemyFreeze = false; m.rain = 0; m.snow = 0; m.rainCol = 0x9fb6c8; m.disco = 0;
    m.tint = null; m.tintA = 0; m.infAmmo = false;
    return m;
  };
  G.resetMods();

  // ---------- renderer / scene ----------
  G.initRenderer = function () {
    const canvas = document.getElementById('c');
    const hi = G.quality > 0;
    const r = new THREE.WebGLRenderer({ canvas, antialias: hi, powerPreference: 'high-performance', stencil: false });
    G.basePR = Math.min(devicePixelRatio || 1, hi ? 1.75 : 1.15);
    G.pr = G.basePR;
    r.setPixelRatio(G.pr);
    r.setSize(innerWidth, innerHeight);
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = hi;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    G.renderer = r;
    const s = G.scene = new THREE.Scene();
    G.camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 1200);
    G.camera.rotation.order = 'YXZ';
    s.fog = new THREE.Fog(0xbfd0de, 70, 460);
    G.hemi = new THREE.HemisphereLight(0xd4e6ff, 0x4d4339, 0.8); s.add(G.hemi);
    const sun = G.sun = new THREE.DirectionalLight(0xfff0d8, 2.5);
    sun.position.set(60, 120, 40);
    if (hi) {
      sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
      const c = sun.shadow.camera; c.left = -75; c.right = 75; c.top = 75; c.bottom = -75; c.near = 1; c.far = 420;
      sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
    }
    s.add(sun); s.add(sun.target);
    G.sunDir = new V(0.45, 0.8, 0.3).normalize();
    const skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color(0x2f6db5) }, hor: { value: new THREE.Color(0xbfd0de) }, sunDir: { value: G.sunDir }, sunCol: { value: new THREE.Color(0xfff2cc) }, stars: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top,hor,sunCol,sunDir; uniform float stars; varying vec3 vD;
        float h(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
        void main(){ vec3 d=normalize(vD); float y=max(d.y,0.0); vec3 c=mix(hor,top,pow(y,0.55)); if(d.y<0.0) c=hor*0.9;
          float s=max(dot(d,sunDir),0.0); c+=sunCol*(pow(s,900.0)*6.0+pow(s,14.0)*0.3);
          vec3 q=floor(d*260.0); c+=vec3(step(0.9975,h(q))*stars*smoothstep(0.02,0.25,d.y));
          gl_FragColor=vec4(c,1.0);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    G.sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 14), skyMat);
    G.sky.renderOrder = -10; G.sky.frustumCulled = false; s.add(G.sky);
    // reflection map from the sky, used by cars and metal props
    try {
      const pm = new THREE.PMREMGenerator(r), es = new THREE.Scene();
      es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 14), skyMat));
      const gnd = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshBasicMaterial({ color: 0x3a3a3c })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -2; es.add(gnd);
      G.envMap = pm.fromScene(es, 0.02).texture; pm.dispose();
    } catch (e) { G.envMap = null; }
    G.env = { top: new THREE.Color(0x2f6db5), hor: new THREE.Color(0xbfd0de), sunCol: new THREE.Color(0xfff0d8), night: 0, fogNear: 70, fogFar: 460 };
    G.envBase = { top: new THREE.Color(0x2f6db5), hor: new THREE.Color(0xbfd0de), topN: new THREE.Color(0x03060f), horN: new THREE.Color(0x141b2a), sun: new THREE.Color(0xfff0d8), sunN: new THREE.Color(0x6a7fb0) };
    addEventListener('resize', G.onResize);
  };
  G.onResize = function () {
    G.camera.aspect = innerWidth / innerHeight; G.camera.updateProjectionMatrix();
    G.renderer.setSize(innerWidth, innerHeight);
    if (G.fx && G.fx.onResize) G.fx.onResize();
  };
  G.setPixelRatio = function (pr) { G.pr = pr; G.renderer.setPixelRatio(pr); G.onResize(); };

  const tcA = new THREE.Color(), tcB = new THREE.Color();
  G.updateEnv = function (dt) {
    const m = G.mods, e = G.env, b = G.envBase;
    e.night = G.damp(e.night, m.night, 1.2, dt);
    tcA.copy(b.top).lerp(b.topN, e.night); if (m.skyTop) tcA.copy(m.skyTop);
    tcB.copy(b.hor).lerp(b.horN, e.night); if (m.skyHor) tcB.copy(m.skyHor);
    const k = 1 - Math.exp(-1.5 * dt);
    e.top.lerp(tcA, k); e.hor.lerp(tcB, k);
    const u = G.sky.material.uniforms;
    u.top.value.copy(e.top); u.hor.value.copy(e.hor); u.stars.value = e.night;
    const fc = m.fogCol ? tcA.copy(m.fogCol) : tcA.copy(e.hor);
    G.scene.fog.color.lerp(fc, k);
    e.fogNear = G.damp(e.fogNear, m.fogNear, 1.5, dt); e.fogFar = G.damp(e.fogFar, m.fogFar, 1.5, dt);
    G.scene.fog.near = e.fogNear; G.scene.fog.far = e.fogFar;
    tcB.copy(b.sun).lerp(b.sunN, e.night); if (m.sunCol) tcB.copy(m.sunCol);
    e.sunCol.lerp(tcB, k);
    G.sun.color.copy(e.sunCol);
    G.sun.intensity = G.lerp(2.5, 0.35, e.night);
    G.hemi.intensity = G.lerp(0.8, 0.28, e.night);
    G.renderer.toneMappingExposure = G.lerp(1.05, 1.35, e.night);
    if (G.world && G.world.facadeMat && G.world.facadeMat.userData.u) G.world.facadeMat.userData.u.uNight.value = Math.max(e.night, 0.15);
    if (G.world && G.world.lampMat) G.world.lampMat.emissiveIntensity = 0.3 + e.night * 3;
    if (G.phys && G.phys.envMats) for (const mt of G.phys.envMats) mt.envMapIntensity = G.lerp(1, 0.12, e.night);
    // shadow follows camera target
    const t = G.camTarget || G.camera.position;
    G.sun.position.set(t.x + G.sunDir.x * 160, t.y + G.sunDir.y * 160, t.z + G.sunDir.z * 160);
    G.sun.target.position.copy(t);
    G.sky.position.copy(G.camera.position);
  };

  // ---------- procedural audio ----------
  const A = G.audio = { ctx: null };
  G.initAudio = function () {
    if (A.ctx) { if (A.ctx.state === 'suspended') A.ctx.resume(); return; }
    try {
      const ctx = A.ctx = new (window.AudioContext || window.webkitAudioContext)();
      A.master = ctx.createGain(); A.master.gain.value = 0.5;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 6;
      A.master.connect(comp); comp.connect(ctx.destination);
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let b0 = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.97 * b0 + 0.03 * w; d[i] = w * 0.6 + b0 * 2.5; }
      A.noise = buf;
    } catch (e) { A.ctx = null; }
  };
  const lastT = {};
  function out(pos, vol) {
    const ctx = A.ctx; let g = vol, pan = 0;
    if (pos) {
      const cam = G.camera.position, dx = pos.x - cam.x, dy = pos.y - cam.y, dz = pos.z - cam.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      g = vol / (1 + d * 0.035 + d * d * 0.0015);
      if (g < 0.012) return null;
      const e = G.camera.matrixWorld.elements;
      pan = G.clamp((dx * e[0] + dy * e[1] + dz * e[2]) / (d + 0.001), -1, 1) * 0.75;
    }
    const gn = ctx.createGain(); gn.gain.value = g;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; gn.connect(p); p.connect(A.master); }
    else gn.connect(A.master);
    return gn;
  }
  function noise(dest, t0, dur, type, f0, f1, q, g0) {
    const ctx = A.ctx, src = ctx.createBufferSource(); src.buffer = A.noise; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t0 + dur); f.Q.value = q || 1;
    const g = ctx.createGain(); g.gain.setValueAtTime(g0, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(dest); src.start(t0, Math.random() * 1.5); src.stop(t0 + dur + 0.05);
  }
  function tone(dest, t0, dur, type, f0, f1, g0) {
    const ctx = A.ctx, o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 10), t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(g0, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  G.sfx = function (name, pos, vol, pitch) {
    if (!A.ctx || A.ctx.state !== 'running') return;
    vol = vol == null ? 1 : vol; pitch = pitch || 1;
    const t = A.ctx.currentTime;
    if (lastT[name] && t - lastT[name] < 0.035) return;
    lastT[name] = t;
    const d = out(pos, vol); if (!d) return;
    switch (name) {
      case 'shot': noise(d, t, 0.16, 'bandpass', 2400 * pitch, 380, 0.7, 1.3); tone(d, t, 0.11, 'triangle', 190 * pitch, 40, 0.9); break;
      case 'heavy': noise(d, t, 0.4, 'lowpass', 3200 * pitch, 160, 0.7, 1.6); tone(d, t, 0.28, 'sine', 110, 28, 1.1); break;
      case 'laser': tone(d, t, 0.22, 'sawtooth', 1900 * pitch, 160, 0.3); tone(d, t, 0.18, 'square', 950 * pitch, 110, 0.12); break;
      case 'boom': noise(d, t, 1.7, 'lowpass', 1900, 50, 0.7, 2.4); tone(d, t, 0.9, 'sine', 95, 20, 1.7); break;
      case 'bigboom': noise(d, t, 4, 'lowpass', 1300, 25, 0.6, 3.2); tone(d, t, 2.8, 'sine', 62, 14, 2.4); break;
      case 'hit': noise(d, t, 0.07, 'highpass', 2600 * pitch, 1400, 0.7, 0.8); tone(d, t, 0.07, 'square', 320 * pitch, 110, 0.25); break;
      case 'punch': noise(d, t, 0.13, 'lowpass', 1300 * pitch, 180, 1, 1.3); tone(d, t, 0.1, 'sine', 150 * pitch, 55, 0.9); break;
      case 'pan': tone(d, t, 0.6, 'triangle', 820, 790, 0.5); tone(d, t, 0.5, 'sine', 1640, 1600, 0.25); noise(d, t, 0.08, 'highpass', 3000, 2000, 1, 0.6); break;
      case 'swing': noise(d, t, 0.18, 'bandpass', 500 * pitch, 2600, 2.5, 0.55); break;
      case 'pick': tone(d, t, 0.09, 'sine', 660, 1320, 0.35); tone(d, t + 0.07, 0.12, 'sine', 990, 1980, 0.28); break;
      case 'jump': tone(d, t, 0.12, 'sine', 230, 430, 0.18); break;
      case 'land': noise(d, t, 0.12, 'lowpass', 500, 90, 1, 0.55); break;
      case 'zap': tone(d, t, 0.25, 'sawtooth', 120 * pitch, 900, 0.3); noise(d, t, 0.2, 'highpass', 4200, 2000, 1, 0.45); break;
      case 'thunder': noise(d, t, 3.2, 'lowpass', 950, 35, 0.5, 3.2); break;
      case 'crumble': noise(d, t, 2.6, 'lowpass', 750, 50, 0.6, 2.3); noise(d, t + 0.25, 1.8, 'bandpass', 320, 70, 1.4, 1.3); break;
      case 'growl': tone(d, t, 0.6, 'sawtooth', 70 * pitch + Math.random() * 30, 48, 0.22); noise(d, t, 0.5, 'bandpass', 320, 190, 4, 0.3); break;
      case 'alarm': for (let i = 0; i < 3; i++) { tone(d, t + i * 0.36, 0.17, 'square', 740, 760, 0.14); tone(d, t + i * 0.36 + 0.18, 0.17, 'square', 520, 540, 0.14); } break;
      case 'good': tone(d, t, 0.15, 'sine', 523, 523, 0.28); tone(d, t + 0.12, 0.15, 'sine', 659, 659, 0.28); tone(d, t + 0.24, 0.32, 'sine', 784, 790, 0.28); break;
      case 'weird': tone(d, t, 0.5, 'triangle', 300, 900, 0.22); tone(d, t + 0.2, 0.5, 'triangle', 900, 250, 0.22); break;
      case 'chat': tone(d, t, 0.06, 'sine', 880, 880, 0.12); break;
      case 'splash': noise(d, t, 0.5, 'bandpass', 1300, 280, 1, 0.8); break;
      case 'whoosh': noise(d, t, 0.6, 'bandpass', 300, 1900, 2, 0.6); break;
      case 'pop': tone(d, t, 0.08, 'sine', 520 * pitch, 1400, 0.35); break;
      case 'heal': tone(d, t, 0.3, 'sine', 440, 880, 0.22); tone(d, t, 0.3, 'sine', 660, 1320, 0.12); break;
      case 'flame': noise(d, t, 0.25, 'bandpass', 800, 480, 0.6, 0.45); break;
      case 'click': tone(d, t, 0.03, 'square', 1200, 1000, 0.12); break;
      case 'saw': tone(d, t, 0.15, 'sawtooth', 90 * pitch, 115, 0.28); noise(d, t, 0.15, 'bandpass', 1800, 1600, 2, 0.35); break;
      case 'slap': noise(d, t, 0.09, 'highpass', 1800, 900, 0.8, 1.4); break;
      case 'reload': tone(d, t, 0.05, 'square', 600, 500, 0.15); tone(d, t + 0.25, 0.06, 'square', 900, 800, 0.15); break;
      case 'empty': tone(d, t, 0.04, 'square', 300, 280, 0.12); break;
      case 'beep': tone(d, t, 0.08, 'sine', 1400, 1400, 0.2); break;
      case 'wave': noise(d, t, 3.5, 'lowpass', 600, 120, 0.4, 2.4); break;
      case 'wind': noise(d, t, 2.5, 'bandpass', 250, 500, 1.5, 0.8); break;
      case 'firework': tone(d, t, 0.6, 'sine', 400, 1600, 0.12); noise(d, t + 0.6, 0.9, 'lowpass', 2500, 100, 0.7, 1.4); break;
    }
  };

  // ---------- input ----------
  const I = G.input = { keys: {}, pressed: new Set(), mdx: 0, mdy: 0, fire: false, fireJust: false, aim: false, locked: false, joy: { x: 0, y: 0 }, typing: false, wheel: 0, tJump: false, tJumpJust: false };
  I.just = c => I.pressed.has(c);
  I.endFrame = () => { I.pressed.clear(); I.mdx = 0; I.mdy = 0; I.wheel = 0; I.fireJust = false; I.tJumpJust = false; };
  G.initInput = function () {
    const cv = document.getElementById('c');
    addEventListener('keydown', e => {
      if (I.typing) return;
      if (!I.keys[e.code]) I.pressed.add(e.code);
      I.keys[e.code] = true;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'KeyI'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => { I.keys[e.code] = false; });
    addEventListener('blur', () => { I.keys = {}; I.fire = false; I.aim = false; });
    cv.addEventListener('mousedown', e => {
      if (G.isMobile) return;
      G.initAudio();
      if (G.state === 'play' && !I.locked && !G.ui.anyPanel()) { try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (er) { } return; }
      if (e.button === 0) { I.fire = true; I.fireJust = true; }
      if (e.button === 2) I.aim = true;
    });
    addEventListener('mouseup', e => { if (e.button === 0) I.fire = false; if (e.button === 2) I.aim = false; });
    addEventListener('mousemove', e => { if (I.locked) { I.mdx += e.movementX || 0; I.mdy += e.movementY || 0; } });
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { if (I.locked) I.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { I.locked = document.pointerLockElement === cv; if (!I.locked) { I.fire = false; I.aim = false; } });
  };
})(window.G);
