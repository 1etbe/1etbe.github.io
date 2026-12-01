// 路邊的交叉鐵柵欄 · 核心（瀝青、柵欄、交會的火花、機車排氣、風）
// 不碰 DOM、不出聲音、不管相機，所以獨立頁和世界都能用同一份。
//
//   const fe = createFence(THREE, { grown, shared });
//   scene.add(fe.group);  每幀 const info = fe.update(dt)
//   info = { fired: [交會事件], pass: 機車經過?, rattle: 柵欄晃動?, gust: 風 0–1, progress: 0–1, settled: 已硬化? }
//
// grown ：一開始就已經長好（世界裡的預設，遠遠看到的是長好的柵欄）
// shared：要和宿主共用的 uniforms（例如世界的 uDay）
//
// 柵欄在自己的座標裡：沿 x 展開，長 FL、高 H，站在 z = ZF、瀝青面 y = Y0 上。
// 每根鐵條是一條路徑：從瀝青（或端柱）斜斜竄出，穿過別的鐵條，到頂端時繞著對方捲起來。
// 生長由 uG（生長時鐘，秒）決定：鐵條在 start 秒開始長，每秒長 V。

export const SIDE = [7, 5, 22], AIM = [0, 3.2, -2], FRONT = [0, 4.2, 28];
// 直式螢幕（手機）：改從柵欄的一端斜看，讓整排往畫面深處延伸，再稍微拉遠
export function fit(v, aspect = innerWidth / innerHeight) {
  if (aspect >= 1) return v;
  if (v === SIDE) v = [17, 5.5, 12];
  const k = Math.min(1.8, 0.8 / Math.max(aspect, 0.4));
  return [AIM[0] + (v[0] - AIM[0]) * k, AIM[1] + (v[1] - AIM[1]) * k, AIM[2] + (v[2] - AIM[2]) * k];
}
const FL = 30, H = 5, S = 2.5, Y0 = 0.8, ZF = -2, V = 0.22, AGE = 6, R_BAR = 0.085, R_POST = 0.13;

