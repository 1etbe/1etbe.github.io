// 颱風誕生 · 核心（雲、海、海鳥、血霧與強度邏輯）
// 不碰 DOM、不管相機，所以獨立頁和世界都能用同一份。
//
//   const ty = createTyphoon(THREE, { lite, skyGLSL, shared, seaRadius });
//   scene.add(ty.group);  每幀 ty.update(dt)
//   ty.state.Lt = 目標強度(1–5)；ty.state.birth = true 開始自動誕生
//
// skyGLSL：一段 GLSL，必須提供 uniform vec3 uSun 和 vec3 skyCol(vec3 dir)
// shared ：要和宿主共用的 uniforms（例如世界的 uSun、uDay）
// seaRadius：有值時，海面只畫成這個半徑的圓、邊緣淡出（放進世界時用）

export const SKY_DEFAULT = `uniform vec3 uSun;
vec3 skyCol(vec3 v){float h=v.y;vec3 zen=vec3(.1,.22,.45),hor=vec3(.6,.66,.76),warm=vec3(1.,.66,.4);
 vec3 c=mix(hor,zen,smoothstep(0.,.55,max(h,0.)));float s=max(dot(normalize(v),uSun),0.);
 c=mix(c,warm,pow(s,5.)*(1.-smoothstep(0.,.45,max(h,0.)))*.85);
 c+=vec3(1.,.85,.6)*(pow(s,12.)*.25+pow(s,180.)*.9);
 if(h<0.)c=mix(c,hor*.55,smoothstep(0.,-.15,h));return c;}`;

export const LBL = ['熱帶性低氣壓', '輕度颱風', '中度颱風', '強烈颱風', '超強颱風'];
export const SIDE = [0, 30, 84], TOP = [0, 108, 0.01], AIM = [0, 4, 0];

