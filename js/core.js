'use strict';
window.G = window.G || {};
(function (G) {
  const V = THREE.Vector3;
  THREE.ColorManagement.legacyMode = false; // colours are sRGB in, linear light inside
  const touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
  G.isMobile = touch && (matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent));
  G.quality = G.isMobile ? 0 : 1;
  { const q = G.store.get('wce_q'); if (q !== null) G.quality = +q; }
  // No graphics chip at all (missing driver, virtual machine, remote desktop): the processor has to draw every dot, so there are few of them and no effects.
  G.soft = (() => {
    try {
      const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'), n = String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER));
      const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(n);
    } catch (e) { return false; }
  })();
  if (G.soft) G.quality = 0;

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
    m.water = -5; m.lava = 0; m.night = 0; m.fogCol = null; m.fogNear = 40; m.fogFar = 460;
    m.skyTop = null; m.skyHor = null; m.sunCol = null; m.wind = m.wind || new V(); m.wind.set(0, 0, 0);
    m.shake = 0; m.god = false; m.fly = 0; m.fireRate = 1; m.playerScale = 1; m.bigHeads = 1;
    m.css = ''; m.camRoll = 0; m.drunk = 0; m.acid = 0; m.poison = 0; m.cold = 0; m.heal = 0;
    m.enemyDance = false; m.enemyFreeze = false; m.rain = 0; m.snow = 0; m.rainCol = 0x9fb6c8; m.disco = 0;
    m.cloud = 0; m.breeze = 0.2; m.tint = null; m.tintA = 0; m.infAmmo = false; m.glide = false;
    return m;
  };
  G.resetMods();

  // ---------- cheap lighting for phones ----------
  // The same standard materials, but the sky's light comes from the hemisphere light instead of a sky texture read several
  // times per pixel, rough surfaces skip the highlight nobody can see on them, and lamps that are off cost nothing.
  function cheapLight(hi) {
    const C = THREE.ShaderChunk, rep = (k, a, b) => { if (!C[k].includes(a)) console.warn('cheapLight: ' + k); C[k] = C[k].replace(a, b); };
    rep('lights_fragment_begin', '\t\tRE_Direct( directLight, geometry, material, reflectedLight );', '\t\tif ( directLight.visible ) RE_Direct( directLight, geometry, material, reflectedLight );'); // the first one is the point light loop
    if (hi) return;
    if (G.soft) { // only how far a surface faces the light
      for (const k of ['iridescence_fragment', 'cube_uv_reflection_fragment', 'envmap_common_pars_fragment', 'envmap_physical_pars_fragment', 'transmission_pars_fragment', 'transmission_fragment', 'shadowmap_pars_fragment', 'clearcoat_pars_fragment', 'iridescence_pars_fragment']) C[k] = '';
      C.bsdfs = 'vec3 BRDF_Lambert( const in vec3 c ) { return RECIPROCAL_PI * c; }';
      C.lights_physical_fragment = 'PhysicalMaterial material; material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor * 0.6 );';
      C.lights_physical_pars_fragment = `struct PhysicalMaterial { vec3 diffuseColor; };
void softDirect( const in IncidentLight l, const in GeometricContext g, const in PhysicalMaterial m, inout ReflectedLight r ) { r.directDiffuse += saturate( dot( g.normal, l.direction ) ) * l.color * BRDF_Lambert( m.diffuseColor ); }
void softIndirect( const in vec3 i, const in GeometricContext g, const in PhysicalMaterial m, inout ReflectedLight r ) { r.indirectDiffuse += i * BRDF_Lambert( m.diffuseColor ); }
#define RE_Direct softDirect
#define RE_IndirectDiffuse softIndirect`;
      return;
    }
    rep('lights_physical_pars_fragment', 'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction', 'if ( material.roughness < 0.6 && dotNL > 0.0 ) reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction');
    C.lights_fragment_maps += `
#if defined( RE_IndirectSpecular ) && defined( STANDARD ) && NUM_HEMI_LIGHTS > 0
  radiance += getHemisphereLightIrradiance( hemisphereLights[ 0 ], reflect( - geometry.viewDir, geometry.normal ) ) * 0.2;
#endif`;
  }
  // Sun shadows with soft edges: sharp where a thing touches the ground, softer the further away it is. The few samples turn a
  // little every frame and the smoothing in post.js adds them up, so this costs less than the built-in version.
  function softShadow(hi) {
    const C = THREE.ShaderChunk, rep = (k, a, b) => { if (!C[k].includes(a)) console.warn('softShadow: ' + k); C[k] = C[k].replace(a, b); };
    rep('lights_fragment_begin', 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ],', 'directLight.color *= ( receiveShadow && dot( geometry.normal, directLight.direction ) > 0.0 ) ? sunShadow( directionalShadowMap[ i ],');
    rep('shadowmap_pars_fragment', '\tfloat texture2DCompare(', `\tfloat sunShadow( sampler2D m, vec2 sz, float bias, float turn, vec4 s ) {
		s.xyz /= s.w; s.z += bias; vec2 e = min( s.xy, 1.0 - s.xy ); float edge = min( e.x, e.y ); if ( edge <= 0.0 || s.z > 1.0 ) return 1.0;
		float a = ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) + turn ) * 6.2831853, sh = 0.0, r = ${hi ? '0.0' : '1.7'};
		vec2 d = vec2( cos( a ), sin( a ) );${hi ? `
		float b = 0.0, n = 0.0; for ( int i = 0; i < 3; i ++ ) { d = mat2( - 0.5, 0.8660254, - 0.8660254, - 0.5 ) * d; float z = unpackRGBAToDepth( textureLod( m, s.xy + d * ( 2.0 + 2.2 * float( i ) ) / sz, 0.0 ) ); if ( z < s.z ) { b += z; n += 1.0; } }
		if ( n > 0.0 ) r = clamp( ( s.z - b / n ) * 110.0, 0.0, 6.5 ); r += 1.1;` : ''}
		for ( int i = 0; i < ${hi ? 5 : 4}; i ++ ) { d = mat2( - 0.7373688, 0.6754903, - 0.6754903, - 0.7373688 ) * d; sh += step( s.z - r * 0.00002, unpackRGBAToDepth( textureLod( m, s.xy + d * r * sqrt( ( float( i ) + 0.5 ) / ${hi ? '5.0' : '4.0'} ) / sz, 0.0 ) ) ); }
		return mix( 1.0, sh / ${hi ? '5.0' : '4.0'}, smoothstep( 0.0, 0.06, edge ) );
	}
	float texture2DCompare(`);
  }
  // what the camera sees this frame, for things that move. Phones only, everyone else draws the lot because of the shadows.
  const fr = new THREE.Frustum(), frM = new THREE.Matrix4(), frS = new THREE.Sphere();
  G.lookNow = () => { if (G.quality > 0) return; const c = G.camera; c.updateMatrixWorld(); fr.setFromProjectionMatrix(frM.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); };
  G.seen = (p, r, far) => { if (G.quality > 0) return true; if (far && p.distanceToSquared(G.camera.position) > far * far) return false; frS.center.copy(p); frS.radius = r; return fr.intersectsSphere(frS); };
  // only send the part of an instanced mesh that is in use to the graphics chip
  G.upload = (m, ...more) => { const n = m.count; if (!n) return; for (const a of [m.instanceMatrix, m.instanceColor, ...more]) if (a) { a.updateRange.count = n * a.itemSize; a.needsUpdate = true; } };

  // ---------- renderer / scene ----------
  G.initRenderer = function () {
    const canvas = document.getElementById('c');
    const hi = G.quality > 0; cheapLight(hi);
    const r = new THREE.WebGLRenderer({ canvas, antialias: G.isMobile && !window.WebGL2RenderingContext, powerPreference: 'high-performance', stencil: false });
    G.vw = innerWidth; G.vh = innerHeight; // asking the browser for these every frame makes it lay out the page again
    const dpr = devicePixelRatio || 1, area = Math.max(1, innerWidth * innerHeight);
    G.renderer = r; if (G.post && !G.soft) G.post.init(); const post = G.post && G.post.on;
    if (post) {
      // outPR: dots per point on the screen. basePR: how many of them are drawn freshly each frame, post.js fills in the rest from the frames before.
      G.outPR = G.isMobile ? Math.min(dpr, 1.75, Math.max(1, Math.sqrt(2.2e6 / area))) : Math.min(dpr, hi ? 1.25 : 1);
      G.basePR = G.isMobile ? Math.min(G.outPR, hi ? 1.3 : 1.15, Math.max(0.9, Math.sqrt(1.1e6 / area))) : Math.min(G.outPR, hi ? 1 : 0.85);
    } else G.outPR = G.basePR = G.isMobile ? Math.min(dpr, 1.6, Math.max(1, Math.sqrt(2.2e6 / area))) : Math.min(dpr, 1.15);
    if (G.soft) G.outPR = G.basePR = Math.min(dpr, Math.sqrt(6e4 / area));
    G.pr = G.basePR;
    r.setPixelRatio(G.outPR);
    r.setSize(innerWidth, innerHeight);
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; // post.js does it otherwise
    r.toneMappingExposure = 1.05;
    G.shadows = !!post; r.shadowMap.enabled = G.shadows; if (G.shadows) softShadow(hi);
    r.shadowMap.type = THREE.BasicShadowMap; // softened in softShadow
    const s = G.scene = new THREE.Scene();
    G.camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 1200);
    G.camera.rotation.order = 'YXZ';
    s.fog = new THREE.Fog(0xbfd0de, 70, 460);
    G.hemi = new THREE.HemisphereLight(0xdfe6ee, 0x9a8b76, 0.6); s.add(G.hemi);
    const sun = G.sun = new THREE.DirectionalLight(0xfff0d8, 3);
    const SR = G.shadowR = hi ? 62 : 36, SM = hi ? 2048 : 1024;
    if (G.shadows) {
      sun.castShadow = true; sun.shadow.mapSize.set(SM, SM);
      const c = sun.shadow.camera; c.left = -SR; c.right = SR; c.top = SR; c.bottom = -SR; c.near = 1; c.far = 420;
      sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.07;
      // the blocks that throw shadows are separate meshes that only exist for the shadow map, see W.casters
      const um = sun.shadow.updateMatrices; sun.shadow.updateMatrices = function (l) { G.world.casters(true); um.call(this, l); };
    }
    s.add(sun); s.add(sun.target);
    G.sunDir = new V(0.45, 0.8, 0.3).normalize();
    const skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color(0x2f6db5) }, hor: { value: new THREE.Color(0xbfd0de) }, sunDir: { value: G.sunDir }, sunCol: { value: new THREE.Color(0xfff2cc) }, night: { value: 0 }, cover: { value: 0.45 }, tm: { value: 0 }, disc: { value: 1 } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position.z = gl_Position.w*0.999999; }',
      fragmentShader: `uniform vec3 top,hor,sunCol,sunDir; uniform float night,cover,tm,disc; varying vec3 vD;
        float h3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}
        float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
        float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
        float fbm(vec2 p){float a=0.5,s=0.0;for(int i=0;i<${hi ? 5 : 3};i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=0.5;}return s;}
        float fb2(vec2 p){return ${hi ? 'fbm(p)' : '0.5*vn(p)+0.19'};}
        void main(){ vec3 d=normalize(vD); float y=max(d.y,0.0); vec3 c=mix(hor,top,pow(y,0.5));
          float s=max(dot(d,sunDir),0.0);
          vec3 q=floor(d*260.0); c+=vec3(step(0.9972,h3(q))*h3(q+3.0)*night*smoothstep(0.02,0.25,d.y))*0.8;
          c+=sunCol*(pow(s,8.0)*0.10+pow(s,90.0)*0.35)*(1.0-night*0.85)*disc;
          float dsc=mix(smoothstep(0.9992,0.9996,s)*22.0, smoothstep(0.9988,0.9991,s)*2.4*(0.75+0.25*vn(d.xy*90.0)), step(0.5,night));
          float cl=0.0; 
          if(d.y>${G.soft ? '2.0' : '0.015'}){ vec2 p=d.xz/(d.y+0.14)*1.25+vec2(tm*0.006,tm*0.003); float n=fbm(p), th=mix(0.72,0.24,cover);
            cl=smoothstep(th,th+0.26,n)*smoothstep(0.015,0.16,d.y);
            float l=clamp((n-fb2(p+normalize(sunDir.xz+0.001)*0.16))*2.6+0.55,0.0,1.0);
            vec3 lit=mix(hor*0.55+top*0.12, sunCol*mix(1.15,0.10,night)+hor*0.25, l); lit=mix(lit,hor*0.6,smoothstep(0.6,1.0,cover)*0.75);
            c=mix(c,lit,cl*0.92); }
          c+=sunCol*dsc*(1.0-cl)*disc*step(0.0,d.y); if(d.y<0.0) c=hor*mix(0.9,0.45,smoothstep(0.0,-0.3,d.y));
          gl_FragColor=vec4(c,1.0);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }`,
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    G.sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 14), skyMat);
    G.sky.renderOrder = 1; G.sky.frustumCulled = false; s.add(G.sky); // drawn after the city so hidden sky costs nothing
    // reflection and ambient light captured from the live sky, refreshed when the sky changes
    const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 14), skyMat));
    let pm = null, envRT = null; const lastE = new THREE.Color(-9, 0, 0); let envT = 0;
    G.refreshEnv = function (dt, force) {
      if (!hi) return; // phones light with G.hemi
      envT -= dt; if (!force && envT > 0) return;
      const e = G.env; const d = Math.abs(e.hor.r - lastE.r) + Math.abs(e.hor.g - lastE.g) + Math.abs(e.hor.b - lastE.b);
      if (!force && d < 0.05) return;
      envT = 1.5; lastE.copy(e.hor);
      try {
        if (!pm) pm = new THREE.PMREMGenerator(r);
        const dv = skyMat.uniforms.disc.value; skyMat.uniforms.disc.value = 0.25;
        const rt = pm.fromScene(es, 0, 0.1, 100); skyMat.uniforms.disc.value = dv;
        if (envRT) envRT.dispose(); envRT = rt; G.scene.environment = rt.texture;
      } catch (er) { pm = null; envT = 1e9; }
    };
    G.envBase = { top: new THREE.Color(0x2a64b4), hor: new THREE.Color(0xb4cbe0), topN: new THREE.Color(0x070d1e), horN: new THREE.Color(0x1d2940), topS: new THREE.Color(0x3a4f86), horS: new THREE.Color(0xf09a5c), sun: new THREE.Color(0xfff0dc), sunS: new THREE.Color(0xff9348), sunN: new THREE.Color(0x8fa6dc) };
    G.env = { top: G.envBase.top.clone(), hor: G.envBase.hor.clone(), sunCol: G.envBase.sun.clone(), night: 0, fogNear: 40, fogFar: 460, wet: 0, snow: 0, cover: 0.45 };
    G.exposure = 1; G.tod = 0.1; // time of day: 0 sunrise, 0.36 noon, 0.72 sunset, rest is night
    addEventListener('resize', G.onResize);
  };
  // Draw one of everything behind the loading screen. Otherwise the graphics chip prepares each effect the first time it shows up, and the game freezes for a moment.
  const warm = [], A1 = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false };
  const keep = [[THREE.MeshBasicMaterial, A1], [THREE.MeshBasicMaterial, {}], [THREE.MeshBasicMaterial, { transparent: true, opacity: 0.9 }], [THREE.MeshStandardMaterial, {}], [THREE.MeshStandardMaterial, { flatShading: true }], [THREE.MeshStandardMaterial, { transparent: true, opacity: 0.85 }]];
  G.warmUp = function () {
    if (G.soft) return G.survive.init(); // without a graphics chip this takes many seconds: there, every surface is prepared when it is first needed
    const undo = [], g0 = new THREE.BoxGeometry(1, 1, 1); G.survive.init();
    // the kinds of surface that disasters and gadgets make later on; kept so that the prepared versions are not thrown away
    const kinds = keep.map(([T, o]) => new THREE.Mesh(g0, new T(o))); warm.push(...kinds); for (const k of kinds) { k.castShadow = k.receiveShadow = false; G.scene.add(k); }
    G.scene.traverse(o => {
      const g = o.geometry, r = g && g.drawRange, q = [o, o.visible, o.frustumCulled, o.count, r, r && r.count]; undo.push(q);
      o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh) o.count = 1; if (r && r.count === 0) r.count = 3;
    });
    try { G.post.render(); } catch (e) { console.warn(e); }
    for (const k of kinds) G.scene.remove(k);
    for (const [o, v, f, n, r, c] of undo) { o.visible = v; o.frustumCulled = f; if (o.isInstancedMesh) o.count = n; if (r) r.count = c; }
  };
  G.onResize = function () {
    G.vw = innerWidth; G.vh = innerHeight; G.camera.aspect = G.vw / G.vh; G.camera.updateProjectionMatrix();
    G.renderer.setSize(innerWidth, innerHeight);
    if (G.fx && G.fx.onResize) G.fx.onResize();
  };
  G.setPixelRatio = function (pr) { G.pr = pr; if (G.post && G.post.on) { if (G.fx && G.fx.onResize) G.fx.onResize(); return; } G.renderer.setPixelRatio(pr); G.onResize(); };

  const PI = Math.PI; THREE.Color.prototype.addScaledColor = function (c, k) { this.r += c.r * k; this.g += c.g * k; this.b += c.b * k; return this; };
  const tcA = new THREE.Color(), tcB = new THREE.Color(), sLook = new V(), sR = new V(), sU = new V();
  G.DAY = 480; // seconds for a full day
  let eN = 0, eT = 0;
  G.updateEnv = function (dt) {
    // light and sky drift so slowly that phones only work them out every third frame: every change has to be sent to every kind of surface
    if (G.quality < 1) { eT += dt; if (eN++ % 3 && dt) { G.sky.position.copy(G.camera.position); if (G.world.u) G.world.u.uTime.value = G.time; return; } dt = eT; eT = 0; }
    const m = G.mods, e = G.env, b = G.envBase;
    G.tod = (G.tod + dt / G.DAY) % 1;
    const DL = 0.72, isDay = G.tod < DL, ang = isDay ? G.tod / DL * Math.PI : Math.PI * (G.tod - DL) / (1 - DL);
    const el = Math.sin(ang); // height of the sun by day or the moon by night
    const natN = isDay ? 1 - G.clamp((el + 0.06) / 0.16, 0, 1) : 1, dusk = (isDay ? 1 - G.clamp((el - 0.05) / 0.42, 0, 1) : 0) * (1 - natN * 0.6);
    G.sunDir.set(Math.cos(ang) * 0.85, Math.max(0.07, el * 0.95), 0.42).normalize();
    e.night = G.damp(e.night, Math.max(m.night, natN), 1.8, dt);
    tcA.copy(b.top).lerp(b.topS, dusk).lerp(b.topN, e.night); if (m.skyTop) tcA.lerp(m.skyTop, 0.85);
    tcB.copy(b.hor).lerp(b.horS, dusk).lerp(b.horN, e.night); if (m.skyHor) tcB.copy(m.skyHor).multiplyScalar(1 - 0.75 * e.night);
    const k = 1 - Math.exp(-1.8 * dt);
    e.top.lerp(tcA, k); e.hor.lerp(tcB, k);
    e.cover = G.damp(e.cover, G.clamp(0.42 + m.cloud + m.rain * 0.45 + m.snow * 0.5, 0, 1), 0.6, dt);
    e.wet = G.damp(e.wet, m.rain > 0.05 ? 1 : 0, m.rain > 0.05 ? 0.35 : 0.06, dt);
    e.snow = G.damp(e.snow, m.snow > 0.05 ? 1 : 0, 0.15, dt);
    const u = G.sky.material.uniforms;
    u.top.value.copy(e.top); u.hor.value.copy(e.hor); u.night.value = e.night; u.cover.value = e.cover; u.tm.value += dt; u.sunCol.value.copy(e.sunCol); u.disc.value = 1 - G.clamp((e.cover - 0.6) * 2.4, 0, 1);
    const fc = m.fogCol ? tcA.copy(m.fogCol).multiplyScalar(1 - 0.75 * e.night) : tcA.copy(e.hor);
    G.scene.fog.color.lerp(fc, k);
    e.fogNear = G.damp(e.fogNear, Math.min(40, m.fogNear), 1.5, dt); e.fogFar = G.damp(e.fogFar, m.fogFar, 1.5, dt);
    G.scene.fog.near = e.fogNear; G.scene.fog.far = e.fogFar;
    tcB.copy(b.sun).lerp(b.sunS, dusk).lerp(b.sunN, e.night); if (m.sunCol) tcB.copy(m.sunCol);
    e.sunCol.lerp(tcB, k);
    G.sun.color.copy(e.sunCol);
    const edge = G.clamp(el * 5, 0, 1), dull = 1 - 0.8 * G.clamp((e.cover - 0.45) * 1.9, 0, 1);
    G.sun.intensity = (isDay || m.night > 0.5 ? 1 : edge) * G.lerp(3.3 * Math.max(0.25, edge), 0.55, e.night) * dull;
    G.hemi.intensity = G.lerp(1.05, 0.42, e.night);
    if (G.quality < 1) { // add what the sky texture would have given
      const h = G.hemi, k = h.intensity; if (!h.userData.s) h.userData = { s: h.color.clone(), g: h.groundColor.clone() };
      h.color.copy(h.userData.s).multiplyScalar(k).addScaledColor(e.hor, PI * 0.28).addScaledColor(e.top, PI * 0.34);
      h.groundColor.copy(h.userData.g).multiplyScalar(k).addScaledColor(e.hor, PI * 0.36); h.intensity = 1;
    }
    G.exposure = G.lerp(0.86, 1.6, e.night) * (G.quality > 0 ? 1 : 0.85);
    G.renderer.toneMappingExposure = G.exposure;
    const wu = G.world && G.world.u;
    if (wu) { wu.uNight.value = G.clamp((e.night - 0.1) * 1.25, 0, 1); wu.uWet.value = e.wet; wu.uRain.value = Math.min(1, m.rain * 1.5); wu.uHor.value.copy(e.hor); wu.uTop.value.copy(e.top); wu.uSnow.value = e.snow; wu.uTime.value = G.time; wu.uWind.value = 0.2 + m.breeze * 0.5 + Math.min(1.6, m.wind.length() * 0.06) + m.rain * 0.25; }
    if (G.world && G.world.lampMat) G.world.lampMat.emissiveIntensity = 0.15 + e.night * 7;
    if (G.world && G.world.signMat) G.world.signMat.color.setScalar(0.6 + e.night * 2.2);
    // shadow box follows the camera target, snapped to whole texels so shadows do not crawl
    const t = G.camTarget || G.camera.position; sLook.copy(t);
    if (Gstate() === 'play') { const k = G.shadowR * 0.42; sLook.x += Math.sin(G.game.camYaw) * k; sLook.z += Math.cos(G.game.camYaw) * k; }
    sR.crossVectors(G.UP, G.sunDir).normalize(); sU.crossVectors(G.sunDir, sR);
    const tx = 2 * G.shadowR / G.sun.shadow.mapSize.x, px = sLook.dot(sR), py = sLook.dot(sU); sLook.addScaledVector(sR, Math.round(px / tx) * tx - px).addScaledVector(sU, Math.round(py / tx) * tx - py);
    G.sun.position.copy(sLook).addScaledVector(G.sunDir, 200); G.sun.target.position.copy(sLook); if (G.shadows && G.world.cast) G.world.cast(sLook, sR, sU);
    G.sky.position.copy(G.camera.position);
    G.refreshEnv(dt);
  };
  const Gstate = () => G.state;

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
  const lastT = {}; let calls = 6, callT = 0;
  function out(pos, vol) {
    const ctx = A.ctx; let g = vol, pan = 0;
    if (pos) {
      const cam = G.camera.position, dx = pos.x - cam.x, dy = pos.y - cam.y, dz = pos.z - cam.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      g = vol / (1 + d * 0.035 + d * d * 0.0015);
      if (g < (G.isMobile ? 0.03 : 0.012)) return null;
      // phones: about a dozen sounds a second around you are plenty, your own always play
      if (G.isMobile) { calls = Math.min(6, calls + (ctx.currentTime - callT) * 12); callT = ctx.currentTime; if (calls < 1) return null; calls--; }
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
      case 'horn': tone(d, t, 0.45, 'square', 392 * pitch, 390 * pitch, 0.13); tone(d, t, 0.45, 'square', 494 * pitch, 492 * pitch, 0.13); break;
      case 'metal': tone(d, t, 0.28, 'triangle', 620 * pitch, 560, 0.35); tone(d, t, 0.2, 'square', 1330 * pitch, 1250, 0.08); noise(d, t, 0.12, 'bandpass', 2400, 900, 1, 0.8); break;
      case 'scream': { const f = 620 * pitch; tone(d, t, 0.55, 'sawtooth', f, f * 1.35, 0.16); tone(d, t, 0.55, 'triangle', f * 1.5, f * 2, 0.12); break; }
      case 'door': noise(d, t, 0.1, 'lowpass', 900, 200, 1, 1.2); tone(d, t + 0.02, 0.09, 'sine', 130, 70, 0.7); break;
      case 'skid': noise(d, t, 0.28, 'bandpass', 1500 + Math.random() * 500, 1200, 6, 1.3); break;
      case 'crash': noise(d, t, 0.6, 'lowpass', 3600, 200, 0.7, 2); tone(d, t, 0.3, 'square', 170, 60, 0.35); noise(d, t + 0.06, 0.5, 'highpass', 3800, 2400, 1, 0.7); break;
      case 'step': noise(d, t, 0.06, 'bandpass', (700 + Math.random() * 300) * pitch, 300, 1.2, 0.8); tone(d, t, 0.05, 'sine', 95 * pitch, 55, 0.4); break;
      case 'stepwet': noise(d, t, 0.11, 'bandpass', 1700 + Math.random() * 600, 600, 1, 0.7); break;
      case 'chirp': for (let i = 0; i < 2 + Math.random() * 3; i++) { const f = 2600 * pitch + Math.random() * 500; tone(d, t + i * 0.11, 0.07, 'sine', f, f * 1.35, 0.12); } break;
      case 'cricket': for (let i = 0; i < 7; i++) tone(d, t + i * 0.055, 0.03, 'sine', 4300, 4350, 0.07); break;
      case 'siren': for (let i = 0; i < 2; i++) { tone(d, t + i * 0.9, 0.5, 'triangle', 640 * pitch, 1150 * pitch, 0.13); tone(d, t + 0.45 + i * 0.9, 0.5, 'triangle', 1150 * pitch, 640 * pitch, 0.13); } break;
      case 'flap': for (let i = 0; i < 9; i++) noise(d, t + i * 0.07 + Math.random() * 0.03, 0.05, 'bandpass', 900, 500, 1, 0.5); break;
      case 'glass': noise(d, t, 0.5, 'highpass', 4200, 2600, 1, 0.9); tone(d, t, 0.2, 'triangle', 2600, 1700, 0.15); break;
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
      case 'clap': noise(d, t, 0.05, 'bandpass', 1500 * pitch, 900, 1.1, 1.5); noise(d, t + 0.012, 0.07, 'bandpass', 2300 * pitch, 1200, 0.9, 0.7); break;
      case 'drum': tone(d, t, 0.16, 'sine', 150, 42, 1.1); break;
      case 'hat': noise(d, t, 0.05, 'highpass', 7000, 5000, 1, 0.6); break;
      case 'strum': for (const [k, w] of [[1, 0], [1.5, 0.012], [2, 0.024]]) tone(d, t + w, 0.22, 'sawtooth', 147 * pitch * k, 146 * pitch * k, 0.16); break;
      case 'servo': tone(d, t, 0.1, 'square', 260 * pitch, 420 * pitch, 0.12); break;
      case 'ha': tone(d, t, 0.13, 'sawtooth', 300 * pitch, 190 * pitch, 0.16); noise(d, t, 0.09, 'bandpass', 1100 * pitch, 700, 2, 0.35); break;
      case 'sob': tone(d, t, 0.3, 'triangle', 420 * pitch, 250 * pitch, 0.22); noise(d, t + 0.3, 0.14, 'bandpass', 1300, 2000, 2, 0.18); break;
      case 'whoo': tone(d, t, 0.4, 'triangle', 420 * pitch, 760 * pitch, 0.26); tone(d, t, 0.4, 'sawtooth', 420 * pitch, 760 * pitch, 0.05); break;
      case 'roar': tone(d, t, 0.8, 'sawtooth', 190 * pitch, 85 * pitch, 0.3); noise(d, t, 0.8, 'bandpass', 700, 280, 1.5, 0.8); break;
      case 'cluck': for (let i = 0; i < 3; i++) tone(d, t + i * 0.12, 0.07, 'square', (i === 2 ? 900 : 560) * pitch, 480 * pitch, 0.12); break;
      case 'snore': noise(d, t, 1.1, 'bandpass', 180, 420, 3, 0.9); tone(d, t + 1.5, 0.7, 'sine', 900, 520, 0.05); break;
      case 'kiss': noise(d, t, 0.06, 'bandpass', 2600, 3800, 4, 0.8); tone(d, t + 0.05, 0.07, 'sine', 800, 1700, 0.2); break;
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
  const I = G.input = { keys: {}, pressed: new Set(), mdx: 0, mdy: 0, fire: false, fireJust: false, aim: false, locked: false, joy: { x: 0, y: 0 }, typing: false, free: !!G.arena, wheel: 0, tJump: false, tJumpJust: false };
  I.just = c => I.pressed.has(c);
  I.endFrame = () => { I.pressed.clear(); I.mdx = 0; I.mdy = 0; I.wheel = 0; I.fireJust = false; I.tJumpJust = false; };
  G.initInput = function () {
    const cv = document.getElementById('c');
    const inField = e => I.typing || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)); // never steal keys from a text box
    addEventListener('keydown', e => {
      if (inField(e)) return;
      if (!I.keys[e.code]) I.pressed.add(e.code);
      I.keys[e.code] = true;
      if (G.state === 'play' && ['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => { I.keys[e.code] = false; });
    addEventListener('blur', () => { I.keys = {}; I.fire = false; I.aim = false; });
    cv.addEventListener('mousedown', e => {
      if (G.isMobile) return;
      G.initAudio();
      if (I.free && (G.state !== 'play' || G.ui.anyPanel())) return;
      if (G.state === 'play' && !I.locked && !I.free && !G.ui.anyPanel()) { try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => { }); } catch (er) { } return; }
      if (e.button === 0) { I.fire = true; I.fireJust = true; }
      if (e.button === 2) I.aim = true;
    });
    addEventListener('mouseup', e => { if (e.button === 0) I.fire = false; if (e.button === 2) I.aim = false; });
    // free: the page may not catch the mouse (IU Arena). Moving it looks around, and resting it near the left or right edge keeps turning.
    const looking = () => I.locked || (I.free && !G.isMobile && G.state === 'play' && !G.ui.anyPanel()); let ex = 0.5;
    addEventListener('mousemove', e => { ex = e.clientX / innerWidth; if (looking()) { I.mdx += e.movementX || 0; I.mdy += e.movementY || 0; } });
    document.addEventListener('mouseleave', () => { ex = 0.5; });
    I.edge = dt => { if (!I.free || I.locked || !looking()) return; const k = ex < 0.12 ? (ex - 0.12) / 0.12 : ex > 0.88 ? (ex - 0.88) / 0.12 : 0; I.mdx += k * 1100 * dt; };
    addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { if (looking()) I.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { I.locked = document.pointerLockElement === cv; if (!I.locked) { I.fire = false; I.aim = false; } });
  };
})(window.G);
