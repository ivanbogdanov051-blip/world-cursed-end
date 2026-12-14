'use strict';
// HDR post-processing: contact shading (SSAO), sun shafts, bloom, filmic tone mapping, then smoothing over time.
// The city is drawn at a moderate size (G.pr) from a point that shifts by a fraction of a dot every frame. The last step (TAA)
// follows every surface back to the previous pictures and adds them up at the full size of the screen (G.outPR). That gives
// smooth edges and fine detail without drawing more dots. Level 1-3 are optional extras that drop when the frame rate is low.
(function (G) {
  const P = G.post = { on: false, level: 0 };
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const mk = (uniforms, fs) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: 'precision highp sampler2D;\nvarying vec2 vUv;\n' + fs, depthTest: false, depthWrite: false, toneMapped: false });
  const U = v => ({ value: v });
  let scene, cam, quad, rtS, rtAO, rtL, rtGod, rtB = [], rtU = [], mAO, mDown, mUp, mGod, mComp, mTaa, mFx, rtH, hi = 0, n = 0, tick = 0, W = 0, H = 0, OW = 0, OH = 0;
  // small shifts inside one dot, spread evenly (Halton sequence)
  const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }, JIT = Array.from({ length: 16 }, (_, i) => [hal(i + 1, 2) - 0.5, hal(i + 1, 3) - 0.5]);
  const M = () => new THREE.Matrix4(), vpNow = M(), vpOld = M(), inv = M(), camOld = new THREE.Vector3(1e9, 0, 0), pNow = new THREE.Vector3(), pOld = new THREE.Vector3(), mv = new THREE.Vector4(); let who = null, stOld = '';
  let NB = 4;

  // can this device draw into the kind of picture we need?
  function works(r) {
    const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: false }); t.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); let ok = false;
    try { r.setRenderTarget(t); const g = r.getContext(); ok = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE; } catch (e) { }
    r.setRenderTarget(null); t.depthTexture.dispose(); t.dispose(); return ok;
  }
  P.init = function () {
    const r = G.renderer; if (!r.capabilities.isWebGL2 || !works(r)) return;
    const lite = G.quality < 1; P.on = true; P.level = P.cap = 3; if (lite) NB = 2;
    scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = quad.matrixAutoUpdate = scene.matrixWorldAutoUpdate = cam.matrixWorldAutoUpdate = false; scene.add(quad);
    const hdr = (o) => new THREE.WebGLRenderTarget(4, 4, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }, o));
    rtS = hdr({ depthBuffer: true }); rtS.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    rtAO = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); rtL = hdr(); rtGod = hdr(); rtH = [hdr(), hdr()];
    for (let i = 0; i < NB; i++) { rtB.push(hdr()); rtU.push(hdr()); }
    mAO = mk({ tD: U(rtS.depthTexture), res: U(new THREE.Vector2()), tanH: U(new THREE.Vector2()), nf: U(new THREE.Vector2()), fr: U(0) }, `
      uniform sampler2D tD; uniform vec2 res, tanH, nf; uniform float fr;
      float lz(vec2 uv){ float d = texture2DLodEXT(tD, uv, 0.0).x; return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }
      vec3 vp(vec2 uv){ float z = lz(uv); return vec3((uv*2.0-1.0)*tanH*z, -z); }
      void main(){
        vec3 p = vp(vUv); float z = -p.z;
        if(z > 120.0){ gl_FragColor = vec4(1.0); return; }
        vec2 px = 1.0/res;
        vec3 r = vp(vUv+vec2(px.x,0.0))-p, l = p-vp(vUv-vec2(px.x,0.0)), u = vp(vUv+vec2(0.0,px.y))-p, d = p-vp(vUv-vec2(0.0,px.y));
        vec3 n = normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(u.z)<abs(d.z)?u:d));
        float a = fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056,0.00583715)))+fr)*6.2831;
        float R = 0.85, sr = min(R/(z*tanH.y*2.0), 0.16), occ = 0.0;
        for(int i=0;i<7;i++){
          float k = (float(i)+0.6)/7.0, an = a+float(i)*2.4;
          vec2 o = vec2(cos(an),sin(an))*sr*k; o.x *= tanH.y/tanH.x;
          vec3 v = vp(vUv+o)-p; float vv = dot(v,v);
          occ += max(0.0, dot(v,n)/sqrt(vv+0.0001)-0.12) * smoothstep(R*R*2.2, 0.0, vv);
        }
        float ao = 1.0-clamp(occ/7.0*2.1,0.0,0.85);
        gl_FragColor = vec4(mix(ao,1.0,smoothstep(60.0,120.0,z)));
      }`);
    mDown = mk({ t: U(null), px: U(new THREE.Vector2()), first: U(0) }, `
      uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 ok(vec3 c){ return (c.r >= 0.0 && c.r < 6e4 && c.g >= 0.0 && c.g < 6e4 && c.b >= 0.0 && c.b < 6e4) ? c : vec3(0.0); } // one broken pixel must not spread into a black square
      vec3 s(vec2 o){ vec3 c = min(ok(texture2D(t, vUv+o*px).rgb), vec3(24.0)); if(first>0.5){ float l = max(c.r,max(c.g,c.b)); c *= smoothstep(${lite ? '1.8,3.4' : '1.1,2.6'},l); } return c; }
      void main(){ vec3 c = s(vec2(0.0))*0.5 + (s(vec2(-1.0,-1.0))+s(vec2(1.0,-1.0))+s(vec2(-1.0,1.0))+s(vec2(1.0,1.0)))*0.125; gl_FragColor = vec4(c,1.0); }`);
    mUp = mk({ t: U(null), lo: U(null), px: U(new THREE.Vector2()) }, `
      uniform sampler2D t, lo; uniform vec2 px;
      void main(){ vec3 c = texture2D(t,vUv).rgb; vec3 b = texture2D(lo,vUv).rgb*0.4;
        b += (texture2D(lo,vUv+vec2(px.x,px.y)).rgb+texture2D(lo,vUv+vec2(-px.x,px.y)).rgb+texture2D(lo,vUv+vec2(px.x,-px.y)).rgb+texture2D(lo,vUv-px).rgb)*0.15;
        gl_FragColor = vec4(c+b,1.0); }`);
    mGod = mk({ t: U(null), tD: U(rtS.depthTexture), sun: U(new THREE.Vector2()) }, `
      uniform sampler2D t, tD; uniform vec2 sun; vec3 ok(vec3 c){ return (c.r >= 0.0 && c.r < 6e4 && c.g >= 0.0 && c.g < 6e4 && c.b >= 0.0 && c.b < 6e4) ? c : vec3(0.0); }
      void main(){ vec2 d = (sun-vUv)/14.0; float j = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(0.06711056,0.00583715)))); vec2 uv = vUv+d*j; vec3 c = vec3(0.0); float w = 1.0;
        for(int i=0;i<14;i++){ vec2 q = clamp(uv,0.0,1.0); if(texture2DLodEXT(tD,q,0.0).x > 0.9999){ float e = length((q-sun)*vec2(1.7,1.0)); c += min(ok(texture2DLodEXT(t,q,0.0).rgb),vec3(6.0))*w*smoothstep(0.75,0.0,e); } w *= 0.93; uv += d; }
        gl_FragColor = vec4(c/14.0,1.0); }`);
    mComp = mk({ t: U(null), tAO: U(null), tB: U(null), tG: U(null), px: U(new THREE.Vector2()), exposure: U(1), ao: U(1), bl: U(1), god: U(0), sat: U(1.04), tD: U(null), tanH: U(new THREE.Vector2()), nf: U(new THREE.Vector2()), sunV: U(new THREE.Vector3()), upV: U(new THREE.Vector3()), sunC: U(new THREE.Color()), hazeC: U(new THREE.Color()), haze: U(0.0016), camY: U(2) }, `
      uniform sampler2D t, tAO, tB, tG; uniform vec2 px; uniform float exposure, ao, bl, god, sat, haze, camY; uniform sampler2D tD; uniform vec2 tanH, nf; uniform vec3 sunV, upV, sunC, hazeC;
      vec3 ok(vec3 c){ return (c.r >= 0.0 && c.r < 6e4 && c.g >= 0.0 && c.g < 6e4 && c.b >= 0.0 && c.b < 6e4) ? c : vec3(0.0); }
      vec3 fit(vec3 v){ vec3 a = v*(v+0.0245786)-0.000090537; vec3 b = v*(0.983729*v+0.4329510)+0.238081; return a/b; }
      void main(){
        vec3 c = ok(texture2D(t,vUv).rgb); float dist;
        if(ao>0.01){ float o = (texture2D(tAO,vUv+px*vec2(-1.0,-1.0)).r+texture2D(tAO,vUv+px*vec2(1.0,-1.0)).r+texture2D(tAO,vUv+px*vec2(-1.0,1.0)).r+texture2D(tAO,vUv+px*vec2(1.0,1.0)).r)*0.25;
          float l = max(c.r,max(c.g,c.b)); c *= mix(1.0, mix(o,1.0,smoothstep(1.5,4.0,l)), ao); }
        // air: haze that thins out with height and glows towards the sun
        { float dp = texture2DLodEXT(tD,vUv,0.0).x, z = nf.x*nf.y/(nf.y-dp*(nf.y-nf.x)); dist = z; vec3 r = vec3((vUv*2.0-1.0)*tanH,-1.0); float ln = length(r); r /= ln; float ds = min(z*ln, 420.0), ry = dot(r,upV), h0 = exp(-max(camY,0.0)*0.03); float f = 0.03*ry; float od = haze*h0*(abs(f) > 1e-5 ? (1.0-exp(-ds*f))/f : ds); float a = 1.0-exp(-od); float s = max(dot(r,sunV),0.0); if(dp < 0.99999) c = mix(c, hazeC, a*0.75); c += sunC*(pow(s,6.0)*0.75+pow(s,40.0)*0.5+0.06)*a; }
        if(bl>0.01) c += texture2D(tB,vUv).rgb*0.11*bl;
        if(god>0.001) c += texture2D(tG,vUv).rgb*god;
        c *= exposure/0.6;
        c = mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777)*c; c = fit(c);
        c = mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602)*c;
        c = clamp(c,0.0,1.0); float g = dot(c,vec3(0.2126,0.7152,0.0722)); c = clamp(mix(vec3(g),c,sat),0.0,1.0); c = mix(c*vec3(0.99,1.0,1.015), c*vec3(1.02,1.0,0.965), smoothstep(0.05,0.75,g)); // cool shadows, warm light
        c = mix(c*12.92, 1.055*pow(max(c,vec3(0.0)),vec3(0.41666))-0.055, step(0.0031308,c));
        gl_FragColor = vec4(c, dist); // the distance goes along for the last step
      }`);
    mTaa = mk({ t: U(null), tH: U(null), sz: U(new THREE.Vector2()), osz: U(new THREE.Vector2()), jit: U(new THREE.Vector2()), rp: U(new THREE.Matrix4()), pd: U(new THREE.Vector4()), plV: U(new THREE.Vector4()), plH: U(0), upV: U(new THREE.Vector3()), tanH: U(new THREE.Vector2()), nf: U(new THREE.Vector2()), low: U(1), fp: U(0) }, `
      uniform sampler2D t, tH; uniform vec2 sz, osz, jit, tanH, nf; uniform mat4 rp; uniform vec4 pd, plV; uniform vec3 upV; uniform float plH, low, fp;
      vec3 yc(vec3 c){ return vec3(dot(c,vec3(0.25,0.5,0.25)), 0.5*(c.r-c.b), dot(c,vec3(-0.25,0.5,-0.25))); }
      vec3 rgb(vec3 c){ float k = c.x-c.z; return vec3(k+c.y, c.x+c.z, k-c.y); }
      vec3 old(vec2 uv){ // sharp reading between dots, so that the picture does not smear when you move
        vec2 p = uv*osz, c = floor(p-0.5)+0.5, f = p-c, f2 = f*f, f3 = f2*f;
        vec2 w0 = f2-0.5*(f3+f), w1 = 1.5*f3-2.5*f2+1.0, w3 = 0.5*(f3-f2), w2 = 1.0-w0-w1-w3, w = w1+w2, m = (c+w2/w)/osz, a = (c-1.0)/osz, b = (c+2.0)/osz;
        vec4 s = vec4(texture2D(tH,m).rgb,1.0)*(w.x*w.y) + vec4(texture2D(tH,vec2(a.x,m.y)).rgb,1.0)*(w0.x*w.y) + vec4(texture2D(tH,vec2(b.x,m.y)).rgb,1.0)*(w3.x*w.y) + vec4(texture2D(tH,vec2(m.x,a.y)).rgb,1.0)*(w.x*w0.y) + vec4(texture2D(tH,vec2(m.x,b.y)).rgb,1.0)*(w.x*w3.y);
        return max(s.rgb/s.a, vec3(0.0)); }
      void main(){
        vec2 q = vUv*sz+jit; ivec2 ic = ivec2(floor(q)), mx = ivec2(sz)-1; vec2 d0 = vec2(ic)+0.5-q;
        vec3 sum = vec3(0.0), wide = yc(texture2D(t,q/sz).rgb), m1 = vec3(0.0), m2 = vec3(0.0); float ws = 0.0, z = 1e4;
        for(int i=0;i<5;i++){ ivec2 o5 = i == 0 ? ivec2(0) : i < 3 ? ivec2(i*2-3,0) : ivec2(0,i*2-7); vec4 tx = texelFetch(t, clamp(ic+o5,ivec2(0),mx), 0); vec3 c = yc(tx.rgb); z = min(z,tx.a); vec2 d = d0+vec2(o5); float w = exp(-2.1*dot(d,d)); sum += c*w; ws += w; m1 += c; m2 += c*c; }
        vec3 cur = sum/ws; // the softer one is for places without a usable past: moving things, freshly uncovered walls
        vec2 nd = vUv*2.0-1.0; float dp = (nf.y-nf.x*nf.y/z)/(nf.y-nf.x); vec4 h = (rp*vec4(nd, dp*2.0-1.0, 1.0))*z;
        vec3 e = vec3(nd*tanH*z,-z)-plV.xyz; float up = dot(e,upV); if(abs(up) < plH && dot(e,e)-up*up < plV.w) h -= pd; // you, or your car, moved along with the camera
        vec2 uv = h.xy/h.w*0.5+0.5; if(z < fp) uv = vUv;
        float a = low;
        if(h.w <= 0.0 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) a = 1.0;
        vec3 o = wide;
        if(a < 1.0){
          float mvp = length((uv-vUv)*osz), fast = smoothstep(0.5,14.0,mvp);
          m1 /= 5.0; vec3 sd = sqrt(max(m2/5.0-m1*m1,vec3(0.0)))*mix(1.35,0.95,fast)+0.002; vec3 p = yc(old(uv)), v = (p-m1)/sd; float k = max(abs(v.x),max(abs(v.y),abs(v.z))); if(k > 1.0) p = m1+(p-m1)/k; cur = mix(cur, wide, max(smoothstep(1.0,3.0,k), fast));
          a = max(a, mix(0.045,0.1,exp(-2.1*dot(d0,d0)))*mix(1.0,1.5,fast)); a = max(a, 0.4*smoothstep(1.5,5.0,k));
          o = mix(p,cur,a);
        }
        gl_FragColor = vec4(max(rgb(o),vec3(0.0)), 1.0);
      }`);
    mFx = mk({ t: U(null), tm: U(0) }, `
      uniform sampler2D t; uniform float tm;
      void main(){ float n = fract(52.9829189*fract(dot(gl_FragCoord.xy+tm, vec2(0.06711056,0.00583715))))-0.5; gl_FragColor = vec4(texture2D(t,vUv).rgb+n/160.0, 1.0); }`);
  };

  P.resize = function () {
    const c = G.renderer.domElement;
    if (c.width !== OW || c.height !== OH) { OW = c.width; OH = c.height; for (const h of rtH) h.setSize(OW, OH); n = 0; }
    const iw = Math.max(16, Math.round(G.vw * G.pr)), ih = Math.max(16, Math.round(G.vh * G.pr)); if (iw === W && ih === H) return; W = iw; H = ih;
    const s = (rt, k) => rt.setSize(Math.max(2, Math.round(W / k)), Math.max(2, Math.round(H / k)));
    s(rtS, 1); s(rtL, 1); s(rtAO, 2); s(rtGod, 5);
    for (let i = 0; i < NB; i++) { const k = NB < 4 ? i ? 14 : 4 : 4 << i; s(rtB[i], k); s(rtU[i], k); }
  };
  function pass(mat, target) { quad.material = mat; G.renderer.setRenderTarget(target || null); G.renderer.render(scene, cam); }
  const sv = new THREE.Vector3();

  P.render = function () {
    const r = G.renderer;
    if (!P.on) { r.render(G.scene, G.camera); return; }
    P.resize();
    const c = G.camera, lv = P.level;
    // shift the view by part of a dot for this one picture
    const e0 = c.projectionMatrix.elements, j = JIT[tick++ % 16], e8 = e0[8], e9 = e0[9]; c.updateMatrixWorld(); vpNow.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); e0[8] -= 2 * j[0] / W; e0[9] -= 2 * j[1] / H;
    if (G.sun.castShadow) G.sun.shadow.radius = (tick * 0.61803) % 1; // turns the soft shadow samples, see softShadow in core.js
    r.setRenderTarget(rtS); r.render(G.scene, c); e0[8] = e8; e0[9] = e9; G.world.casters(false);
    const px = mComp.uniforms.px.value;
    if (lv >= 3) {
      mAO.uniforms.res.value.set(rtAO.width, rtAO.height); const th = Math.tan(c.fov * Math.PI / 360);
      mAO.uniforms.tanH.value.set(th * c.aspect, th); mAO.uniforms.nf.value.set(c.near, c.far); mAO.uniforms.fr.value = (tick * 0.61803) % 1; pass(mAO, rtAO);
    }
    let god = 0;
    if (lv >= 2) {
      sv.copy(G.sunDir).multiplyScalar(500).add(c.position).project(c);
      if (sv.z < 1 && Math.abs(sv.x) < 1.5 && Math.abs(sv.y) < 1.5) { god = 0.16 * (1 - G.env.night) * Math.min(1, 2 * (1.5 - Math.max(Math.abs(sv.x), Math.abs(sv.y)))); }
      if (god > 0.005) { mGod.uniforms.t.value = rtS.texture; mGod.uniforms.sun.value.set(sv.x * 0.5 + 0.5, sv.y * 0.5 + 0.5); pass(mGod, rtGod); }
    }
    if (lv >= 1) {
      let src = rtS;
      for (let i = 0; i < NB; i++) { mDown.uniforms.t.value = src.texture; mDown.uniforms.first.value = i ? 0 : 1; mDown.uniforms.px.value.set(1 / src.width, 1 / src.height); pass(mDown, rtB[i]); src = rtB[i]; }
      let lo = rtB[NB - 1];
      for (let i = NB - 2; i >= 0; i--) { mUp.uniforms.t.value = rtB[i].texture; mUp.uniforms.lo.value = lo.texture; mUp.uniforms.px.value.set(1 / lo.width, 1 / lo.height); pass(mUp, rtU[i]); lo = rtU[i]; }
      mComp.uniforms.tB.value = lo.texture;
    }
    const u = mComp.uniforms; u.t.value = rtS.texture; u.tAO.value = rtAO.texture; u.tG.value = rtGod.texture;
    u.exposure.value = G.exposure; u.tD.value = rtS.depthTexture; { const th = Math.tan(c.fov * Math.PI / 360); u.tanH.value.set(th * c.aspect, th); u.nf.value.set(c.near, c.far); sv.copy(G.sunDir).transformDirection(c.matrixWorldInverse); u.sunV.value.copy(sv); sv.set(0, 1, 0).transformDirection(c.matrixWorldInverse); u.upV.value.copy(sv); u.camY.value = c.position.y; const e = G.env; u.sunC.value.copy(e.sunCol).multiplyScalar(0.34 * (1 - 0.75 * e.night) * (1 - 0.7 * G.clamp((e.cover - 0.5) * 2, 0, 1))); u.hazeC.value.copy(G.scene.fog.color); u.haze.value = 0.0016 + (460 - Math.min(460, e.fogFar)) * 0.00002; } u.ao.value = lv >= 3 ? 1 : 0; u.bl.value = lv >= 1 ? 1 : 0; u.god.value = god; px.set(0.5 / rtAO.width, 0.5 / rtAO.height);
    pass(mComp, rtL);
    smooth(c, j); mFx.uniforms.t.value = rtH[hi].texture; mFx.uniforms.tm.value = (tick % 64) * 5.588238;
    pass(mFx, null);
  };
  function smooth(c, j) {
    const u = mTaa.uniforms, p = G.player, play = G.state === 'play' && p, car = play && p.car, me = car || p;
    // a new scene or a jump to somewhere else: start over, old pictures would only smear
    if (c.position.distanceToSquared(camOld) > 36 || stOld !== G.state) n = 0; camOld.copy(c.position); stOld = G.state; n++;
    u.t.value = rtL.texture; u.tH.value = rtH[hi].texture; hi = 1 - hi; u.sz.value.set(W, H); u.osz.value.set(OW, OH); u.jit.value.set(j[0], j[1]); u.low.value = n > 20 ? 0 : 1 / n;
    u.rp.value.multiplyMatrices(vpOld, inv.copy(vpNow).invert()); u.nf.value.set(c.near, c.far); const th = Math.tan(c.fov * Math.PI / 360); u.tanH.value.set(th * c.aspect, th); u.upV.value.copy(mComp.uniforms.upV.value);
    u.plH.value = 0; u.fp.value = 0;
    if (play) {
      const s = car ? 1 : p.scale; if (car) pNow.copy(car.pos); else if (p.rag) pNow.copy(p.pts[1]); else pNow.copy(p.pos).setY(p.pos.y + 1.02 * s);
      if (me === who && pNow.distanceToSquared(pOld) < 25) mv.set(pNow.x - pOld.x, pNow.y - pOld.y, pNow.z - pOld.z, 0); else mv.set(0, 0, 0, 0); who = me; pOld.copy(pNow);
      sv.copy(pNow).applyMatrix4(c.matrixWorldInverse); const R = car ? 2.7 : p.rag ? 1.2 * s : 0.85 * s; u.plV.value.set(sv.x, sv.y, sv.z, R * R); u.plH.value = car ? 1.1 : s * (p.rag ? 0.6 : 0.97); u.pd.value.copy(mv).applyMatrix4(vpOld);
      if (G.game.fpOn) u.fp.value = car ? 1.5 : 1; // what you hold in front of your eyes stays in its place on the screen
    } else who = null;
    vpOld.copy(vpNow); pass(mTaa, rtH[hi]);
  }
})(window.G);