export function createTyphoon(THREE, opts = {}) {
  const SKY = (opts.seaRadius ? '#define WORLD\n' : '') + (opts.skyGLSL || SKY_DEFAULT);
  const fadeR = opts.seaRadius || 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const U = {
    uTime: { value: 0 }, uPhase: { value: 0 }, uFlow: { value: 0 }, uEye: { value: 1 }, uOuter: { value: 16 }, uHeight: { value: 4 }, uTwist: { value: 0.9 },
    uOrg: { value: 0 }, uAlpha: { value: 0.4 }, uScale: { value: 500 }, uCap: { value: 0 }, uL01: { value: 0 }, uArms: { value: 2 }, uForm: { value: 0 }, uStr: { value: 0 }, uArmPhase: { value: 0 },
    uFade: { value: fadeR }, uDens: { value: 1 },
    uSun: { value: new THREE.Vector3(-0.6, 0.22, -0.75).normalize() },
    ...(opts.shared || {}),
  };

  const cloudMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute float aType,aArm,aOrd,aU,aSeed;attribute vec3 aJ;
 uniform float uPhase,uArmPhase,uFlow,uEye,uOuter,uHeight,uTwist,uOrg,uScale,uArms,uForm,uTime;uniform vec3 uSun;varying float vA;varying vec3 vC;
 void main(){float r,th,y,a,sz;vec3 n;
  if(aType<.5){float u=fract(aU-uFlow*(.6+.4*aSeed));r=mix(uEye*1.1,uOuter,pow(u,1.2));
   float spread=mix(1.,.4,uOrg),vis=aOrd<0.?.45:clamp(uArms-aOrd,0.,1.),w=aOrd<0.?3.14:(.1+.16*u)*spread;
   th=aArm+uArmPhase+uTwist*log(uOuter/r)+aJ.x*w;
   float top=uHeight*(1.-.7*smoothstep(0.,1.,u));y=abs(aJ.y)*top*.85+.4;
   a=smoothstep(0.,.06,u)*smoothstep(1.,.8,u)*vis;sz=.6+.35*aSeed;
   n=normalize(vec3(cos(th)*.8,(y/max(uHeight,1.))*1.4+.2,-sin(th)*.8));}
  else if(aType<1.5){float h=fract(aU+uFlow*.4*(.5+aSeed));y=h*uHeight*1.05;
   r=uEye*(1.+.18*aJ.x)*(1.+.45*pow(h,1.6));r=mix(r*1.7+2.5*abs(aJ.z),r,uOrg);
   th=aArm+uPhase*1.8+aJ.z*.05;a=smoothstep(0.,.1,h)*smoothstep(1.,.8,h)*(.25+.75*uOrg);sz=.55;
   n=normalize(vec3(-cos(th),.35,sin(th)));}
  else{float u=fract(aU+uFlow*.35);r=mix(uEye*1.3,uOuter*1.2,u);
   th=aArm-uPhase*.3-.6*log(r/uEye+1.);y=uHeight*(1.02+.06*aJ.y)-u*1.5;
   a=.5*smoothstep(0.,.15,u)*smoothstep(1.,.6,u)*(.3+.7*uOrg);sz=.8;n=vec3(0.,1.,0.);}
  vec3 p=vec3(r*cos(th),y,-r*sin(th));
  float w=smoothstep(aSeed*.6,aSeed*.6+.4,uForm);
  float fa=aSeed*6.2831+aJ.z*2.+uPhase*.4+sin(uTime*.15+aSeed*20.)*.3,fr=pow(fract(aU*7.13+aSeed*3.7),.6)*16.8;
  vec3 fp=vec3(fr*cos(fa),abs(aJ.y)*3.5+.6+sin(uTime*.4+aSeed*30.)*.4,-fr*sin(fa));
  p=mix(fp,p,w);n=normalize(mix(vec3(0.,1.,0.),n,w));a=mix(.2,a,w);sz=mix(1.25,sz,w);
  float lit=clamp(.45+.6*dot(n,uSun)+.25*n.y,.15,1.1);
  vC=mix(vec3(.3,.36,.5),vec3(1.,.93,.82),lit)*(.78+.3*clamp(p.y/max(uHeight,1.),0.,1.));vC=mix(vec3(.62,.66,.72),vC,.7+.3*w);
  vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=min(max(sz*uScale/-mv.z,1.),24.);vA=a;}`,
    fragmentShader: `uniform float uAlpha,uDens;varying float vA;varying vec3 vC;
 void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vC,min(1.,pow(1.-d,1.3)*vA*uAlpha*uDens));}`,
  });

  // 海：vL 是颱風自己的座標（算風暴形狀），vW 是世界座標（算反光與遠景）
  const seaMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `uniform float uTime,uEye,uOuter,uL01,uFade;varying vec3 vL,vW,vN;varying float vH,vS;
 float H(vec2 q){float r=length(q),th=atan(-q.y,q.x);
  float sw=sin(dot(q,vec2(.12,.05))+uTime*.9)*.35+sin(dot(q,vec2(-.07,.15))+uTime*1.1)*.25+sin(dot(q,vec2(.21,-.18))+uTime*1.7)*.12;
  float st=uL01*(.15+1.2*smoothstep(uEye*.8,uEye*1.5,r))*exp(-r/(uOuter*1.4));
  float sp=sin(r*.45-uTime*2.2+th*3.)*.7+sin(r*.9-uTime*3.1-th*2.)*.3;
  float edge=uFade>0.?1.-smoothstep(uFade*.7,uFade,r):1.;
  return (sw*(.5+uL01)+sp*st*1.8)*edge;}
 void main(){vec3 p=position;float e=.6;p.y=H(p.xz);
  float dx=(H(p.xz+vec2(e,0.))-H(p.xz-vec2(e,0.)))/(2.*e),dz=(H(p.xz+vec2(0.,e))-H(p.xz-vec2(0.,e)))/(2.*e);
  vN=normalize(vec3(-dx,1.,-dz));vL=p;vW=(modelMatrix*vec4(p,1.)).xyz;vH=p.y;float r=length(p.xz);
  vS=uL01*(.15+1.2*smoothstep(uEye*.8,uEye*1.5,r))*exp(-r/(uOuter*1.4));
  gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
    fragmentShader: SKY + `
 uniform float uTime,uEye,uOuter,uOrg,uPhase,uArmPhase,uTwist,uArms,uForm,uFade;varying vec3 vL,vW,vN;varying float vH,vS;
 float br(float k){return mod(k,2.)*4.+mod(floor(k/2.),2.)*2.+floor(k/4.);}
 void main(){vec3 N=normalize(vN+vec3(sin(vL.x*1.7+uTime*2.)*.04,0.,cos(vL.z*1.9-uTime*1.7)*.04));
  vec3 V=normalize(cameraPosition-vW);float r=length(vL.xz),th=atan(-vL.z,vL.x);
  float cov=0.;
  if(r>uEye*1.05&&r<uOuter){float base=th-uArmPhase-uTwist*log(uOuter/r),u=(r-uEye)/(uOuter-uEye),w=(.1+.16*u)*mix(1.,.4,uOrg)*1.3;
   for(int k=0;k<10;k++){float fk=float(k);float ang=fk<7.5?br(fk)*.785398:(fk<8.5?.392699:3.534292);float d=mod(base-ang+3.14159,6.28318)-3.14159;
    cov=max(cov,exp(-d*d/(2.*w*w))*clamp(uArms-fk,0.,1.)*(1.-u*.6));}}
  cov=max(cov,exp(-pow((r-uEye*1.15)/(uEye*.5),2.))*uOrg);
  cov*=uForm;float shade=1.-.55*cov*(.4+.6*uOrg)-(1.-uForm)*.25*exp(-r/12.),eye=(1.-smoothstep(uEye*.7,uEye*1.1,r))*uOrg;
  vec3 water=mix(vec3(.01,.07,.14),vec3(.05,.2,.5),eye);
  float fr=.02+.98*pow(1.-max(dot(N,V),0.),5.);
  vec3 col=mix(water*(.45+.55*max(dot(N,uSun),0.)),skyCol(reflect(-V,N)),fr);
  vec3 Hh=normalize(uSun+V);float sp=pow(max(dot(N,Hh),0.),300.)*4.+pow(max(dot(N,Hh),0.),40.)*.25;
  col+=vec3(1.,.85,.6)*sp*shade*shade*smoothstep(-.05,.1,uSun.y);
  col=mix(col,vec3(.88,.9,.93),smoothstep(.6,1.3,vH)*clamp(vS,0.,1.)*.65);
  col*=shade;vec3 rd=normalize(vW-cameraPosition);
#ifdef WORLD
  if(r>uFade)discard;
  col=mix(col,skyCol(normalize(vec3(rd.x,.01,rd.z))),smoothstep(300.,1000.,length(vW-cameraPosition)));
  vec3 Nw=normalize(vN);float frw=.03+.97*pow(1.-max(dot(Nw,V),0.),5.);
  vec3 ww=mix(vec3(.012,.03,.06),vec3(.02,.12,.24),uDay);
  vec3 cw=mix(ww*(.6+.4*max(uSun.y,0.)),skyCol(reflect(-V,Nw)),frw);
  cw+=vec3(1.,.85,.6)*pow(max(dot(Nw,normalize(uSun+V)),0.),220.)*3.*smoothstep(-.05,.1,uSun.y);
  cw=mix(cw,skyCol(normalize(vec3(rd.x,.01,rd.z))),smoothstep(300.,1000.,length(vW-cameraPosition)));
  col=mix(col,cw,smoothstep(uFade*.55,uFade*.95,r));
#else
  col=mix(col,skyCol(normalize(vec3(rd.x,.015,rd.z))),smoothstep(130.,280.,length(vW-cameraPosition)));
#endif
  gl_FragColor=vec4(col,1.);}`,
  });

  const BIRD = `uniform float uPhase,uTime,uEye,uOuter,uHeight,uStr;
vec4 birdC(vec3 b,float dth,float cap){float rr=mix(uOuter*(.3+.5*b.x),uEye*(.55+.35*b.x),cap);
 float th=b.y*6.2831+uPhase*mix(.45,1.62,cap)*(.92+.16*b.z)+dth;
 float y=mix(1.2+b.z*6.,uHeight*(.15+.7*b.z),cap)+sin(uTime*.7+b.y*30.)*.3;
 return vec4(rr*cos(th),y,-rr*sin(th),th);}`;
  const birdMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: BIRD + `attribute vec3 aB;attribute float aRole,aSide,aP,aV,aCs;varying vec3 vC;varying float vA;
 void main(){float cap=smoothstep(aCs,aCs+.05,uStr);vec4 q=birdC(aB,0.,cap);vec3 c=q.xyz;float th=q.w;
  vec3 f=normalize(vec3(-sin(th),0.,-cos(th)))*mix(1.,-1.,cap);vec3 s=normalize(cross(f,vec3(0.,1.,0.)));
  float k=.45,flap=sin(uTime*(9.+aB.x*4.)+aB.y*50.)*.5*(1.-aP);vec3 p=c;
  if(aRole>.5){float sg=aRole<1.5?-1.:1.;p=c+s*sg*k-f*k*.35+vec3(0.,flap*k,0.);}
  float e=smoothstep(0.,.35,aP);
  p+=s*aSide*e*(.35+aP*1.2)-f*aP*2.2+vec3(0.,-aP*aP*1.6,0.);
  vC=mix(vec3(.97,.96,.92),vec3(.85,.06,.12),smoothstep(0.,.5,aP));
  vA=aV*(1.-smoothstep(.6,1.,aP));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec3 vC;varying float vA;void main(){if(vA<.01)discard;gl_FragColor=vec4(vC,.92*vA);}`,
  });
  const mistMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: BIRD + `attribute vec3 aB,aK;attribute float aP,aCs;uniform float uScale;varying float vA;
 void main(){float p=aP;vec4 q=birdC(aB,(aK.x-.5)*p*.9,smoothstep(aCs,aCs+.05,uStr));vec3 c=q.xyz;
  vec3 ow=normalize(vec3(c.x,0.,c.z)+vec3(1e-4));c+=ow*(aK.y-.3)*p*1.2+vec3(0.,(aK.z-.5)*p*.8-p*p*.6,0.);
  vec4 mv=modelViewMatrix*vec4(c,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=min(max((.18+.2*aK.z)*uScale/-mv.z,1.),14.);
  vA=(p>0.&&p<1.)?sin(3.14159*p)*(.5+.5*aK.y):0.;}`,
    fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.||vA<.01)discard;gl_FragColor=vec4(.78,.04,.1,pow(1.-d,1.5)*vA);}`,
  });

  const group = new THREE.Group();
  let R;
  const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const g = () => (R() + R() + R() - 1.5) / 1.5;
  let objs = [], BIRDS = null, parts = null;

  function birdsUpdate(dt, sv) {
    const B = BIRDS; if (!B) return;
    for (let i = 0; i < B.n; i++) {
      let st = B.st[i];
      if (st === 0) { if (B.v[i] < 1) B.v[i] = Math.min(1, B.v[i] + dt * 0.8); if (sv >= B.th[i]) { st = 1; B.t[i] = 0; } }
      else if (st === 1) { B.t[i] += dt / 4; if (B.t[i] >= 1) { B.t[i] = 1; st = 2; } }
      else if (sv < B.th[i] - 0.015) { st = 0; B.v[i] = 0; B.t[i] = 0; }
      B.st[i] = st;
      const p = st === 0 ? 0 : B.t[i], v = st === 2 ? 0 : B.v[i];
      for (let j = 0; j < 4; j++) { B.pA.array[i * 4 + j] = p; B.vA.array[i * 4 + j] = v; }
      for (let j = 0; j < B.mk; j++) B.mA.array[i * B.mk + j] = st === 1 ? p : 0;
    }
    B.pA.needsUpdate = B.vA.needsUpdate = B.mA.needsUpdate = true;
  }

  function build(lite) {
    R = mulberry(20260530); const f = lite ? 0.5 : 1;
    objs.forEach((o) => { group.remove(o); o.geometry.dispose(); }); objs = [];
    const T = [], A = [], O = [], Uu = [], S = [], J = [];
    const add = (t, a, o, u, s, j) => { T.push(t); A.push(a); O.push(o); Uu.push(u); S.push(s); J.push(...j); };
    const br = (k) => ((k & 1) << 2) | (k & 2) | ((k >> 2) & 1);
    for (let i = 0, n = 100000 * f; i < n; i++) { const o = Math.floor(R() * 10); add(0, o < 8 ? br(o) * Math.PI / 4 : (o === 8 ? Math.PI / 8 : Math.PI * 9 / 8), o, R(), R(), [g(), g(), g()]); }
    for (let i = 0, n = 10000 * f; i < n; i++) add(0, R() * 6.2831, -1, R(), R(), [g(), g(), g()]);
    for (let i = 0, n = 32000 * f; i < n; i++) add(1, R() * 6.2831, 0, R(), R(), [g(), g(), g()]);
    for (let i = 0, n = 12000 * f; i < n; i++) add(2, R() * 6.2831, 0, R(), R(), [g(), g(), g()]);
    const cg = new THREE.BufferGeometry(), N = T.length;
    cg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    cg.setAttribute('aType', new THREE.Float32BufferAttribute(T, 1)); cg.setAttribute('aOrd', new THREE.Float32BufferAttribute(O, 1)); cg.setAttribute('aArm', new THREE.Float32BufferAttribute(A, 1));
    cg.setAttribute('aU', new THREE.Float32BufferAttribute(Uu, 1)); cg.setAttribute('aSeed', new THREE.Float32BufferAttribute(S, 1));
    cg.setAttribute('aJ', new THREE.Float32BufferAttribute(J, 3));
    const size = fadeR ? fadeR * 2 : 560, seg = fadeR ? (lite ? 110 : 180) : (lite ? 140 : 260);
    const sg = new THREE.PlaneGeometry(size, size, seg, seg); sg.rotateX(-Math.PI / 2);
    const BN = lite ? 250 : 420, MK = 14, BB = [], BR = [], BS = [], MB = [], MKs = [], BC = [], MC = [], CS = new Float32Array(BN);
    for (let i = 0; i < BN; i++) {
      const b = [R(), R(), R()], cs = 0.4 + R() * 0.34; CS[i] = cs;
      [[0, -1], [1, -1], [0, 1], [2, 1]].forEach(([r, sd]) => { BB.push(...b); BR.push(r); BS.push(sd); BC.push(cs); });
      for (let j = 0; j < MK; j++) { MB.push(...b); MKs.push(R(), R(), R()); MC.push(cs); }
    }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(BN * 12), 3));
    bg.setAttribute('aB', new THREE.Float32BufferAttribute(BB, 3)); bg.setAttribute('aRole', new THREE.Float32BufferAttribute(BR, 1));
    bg.setAttribute('aSide', new THREE.Float32BufferAttribute(BS, 1)); bg.setAttribute('aCs', new THREE.Float32BufferAttribute(BC, 1));
    const pA = new THREE.BufferAttribute(new Float32Array(BN * 4), 1), vA = new THREE.BufferAttribute(new Float32Array(BN * 4).fill(1), 1);
    pA.setUsage(THREE.DynamicDrawUsage); vA.setUsage(THREE.DynamicDrawUsage); bg.setAttribute('aP', pA); bg.setAttribute('aV', vA);
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(BN * MK * 3), 3));
    mg.setAttribute('aB', new THREE.Float32BufferAttribute(MB, 3)); mg.setAttribute('aK', new THREE.Float32BufferAttribute(MKs, 3)); mg.setAttribute('aCs', new THREE.Float32BufferAttribute(MC, 1));
    const mA = new THREE.BufferAttribute(new Float32Array(BN * MK), 1); mA.setUsage(THREE.DynamicDrawUsage); mg.setAttribute('aP', mA);
    const th = new Float32Array(BN); for (let i = 0; i < BN; i++) { const lo = Math.max(0.5, CS[i] + 0.055); th[i] = lo + R() * (0.795 - lo); }
    BIRDS = { n: BN, mk: MK, st: new Uint8Array(BN), t: new Float32Array(BN), v: new Float32Array(BN).fill(1), th, pA, vA, mA };
    const mist = new THREE.Points(mg, mistMat);
    const sea = new THREE.Mesh(sg, seaMat), clouds = new THREE.Points(cg, cloudMat), birds = new THREE.LineSegments(bg, birdMat);
    if (fadeR) sea.position.y = -0.2;
    objs = [sea, birds, mist, clouds];
    sea.renderOrder = 0; mist.renderOrder = 2; birds.renderOrder = 2; clouds.renderOrder = 3;
    // 粒子的位置是 shader 算的，Three.js 不知道範圍；手動給一個包住整個颱風的球，
    // 颱風不在畫面裡時就不會被畫（省下顯示卡的力氣）
    const bound = new THREE.Sphere(new THREE.Vector3(0, 8, 0), 70);
    [cg, bg, mg].forEach((geo) => { geo.boundingSphere = bound.clone(); });
    objs.forEach((o) => { o.frustumCulled = true; group.add(o); });
    parts = { clouds, birds, mist, nC: N, nB: BN * 4, nM: BN * MK };
    state.lite = lite;
    setDetail(state.detail);
  }

  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const state = { Lt: 3, Lc: 3, birth: false, lite: !!opts.lite, detail: 1, armRate: 0.15, spinRate: 0.15, flowRate: 0.02 };
  function apply(L) {
    const t = (L - 1) / 4;
    U.uOuter.value = (16 + 26 * t) * 1.2; U.uEye.value = (1 + 3 * ss(0.2, 0.55, t) - 0.9 * ss(0.6, 1, t)) * 1.2; U.uHeight.value = 4 + 9 * t; U.uTwist.value = 0.9 + 0.8 * t;
    U.uOrg.value = ss(0, 0.6, t); U.uAlpha.value = 0.32 + 0.18 * t; U.uArms.value = t <= 0.8 ? 2 + 6 * t : 6.8 + 3.2 * ss(0.8, 1, t); U.uForm.value = ss(0.02, 0.22, t); U.uStr.value = t; U.uCap.value = ss(1.8, 2.64, L); U.uL01.value = t;
    state.spinRate = 0.15 + 0.9 * Math.pow(t, 1.3); state.armRate = state.spinRate * (1 - 0.55 * ss(0.8, 1, t)); state.flowRate = 0.02 + 0.05 * t;
  }

  // 回傳 true 代表這一幀強度有被「誕生」推進（UI 要更新文字）
  function update(dt) {
    const k = reduce ? 0.3 : 1;
    let moved = false;
    if (state.birth) {
      state.Lt = Math.min(5, state.Lt + dt * 4 / 52.5 * (state.Lt < 1.8 ? 0.5 : 1)); moved = true;
      if (state.Lt >= 5) state.birth = false;
    }
    state.Lc += (state.Lt - state.Lc) * Math.min(1, dt * (state.birth ? 3 : 0.9));
    apply(state.Lc); birdsUpdate(dt, (state.Lc - 1) / 4);
    U.uTime.value += dt * k; U.uPhase.value += dt * state.spinRate * k; U.uArmPhase.value += dt * state.armRate * k; U.uFlow.value += dt * state.flowRate * k;
    return moved;
  }

  // 細節程度 0–1：只畫前面這個比例的粒子（粒子本來就是隨機排列，畫一部分看起來只是比較稀疏）
  // 0 代表雲、海鳥、血霧都不畫，只留海面（世界的海在這裡有個洞，海面不能拿掉）
  function setDetail(f) {
    state.detail = f;
    U.uDens.value = Math.min(2.5, 1 / Math.sqrt(Math.max(f, 0.05)));   // 粒子變少時每顆稍微不透明一點，整體濃度看起來差不多
    if (!parts) return;
    const on = f > 0.001;
    parts.clouds.visible = parts.birds.visible = parts.mist.visible = on;
    parts.clouds.geometry.setDrawRange(0, Math.ceil(parts.nC * f));
    parts.birds.geometry.setDrawRange(0, Math.ceil(parts.nB * f / 4) * 4);
    parts.mist.geometry.setDrawRange(0, Math.ceil(parts.nM * f));
  }

  // 把自己清乾淨（世界之後「走遠就卸載」時會用到）
  function dispose() {
    objs.forEach((o) => { group.remove(o); o.geometry.dispose(); }); objs = []; parts = null; BIRDS = null;
    [cloudMat, seaMat, birdMat, mistMat].forEach((m) => m.dispose());
  }

  build(!!opts.lite);
  apply(state.Lc);
  return { group, U, state, build, update, setDetail, reduce, dispose };
}
