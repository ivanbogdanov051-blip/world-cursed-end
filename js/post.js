'use strict';
// HDR post-processing: contact shading (SSAO), sun shafts, bloom, filmic tone mapping, FXAA.
// Every pass is optional, G.post.level drops automatically when the frame rate is low.
(function (G) {
  const P = G.post = { on: false, level: 0 };
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const mk = (uniforms, fs) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, depthTest: false, depthWrite: false, toneMapped: false });
  const U = v => ({ value: v });
  let scene, cam, quad, rtS, rtAO, rtL, rtGod, rtB = [], rtU = [], mAO, mDown, mUp, mGod, mComp, mFx, W = 0, H = 0;
  const NB = 4;

  P.init = function () {
    if (G.quality < 1 || !G.renderer.capabilities.isWebGL2) return;
    P.on = true; P.level = P.cap = 3;
    scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
    const hdr = (o) => new THREE.WebGLRenderTarget(4, 4, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }, o));
    rtS = hdr({ depthBuffer: true }); rtS.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    rtAO = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); rtL = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }); rtGod = hdr();
    for (let i = 0; i < NB; i++) { rtB.push(hdr()); rtU.push(hdr()); }
    mAO = mk({ tD: U(rtS.depthTexture), res: U(new THREE.Vector2()), tanH: U(new THREE.Vector2()), nf: U(new THREE.Vector2()) }, `
      uniform sampler2D tD; uniform vec2 res, tanH, nf;
      float lz(vec2 uv){ float d = texture2DLodEXT(tD, uv, 0.0).x; return nf.x*nf.y/(nf.y-d*(nf.y-nf.x)); }
      vec3 vp(vec2 uv){ float z = lz(uv); return vec3((uv*2.0-1.0)*tanH*z, -z); }
      void main(){
        vec3 p = vp(vUv); float z = -p.z;
        if(z > 120.0){ gl_FragColor = vec4(1.0); return; }
        vec2 px = 1.0/res;
        vec3 r = vp(vUv+vec2(px.x,0.0))-p, l = p-vp(vUv-vec2(px.x,0.0)), u = vp(vUv+vec2(0.0,px.y))-p, d = p-vp(vUv-vec2(0.0,px.y));
        vec3 n = normalize(cross(abs(r.z)<abs(l.z)?r:l, abs(u.z)<abs(d.z)?u:d));
        float a = fract(52.9829189*fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056,0.00583715))))*6.2831;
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
      vec3 s(vec2 o){ vec3 c = min(ok(texture2D(t, vUv+o*px).rgb), vec3(24.0)); if(first>0.5){ float l = max(c.r,max(c.g,c.b)); c *= smoothstep(1.1,2.6,l); } return c; }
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
        vec3 c = ok(texture2D(t,vUv).rgb);
        if(ao>0.01){ float o = (texture2D(tAO,vUv+px*vec2(-1.0,-1.0)).r+texture2D(tAO,vUv+px*vec2(1.0,-1.0)).r+texture2D(tAO,vUv+px*vec2(-1.0,1.0)).r+texture2D(tAO,vUv+px*vec2(1.0,1.0)).r)*0.25;
          float l = max(c.r,max(c.g,c.b)); c *= mix(1.0, mix(o,1.0,smoothstep(1.5,4.0,l)), ao); }
        // air: haze that thins out with height and glows towards the sun
        { float dp = texture2DLodEXT(tD,vUv,0.0).x, z = nf.x*nf.y/(nf.y-dp*(nf.y-nf.x)); vec3 r = vec3((vUv*2.0-1.0)*tanH,-1.0); float ln = length(r); r /= ln; float ds = min(z*ln, 420.0), ry = dot(r,upV), h0 = exp(-max(camY,0.0)*0.03); float f = 0.03*ry; float od = haze*h0*(abs(f) > 1e-5 ? (1.0-exp(-ds*f))/f : ds); float a = 1.0-exp(-od); float s = max(dot(r,sunV),0.0); if(dp < 0.99999) c = mix(c, hazeC, a*0.75); c += sunC*(pow(s,6.0)*0.75+pow(s,40.0)*0.5+0.06)*a; }
        if(bl>0.01) c += texture2D(tB,vUv).rgb*0.11*bl;
        if(god>0.001) c += texture2D(tG,vUv).rgb*god;
        c *= exposure/0.6;
        c = mat3(0.59719,0.07600,0.02840,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777)*c; c = fit(c);
        c = mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602)*c;
        c = clamp(c,0.0,1.0); float g = dot(c,vec3(0.2126,0.7152,0.0722)); c = clamp(mix(vec3(g),c,sat),0.0,1.0); c = mix(c*vec3(0.99,1.0,1.015), c*vec3(1.02,1.0,0.965), smoothstep(0.05,0.75,g)); // cool shadows, warm light
        c = mix(c*12.92, 1.055*pow(max(c,vec3(0.0)),vec3(0.41666))-0.055, step(0.0031308,c));
        gl_FragColor = vec4(c, dot(c,vec3(0.299,0.587,0.114)));
      }`);
    mFx = mk({ t: U(null), px: U(new THREE.Vector2()), tm: U(0) }, `
      uniform sampler2D t; uniform vec2 px; uniform float tm;
      void main(){
        vec4 m = texture2D(t,vUv);
        float nw = texture2D(t,vUv+vec2(-1.0,-1.0)*px).a, ne = texture2D(t,vUv+vec2(1.0,-1.0)*px).a, sw = texture2D(t,vUv+vec2(-1.0,1.0)*px).a, se = texture2D(t,vUv+px).a;
        float mn = min(m.a,min(min(nw,ne),min(sw,se))), mx = max(m.a,max(max(nw,ne),max(sw,se)));
        vec3 c = m.rgb;
        if(mx-mn > max(0.035, mx*0.11)){
          vec2 d = vec2(-((nw+ne)-(sw+se)), (nw+sw)-(ne+se));
          float q = 1.0/(min(abs(d.x),abs(d.y))+max((nw+ne+sw+se)*0.03125,0.0078)); d = clamp(d*q,-8.0,8.0)*px;
          vec3 a = 0.5*(texture2D(t,vUv-d/6.0).rgb+texture2D(t,vUv+d/6.0).rgb);
          vec3 b = a*0.5+0.25*(texture2D(t,vUv-d*0.5).rgb+texture2D(t,vUv+d*0.5).rgb);
          float lb = dot(b,vec3(0.299,0.587,0.114)); c = (lb<mn||lb>mx) ? a : b;
        }
        float n = fract(sin(dot(gl_FragCoord.xy+tm, vec2(12.9898,78.233)))*43758.5453)-0.5;
        gl_FragColor = vec4(c+n*0.022, 1.0);
      }`);
  };

  P.resize = function () {
    const c = G.renderer.domElement; if (c.width === W && c.height === H) return; W = c.width; H = c.height;
    const s = (rt, k) => rt.setSize(Math.max(2, Math.round(W / k)), Math.max(2, Math.round(H / k)));
    s(rtS, 1); s(rtL, 1); s(rtAO, 2); s(rtGod, 5);
    for (let i = 0; i < NB; i++) { s(rtB[i], 4 << i); s(rtU[i], 4 << i); }
  };
  function pass(mat, target) { quad.material = mat; G.renderer.setRenderTarget(target || null); G.renderer.render(scene, cam); }
  const sv = new THREE.Vector3();

  P.render = function () {
    const r = G.renderer;
    if (!P.on) { r.render(G.scene, G.camera); return; }
    P.resize();
    const c = G.camera, lv = P.level;
    r.setRenderTarget(rtS); r.render(G.scene, c);
    const px = mComp.uniforms.px.value;
    if (lv >= 3) {
      mAO.uniforms.res.value.set(rtAO.width, rtAO.height); const th = Math.tan(c.fov * Math.PI / 360);
      mAO.uniforms.tanH.value.set(th * c.aspect, th); mAO.uniforms.nf.value.set(c.near, c.far); pass(mAO, rtAO);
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
    mFx.uniforms.t.value = rtL.texture; mFx.uniforms.px.value.set(1 / W, 1 / H); mFx.uniforms.tm.value = (performance.now() % 1000);
    pass(mFx, null);
  };
})(window.G);