export function createFence(THREE, opts = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const R = mulberry(20260204);
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const U = {
    uG: { value: 0 }, uV: { value: V }, uAge: { value: AGE }, uTime: { value: 0 }, uWind: { value: 0 },
    uTouchP: { value: new THREE.Vector3(0, -99, 0) }, uTouchA: { value: 0 }, uRing: { value: new THREE.Vector4(0, -99, 0, 99) },
    uScale: { value: 500 }, uPass: { value: 99 }, uDir: { value: 1 }, uDay: { value: 1 },
    ...(opts.shared || {}),
  };

  // ── 鐵條的路徑 ──────────────────────────────────────────
  // 兩族斜線：A 往右上（x − y = c），B 往左上（x + y = c）。c 每隔 S 一條，合起來就是菱形的棋盤。
  const bars = [];
  const half = FL / 2;
  function line(x0, y0, x1, y1, pts) {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.06));
    for (let i = pts.length ? 1 : 0; i <= n; i++) { const t = i / n; pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0]); }
  }
  // 到頂端後，依著對方轉彎：一圈半的渦卷，圓心剛好落在對方的鐵條上，所以是「繞著對方」捲；前後微微錯開
  function curl(pts, heading, sigma) {
    let [x, y] = pts[pts.length - 1], th = heading, turned = 0;
    const T = 1.75 * Math.PI, rho0 = 0.55, ds = 0.05;
    while (turned < T) {
      const rho = rho0 * (1 - 0.7 * turned / T), d = ds / rho;
      th += sigma * d; turned += d; x += Math.cos(th) * ds; y += Math.sin(th) * ds;
      pts.push([x, y, 0.13 * Math.sin(turned)]);
    }
  }
  for (let k = -1; k * S - half < half; k++) {
    // A 族
    const cA = -half + k * S;
    if (cA > -half - H && cA < half) {
      const y0 = Math.max(0, -half - cA), x0 = cA + y0;               // 從瀝青或左端柱長出來
      const toPost = cA + H > half + 1e-6;
      const y1 = toPost ? half - cA : H, x1 = cA + y1;
      const pts = []; line(x0, y0, x1, y1, pts);
      if (!toPost) curl(pts, Math.PI / 4, -1);
      bars.push({ fam: 'A', c: cA, y0, y1, pts, post: y0 > 0 });
    }
    // B 族（鏡像）
    const cB = half - k * S;
    if (cB < half + H && cB > -half) {
      const y0 = Math.max(0, cB - half), x0 = cB - y0;
      const toPost = cB - H < -half - 1e-6;
      const y1 = toPost ? cB + half : H, x1 = cB - y1;
      const pts = []; line(x0, y0, x1, y1, pts);
      if (!toPost) curl(pts, Math.PI * 3 / 4, 1);
      bars.push({ fam: 'B', c: cB, y0, y1, pts, post: y0 > 0 });
    }
  }
  // 兩端的柱子（最先長）
  const posts = [-half, half].map((x) => { const pts = []; line(x, 0, x, H + 0.4, pts); return { fam: 'P', pts, start: 0, post: true }; });

  // 生長順序：從瀝青竄出的一條一條、隨機錯開；從柱子長出的，等柱子長到那個高度才開始
  const fromGround = bars.filter((b) => !b.post);
  for (let i = fromGround.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [fromGround[i], fromGround[j]] = [fromGround[j], fromGround[i]]; }
  fromGround.forEach((b, i) => { b.start = 1.5 + i * 0.95 + R() * 0.5; });
  bars.filter((b) => b.post).forEach((b) => { b.start = b.y0 / V; });
  const all = [...posts, ...bars];
  for (const b of all) {
    let s = 0; b.pts[0][3] = 0;
    for (let i = 1; i < b.pts.length; i++) { const p = b.pts[i], q = b.pts[i - 1]; s += Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); p[3] = s; }
    b.len = s;
  }
  const doneT = Math.max(...all.map((b) => b.start + b.len / V));
  const totalLen = all.reduce((a, b) => a + b.len, 0);

  // 交會：兩族鐵條的斜線段相交的地方。第二根抵達的那一刻「擊掌」。頂端的交會是大的一聲。
  const events = [];
  for (const a of bars) if (a.fam === 'A') for (const b of bars) if (b.fam === 'B') {
    const x = (a.c + b.c) / 2, y = (b.c - a.c) / 2;
    if (y <= 1e-6 || y > H + 1e-6 || Math.abs(x) >= half - 1e-6) continue;
    if (y < a.y0 - 1e-6 || y > a.y1 + 1e-6 || y < b.y0 - 1e-6 || y > b.y1 + 1e-6) continue;
    const t = Math.max(a.start + (y - a.y0) * Math.SQRT2 / V, b.start + (y - b.y0) * Math.SQRT2 / V);
    events.push({ t, x, y, big: Math.abs(y - H) < 1e-6 ? 1 : 0, local: new THREE.Vector3(x, Y0 + y, ZF) });
  }
  events.sort((p, q) => p.t - q.t);

  // ── 幾何 ────────────────────────────────────────────────
  const group = new THREE.Group();
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  // 瀝青：一塊邊緣碎裂、漂在海上的路面
  function asphaltTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'), r = mulberry(4);
    g.fillStyle = '#2b2c2f'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 14000; i++) {
      const v = 22 + Math.floor(r() * r() * 120), s = 0.6 + r() * 2;
      g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(r() * 512, r() * 512, s, s);
    }
    for (let i = 0; i < 260; i++) { const v = 150 + Math.floor(r() * 70); g.fillStyle = `rgba(${v},${v - 4},${v - 10},.8)`; g.fillRect(r() * 512, r() * 512, 1.4, 1.4); }
    g.strokeStyle = 'rgba(10,10,12,.7)'; g.lineWidth = 1.2;
    for (let i = 0; i < 5; i++) { g.beginPath(); let x = r() * 512, y = r() * 512; g.moveTo(x, y); for (let j = 0; j < 9; j++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 7, 1 / 7); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return track(t);
  }
  const slabW = FL + 6, z0 = -6.5, z1 = 6.5, depth = 2.2;
  const shape = new THREE.Shape();
  const edge = [];
  const jag = (n, f) => { for (let i = 0; i < n; i++) edge.push(f(i / n)); };
  jag(14, (t) => [-slabW / 2 + slabW * t, -z1 + R() * 0.9]);           // 形狀的 y = −z
  jag(5, (t) => [slabW / 2 - R() * 0.9, -z1 + (z1 - z0) * t]);
  jag(14, (t) => [slabW / 2 - slabW * t, -z0 - R() * 0.9]);
  jag(5, (t) => [-slabW / 2 + R() * 0.9, -z0 - (z1 - z0) * t]);
  edge.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const slabGeo = track(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }));
  slabGeo.rotateX(-Math.PI / 2); slabGeo.translate(0, Y0 - depth, 0);
  const slabMat = track(new THREE.MeshStandardMaterial({ map: asphaltTexture(), color: 0xffffff, roughness: 0.96, metalness: 0 }));
  const slab = new THREE.Mesh(slabGeo, slabMat);
  // 路邊的白線（舊了，有點斷）
  const lineMat = track(new THREE.MeshStandardMaterial({ color: 0xc9c4b8, roughness: 1 }));
  const lineGeo = track(new THREE.BufferGeometry());
  {
    const P = [], I = [];
    for (let x = -slabW / 2 + 1.2; x < slabW / 2 - 1.2; x += 0.6) {
      if (R() < 0.12) continue;
      const n = P.length / 3, w = 0.07 + R() * 0.02, zz = -0.4;
      P.push(x, Y0 + 0.01, zz - w, x + 0.6, Y0 + 0.01, zz - w, x + 0.6, Y0 + 0.01, zz + w, x, Y0 + 0.01, zz + w);
      I.push(n, n + 2, n + 1, n, n + 3, n + 2);
    }
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); lineGeo.setIndex(I); lineGeo.computeVertexNormals();
  }
  const roadLine = new THREE.Mesh(lineGeo, lineMat);
  group.add(slab, roadLine);

  // 鐵條：全部合成一個網格（一次繪製）
  const RAD = 6;
  const pos = [], nor = [], aS = [], aSt = [], idx = [];
  const t3 = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  for (const b of all) {
    const r = b.fam === 'P' ? R_POST : R_BAR, P = b.pts, base = pos.length / 3;
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)];
      t3.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
      n1.crossVectors(t3, up).normalize(); n2.crossVectors(n1, t3).normalize();
      for (let j = 0; j < RAD; j++) {
        const an = (j / RAD) * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an);
        const nx = n1.x * cs + n2.x * sn, ny = n1.y * cs + n2.y * sn, nz = n1.z * cs + n2.z * sn;
        pos.push(P[i][0] + nx * r, Y0 + P[i][1] + ny * r, ZF + P[i][2] + nz * r); nor.push(nx, ny, nz);
        aS.push(P[i][3]); aSt.push(b.start);
      }
      if (i) for (let j = 0; j < RAD; j++) {
        const p0 = base + (i - 1) * RAD + j, p1 = base + (i - 1) * RAD + (j + 1) % RAD, q0 = p0 + RAD, q1 = p1 + RAD;
        idx.push(p0, p1, q1, p0, q1, q0);
      }
    }
  }
  const barGeo = track(new THREE.BufferGeometry());
  barGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  barGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  barGeo.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
  barGeo.setAttribute('aStart', new THREE.Float32BufferAttribute(aSt, 1));
  barGeo.setIndex(idx);
  barGeo.computeBoundingSphere();
  // 灰鐵：新長出來的部分先是白鐵的亮光，再慢慢黯淡、硬化成灰
  const barMat = track(new THREE.MeshStandardMaterial({ color: 0x7c8289, metalness: 0.55, roughness: 0.42 }));
  barMat.onBeforeCompile = (sh) => {
    for (const k of ['uG', 'uV', 'uAge', 'uTime', 'uWind', 'uTouchP', 'uTouchA', 'uRing']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aS,aStart;uniform float uTime,uWind;varying float vS,vStart;varying vec3 vLoc;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vS=aS;vStart=aStart;vLoc=transformed;
float hy=clamp((transformed.y-${Y0.toFixed(2)})/${H.toFixed(1)},0.,1.3);
transformed.z+=uWind*(.075*sin(uTime*2.3+transformed.x*.35)+.02*sin(uTime*17.+transformed.x*1.3))*hy*hy;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uG,uV,uAge,uTouchA;uniform vec3 uTouchP;uniform vec4 uRing;varying float vS,vStart;varying vec3 vLoc;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float grown=(uG-vStart)*uV;if(vS>grown)discard;
float ageS=(grown-vS)/uV,fresh=exp(-ageS/uAge),tip=exp(-(grown-vS)/.14);`)
      .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.96,.98),fresh);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
totalEmissiveRadiance+=vec3(.86,.92,1.)*(fresh*.9+tip*2.4);
float dT=distance(vLoc,uTouchP);totalEmissiveRadiance+=vec3(1.,.83,.58)*uTouchA*exp(-dT*dT/.22)*1.7;
float rd=abs(distance(vLoc,uRing.xyz)-uRing.w*3.5);totalEmissiveRadiance+=vec3(.82,.88,1.)*exp(-rd*rd/.03)*exp(-uRing.w*1.4)*.8;`);
  };
  barMat.customProgramCacheKey = () => 'fence-bar';
  const fence = new THREE.Mesh(barGeo, barMat);
  group.add(fence);

  // 擊掌的火花
  const spGeo = track(new THREE.BufferGeometry());
  spGeo.setAttribute('position', new THREE.Float32BufferAttribute(events.flatMap((e) => [e.x, Y0 + e.y, ZF + 0.02]), 3));
  spGeo.setAttribute('aT', new THREE.Float32BufferAttribute(events.map((e) => e.t), 1));
  spGeo.setAttribute('aBig', new THREE.Float32BufferAttribute(events.map((e) => e.big), 1));
  const spMat = track(new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aT,aBig;uniform float uG,uScale;varying float vA;
 void main(){float d=uG-aT;vA=d>0.?exp(-d*2.2)*(.8+.6*aBig):0.;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=vA>.004?min(max((.4+.45*aBig)*(1.+d*1.6)*uScale/-mv.z,1.),72.):0.;}`,
    fragmentShader: `varying float vA;void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;if(d>1.)discard;
 float star=(max(0.,1.-abs(q.x)*14.)+max(0.,1.-abs(q.y)*14.))*(1.-d);float a=(pow(1.-d,2.2)+star*.7)*vA;gl_FragColor=vec4(vec3(1.,.95,.84)*a,a);}`,
  }));
  const sparks = new THREE.Points(spGeo, spMat);
  sparks.renderOrder = 2;
  group.add(sparks);

  // 機車排氣：偶爾有一台看不見的機車沿著路騎過，留下一道慢慢散開的煙
  const EN = 360, eO = [], eR = [];
  for (let i = 0; i < EN; i++) { eO.push(R() * 3); eR.push(R() * 2 - 1, R(), R() * 2 - 1); }
  const exGeo = track(new THREE.BufferGeometry());
  exGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(EN * 3), 3));
  exGeo.setAttribute('aO', new THREE.Float32BufferAttribute(eO, 1));
  exGeo.setAttribute('aR', new THREE.Float32BufferAttribute(eR, 3));
  exGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), 30);
  const exMat = track(new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute float aO;attribute vec3 aR;uniform float uPass,uDir,uScale,uWind,uDay;varying float vA;varying vec3 vC;
 void main(){float age=uPass-aO;vA=0.;
  vec3 p=vec3(uDir*(-${(slabW / 2 + 2).toFixed(1)}+aO/3.*${(slabW + 4).toFixed(1)}),${(Y0 + 0.35).toFixed(2)},3.2);
  if(age>0.&&age<13.){p+=vec3(aR.x*.35*age-uDir*.25*age,.22*age+aR.y*.15*age,-.42*age+aR.z*.3*age);
   vA=.065*smoothstep(0.,.3,age)*(1.-smoothstep(2.5,12.,age));}
  vC=mix(vec3(.16,.17,.2),vec3(.6,.63,.68),uDay);
  vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=vA>.002?min(max((.3+age*.2)*uScale/-mv.z,1.),160.):0.;}`,
    fragmentShader: `varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vC,pow(1.-d,1.8)*vA);}`,
  }));
  const exhaust = new THREE.Points(exGeo, exMat);
  exhaust.renderOrder = 3; exhaust.frustumCulled = true;
  group.add(exhaust);

  // 點選用的隱形平面（摸柵欄）
  const hitGeo = track(new THREE.PlaneGeometry(FL + 3, H + 3));
  const hitMat = track(new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
  const hitPlane = new THREE.Mesh(hitGeo, hitMat);
  hitPlane.position.set(0, Y0 + H / 2 + 0.5, ZF);
  group.add(hitPlane);

  // ── 狀態 ────────────────────────────────────────────────
  const state = { G: 0, speed: 1, ei: 0, detail: 1, touchA: 0, passT: 0, nextPass: 6 + R() * 6, gust: 0, rattleArm: true };
  function setGrown() { state.G = doneT + AGE * 4; state.ei = events.length; U.uG.value = state.G; }
  function regrow() { state.G = 0; state.ei = 0; U.uG.value = 0; U.uRing.value.w = 99; }
  if (opts.grown) setGrown();

  const grownLen = (b) => Math.min(b.len, Math.max(0, (state.G - b.start) * V));
  function progress() { let s = 0; for (const b of all) s += grownLen(b); return s / totalLen; }

  // 手指在 (x, y)（柵欄座標，y 從瀝青面算起）附近的鐵條；只算已經長出來的部分
  function nearBar(x, y) {
    if (x < -half - 1 || x > half + 1 || y < -0.3 || y > H + 1.5) return null;
    let best = null, bd = Infinity;
    for (const b of all) {
      const gl = grownLen(b); if (gl <= 0) continue;
      for (const p of b.pts) {
        if (p[3] > gl) break;
        const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
        if (d < bd) { bd = d; best = p; }
      }
    }
    return best ? { d: Math.sqrt(bd), local: new THREE.Vector3(best[0], Y0 + best[1], ZF + best[2]) } : null;
  }
  const toFence = (local) => [local.x, local.y - Y0];
  function setTouch(local, a) { if (local) U.uTouchP.value.copy(local); state.touchA = a; }
  function ring(local) { U.uRing.value.set(local.x, local.y, local.z, 0); }

  function setDetail(f) {
    state.detail = f;
    fence.visible = sparks.visible = exhaust.visible = f > 0;
  }

  function update(dt) {
    const k = reduce ? 0.5 : 1;
    const g0 = state.G;
    state.G += dt * state.speed; U.uG.value = state.G;
    U.uTime.value += dt * k;
    const fired = [];
    while (state.ei < events.length && events[state.ei].t <= state.G) { if (events[state.ei].t > g0 - 0.05) fired.push(events[state.ei]); state.ei++; }
    // 風：硬化之後才吹起來
    const t = U.uTime.value, on = ss(0, 8, state.G - doneT - AGE);
    const n = 0.5 * Math.sin(t * 0.31) + 0.3 * Math.sin(t * 0.73 + 1) + 0.25 * Math.sin(t * 1.9 + 2);
    state.gust = on * (0.3 + 0.7 * Math.max(0, n));
    U.uWind.value = state.gust * (reduce ? 0.25 : 1);
    let rattle = 0;
    if (state.rattleArm && state.gust > 0.62) { rattle = state.gust; state.rattleArm = false; }
    if (state.gust < 0.5) state.rattleArm = true;
    // 摸
    U.uTouchA.value += (state.touchA - U.uTouchA.value) * Math.min(1, dt * 10);
    if (U.uRing.value.w < 99) U.uRing.value.w += dt;
    // 機車
    let pass = 0;
    state.passT += dt;
    if (state.passT > state.nextPass) { state.passT = 0; state.nextPass = 18 + R() * 16; U.uPass.value = 0; U.uDir.value = R() < 0.5 ? 1 : -1; pass = U.uDir.value; }
    if (U.uPass.value < 99) U.uPass.value += dt;
    const settled = state.G > doneT + AGE * 1.2;
    return { fired, pass, rattle, gust: state.gust, progress: settled ? 1 : progress(), settled, sinceSettled: state.G - doneT - AGE * 1.2 };
  }

  function dispose() {
    for (const d of disposables) d.dispose();
    disposables.length = 0;
    group.clear();
  }

  return { group, U, state, update, regrow, setGrown, setDetail, nearBar, toFence, setTouch, ring, hitPlane, events, doneT, reduce, dispose };
}
