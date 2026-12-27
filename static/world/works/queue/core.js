// 排隊的人潮 · 本體（不碰 DOM 介面）：一條流水線上的隊伍、咖啡機、轉盤、外側的白亮走廊
//   const q = createQueue(THREE, { scale })（只在世界裡用，這件沒有獨立頁）
//   q.group：放進場景（作品座標是公尺：地面 y = 0，正面朝 +z；x 往右）
//   每幀 q.update(dt, camera)；q.setDetail(0–2) 遠近分級；q.setLight(day, dusk, sun（作品座標）, uScale)
//   q.next() 催下一杯；q.pick(raycaster) → 人；q.tap(人, 鏡頭) 讓他整理自己；q.say 目前的句子（原文）；q.events 這一幀的聲音事件
//
// 設計（風格詞：SteamPunk＋Tenebrism）
//   隊伍＝流水線：人站在滾輪輸送帶上（「像流水線上的珠子一樣緩慢滾動著自己的腳步」），一條線從每個人胸口穿過（「像被線串起來一樣」）。
//   咖啡機＝蒸汽龐克的銅鍋爐（「混和龐克般的蒸氣」），杯子排在像彈巢的圓盤上，一次轉一格。
//   隊首站上有齒的轉盤，拿到咖啡後轉半圈，沿著外側那排白光的框被「發射」出去（「也像上膛的子彈 發射後便再無干係」），線也跟著斷開。
//   光：黃光由左到右（左邊的大燈＋隊伍上方與之間的一串吊燈），白光在外側（後面的走廊）；人臉只有朝光的那一面亮（Tenebrism）。
//     世界沒有陰影貼圖：人的「自己擋自己」是先算好存在頂點裡的（people.bin 的 vis：光從前後左右來時各被擋住多少），照光的方向混合。
//   人：people.bin 由 .claude/skills/1etbe-world/tools/people/ 的「石匠」捏好（十種人、每種兩段細節、13 根骨頭），走近才下載；
//     骨頭每幀在 CPU 算（兩節 IK 的手腳），寫進一張小的浮點貼圖，一種人一次繪製。
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 鏡頭（作品座標）
export const VIEWS = {
  all: (portrait) => (portrait ? { t: [-0.75, 0.7, 0], p: [-1.2, 8.4, 16.8] } : { t: [0.45, 0.95, 0], p: [-0.7, 2.85, 9.8] }),
  list: [
    { n: '隊首', t: [-2.75, 1.28, -1.2], p: [-2.3, 1.75, 1.75] },
    { n: '臉上的光', t: [0.55, 1.56, 2.2], p: [-2.0, 1.72, 3.7] },
    { n: '腳步', t: [0.5, 0.34, 2.1], p: [-1.0, 0.62, 4.0] },
    { n: '白亮走廊', t: [-1.2, 1.2, -2.82], p: [7.4, 1.5, -2.5] },
    { n: '整條線', t: [0.7, 0.4, 0.2], p: [0.2, 7.2, 5.2] },
  ],
};
// 隊伍走的路（從隊尾到隊首），彎成一條 S
const PATH = [[7.4, 1.35], [6.1, 1.5], [4.8, 1.8], [3.2, 2.12], [1.2, 2.25], [-0.6, 2.12], [-1.68, 1.36], [-0.75, 0.6], [1.0, 0.45], [2.75, 0.4], [3.75, -0.37], [2.8, -1.12], [1.0, -1.26], [-0.8, -1.2], [-2.2, -1.18]];
const BY = 0.13;                       // 輸送帶的高度
const HEAD0 = [-2.2, -1.18], EXITZ = -2.82, DISC = [-2.2, -2.0], DISC_R = 1.12;   // 隊首的位置、出口那條線、轉盤
const FIRST = 1.32, GAP = 0.8;         // 隊首到第二個人、之後每個人的間距
const MACH = [-4.12, -1.5];            // 咖啡機
const CAR = [-3.17, 1.12, -1.18], CAR_R = 0.42;   // 杯子的圓盤（像彈巢）
// 吊燈：[x, y, z, 強度]；第 0 盞是左前方的大燈（由左到右的黃光）
const LAMPS = [[-4.95, 2.42, 2.35, 5.2], [-2.5, 2.5, 2.92, 0.7], [-0.75, 2.3, 2.9, 0.75], [1.15, 2.48, 2.87, 0.75], [3.0, 2.28, 2.84, 0.75], [4.85, 2.46, 2.81, 0.7], [-2.1, 2.38, -0.5, 1.3], [-0.45, 2.1, -0.42, 1], [1.2, 2.36, -0.36, 1], [2.6, 2.12, -0.4, 1], [4.3, 2.4, -0.5, 0.9]];
const NB = LAMPS.length, ROWS = 32, COLS = 48;
// 原文的句子（狀態列；照搬 0018）
const SAY = { brew: '咖啡機沖泡的機械嗡鳴', steam: '混和龐克般的蒸氣', hand: '將咖啡轉手給隊首', turn: '不斷輪轉', load: '也像上膛的子彈', fire: '發射後便再無干係', fill: '新的隊首填上空位', groom: '待機中整理自身' };

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ── 光（所有材質共用）：左邊的大燈與一串吊燈（黃）、外側走廊（白）、世界的太陽與天色 ──
const LIT = /* glsl */`
uniform vec3 uSunL;uniform float uDay,uDusk,uLamp,uFlash;uniform vec4 uB[${NB}];
// 第 0 盞是左前方的大燈：照得遠，亮度由左到右慢慢退掉
vec3 warmAt(vec3 p){vec3 k=uB[0].xyz-p;float kq=dot(k,k);vec3 s=k*(uB[0].w/((1.6+kq*.3)*sqrt(kq)));for(int i=1;i<${NB};i++){vec3 d=uB[i].xyz-p;float q=dot(d,d);s+=d*(uB[i].w/((.5+q)*sqrt(q+.02)));}return s;}
vec3 coldAt(vec3 p){vec3 c=vec3(clamp(p.x,-.7,5.7),1.7,-3.35)-p;return c/(dot(c,c)+.9);}
const vec3 WARM=vec3(1.,.66,.29),COLD=vec3(.86,.94,1.);
vec3 sunCol(){float low=1.-smoothstep(.02,.45,uSunL.y);return vec3(1.,.93-.36*low,.82-.52*low)*smoothstep(-.05,.12,uSunL.y);}
vec3 ambient(vec3 N){vec3 sky=mix(vec3(.028,.036,.075),vec3(.40,.47,.56),uDay)+vec3(.13,.07,.03)*uDusk;vec3 gr=mix(vec3(.02,.018,.016),vec3(.17,.17,.12),uDay);return mix(gr,sky,N.y*.5+.5);}
vec3 tone(vec3 c){c*=1.12;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
`;

export function createQueue(THREE, opts = {}) {
  const V3 = THREE.Vector3, Q4 = THREE.Quaternion, scale = opts.scale ?? 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 手機（和草一樣的判斷）：人用粗的那一段網格、蒸氣少一半
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const group = new THREE.Group(); group.scale.setScalar(scale);
  const R = mulberry(18), trash = [];
  const track = (o) => { trash.push(o); return o; };
  const hex = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };   // 線性顏色
  const events = [];

  // ── 路：依弧長取樣 ──
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new V3(x, 0, z)), false, 'centripetal');
  const NP = 900, pts = curve.getSpacedPoints(NP), LEN = curve.getLength();
  // d＝離隊首的距離（沿路往回）；回傳位置與前進方向
  const at = (d, o = {}) => {
    const u = clamp((1 - d / LEN) * NP, 0, NP - 1e-3), i = Math.floor(u), f = u - i, a = pts[i], b = pts[i + 1], h = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const p0 = pts[Math.max(0, i - 6)], p1 = pts[Math.min(NP, i + 7)], hh = Math.hypot(p1.x - p0.x, p1.z - p0.z) || h;
    o.x = lerp(a.x, b.x, f); o.z = lerp(a.z, b.z, f); o.dx = (p1.x - p0.x) / hh; o.dz = (p1.z - p0.z) / hh; return o;
  };
  const slotD = (i) => (i === 0 ? 0 : FIRST + (i - 1) * GAP);
  const N = Math.min(ROWS - 3, Math.floor((LEN - 1.9 - FIRST) / GAP) + 2);   // 隊伍裡有幾個人
  const POOL = N + 2;

  // ── 共用的 uniform ──
  const U = {
    uSunL: { value: new V3(0.3, 0.8, 0.4).normalize() }, uDay: { value: 1 }, uDusk: { value: 0 }, uLamp: { value: 1 }, uFlash: { value: 0 }, uT: { value: 0 }, uScale: { value: 800 },
    uB: { value: LAMPS.map((l) => new THREE.Vector4(...l)) }, uInv: { value: new THREE.Matrix4() }, uRoll: { value: 0 }, uChase: { value: -9 },
  };

  // ── 金屬、木頭、鑄鐵：一套材質（頂點顏色＋金屬度與粗糙度），反光是自己算的小環境（天、地、黃燈、走廊的白光）──
  const metalVS = (inst, extra = '') => `attribute vec3 aC;attribute vec2 aM;varying vec3 vC,vN,vP,vW;varying vec2 vM;uniform mat4 uInv;uniform float uRoll,uT;${LIT}
void main(){vec4 p=vec4(position,1.);vec3 n=normal;${extra}${inst ? 'p=instanceMatrix*p;n=mat3(instanceMatrix)*n;' : ''}
 vec4 w=modelMatrix*p;vP=(uInv*w).xyz;vN=mat3(uInv)*(mat3(modelMatrix)*n);vC=aC;vM=aM;vW=warmAt(vP);gl_Position=projectionMatrix*viewMatrix*w;}`;
  const metalFS = `varying vec3 vC,vN,vP,vW;varying vec2 vM;uniform vec3 uEye;${LIT}
vec3 env(vec3 r,float ro){vec3 c=mix(vec3(.05,.045,.04)*(.4+uDay),mix(vec3(.05,.07,.14),vec3(.62,.74,.9),uDay),smoothstep(-.12-ro,.1+ro,r.y));
 c+=vec3(.5,.22,.08)*uDusk*smoothstep(.4,0.,abs(r.y));
 c+=COLD*2.2*uLamp*smoothstep(.35+ro*.4,.0,abs(r.y-.32))*smoothstep(.1,.75,-r.z);return c;}
void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.&&!gl_FrontFacing)N=-N;
 float wl=length(vW),mt=vM.x,ro=vM.y;vec3 L=vW/max(wl,1e-4),r=reflect(-V,N);
 vec3 cd=coldAt(vP);float cl=length(cd);
 float sh=smoothstep(-.02,.12,vP.y)*.35+.65;
 vec3 dif=ambient(N)*sh+WARM*uLamp*wl*max(dot(N,L)*.8+.2,0.)*1.15+COLD*uLamp*cl*max(dot(N,cd/cl)*.8+.2,0.)*1.1+sunCol()*max(dot(N,uSunL),0.)*.95;
 float k=mix(260.,14.,ro);vec3 hw=normalize(L+V),hs=normalize(uSunL+V);
 vec3 sp=env(r,ro)*mix(.9,.35,ro)+WARM*uLamp*wl*pow(max(dot(N,hw),0.),k)*mix(9.,1.2,ro)+sunCol()*pow(max(dot(N,hs),0.),k)*mix(7.,.8,ro);
 float fr=pow(1.-max(dot(N,V),0.),5.);
 vec3 c=vC*dif*(1.-mt*.82)+sp*mix(vec3(.035+.3*fr*(1.-ro)),mix(vC*1.25,vec3(1.),fr),mt)*sh;
 gl_FragColor=vec4(tone(c),1.);}`;
  U.uEye = { value: new V3(0, 2, 8) };
  const metal = track(new THREE.ShaderMaterial({ uniforms: U, vertexShader: metalVS(false), fragmentShader: metalFS }));
  const metalI = track(new THREE.ShaderMaterial({ uniforms: U, vertexShader: metalVS(true), fragmentShader: metalFS }));
  const rollMat = track(new THREE.ShaderMaterial({ uniforms: U, vertexShader: metalVS(true, 'float ca=cos(uRoll),sa=sin(uRoll);p.xy=mat2(ca,sa,-sa,ca)*p.xy;n.xy=mat2(ca,sa,-sa,ca)*n.xy;'), fragmentShader: metalFS }));

  // 顏色、金屬度、粗糙度
  const C = { brass: ['#c99a45', 1, 0.28], old: ['#8f6a30', 1, 0.5], copper: ['#c9714a', 1, 0.26], iron: ['#26262a', 0.55, 0.55], steel: ['#9aa0a6', 1, 0.3], dark: ['#141316', 0.3, 0.6], wood: ['#5a3420', 0, 0.45], dial: ['#efe6cf', 0, 0.4], red: ['#a3261c', 0, 0.35], cup: ['#f2efe8', 0, 0.6], kraft: ['#8d5f3a', 0, 0.8], cream: ['#e9dcc0', 0, 0.3] };
  const dress = (g, m) => {
    const n = g.attributes.position.count, [r, gg, b] = hex(m[0]), c = new Float32Array(n * 3), a = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { c.set([r, gg, b], i * 3); a.set([m[1], m[2]], i * 2); }
    g.setAttribute('aC', new THREE.BufferAttribute(c, 3)); g.setAttribute('aM', new THREE.BufferAttribute(a, 2));
    for (const k of ['uv', 'uv1', 'tangent']) g.deleteAttribute(k);
    if (!g.index) g.setIndex([...Array(n).keys()]);
    return g;
  };
  const kit = () => {
    const list = [], tiny = [], m4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new Q4(), s = new V3();
    const add = (g, m, p = [0, 0, 0], r = [0, 0, 0], k = 1) => { m4.compose(new V3(...p), q.setFromEuler(e.set(...r)), Array.isArray(k) ? s.set(...k) : s.setScalar(k)); g.applyMatrix4(m4); (api.small ? tiny : list).push(dress(g, m)); };
    const cyl = (r1, r2, h, m, p, r, seg = 24, open = false) => add(new THREE.CylinderGeometry(r1, r2, h, seg, 1, open), m, p, r);
    const box = (w, h, d, m, p, r) => add(new THREE.BoxGeometry(w, h, d), m, p, r);
    const ball = (r, m, p, k = 1, seg = 14) => add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.6)), m, p, undefined, k);
    const tor = (r, t, m, p, r3, seg = 36, arc = TAU) => add(new THREE.TorusGeometry(r, t, 8, seg, arc), m, p, r3);
    const lathe = (prof, m, p, seg = 40) => add(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), seg), m, p);
    const tube = (P, r, m, seg = 24, rs = 8) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => new V3(...p))), seg, r, rs), m);
    // 大件排前面、small = true 之後加的小件排後面；userData.big＝大件的索引數（很遠時只畫這一段）
    const merge = () => { const g = track(mergeGeometries([...list, ...tiny])); g.userData.big = list.reduce((a, q) => a + q.index.count, 0); return g; };
    const api = { add, cyl, box, ball, tor, lathe, tube, merge, small: false };
    return api;
  };

  // ── 不動的東西合成一個網格：輸送帶的軌、燈柱與電線、咖啡機 ──
  const K = kit();
  { // 兩條軌與底板（沿著路掃出來；在轉盤邊停下）
    const d0 = 0.86, d1 = LEN - 0.55, n = 190, sweep = (off, w, y0, y1, m) => {
      const P = [], I = [], o = {};
      for (let i = 0; i <= n; i++) { at(lerp(d1, d0, i / n), o); const rx = -o.dz, rz = o.dx; for (const [a, y] of [[off - w, y0], [off - w, y1], [off - w, y1], [off + w, y1], [off + w, y1], [off + w, y0]]) P.push(o.x + rx * a, y, o.z + rz * a); }
      for (let i = 0; i < n; i++) for (const k of [0, 2, 4]) { const a = i * 6 + k, b = a + 6; I.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); K.add(g, m);
    };
    sweep(0.385, 0.02, 0, 0.165, C.brass); sweep(-0.385, 0.02, 0, 0.165, C.brass); sweep(0, 0.36, 0, 0.035, C.dark);
    K.small = true;
    const o = {}; for (let d = d0 + 0.3; d < d1; d += 0.8) { at(d, o); for (const s of [1, -1]) K.ball(0.014, C.steel, [o.x - o.dz * 0.408 * s, 0.1, o.z + o.dx * 0.408 * s], 1, 6); }
  }
  { // 咖啡機
    const [mx, mz] = MACH; K.small = false;
    K.lathe([[0.001, 0], [0.7, 0], [0.7, 0.06], [0.62, 0.1], [0.6, 0.16], [0.56, 0.2], [0.56, 0.84], [0.6, 0.88], [0.66, 0.92], [0.7, 0.96], [0.7, 1.0], [0.001, 1.0]], C.iron, [mx, 0, mz], 44);
    K.small = true;
    for (const y of [0.2, 0.84]) K.tor(0.565, 0.016, C.brass, [mx, y, mz], [Math.PI / 2, 0, 0], 44);
    K.tor(0.7, 0.014, C.brass, [mx, 0.985, mz], [Math.PI / 2, 0, 0], 44);
    // 鍋爐：銅桶、黃銅箍與鉚釘、圓頂
    K.small = false;
    K.lathe([[0.4, 0], [0.445, 0.04], [0.45, 0.09], [0.43, 0.13], [0.43, 0.8], [0.45, 0.84], [0.45, 0.89], [0.43, 0.93], [0.4, 1.05], [0.32, 1.16], [0.2, 1.235], [0.09, 1.26], [0.075, 1.3], [0.1, 1.33], [0.07, 1.36], [0.03, 1.4]], C.copper, [mx, 1.0, mz], 44);
    K.small = true;
    for (const y of [1.07, 1.45, 1.865]) { K.tor(0.44, 0.02, C.brass, [mx, y, mz], [Math.PI / 2, 0, 0], 44); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; K.ball(0.013, C.brass, [mx + Math.cos(a) * 0.462, y, mz + Math.sin(a) * 0.462], 1, 6); } }
    K.ball(0.07, C.brass, [mx, 2.45, mz], [1, 1.25, 1]); K.cyl(0.004, 0.03, 0.16, C.brass, [mx, 2.6, mz], undefined, 10);
    // 煙囪與管線（龐克般的蒸氣從這裡噴）
    const pipe = (x, z, h, r, m) => { K.small = false; K.tube([[mx + x * 0.6, 1.2, mz + z * 0.6], [mx + x, 1.24, mz + z], [mx + x * 1.05, 1.5, mz + z * 1.05], [mx + x * 1.05, h - 0.1, mz + z * 1.05]], r, m, 22, 10); K.cyl(r * 1.9, r * 1.1, 0.12, C.brass, [mx + x * 1.05, h - 0.04, mz + z * 1.05], undefined, 14, true); K.small = true; for (const y of [1.6, 2.0]) if (y < h - 0.2) K.tor(r * 1.2, 0.012, C.brass, [mx + x * 1.05, y, mz + z * 1.05], [Math.PI / 2, 0, 0], 14); };
    pipe(-0.5, 0.22, 2.9, 0.055, C.copper); pipe(-0.46, -0.28, 2.6, 0.045, C.steel); pipe(-0.1, -0.52, 3.05, 0.06, C.copper);
    K.tube([[mx + 0.42, 1.75, mz + 0.05], [mx + 0.62, 1.82, mz + 0.08], [mx + 0.7, 1.66, mz + 0.16], [mx + 0.68, 1.42, mz + 0.24]], 0.026, C.brass, 22, 8);
    K.tube([[mx + 0.36, 1.3, mz - 0.24], [mx + 0.58, 1.3, mz - 0.3], [mx + 0.62, 1.12, mz - 0.32], [mx + 0.6, 1.0, mz - 0.33]], 0.022, C.steel, 18, 8);
    K.tube([[mx - 0.3, 1.55, mz + 0.34], [mx - 0.34, 1.66, mz + 0.52], [mx - 0.2, 1.78, mz + 0.52], [mx - 0.16, 1.92, mz + 0.4]], 0.018, C.brass, 18, 7);
    // 出水口（在圓盤最靠機器的那一格上方）與把手
    const sx = CAR[0] - CAR_R;
    K.cyl(0.075, 0.075, 0.1, C.brass, [sx, 1.46, CAR[2]], undefined, 20); K.cyl(0.05, 0.028, 0.07, C.steel, [sx, 1.385, CAR[2]], undefined, 16); K.tube([[mx + 0.4, 1.5, mz + 0.12], [mx + 0.48, 1.52, mz + 0.24], [sx, 1.5, CAR[2]]], 0.034, C.brass, 12, 8);
    for (const [a, y] of [[0.95, 1.62], [0.45, 1.72]]) { const x = mx + Math.cos(a) * 0.44, z = mz + Math.sin(a) * 0.44; K.tube([[x, y, z], [x + Math.cos(a) * 0.14, y + 0.03, z + Math.sin(a) * 0.14], [x + Math.cos(a) * 0.2, y + 0.2, z + Math.sin(a) * 0.2], [x + Math.cos(a) * 0.23, y + 0.36, z + Math.sin(a) * 0.23]], 0.013, C.steel, 14, 7); K.ball(0.036, C.wood, [x + Math.cos(a) * 0.235, y + 0.4, z + Math.sin(a) * 0.235], [1, 1.35, 1], 10); }
    // 圓盤的托臂
    K.cyl(0.05, 0.075, CAR[1] - 0.1, C.iron, [CAR[0], (CAR[1] - 0.1) / 2, CAR[2]], undefined, 14); K.cyl(0.2, 0.24, 0.05, C.iron, [CAR[0], 0.025, CAR[2]], undefined, 20);
    K.tube([[mx + 0.5, 0.95, mz + 0.2], [CAR[0] - 0.2, 0.92, CAR[2]], [CAR[0], 1.02, CAR[2]]], 0.026, C.brass, 12, 7);
    // 壓力錶（面向 +z）
    for (const [x, y, r] of [[mx - 0.02, 1.665, 0.135], [mx + 0.27, 1.27, 0.08], [mx - 0.27, 1.25, 0.08]]) {
      const z = mz + Math.sqrt(Math.max(0, 0.43 ** 2 - (x - mx) ** 2)) + 0.045;
      K.cyl(r, r, 0.07, C.brass, [x, y, z], [Math.PI / 2, 0, 0], 26); K.cyl(r * 0.87, r * 0.87, 0.074, C.dial, [x, y, z], [Math.PI / 2, 0, 0], 26); K.tor(r * 0.95, r * 0.09, C.brass, [x, y, z + 0.036], undefined, 28);
      for (let i = 0; i <= 10; i++) { const a = -0.75 * Math.PI + i * 0.15 * Math.PI, s = Math.sin(a), c = Math.cos(a); K.box(r * 0.035, r * (i % 5 ? 0.12 : 0.2), 0.002, i > 7 ? C.red : C.dark, [x + s * r * 0.7, y + c * r * 0.7, z + 0.0385], [0, 0, -a]); }
    }
    // 台面上的小東西：磨豆機的漏斗、一疊杯子
    K.lathe([[0.001, 0], [0.075, 0], [0.075, 0.12], [0.05, 0.15], [0.05, 0.17], [0.12, 0.33], [0.12, 0.35], [0.001, 0.35]], C.old, [mx - 0.42, 1.0, mz + 0.46], 22);
    for (let i = 0; i < 6; i++) K.cyl(0.043, 0.032, 0.1, i % 2 ? C.cup : C.cream, [mx + 0.34, 1.05 + i * 0.022, mz + 0.5], undefined, 16);
  }
  { // 燈柱、電線、燈頭；左前方的大燈
    const post = (x, z, h, arm) => { K.small = false; K.cyl(0.022, 0.03, h, C.iron, [x, h / 2, z], undefined, 10); K.small = true; K.lathe([[0.001, 0], [0.12, 0], [0.12, 0.03], [0.06, 0.06], [0.045, 0.16], [0.03, 0.2]], C.iron, [x, 0, z], 18); K.ball(0.035, C.brass, [x, h + 0.02, z], 1, 10); for (const y of [0.9, h - 0.35]) K.tor(0.032, 0.01, C.brass, [x, y, z], [Math.PI / 2, 0, 0], 14); if (arm) K.tube([[x, h - 0.32, z], [x + arm * 0.14, h - 0.2, z], [x + arm * 0.2, h - 0.04, z], [x + arm * 0.1, h + 0.04, z], [x + arm * 0.05, h - 0.04, z]], 0.009, C.iron, 18, 6); };
    post(-5.2, 2.96, 2.95, 1); post(6.1, 2.79, 2.95, -1); post(5.35, -0.62, 2.95, -1);
    const wire = (a, b, sag, lamps) => {
      const y = (t) => lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), P = []; for (let i = 0; i <= 14; i++) { const t = i / 14; P.push([lerp(a[0], b[0], t), y(t), lerp(a[2], b[2], t)]); }
      K.tube(P, 0.0075, C.dark, 48, 5);
      for (const l of lamps) { const [x, ly, z] = LAMPS[l], t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1), yy = y(t), top = ly + 0.13; K.cyl(0.005, 0.005, Math.max(0.02, yy - top), C.dark, [x, (yy + top) / 2, z], undefined, 5); K.cyl(0.026, 0.034, 0.075, C.brass, [x, ly + 0.095, z], undefined, 14); K.lathe([[0.03, 0.1], [0.06, 0.088], [0.115, 0.045], [0.118, 0.04], [0.06, 0.078], [0.03, 0.09]], C.iron, [x, ly + 0.03, z], 22); }
    };
    wire([-5.2, 2.93, 2.96], [6.1, 2.93, 2.79], 0.2, [1, 2, 3, 4, 5]); wire([MACH[0], 2.66, MACH[1]], [5.35, 2.93, -0.62], 0.06, [6, 7, 8, 9, 10]);
    const [lx, ly, lz] = LAMPS[0]; // 大燈：一個朝右的銅罩
    K.tube([[-5.2, 2.74, 2.96], [-5.16, 2.88, 2.7], [lx - 0.04, 2.82, lz], [lx - 0.07, 2.62, lz]], 0.014, C.iron, 16, 7);
    const shade = new THREE.LatheGeometry([[0.05, -0.2], [0.09, -0.18], [0.12, -0.1], [0.21, 0.06], [0.235, 0.14], [0.225, 0.14], [0.2, 0.06], [0.1, -0.09], [0.05, -0.14]].map(([x, y]) => new THREE.Vector2(x, y)), 30); K.add(shade, C.copper, [lx, ly, lz], [0, 0.12, -Math.PI / 2 - 0.2]);
  }
  const stillG = K.merge(), still = new THREE.Mesh(stillG, metal); still.material.side = THREE.DoubleSide; group.add(still);

  // ── 滾輪 ──
  const rollG = track(dress(new THREE.CylinderGeometry(0.042, 0.042, 0.72, 7, 1, true).rotateX(Math.PI / 2), C.steel));
  const rn = Math.floor((LEN - 0.55 - 0.9) / 0.125), rollers = new THREE.InstancedMesh(rollG, rollMat, rn), mt = new THREE.Matrix4(), o1 = {};
  for (let i = 0; i < rn; i++) { at(0.92 + i * 0.125, o1); mt.makeRotationY(Math.atan2(-o1.dz, o1.dx)).setPosition(o1.x, 0.085, o1.z); rollers.setMatrixAt(i, mt); }
  rollers.frustumCulled = false; group.add(rollers);

  // ── 齒輪 ──
  const gearGeo = (teeth, holes) => {
    const s = new THREE.Shape(), n = teeth * 4; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, r = i % 4 < 2 ? 1 : 0.86; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath();
    for (let i = 0; i < holes; i++) { const a = i / holes * TAU, h = new THREE.Path(); h.absarc(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.19, 0, TAU, true); s.holes.push(h); }
    const c = new THREE.Path(); c.absarc(0, 0, 0.09, 0, TAU, true); s.holes.push(c);
    return track(dress(new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 10 }), C.brass));
  };
  const GEARS = [[-4.12, 0.52, -0.9, 0.3, 0, 1], [-3.7, 0.7, -0.9, 0.2, 0.08, -1.5], [-4.5, 0.74, -0.9, 0.17, 0.1, -1.76], [-4.42, 0.34, -0.88, 0.13, 0, -2.3]];
  const gears = new THREE.InstancedMesh(gearGeo(14, 5), metalI, GEARS.length); gears.frustumCulled = false; group.add(gears);

  // ── 轉盤（像彈巢；半圈一次，把隊首從隊伍這側轉到出口那側）──
  const D = kit();
  D.cyl(DISC_R - 0.05, DISC_R - 0.05, 0.05, C.old, [0, BY - 0.025, 0], undefined, 60); D.cyl(DISC_R - 0.12, DISC_R - 0.12, 0.006, C.iron, [0, BY + 0.001, 0], undefined, 60); D.tor(DISC_R - 0.09, 0.012, C.brass, [0, BY + 0.003, 0], [Math.PI / 2, 0, 0], 60);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; D.box(0.075, 0.05, 0.075, C.brass, [Math.cos(a) * (DISC_R - 0.03), BY - 0.026, Math.sin(a) * (DISC_R - 0.03)], [0, -a, 0]); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + Math.PI / 6 * 3; D.tor(0.27, 0.011, i % 3 === 0 ? C.brass : C.old, [Math.cos(a) * 0.76, BY + 0.005, Math.sin(a) * 0.76], [Math.PI / 2, 0, 0], 30); }
  D.cyl(0.13, 0.15, 0.03, C.brass, [0, BY + 0.012, 0], undefined, 24); D.ball(0.05, C.copper, [0, BY + 0.03, 0]);
  const disc = new THREE.Mesh(D.merge(), metal); disc.position.set(DISC[0], 0, DISC[1]); group.add(disc);
  const pit = track(new THREE.CylinderGeometry(DISC_R + 0.06, DISC_R + 0.1, 0.08, 60)); dress(pit, C.dark); const pitM = new THREE.Mesh(pit, metal); pitM.position.set(DISC[0], 0.04, DISC[1]); group.add(pitM);

  // ── 杯子的圓盤（六格）與杯子、咖啡、錶針 ──
  const CK = kit(); CK.lathe([[0.001, 0], [CAR_R + 0.07, 0], [CAR_R + 0.09, 0.012], [CAR_R + 0.07, 0.024], [0.001, 0.024]], C.brass, [0, -0.05, 0], 48); CK.cyl(0.09, 0.12, 0.05, C.copper, [0, 0, 0], undefined, 20); CK.ball(0.045, C.brass, [0, 0.04, 0]);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; CK.tor(0.05, 0.007, C.old, [Math.cos(a) * CAR_R, -0.02, Math.sin(a) * CAR_R], [Math.PI / 2, 0, 0], 20); }
  const car = new THREE.Mesh(CK.merge(), metal); car.position.set(...CAR); group.add(car);
  const cupK = kit(); cupK.lathe([[0.001, 0], [0.03, 0], [0.041, 0.105], [0.036, 0.105], [0.0355, 0.095], [0.001, 0.095]], C.cup, [0, 0, 0], 20); cupK.lathe([[0.0335, 0.028], [0.0385, 0.076]], C.kraft, [0, 0, 0], 20); cupK.lathe([[0.043, 0.104], [0.043, 0.112], [0.036, 0.122], [0.001, 0.122]], C.dark, [0, 0, 0], 20);
  const CUPS = 6 + 3, cups = new THREE.InstancedMesh(cupK.merge(), metalI, CUPS); cups.frustumCulled = false; group.add(cups);
  const pourM = track(new THREE.MeshBasicMaterial({ color: 0x3a1d0c })), pour = new THREE.Mesh(track(new THREE.CylinderGeometry(0.0055, 0.004, 1, 6).translate(0, -0.5, 0)), pourM); pour.position.set(CAR[0] - CAR_R, 1.35, CAR[2]); pour.visible = false; group.add(pour);
  const needleG = track(dress(new THREE.BoxGeometry(0.06, 1, 0.02).translate(0, 0.35, 0), C.red)), needles = new THREE.InstancedMesh(needleG, metalI, 3); needles.frustumCulled = false; group.add(needles);
  const DIAL = [[MACH[0] - 0.02, 1.665, 0.135], [MACH[0] + 0.27, 1.27, 0.08], [MACH[0] - 0.27, 1.25, 0.08]].map(([x, y, r]) => [x, y, MACH[1] + Math.sqrt(0.43 ** 2 - (x - MACH[0]) ** 2) + 0.045 + 0.042, r]);

  // ── 手機 ──
  const PH = kit(); PH.box(0.074, 0.15, 0.009, C.dark); PH.box(0.066, 0.138, 0.0012, ['#bcd6f2', 0, 0.2], [0, 0, 0.0052]);
  const phones = new THREE.InstancedMesh(PH.merge(), metalI, 10); phones.frustumCulled = false; group.add(phones);

  // ── 燈泡（玻璃裡的燈絲）與光暈 ──
  const bulbM = track(new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 vN,vV,vP;void main(){vec4 w=modelViewMatrix*instanceMatrix*vec4(position,1.);vP=position;vN=normalize(normalMatrix*(mat3(instanceMatrix)*normal));vV=normalize(-w.xyz);gl_Position=projectionMatrix*w;}',
    fragmentShader: 'uniform float uLamp,uDay;varying vec3 vN,vV,vP;void main(){float f=max(dot(normalize(vN),normalize(vV)),0.);float core=pow(f,3.);vec3 c=mix(vec3(1.,.62,.2),vec3(1.,.93,.72),core)*(1.+.25*core);gl_FragColor=vec4(min(c,1.),1.);}' }));
  const bulbs = new THREE.InstancedMesh(track(new THREE.SphereGeometry(1, 14, 10)), bulbM, NB); LAMPS.forEach((l, i) => { const r = i ? 0.052 : 0.13; mt.makeScale(r, r * (i ? 1.25 : 1), r).setPosition(l[0] + (i ? 0 : 0.05), l[1], l[2]); bulbs.setMatrixAt(i, mt); }); bulbs.frustumCulled = false; group.add(bulbs);
  // 光暈、影子、蒸氣都是「面向鏡頭或貼地的小方片」
  const quad = (n, attrs) => { const g = track(new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; for (const [k, s] of Object.entries(attrs)) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } return g; };
  const flat = (m) => { m.frustumCulled = false; m.raycast = () => {}; group.add(m); return m; };
  const haloG = quad(NB, { iA: 4 }); LAMPS.forEach((l, i) => haloG.attributes.iA.setXYZW(i, l[0] + (i ? 0 : 0.1), l[1], l[2], i ? 0.46 : 1.15));
  const halo = flat(new THREE.Mesh(haloG, track(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute vec4 iA;varying vec2 vU;void main(){vU=position.xy;vec4 m=modelViewMatrix*vec4(iA.xyz,1.);float s=length(modelMatrix[0].xyz);m.xy+=position.xy*iA.w*s;m.z+=.12*s;gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform float uLamp,uDay;varying vec2 vU;void main(){float r=length(vU);float a=exp(-r*r*7.)*.4+exp(-r*r*40.)*.5;gl_FragColor=vec4(vec3(1.,.62,.26)*a*smoothstep(1.,.6,r)*mix(1.,.38,uDay),1.);}' }))));

  // ── 外側的白亮走廊：六個白光的框、上下兩條長燈管、一片很淡的光幕 ──
  const FR = kit(), W = ['#ffffff', 0, 0.5], fx = Array.from({ length: 6 }, (_, i) => -0.55 + i * 1.26);
  { const z0 = EXITZ - 0.72, z1 = EXITZ + 0.62, h = 2.5, r = 0.02, seg = (a, b) => K2(a, b, r), K2 = (a, b, q) => { const v = new V3(...b).sub(new V3(...a)), L = v.length(), g = new THREE.CylinderGeometry(q, q, L, 7, 1); g.applyQuaternion(new Q4().setFromUnitVectors(new V3(0, 1, 0), v.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); FR.add(g, W); };
    for (const x of fx) { seg([x, 0.02, z0], [x, h - 0.28, z0]); seg([x, h - 0.28, z0], [x, h, z0 + 0.28]); seg([x, h, z0 + 0.28], [x, h, z1 - 0.28]); seg([x, h, z1 - 0.28], [x, h - 0.28, z1]); seg([x, h - 0.28, z1], [x, 0.02, z1]); }
    K2([fx[0], h, z0 + 0.28], [fx[5], h, z0 + 0.28], 0.013); K2([fx[0], h - 0.28, z0], [fx[5], h - 0.28, z0], 0.013); K2([fx[0] - 0.3, 0.02, z0], [fx[5] + 0.5, 0.02, z0], 0.016); K2([fx[0] - 0.3, 0.02, z1], [fx[5] + 0.5, 0.02, z1], 0.012); }
  const frames = new THREE.Mesh(FR.merge(), track(new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying float vX;void main(){vX=position.x;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float uChase,uDay;varying float vX;void main(){float k=exp(-pow((vX-uChase)*.9,2.));vec3 c=mix(vec3(.80,.90,1.),vec3(1.),k);gl_FragColor=vec4(c*mix(.96,1.,uDay),1.);}' }))); group.add(frames);
  const veil = flat(new THREE.Mesh(track(new THREE.PlaneGeometry(8.6, 3.5).translate(2.5, 1.35, EXITZ - 0.74)), track(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU;varying vec3 vP;void main(){vU=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float uDay,uChase,uT;varying vec2 vU;varying vec3 vP;void main(){float ex=smoothstep(0.,.16,vU.x)*smoothstep(1.,.84,vU.x);float y=vP.y;float a=exp(-pow(y-2.35,2.)*3.)*.55+exp(-pow(y-.0,2.)*2.2)*.5+.16;a*=ex*smoothstep(-.45,.0,y)*smoothstep(3.1,2.5,y);float s=.5+.5*sin(vP.x*4.987+2.74);a*=.8+.2*s;float k=exp(-pow((vP.x-uChase)*.7,2.));gl_FragColor=vec4(mix(vec3(.84,.92,1.),vec3(1.),k),a*mix(.62,.42,uDay)+k*.4*ex*smoothstep(-.3,.3,y)*smoothstep(3.,2.,y));}' }))));
  veil.renderOrder = 1;

  // ── 地面：被踩實的泥土（沿著隊伍），燈光落在上面 ──
  { const nx = 80, nz = 48, g = track(new THREE.PlaneGeometry(13.6, 8.2, nx, nz).rotateX(-Math.PI / 2).translate(0.9, 0.012, -0.35)), P = g.attributes.position, a = new Float32Array(P.count), sp = []; for (let i = 0; i <= NP; i += 12) sp.push(pts[i]);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); let d = 9; for (const p of sp) d = Math.min(d, Math.hypot(p.x - x, p.z - z)); d = Math.min(d, Math.hypot(DISC[0] - x, DISC[1] - z) - 1, Math.hypot(MACH[0] - x, MACH[1] - z) - 0.55, Math.max(-0.9 - x, x - 6.1, Math.abs(z - EXITZ) - 0.55, 0) + 0.15); a[i] = d; }
    g.setAttribute('aD', new THREE.BufferAttribute(a, 1));
    const soil = flat(new THREE.Mesh(g, track(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: `attribute float aD;varying float vD;varying vec3 vP,vW,vK;${LIT}void main(){vP=position;vD=aD;vW=warmAt(position);vK=coldAt(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying float vD;varying vec3 vP,vW,vK;${LIT}float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
      void main(){float n=vn(vP.xz*2.1)*.6+vn(vP.xz*7.)*.3+vn(vP.xz*23.)*.1;float d=vD+(n-.5)*.75;float a=smoothstep(1.05,.55,d);if(a<.01)discard;
       vec3 c=mix(vec3(.105,.075,.047),vec3(.19,.145,.09),n);float g=smoothstep(.5,.9,d+vn(vP.xz*38.)*.5);c=mix(c,mix(vec3(.05,.085,.032),vec3(.12,.17,.06),vn(vP.xz*60.)),g*.85);
       float peb=smoothstep(.80,.86,vn(vP.xz*17.+3.));c=mix(c,vec3(.3,.27,.22),peb*.6*(1.-g));
       vec3 l=ambient(vec3(0,1,0))*.95+WARM*uLamp*max(vW.y,0.)*1.25+COLD*uLamp*max(vK.y,0.)*2.2+sunCol()*max(uSunL.y,0.)*.9;
       l*=mix(.42,1.,smoothstep(.0,.6,vD));gl_FragColor=vec4(tone(c*l*1.5),a);}` })))); soil.renderOrder = -1; }

  // 人的影子：燈光把影子往右下拉長，太陽低的時候也跟著淡淡一片
  const shG = quad(POOL, { iA: 4 }), shadows = flat(new THREE.Mesh(shG, track(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: 'attribute vec4 iA;varying vec2 vU;varying float vA;void main(){vU=position.xy;vA=iA.w;vec3 p=vec3(iA.x+position.x*.5+.12,iA.y,iA.z+position.y*.34);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: 'varying vec2 vU;varying float vA;void main(){vec2 q=vU;q.x=q.x*1.1+.1;float r=length(q);float a=exp(-r*r*3.4)*smoothstep(1.,.7,length(vU));gl_FragColor=vec4(.02,.012,.006,a*.72*vA);}' })))); shadows.renderOrder = 0;

  // ── 線（從每個人胸口穿過）與在空氣中飛梭的人聲：同一種細帶子 ──
  const VO = 10, SN = POOL + 1 + VO, STR = 22;
  const strG = track(new THREE.InstancedBufferGeometry());
  { const P = [], I = []; for (let i = 0; i <= STR; i++) P.push(i / STR, -1, 0, i / STR, 1, 0); for (let i = 0; i < STR; i++) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } strG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); strG.setIndex(I); strG.instanceCount = SN; for (const k of ['iA', 'iB']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(SN * 4), 4); a.setUsage(THREE.DynamicDrawUsage); strG.setAttribute(k, a); } }
  // iA：起點＋種類（<0 線；≥0 人聲飛到哪 0–1.4）、iB：終點＋亮度
  const strands = flat(new THREE.Mesh(strG, track(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 iA,iB;uniform float uT,uScale;varying float vK,vT,vA,vS;
      vec3 F(float t){vec3 p=mix(iA.xyz,iB.xyz,t);float q=4.*t*(1.-t);float L=distance(iA.xyz,iB.xyz);if(iA.w<0.){p.y-=q*L*.075;}else{p.y+=q*(.12+.2*L);p.z+=sin(t*9.+iB.x*7.)*.05*q;}return p;}
      void main(){float t=position.x;vT=t;vK=iA.w;vA=iB.w;vS=position.y;vec4 a=modelViewMatrix*vec4(F(t),1.),b=modelViewMatrix*vec4(F(t+.02),1.);vec2 d=b.xy/-b.z-a.xy/-a.z;float l=length(d);vec2 n=l>1e-6?vec2(-d.y,d.x)/l:vec2(0.);
      float s=length(modelMatrix[0].xyz),w=(iA.w<0.?.0075:.012*(1.-abs(t-iA.w)*2.5))*s;w=max(w,1.1*-a.z/uScale);a.xy+=n*w*position.y;gl_Position=projectionMatrix*a;}`,
    fragmentShader: `uniform float uT,uDay;varying float vK,vT,vA,vS;void main(){vec3 c;float a;if(vK<0.){float g=.62+.38*sin((vT*1.+vK)*6.28+uT*1.6);c=mix(vec3(1.,.74,.32),vec3(1.,.95,.75),g*.6*(1.-abs(vS)));a=(.75+.25*g);}
      else{float q=vK-vT;a=smoothstep(.42,0.,q)*step(0.,q);a*=.9*smoothstep(1.4,1.05,vK);c=mix(vec3(.95,.93,1.),vec3(1.,.86,.6),smoothstep(0.,.3,q));}
      a*=vA*(1.-.5*vS*vS);if(a<.01)discard;gl_FragColor=vec4(c,a);}` })))); strands.renderOrder = 3;

  // ── 蒸氣 ──
  const PN = phone ? 34 : 70, puffG = quad(PN, { iA: 4, iB: 4 }), puffs = Array.from({ length: PN }, () => ({ t: 9, L: 1, p: [0, 0, 0], v: [0, 0, 0], s: 0.1, g: 0.5, a: 0 }));
  let pi = 0;
  const puff = (p, v, s, g, L, a) => { const q = puffs[pi++ % PN]; q.p = [...p]; q.v = [...v]; q.s = s; q.g = g; q.L = L; q.t = 0; q.a = a; q.k = Math.random() * 60; };
  const steam = flat(new THREE.Mesh(puffG, track(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 iA,iB;varying vec2 vU;varying vec3 vL;varying float vA,vK;${LIT}void main(){vU=position.xy;vA=iB.x;vK=iB.y;float c=cos(iB.z),s=sin(iB.z);vec4 m=modelViewMatrix*vec4(iA.xyz,1.);m.xy+=mat2(c,s,-s,c)*position.xy*iA.w*length(modelMatrix[0].xyz);
      vL=ambient(vec3(0,1,0))*1.5+WARM*uLamp*length(warmAt(iA.xyz))*.75+COLD*uLamp*length(coldAt(iA.xyz))*.8+sunCol()*.45;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec2 vU;varying vec3 vL;varying float vA,vK;${LIT}float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
      void main(){float r=length(vU);float n=vn(vU*2.2+vK)*.6+vn(vU*5.+vK*1.7)*.4;float a=smoothstep(1.,.15,r+(n-.5)*.75)*vA;if(a<.004)discard;gl_FragColor=vec4(tone(vL*(.62+.5*n)),a);}` })))); steam.renderOrder = 4;

  // ── 人 ──
  const DT = new Float32Array(ROWS * COLS * 4), tex = track(new THREE.DataTexture(DT, COLS, ROWS, THREE.RGBAFormat, THREE.FloatType)); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
  U.uD = { value: tex };
  const KEYS = ['suitM', 'suitF', 'stripeM', 'stripeF', 'big', 'coatF', 'coatM', 'student', 'oldM', 'knitF'];
  // 顏色：皮膚、頭髮、外衣、襯衫、褲裙、鞋、包帽、點綴；st 襯衫的藍白細線（0 沒有、1 有）；pat 外衣的花紋（1 細條紋、2 人字紋）
  const SKIN = ['#e9bd9a', '#dda983', '#c98f68', '#b27a54', '#8a5a3d', '#64412c', '#efc9ae'], HAIR = ['#17110d', '#241812', '#3b2517', '#5a3a22', '#8a7f74', '#b9b2a8', '#120e0c'];
  const pal = { suit: ['#23262d', '#1c2740', '#3a3430', '#4a4d52', '#5a4632', '#2f3a33'], coat: ['#7a5a3a', '#8c7a5c', '#3c3f45', '#6a2f2a', '#4d5742'], soft: ['#8a4b3c', '#6f7f8a', '#b08d57', '#59664c', '#7a6a86'], pants: ['#24262b', '#3b3a3d', '#4c4438', '#2a3348'], tie: ['#8f2a24', '#294a7a', '#7a5a1e', '#4b2f5e', '#2f5a48'], bag: ['#6b4326', '#3b2a22', '#8a5a2e', '#2a2c30', '#7a2f28'], shirt: ['#eef2f6', '#e8eef5', '#f4f1ea'] };
  const pickOf = (a, r) => a[Math.floor(r() * a.length)];
  function wardrobe(k, r) {
    const old = k === 'oldM' || k === 'coatF', c = [pickOf(SKIN, r), old ? HAIR[4 + Math.floor(r() * 2)] : pickOf([HAIR[0], HAIR[1], HAIR[2], HAIR[3], HAIR[6]], r), pickOf(pal.suit, r), pickOf(pal.shirt, r), '', r() < 0.5 ? '#17120f' : '#3a2416', pickOf(pal.bag, r), pickOf(pal.tie, r)];
    c[4] = k === 'suitM' || k === 'suitF' || k === 'big' ? c[2] : pickOf(pal.pants, r);
    if (k === 'coatM' || k === 'coatF') { c[2] = pickOf(pal.coat, r); c[3] = k === 'coatM' ? pickOf(['#d9d4c8', '#2e3136', '#6b7a86'], r) : c[3]; if (k === 'coatF') c[6] = pickOf(pal.soft, r); if (k === 'coatM') c[7] = '#1b1c20'; }
    if (k === 'student') { c[2] = pickOf(pal.soft, r); c[3] = '#efefea'; c[6] = pickOf(['#2c3a52', '#7a2f28', '#31463a'], r); }
    if (k === 'knitF') { c[2] = pickOf(pal.soft, r); c[3] = '#f1ece1'; c[4] = pickOf(['#4a3b33', '#2b3242', '#5a2c2c', '#59604a'], r); }
    if (k === 'oldM') c[2] = pickOf(['#4a3a2c', '#33372f', '#2c3038'], r);
    return { c: c.map(hex), st: ['suitM', 'suitF', 'stripeM', 'stripeF', 'big', 'oldM'].includes(k) ? 1 : 0, pat: k === 'suitM' ? (r() < 0.6 ? 1 : 0) : k === 'coatM' || k === 'coatF' || k === 'oldM' ? 2 : 0 };
  }
  const people = Array.from({ length: POOL }, (_, i) => ({ row: i, key: KEYS[[1, 0, 2, 9, 4, 7, 3, 8, 6, 5][i % 10]], r: mulberry(900 + i * 77) }));
  function newcomer(p) { // 換一個人：同一種身形，換膚色、髮色、衣服、身高、習慣
    const r = p.r; p.look = wardrobe(p.key, r); p.h = (['stripeF', 'suitF', 'knitF', 'coatF'].includes(p.key) ? 0.925 : 1.0) * (0.965 + r() * 0.085); p.seed = r() * 100;
    p.idle = r() < 0.36 && p.key !== 'coatF' ? 'phone' : r() < 0.4 ? 'pocket' : 'hang'; p.hand = r() < 0.5 ? 1 : -1; if (p.key === 'suitM' || p.key === 'suitF' || p.key === 'stripeF') p.hand = -1;
    p.g = null; p.gN = 0.5 + r() * 6; p.lookT = 0; p.cup = 0; p.st = 0; p.fade = 1; p.arms = [null, null];
    p.lean = (r() - 0.5) * 0.05; p.stance = [0.1 + r() * 0.02, (r() - 0.5) * 0.09]; p.blink = 2 + r() * 4; p.blinkV = 0;
    const o = p.row * COLS * 4;
    p.look.c.forEach((c, k) => { DT.set(c, o + (40 + k) * 4); });
    DT[o + 42 * 4 + 3] = p.look.pat; DT[o + 43 * 4 + 3] = p.look.st; DT[o + 44 * 4 + 3] = p.seed;
  }
  people.forEach(newcomer);

  const manVS = `attribute vec4 aA,aB,aV;attribute vec4 aBo;attribute float iRow;uniform highp sampler2D uD;uniform mat4 uInv;
varying vec4 vA,vB;varying vec4 vR;varying vec3 vN,vP,vW,vS;flat varying int vRow;${LIT}
mat4 bone(int b,int r){vec4 x=texelFetch(uD,ivec2(b*3,r),0),y=texelFetch(uD,ivec2(b*3+1,r),0),z=texelFetch(uD,ivec2(b*3+2,r),0);return transpose(mat4(x,y,z,vec4(0,0,0,1)));}
float vis(vec3 L,float yaw){float c=cos(yaw),s=sin(yaw);vec2 l=vec2(L.x*c-L.z*s,L.x*s+L.z*c);vec4 w=vec4(max(l.x,0.),max(-l.x,0.),max(l.y,0.),max(-l.y,0.));w=w*w+1e-4;return dot(w,aV)/dot(w,vec4(1.));}
void main(){int r=int(iRow+.5);vRow=r;mat4 M=bone(int(aBo.x+.5),r);if(aBo.z>1.)M+=(bone(int(aBo.y+.5),r)-M)*(aBo.z/255.);
 vec4 p=M*vec4(position,1.);vec3 n=normalize(mat3(M)*normal);
 float st=texelFetch(uD,ivec2(40,r),0).w,yaw=texelFetch(uD,ivec2(45,r),0).w;
 if(st>0.){float q=fract(sin(floor(position.y*46.)*12.9+floor(position.z*30.)*4.1)*437.5);p.x-=st*(.25+1.6*q)*smoothstep(.35,-.35,n.x);}
 vP=p.xyz;vN=n;vA=aA;vB=aB;vR=vec4(position,aBo.w/255.);
 vW=warmAt(vP);vec3 cd=coldAt(vP);
 vS=vec3(vis(normalize(vW),yaw),vis(uSunL,yaw),vis(normalize(cd),yaw));
 gl_Position=projectionMatrix*modelViewMatrix*p;}`;
  const manFS = `uniform highp sampler2D uD;uniform vec3 uEye,uHead,uFace;uniform float uSx,uPx;varying vec4 vA,vB;varying vec4 vR;varying vec3 vN,vP,vW,vS;flat varying int vRow;${LIT}
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
// 細線：週期 1、線寬 w；太遠看不清楚時變成平均的顏色（不會閃）
float lines(float u,float w){float f=max(fwidth(u),1e-4),x=abs(fract(u)-.5);float l=smoothstep(w*.5+f*.75,w*.5-f*.75,.5-x);return mix(l,w,smoothstep(.45,1.1,f));}
float dotAA(float d,float r){float f=fwidth(d)*.8+1e-5;return smoothstep(r+f,r-f,d);}
void main(){
 vec4 d0=texelFetch(uD,ivec2(40,vRow),0);float st=d0.w,fade=texelFetch(uD,ivec2(47,vRow),0).w;
 if(st>0.||fade<1.){float n=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(n>fade)discard;}
 float m=-1.;int k=0;for(int i=0;i<4;i++){if(vA[i]>m){m=vA[i];k=i;}}for(int i=0;i<4;i++){if(vB[i]>m){m=vB[i];k=i+4;}}
 vec4 t=texelFetch(uD,ivec2(40+k,vRow),0);vec3 c=t.rgb;float gl=.0,sk=0.;vec3 q=vR.xyz;
 bool arm=abs(q.x)>uSx-.015;float sgn=sign(q.x);
 // 沿著布料的座標：身體繞一圈、手臂繞著手臂一圈
 float around;if(arm){vec2 e=q.xy-vec2(sgn*uSx,1.405);around=atan(q.z+.006,dot(e,vec2(.92*sgn,.39)))*.047;}else around=atan(q.x,q.z+.035)*.135;
 if(k==3){ // 襯衫：藍白細線、門襟、鈕扣
  float s3=t.w;if(s3>.5){c=mix(c,vec3(.13,.27,.60),lines(around/.0135,.3)*.95);}
  if(!arm&&q.z>.02&&s3>.5){float pl=dotAA(abs(q.x-.0135),.0009);c*=1.-.35*pl;float bt=length(vec2(q.x,fract(q.y/.085)*.085-.0425));c=mix(c,vec3(.93,.9,.84),dotAA(bt,.0052));}
  gl=.05;}
 else if(k==2||k==4){float pt=texelFetch(uD,ivec2(42,vRow),0).w;float wv=vn(q.xy*vec2(420.,300.))*.5+vn(vec2(around*90.,q.y*34.))*.5;c*=.86+.28*wv;
  if(k==2&&pt>.5&&pt<1.5||k==4&&pt>.5&&pt<1.5)c=mix(c,c*2.4+.05,lines(around/.021,.075)*.7);
  if(k==2&&pt>1.5){float hb=lines((around+abs(fract(q.y/.022)-.5)*.022)/.011,.45);c*=.86+.3*hb;}}
 else if(k==7){c=mix(c,c*1.9+.06,lines((q.x+q.y)/.019,.28));gl=.25;}
 else if(k==5){gl=.4;}else if(k==6){c*=.85+.3*vn(q.xy*60.+q.z*40.);gl=.18;}
 else if(k==1){float a=atan(q.x,q.z+.01)*9.;float s1=vn(vec2(a*3.+q.y*8.,q.y*9.));float s2=vn(vec2(a*13.,q.y*22.));c*=.55+.9*s1*s2+.25*s2;gl=.16;}
 else{ // 皮膚：眼睛、眉毛、嘴唇、腮
  sk=1.;c*=vec3(.80,.70,.64);vec3 h=q-uHead;float bl=texelFetch(uD,ivec2(41,vRow),0).w,gz=texelFetch(uD,ivec2(46,vRow),0).w;
  if(h.z>.02&&h.y>-.12){vec2 e=vec2(abs(h.x)-.0295,h.y+.0012);float up=.0066*(1.-bl)*sqrt(max(0.,1.-e.x*e.x/.00022)),dn=.0042*(1.-.6*bl)*sqrt(max(0.,1.-e.x*e.x/.00022));
   float f=fwidth(e.y)*.8+1e-5;float in1=smoothstep(-f,f,up-e.y)*smoothstep(-f,f,e.y+dn)*step(abs(e.x),.0148);
   vec2 ir=vec2(h.x-sign(h.x)*.0295-gz*.004,e.y);float id=length(ir);vec3 eye=mix(vec3(.80,.77,.72),vec3(.07,.04,.025),dotAA(id,.0056));eye=mix(eye,vec3(1.),dotAA(length(ir-vec2(-.0018,.002)),.0012));
   c=mix(c,eye,in1);float lash=dotAA(abs(e.y-up),.0011)*step(abs(e.x),.0155);c=mix(c,vec3(.03,.02,.015),lash*.9);
   float by=.0205+.0035*uFace.y-e.x*.10-e.x*e.x*16.;float br=dotAA(abs(e.y-by)*(1.+14.*max(e.x,0.)),.0024*uFace.y+.0006)*step(-.0165,e.x)*step(e.x,.023);c=mix(c,texelFetch(uD,ivec2(41,vRow),0).rgb*.7,br*.85);
   if(uFace.x>.5){vec2 g2=vec2(abs(h.x)-.031,h.y+.004);float gd=uFace.x<1.5?length(max(abs(g2)-vec2(.0125,.0085),0.))-.0085:length(g2)-.0205;float gf=dotAA(abs(gd),.0014);gf=max(gf,dotAA(abs(h.y-.001),.0012)*step(abs(h.x),.0105));gf=max(gf,dotAA(abs(h.y-.002),.0014)*step(.0505,abs(h.x))*step(h.z,.075));c=mix(c,vec3(.03,.025,.02),gf);}
   float ly=h.y+.0632;float lp=smoothstep(1.05,.8,length(vec2(h.x/.0255,ly/.0145)));c=mix(c,c*vec3(1.,.60,.58)+vec3(.05,0.,0.),lp*(.35+.45*uFace.z));c*=1.-.55*dotAA(abs(ly+h.x*h.x*3.),.0011)*step(abs(h.x),.024);
   c=mix(c,c*vec3(1.08,.82,.78),.5*exp(-dot(vec2(abs(h.x)-.042,h.y+.036),vec2(abs(h.x)-.042,h.y+.036))/.0005));}
 }
 vec3 N=normalize(vN),V=normalize(uEye-vP);float ao=vR.w;
 float wl=length(vW);vec3 L=vW/max(wl,1e-4),cd=coldAt(vP);float cl=length(cd);cd/=cl;
 // Tenebrism：明暗的界線收得很緊，暗的那一面只留一點天光；皮膚的界線帶一點紅
 float nl=dot(N,L);float lit=smoothstep(-.02,.42,nl)*mix(.25,1.,vS.x*vS.x);
 vec3 key=WARM*uLamp*wl*1.75*lit;if(sk>.5)key+=vec3(.55,.09,.03)*uLamp*wl*.55*smoothstep(-.25,.08,nl)*(1.-smoothstep(.08,.42,nl))*vS.x;
 float rm=pow(1.-max(dot(N,V),0.),2.2);
 vec3 cold=COLD*uLamp*cl*(1.5*smoothstep(-.1,.6,dot(N,cd))+1.9*rm*smoothstep(-.35,.5,dot(N,cd)))*mix(.3,1.,vS.z);
 vec3 sun=sunCol()*.82*smoothstep(-.02,.65,dot(N,uSunL))*mix(.12,1.,vS.y);
 vec3 l=ambient(N)*(.22+.78*ao)*mix(1.,.6,uDay)+key+cold+sun;
 vec3 o=c*l;
 if(gl>0.){vec3 H=normalize(L+V);o+=WARM*uLamp*wl*gl*pow(max(dot(N,H),0.),k==1?18.:60.)*vS.x*.9;o+=sunCol()*gl*.5*pow(max(dot(N,normalize(uSunL+V)),0.),k==1?18.:60.)*vS.y;}
 o=mix(o,vec3(1.35,1.4,1.5),clamp(st*.28,0.,.75));
 gl_FragColor=vec4(tone(o),1.);}`;

  // 很遠、或人還沒下載完：每個人是一個小小的錐形身體＋一顆頭（一次繪製）
  const FK = kit(); FK.lathe([[0.001, 0], [0.1, 0], [0.15, 0.85], [0.2, 1.36], [0.12, 1.46], [0.05, 1.5]], ['#ffffff', 0, 0.8], [0, 0, 0], 7); FK.ball(0.1, ['#ffffff', 0, 0.8], [0, 1.6, 0], [0.85, 1.15, 1], 7);
  const farG = FK.merge();
  const farM = track(new THREE.ShaderMaterial({ uniforms: U, vertexShader: metalVS(true, 'float hd=step(1.49,position.y);').replace('vC=aC;', 'vC=mix(instanceColor,vec3(.5,.3,.2),hd);'), fragmentShader: metalFS }));
  const farP = new THREE.InstancedMesh(farG, farM, POOL); farP.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3); farP.frustumCulled = false; group.add(farP);

  let men = null, loading = null, dead = false;
  function load() {
    if (loading) return loading;
    loading = (async () => {
      const res = await fetch(new URL('./people.bin?v=__BUILD__', import.meta.url)); if (!res.ok) throw new Error('people.bin ' + res.status);
      const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); if (dead) return;
      const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), B = new Uint8Array(buf, 4 + n);
      const un8 = (o, m, k) => { const r = new Uint8Array(m * k); for (let c = 0; c < k; c++) { let p = 0; for (let i = 0; i < m; i++) { p = (p + B[o + c * m + i]) & 255; r[i * k + c] = p; } } return r; };
      const un16 = (o, m, k) => { const r = new Uint16Array(m * k), L = m * k; for (let c = 0; c < k; c++) { let p = 0; for (let i = 0; i < m; i++) { const j = c * m + i, z = B[o + j] | (B[o + L + j] << 8); p = (p + ((z >>> 1) ^ -(z & 1))) & 65535; r[i * k + c] = p; } } return r; };
      men = {};
      for (const h of head.people) {
        const mine = people.filter((p) => p.key === h.key); if (!mine.length) continue;
        const P = Float32Array.from(un16(h.pos, h.n, 3), (v, i) => h.lo[i % 3] + v / 4095 * (h.hi[i % 3] - h.lo[i % 3])), nr = Int8Array.from(un8(h.nor, h.n, 3), (v) => (v - 64) * 2);
        const at0 = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(nr, 3, true), aA: new THREE.BufferAttribute(un8(h.ma, h.n, 4), 4, true), aB: new THREE.BufferAttribute(un8(h.mb, h.n, 4), 4, true), aBo: new THREE.BufferAttribute(un8(h.bo, h.n, 4), 4), aV: new THREE.BufferAttribute(un8(h.vis, h.n, 4), 4, true), iRow: new THREE.InstancedBufferAttribute(Float32Array.from(mine, (p) => p.row), 1) };
        const geos = h.idx.map(([o, c]) => { const g = track(new THREE.InstancedBufferGeometry()); for (const k in at0) g.setAttribute(k, at0[k]); g.setIndex(new THREE.BufferAttribute(un16(o, c, 1), 1)); g.instanceCount = mine.length; return g; });
        const mat = track(new THREE.ShaderMaterial({ uniforms: { ...U, uHead: { value: new V3(...head.head) }, uFace: { value: new V3(h.glasses, h.brow, h.lips) }, uSx: { value: h.joints[3][0] } }, vertexShader: manVS, fragmentShader: manFS }));
        const mesh = new THREE.Mesh(geos[1], mat); mesh.frustumCulled = false; mesh.raycast = () => {}; group.add(mesh);
        men[h.key] = { mesh, geos, J: h.joints.map((j) => new V3(...j)) };
      }
      applyLod();
    })().catch((e) => { console.warn('排隊的人載入失敗', e); loading = null; });
    return loading;
  }

  // ── 骨架：每幀算每個人的 13 根骨頭，寫進貼圖 ──
  const qa = new Q4(), qb = new Q4(), qc = new Q4(), v1 = new V3(), v2 = new V3(), v3 = new V3(), v4 = new V3(), vS = new V3(), vE = new V3(), vT = new V3(), XY = new V3(0, 1, 0);
  const rot = (x, y, z) => new Q4().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
  // 寫一根骨頭：Root × T(p) × R(q) × T(−rest)
  const rootQ = new Q4(), rootP = new V3(); let rootS = 1, rowO = 0;
  function put(b, p, q, rest) {
    qc.copy(rootQ).multiply(q); const { x, y, z, w } = qc, s = rootS;
    const a = [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
    v4.copy(p).multiplyScalar(s).applyQuaternion(rootQ).add(rootP); const o = rowO + b * 12, t = [v4.x, v4.y, v4.z];
    for (let r = 0; r < 3; r++) { const A = a[r * 3] * s, B = a[r * 3 + 1] * s, Cc = a[r * 3 + 2] * s; DT[o + r * 4] = A; DT[o + r * 4 + 1] = B; DT[o + r * 4 + 2] = Cc; DT[o + r * 4 + 3] = t[r] - (A * rest.x + B * rest.y + Cc * rest.z); }
  }
  // 兩節的手腳：S 起點、T 目標、a b 兩節的長度、pole 關節往哪邊彎 → vE（關節的位置），T 收在搆得到的地方
  function ik(S, T, a, b, pole) {
    v1.subVectors(T, S); let d = v1.length() || 1e-4; const m = clamp(d, Math.abs(a - b) + 0.01, a + b - 0.002); v1.multiplyScalar(1 / d); d = m; T.copy(S).addScaledVector(v1, d);
    const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sa = Math.sqrt(1 - ca * ca); v2.copy(pole).addScaledVector(v1, -pole.dot(v1)).normalize(); vE.copy(S).addScaledVector(v1, a * ca).addScaledVector(v2, a * sa);
  }
  // 手腕的目標（穿著 A 字站姿的座標；s＝1 左手、−1 右手）、手肘往哪彎、前臂再轉多少
  const HANDS = {
    hang: (s, sx) => [s * (sx + 0.055), 0.892, 0.035, s * 0.5, 0, -1, 0],
    pocket: (s, sx) => [s * (sx + 0.0), 0.955, 0.055, s * 0.9, 0, -0.75, 0.2],
    phone: (s) => [s * 0.085, 1.17, 0.265, s * 0.55, -1, -0.2, 0.9],
    hair: (s, sx, t) => { const k = 0.5 + 0.5 * Math.sin(t * 3.1); return [s * (0.165 + 0.012 * k), 1.63 - 0.06 * k, 0.10 - 0.13 * k, s * 1, 0.25, 0.35, 0.5]; },
    collar: (s, sx, t) => [s * (0.075 + 0.008 * Math.sin(t * 7)), 1.285 + 0.012 * Math.sin(t * 5 + s), 0.205, s * 0.9, -0.75, 0.05, 0.9],
    chin: (s, sx, t) => [s * 0.09, 1.375 + 0.008 * Math.sin(t * 6), 0.215, s * 0.6, -1, 0.15, 0.9],
    watch: (s) => (s > 0 ? [0.05, 1.2, 0.27, 0.8, -0.8, -0.1, 0.9] : [-0.01, 1.13, 0.3, -0.9, -0.8, -0.1, 0.6]),
    cup: (s) => [s * 0.13, 1.16, 0.255, s * 0.6, -1, -0.3, 0.7],
    strap: (s) => [s * 0.15, 1.3, 0.12, s * 0.8, -0.8, -0.2, 0.7],
  };
  const GEST = { hair: { L: 3.6, both: 0 }, collar: { L: 3.2, both: 1 }, chin: { L: 3.4, both: 0 }, watch: { L: 2.8, both: 1 }, strap: { L: 3, both: 0 }, look: { L: 2.6 } };
  let kH = 0.2;   // 手和頭跟上目標的快慢（依幀時間）
  function pose(p, t) {
    const M = men[p.key], J = M.J, sx = J[3].x, sc = p.h;
    rootS = sc; rootP.set(p.x, p.y, p.z); rootQ.setFromAxisAngle(XY, p.yaw); rowO = p.row * COLS * 4;
    // 整理自己的動作：漸入漸出
    let gw = 0, gk = null, gs = p.hand; if (p.g) { const G = GEST[p.g.k]; gw = ss(0, 0.5, p.g.t) * (1 - ss(G.L - 0.55, G.L, p.g.t)); gk = p.g.k; }
    const br = Math.sin(t * 1.5 + p.seed), sw = Math.sin(t * 0.45 + p.seed * 3) * (1 - p.walk), wk = p.walk * Math.sin(p.gait * TAU);
    const pel = v3.set(sw * 0.022 + wk * 0.012, -0.012 - 0.012 * p.walk * Math.abs(Math.cos(p.gait * TAU)) - 0.03 * p.crouch, p.lean * 0.3 - p.crouch * 0.05).add(J[0]).clone();
    const qP = rot(p.tilt * 0.5, sw * 0.05, -sw * 0.03), qC = rot(0.02 + p.lean + br * 0.008 + p.tilt + 0.05 * gw * (gk === 'watch' ? 1 : 0), sw * -0.06 + wk * 0.05, sw * 0.035);
    put(0, pel, qP, J[0]);
    const inP = (r, base, bp, q) => vT.copy(r).sub(base).applyQuaternion(q).add(bp).clone();
    const cP = inP(J[1], J[0], pel, qP); put(1, cP, qC, J[1]);
    // 頭：看手機時低頭；偶爾張望；被點到時看鏡頭
    const phoneOn = p.idle === 'phone' && !p.cup ? 1 - (gw || 0) * 0.9 : 0;
    let hy = 0.3 * Math.sin(t * 0.31 + p.seed * 7) * Math.sin(t * 0.17 + p.seed) + (gk === 'look' ? gw * 0.75 * p.hand : 0), hx = 0.03 + 0.03 * br + 0.42 * phoneOn + (gk === 'collar' ? 0.12 * gw : 0) + (gk === 'watch' ? 0.45 * gw : 0) - (gk === 'chin' ? 0.04 * gw : 0), hz = (gk === 'hair' ? -0.16 * gw * gs : 0) + 0.03 * Math.sin(t * 0.4 + p.seed * 5);
    hy *= 1 - phoneOn * 0.8;
    if (p.lookW > 0.001) { hy = lerp(hy, clamp(p.lookYaw, -1.15, 1.15), p.lookW); hx = lerp(hx, p.lookPitch, p.lookW); }
    p.hy = lerp(p.hy ?? hy, hy, kH * 0.7); p.hx = lerp(p.hx ?? hx, hx, kH * 0.7);
    const nP = inP(J[2], J[1], cP, qC); put(2, nP, qa.copy(qC).multiply(rot(p.hx, p.hy, hz)), J[2]);
    // 手
    p.wr = p.wr || [new V3(), new V3()];
    for (const s of [1, -1]) {
      const i = s > 0 ? 0 : 1, A = J[3 + i], E = J[5 + i], W = J[13 + i], la = A.distanceTo(E), lb = E.distanceTo(W);
      let key = 'hang'; if (p.idle === 'pocket' && (s === -p.hand || p.key === 'coatM')) key = 'pocket'; if (p.idle === 'phone' && s === p.hand) key = 'phone'; if (s > 0 && p.key === 'suitM') key = 'hang'; if (s > 0 && p.key === 'suitF' && p.idle !== 'phone') key = 'strap'; if (p.key === 'student' && key === 'hang' && p.idle === 'hang') key = 'strap';
      if (p.cup && s === p.hand) key = 'cup';
      let h = HANDS[key](s, sx, t);
      if (gw > 0 && gk !== 'look' && !p.cup && (GEST[gk].both || s === gs) && !(s > 0 && p.key === 'suitM')) { const g = HANDS[gk](s, sx, p.g.t); h = h.map((v, n) => lerp(v, g[n], gw)); }
      if (p.reach && s === p.hand) { vT.set(...p.reach.p).sub(rootP).applyQuaternion(qb.copy(rootQ).invert()).multiplyScalar(1 / sc); vT.sub(cP).applyQuaternion(qb.copy(qC).invert()).add(J[1]); h = h.map((v, n) => lerp(v, [vT.x, vT.y, vT.z, s * 0.6, -1, -0.2, 0.5][n], p.reach.w)); }
      const cur = p.arms[i]; if (cur) { const k = kH; for (let n = 0; n < 7; n++) cur[n] += (h[n] - cur[n]) * k; } else p.arms[i] = h.slice(); const c = p.arms[i];
      if (p.walk > 0 && key === 'hang') { c[2] += s * wk * 0.012; }
      const S0 = inP(A, J[1], cP, qC), T0 = inP(v1.set(c[0], c[1] + br * 0.002, c[2]), J[1], cP, qC), pole = new V3(c[3], c[4], c[5]).applyQuaternion(qC);
      ik(S0, T0, la, lb, pole);
      const El = vE.clone(); qa.setFromUnitVectors(v1.subVectors(E, A).normalize(), v2.subVectors(El, S0).normalize()); put(3 + i, S0, qa, A);
      const fd = new V3().subVectors(T0, El).normalize(); qa.setFromUnitVectors(v1.subVectors(W, E).normalize(), fd); qb.setFromAxisAngle(fd, s * c[6]); qa.premultiply(qb); put(5 + i, El, qa, E);
      // 手心的位置（杯子、手機掛在這裡）
      p.wr[i].copy(T0).addScaledVector(fd, 0.085).multiplyScalar(sc).applyQuaternion(rootQ).add(rootP); if (s === p.hand) { p.hq = p.hq || new Q4(); p.hq.copy(rootQ); p.fd = p.fd || new V3(); p.fd.copy(fd).applyQuaternion(rootQ); }
    }
    // 腳：目標是腳掌踩的地方（世界上的位置換到人的座標）
    qb.copy(rootQ).invert();
    for (const s of [1, -1]) {
      const i = s > 0 ? 0 : 1, H = J[7 + i], Kn = J[9 + i], An = J[11 + i], f = p.feet[i];
      const Hp = inP(H, J[0], pel, qP), T0 = new V3(f.x, f.y, f.z).sub(rootP).applyQuaternion(qb).multiplyScalar(1 / sc); T0.y += An.y;
      const yaw = f.yaw - p.yaw, pit = f.lift * 0.5; ik(Hp, T0, H.distanceTo(Kn), Kn.distanceTo(An), v2.set(s * 0.12 + Math.sin(yaw) * 0.6, 0, 1).clone());
      const Kp = vE.clone(); qa.setFromUnitVectors(v1.subVectors(Kn, H).normalize(), v2.subVectors(Kp, Hp).normalize()); put(7 + i, Hp, qa, H);
      qa.setFromUnitVectors(v1.subVectors(An, Kn).normalize(), v2.subVectors(T0, Kp).normalize()); put(9 + i, Kp, qa, Kn); put(11 + i, T0, rot(pit, yaw + s * 0.12, 0), An);
    }
    DT[rowO + 45 * 4 + 3] = p.yaw; DT[rowO + 40 * 4 + 3] = p.st; DT[rowO + 41 * 4 + 3] = p.blinkV; DT[rowO + 46 * 4 + 3] = Math.sin(t * 0.7 + p.seed * 9) * 0.6; DT[rowO + 47 * 4 + 3] = p.fade;
  }

  // ── 隊伍：每個人記得自己在路上的位置（d＝離隊首多遠）；腳踩定了才離地 ──
  const line = people.slice(0, N), out = [], spare = people.slice(N);
  const o2 = {};
  const footAt = (p, i, d, f) => { at(Math.max(d, 0), o2); const s = i ? -1 : 1, lat = p.stance[0] * s, fw = p.stance[1] * s; f.x = o2.x + o2.dz * lat + o2.dx * fw; f.z = o2.z - o2.dx * lat + o2.dz * fw; f.yaw = Math.atan2(o2.dx, o2.dz); return f; };
  const stand = (p, d) => { p.d = p.dT = d; p.mv = null; p.feet = [0, 1].map((i) => ({ ...footAt(p, i, d, {}), y: BY, lift: 0 })); at(d, o2); p.x = o2.x; p.z = o2.z; p.y = BY; p.yaw = Math.atan2(o2.dx, o2.dz); p.walk = 0; p.gait = 0; p.crouch = 0; p.tilt = 0; p.lookW = 0; p.lookYaw = 0; p.lookPitch = 0; p.reach = null; p.free = false; p.st = 0; p.fade = 1; };
  line.forEach((p, i) => stand(p, slotD(i))); spare.forEach((p) => { stand(p, LEN - 0.2); p.fade = 0; });
  // 往前走到 d1：分成幾個小碎步（左右腳輪流，每步約 0.27 公尺）
  function walkTo(p, d1, delay) { p.feet.forEach((f) => { f.k = 0; }); const d0 = p.dT, n = Math.max(3, Math.round((d0 - d1) / 0.27)); p.dT = d1; p.mv = { d0: p.d, d1, t: -delay, T: 0.36 * n + 0.1, n, heard: 0 }; }
  function step(p, dt) {
    if (p.free) return;
    const m = p.mv; if (!m) { p.walk = lerp(p.walk, 0, Math.min(1, dt * 6)); return; }
    m.t += dt; if (m.t < 0) return;
    const u = clamp(m.t / m.T, 0, 1); p.d = lerp(m.d0, m.d1, u * u * (3 - 2 * u) * 0.35 + u * 0.65); p.walk = ss(0, 0.12, u) * (1 - ss(0.86, 1, u)); p.gait = (m.t / 0.72) % 1;
    at(p.d, o2); p.x = o2.x; p.z = o2.z; p.yaw = Math.atan2(o2.dx, o2.dz);
    // 第 k 步從 k×0.33 秒開始、0.42 秒走完；最後兩步把兩隻腳都帶到新的位置
    for (let k = 0; k < m.n + 1; k++) {
      const i = k % 2, q = (m.t - k * 0.335) / 0.42; if (q < 0 || q > 1.2) continue;
      const f = p.feet[i]; if (!f.k || f.k !== k + 1) { f.k = k + 1; f.a = { x: f.x, z: f.z, yaw: f.yaw }; f.b = footAt(p, i, lerp(m.d0, m.d1, Math.min(1, (k + 1) / m.n)), {}); f.b.yaw = f.a.yaw + Math.atan2(Math.sin(f.b.yaw - f.a.yaw), Math.cos(f.b.yaw - f.a.yaw)); }
      const w = clamp(q, 0, 1), e = w * w * (3 - 2 * w); f.x = lerp(f.a.x, f.b.x, e); f.z = lerp(f.a.z, f.b.z, e); f.yaw = lerp(f.a.yaw, f.b.yaw, e); f.lift = Math.sin(w * Math.PI); f.y = BY + 0.042 * f.lift;
      if (q >= 1 && m.heard < k + 1) { m.heard = k + 1; events.push({ k: 'step', x: p.x, z: p.z }); }
    }
    if (m.t > m.n * 0.335 + 0.45 && u >= 1) { p.mv = null; p.d = m.d1; p.feet.forEach((f, i) => { footAt(p, i, p.d, f); f.y = BY; f.lift = 0; f.k = 0; }); }
  }
  const setFree = (p, x, z, yaw, y = BY) => { p.x = x; p.z = z; p.yaw = yaw; p.y = y; const c = Math.cos(yaw), s = Math.sin(yaw); p.feet.forEach((f, i) => { const l = (i ? -1 : 1) * p.stance[0], w = (i ? -1 : 1) * p.stance[1]; f.x = x + c * l + s * w; f.z = z - s * l + c * w; f.y = y; f.yaw = yaw; f.lift = 0; }); };

  // ── 一輪：沖泡 → 蒸氣、圓盤轉一格 → 轉手給隊首 → 轉盤轉半圈（上膛）→ 發射 → 新的隊首填上空位 ──
  let clock = 0, tempo = 1, pend = 0, stage = '', carA = 0, carT = 0, discA = 0, discT = 0, press = 0.3, headP = line[0], shot = null, sayT = 0, hold = 0, say = '';
  const T = { pour0: 0.7, pour1: 2.0, steam: 2.15, turnCar: 2.35, reach: 2.75, take: 3.5, disc: 4.0, load: 5.25, fire: 5.75, fill: 5.45 };
  const mark = (k) => { stage = k; sayT = 0; if (hold <= 0) say = SAY[k]; };   // hold：點了人之後，那句先留一下
  // 圓盤的六格裡有沒有杯子；slotNear(1) 是隊首面前那格、slotNear(−1) 是出水口下面那格
  const has = [1, 1, 1, 1, 1, 1], slotX = (i) => Math.cos(i / 6 * TAU - carA), slotNear = (s) => [0, 1, 2, 3, 4, 5].reduce((a, i) => (slotX(i) * s > slotX(a) * s ? i : a), 0);
  function cycle(dt) {
    const t0 = clock; clock += dt; const hit = (t) => t0 < t && clock >= t;
    if (hit(0.01)) { mark('brew'); events.push({ k: 'brew' }); }
    if (hit(T.pour0)) events.push({ k: 'pour' });
    if (hit(T.pour1)) has[slotNear(-1)] = 1;
    pour.visible = clock > T.pour0 && clock < T.pour1; press = lerp(press, clock < T.steam ? 0.35 + 0.6 * ss(0, T.steam, clock) : 0.3, Math.min(1, dt * 4));
    if (clock < T.steam && Math.random() < dt * 5) puff([MACH[0] - 0.52, 2.95, MACH[1] + 0.23], [0.05, 0.35, 0.02], 0.07, 0.24, 2.2, 0.4);
    if (hit(T.steam)) { mark('steam'); events.push({ k: 'steam' }); burst(1); }
    if (clock > T.steam && clock < T.steam + 0.9 && Math.random() < dt * 26) burst(0);
    if (hit(T.turnCar)) { carT += TAU / 6; events.push({ k: 'ratchet' }); }
    const p = headP;
    if (hit(T.reach)) mark('hand');
    if (p) {
      p.reach = clock > T.reach && clock < T.disc + 0.3 ? { p: [CAR[0] + CAR_R + 0.09, CAR[1] + 0.075, CAR[2] + 0.0], w: ss(T.reach, T.take, clock) * (1 - ss(T.take + 0.1, T.disc + 0.2, clock)) } : null;
      if (hit(T.take)) { p.cup = 1; const f = slotNear(1); has[f] = 0; events.push({ k: 'clink' }); }
    }
    if (hit(T.disc)) { mark('turn'); discT += Math.PI; events.push({ k: 'disc' }); if (p) { p.free = true; p.mv = null; } }
    if (p && p.free && !shot) { const a = (discA - (discT - Math.PI)) ; const r = HEAD0[1] - DISC[1], ang = clamp(a, 0, Math.PI); // 從 +z 那側轉到 −z 那側（往左、經過機器前面）
      setFree(p, DISC[0] - Math.sin(ang) * r, DISC[1] + Math.cos(ang) * r, -Math.PI / 2 - ang); }
    if (hit(T.load)) { mark('load'); events.push({ k: 'load' }); }
    if (p && clock > T.load) p.crouch = ss(T.load, T.fire - 0.05, clock);
    if (hit(T.fill)) { // 後面的人往前補；空位像波一樣往隊尾傳
      line.shift(); line.forEach((q, i) => walkTo(q, slotD(i), i * 0.085 + (i ? 0.12 : 0) + q.r() * 0.05)); const n = spare.shift(); if (n) { newcomer(n); stand(n, slotD(N - 1) + 1.1); n.fade = 0; line.push(n); walkTo(n, slotD(N - 1), N * 0.085); }
    }
    if (hit(T.fire) && p) { mark('fire'); events.push({ k: 'fire' }); shot = { p, t: 0 }; headP = null; pend = Math.max(0, pend - 1); for (let i = 0; i < (phone ? 7 : 13); i++) puff([DISC[0] - 0.25, 0.3 + Math.random() * 1.0, EXITZ + (Math.random() - 0.5) * 0.4], [-1.2 - Math.random() * 1.4, 0.15 + Math.random() * 0.4, (Math.random() - 0.5) * 1.1], 0.12, 0.75, 1.1 + Math.random() * 0.8, 0.55); }
    if (stage === 'fire' && sayT > 0.85) mark('fill');
    // 新的隊首站定了，下一輪開始
    if (clock > T.fire + 0.9 && line[0] && !line[0].mv) { headP = line[0]; clock = 0; }
  }
  function burst(big) { const n = big ? (phone ? 5 : 9) : 1; for (let i = 0; i < n; i++) { const k = Math.floor(Math.random() * 3); const s = [[-0.52, 2.95, 0.23], [-0.48, 2.65, -0.29], [-0.1, 3.1, -0.55]][k]; puff([MACH[0] + s[0], s[1], MACH[1] + s[2]], [(Math.random() - 0.35) * 0.4, 1.3 + Math.random() * 1.2, (Math.random() - 0.5) * 0.3], 0.07, 0.5, 1.6 + Math.random(), 0.75); if (big && i < 4) puff([MACH[0] + 0.68, 1.4, MACH[1] + 0.26], [0.9 + Math.random() * 0.6, -0.15, 0.7 + Math.random() * 0.5], 0.05, 0.42, 0.9, 0.6); } }
  function fly(dt) {
    if (!shot) return; const { p } = shot; shot.t += dt; const t = shot.t, x = DISC[0] + 26 * t * t, x0 = DISC[0];
    setFree(p, x, EXITZ, Math.PI / 2); p.crouch = Math.max(0, 1 - t * 8); p.tilt = 0.3 * ss(0, 0.12, t); p.st = clamp(t * 2.6, 0, 1.9) ; p.fade = 1 - ss(5.2, 9.5, x); U.uChase.value = x > x0 + 0.4 ? x : -9;
    if (x > 11) { p.st = 0; p.fade = 0; p.cup = 0; p.free = false; shot = null; spare.push(p); stand(p, LEN - 0.2); p.fade = 0; }
  }

  // ── 人聲：從一個人飛到另一個人 ──
  const voices = Array.from({ length: VO }, () => ({ t: 9, L: 1, a: null, b: null })); let voT = 0.5;
  function talk(dt) {
    voT -= dt; if (voT < 0) { voT = 0.25 + Math.random() * 1.0; const v = voices.find((q) => q.t > 1.4), a = line[1 + Math.floor(Math.random() * (N - 2))]; if (v && a) { const near = line.filter((q) => q !== a && Math.hypot(q.x - a.x, q.z - a.z) < 3.4 && Math.hypot(q.x - a.x, q.z - a.z) > 0.7), b = near[Math.floor(Math.random() * near.length)]; if (b) { v.a = a; v.b = b; v.t = 0; v.L = 0.5 + Math.random() * 0.5; events.push({ k: 'voice', x: a.x, x2: b.x, z: a.z, L: v.L, seed: a.seed }); } } }
    for (const v of voices) v.t += dt / v.L;
  }

  // ── 點人 ──
  const caps = new V3();
  function pick(ray) { // 每個人當成一根直立的圓柱（射線和線段的最近距離）
    const rO = ray.ray.origin.clone().applyMatrix4(U.uInv.value), rD = ray.ray.direction.clone().transformDirection(U.uInv.value); let best = null, bt = 1e9;
    for (const p of line) { const ox = rO.x - p.x, oz = rO.z - p.z, a = rD.x * rD.x + rD.z * rD.z, b = 2 * (ox * rD.x + oz * rD.z), c = ox * ox + oz * oz - 0.055, D2 = b * b - 4 * a * c; if (D2 < 0) continue; const t = (-b - Math.sqrt(D2)) / (2 * a), y = rO.y + rD.y * t; if (t > 0 && t < bt && y > BY && y < BY + 1.76 * p.h) { bt = t; best = p; } }
    return best;
  }
  function tap(p) { const ks = p.key === 'oldM' || p.key === 'big' ? ['chin', 'collar', 'hair'] : p.key === 'suitM' || p.key === 'stripeM' ? ['collar', 'hair', 'watch'] : ['hair', 'hair', 'collar']; p.nk = ((p.nk ?? Math.floor(Math.random() * 3)) + 1) % 3; if (p.key === 'oldM' && ks[p.nk] === 'hair') p.nk = 0; p.g = { k: ks[p.nk], t: 0 }; p.lookT = 2.8; if (p.key !== 'suitM' && p.key !== 'suitF' && p.key !== 'stripeF') p.hand = Math.random() < 0.5 ? 1 : -1; say = SAY.groom; hold = 2.4; events.push({ k: 'rustle', x: p.x, z: p.z }); }

  // ── 更新 ──
  let time = 0, lod = 2; const eye = new V3(), dq = new Q4(), dv = new V3(), ds = new V3(), dm = new THREE.Matrix4(), Z0 = new V3(0, 0, 1);
  function update(dt, camera, full = true) {
    events.length = 0; if (reduce) dt *= 0.5;
    group.updateWorldMatrix(true, false); U.uInv.value.copy(group.matrixWorld).invert(); eye.copy(camera.position).applyMatrix4(U.uInv.value); U.uEye.value.copy(eye);
    if (lod < 1) return;
    time += dt; U.uT.value = time; sayT += dt; if (hold > 0 && (hold -= dt) <= 0) say = SAY[stage] || ''; kH = 1 - Math.exp(-dt * 11);
    tempo = lerp(tempo, pend ? 1.9 + Math.min(1.2, pend * 0.3) : 1, Math.min(1, dt * 3)); const td = dt * tempo;
    cycle(td); fly(dt); if (!reduce) talk(dt);
    const adv = line.reduce((a, p) => a + (p.mv && p.mv.t > 0 ? 1 : 0), 0) / N; U.uRoll.value -= dt * (0.25 + adv * 5);
    carA += (carT - carA) * Math.min(1, td * 7); discA = discA + clamp(discT - discA, 0, td * 2.75) * (discT - discA > 0.5 ? 1 : 0.5 + (discT - discA)); if (discT - discA < 0.01) discA = discT;
    if (discT > 40 * Math.PI && discA === discT) { discT = discA = 0; } if (carT > 200) { carT -= TAU * 20; carA -= TAU * 20; }
    disc.rotation.y = -discA; car.rotation.y = carA;   // 裝咖啡的那一格（−x）轉到隊首面前（＋x）要三輪：杯子一格一格往前送
    for (const p of people) {
      step(p, td); if (p.fade < 1 && !p.free && line.includes(p)) p.fade = clamp(1 - (p.d - slotD(N - 1)) / 0.95, 0, 1);
      if (p.g) { p.g.t += dt; if (p.g.t > GEST[p.g.k].L) p.g = null; } else if ((p.gN -= dt) < 0 && !p.free && p !== headP) { p.gN = 3 + p.r() * 9; const ks = p.key === 'oldM' ? ['chin', 'look', 'collar', 'watch'] : p.key === 'big' ? ['chin', 'look', 'collar'] : ['hair', 'hair', 'look', 'collar', 'watch', 'look']; p.g = { k: ks[Math.floor(p.r() * ks.length)], t: 0 }; if (p.g.k !== 'look') events.push({ k: 'rustle', x: p.x, z: p.z, soft: 1 }); }
      p.lookT = Math.max(0, p.lookT - dt); p.lookW = lerp(p.lookW, p.lookT > 0 ? 1 : 0, Math.min(1, dt * 5));
      if (p.lookT > 0) { const dx = eye.x - p.x, dz = eye.z - p.z; p.lookYaw = Math.atan2(Math.sin(Math.atan2(dx, dz) - p.yaw), Math.cos(Math.atan2(dx, dz) - p.yaw)); p.lookPitch = -Math.atan2(eye.y - 1.75, Math.hypot(dx, dz)) * 0.8; }
      p.blink -= dt; if (p.blink < 0) p.blink = 1.5 + p.r() * 4.5; p.blinkV = p.blink < 0.16 ? Math.sin(p.blink / 0.16 * Math.PI) : 0;
    }
    if (men) { for (const p of people) if (p.fade > 0 || p.st > 0) pose(p, time); else { rowO = p.row * COLS * 4; for (let b = 0; b < 39 * 4; b++) DT[rowO + b] = 0; DT[rowO + 47 * 4 + 3] = 0; } tex.needsUpdate = true; }
    else farPose();
    if (!full) return;
    // 影子、線、人聲、蒸氣
    people.forEach((p, i) => shG.attributes.iA.setXYZW(i, p.x, p.free ? BY + 0.012 : 0.135, p.z, p.fade * (p.st > 0 ? 0 : 1))); shG.attributes.iA.needsUpdate = true;
    const A = strG.attributes.iA, B = strG.attributes.iB; let n = 0; const ch = (p) => 1.24 * p.h + BY;
    const headC = headP && !headP.free ? headP : null;
    for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1]; A.setXYZW(n, a.x, ch(a), a.z, -1 - i * 0.37); B.setXYZW(n, b.x, ch(b), b.z, Math.min(a.fade, b.fade) * (a.free || (i === 0 && a.d < 0.2 && a === headP && clock > T.disc) ? 0 : 1)); n++; }
    if (headC) { A.setXYZW(n, CAR[0], CAR[1] + 0.05, CAR[2], -3); B.setXYZW(n, headC.x, ch(headC), headC.z, 1); n++; }
    { const e = line[line.length - 1]; at(LEN - 0.3, o2); A.setXYZW(n, e.x, ch(e), e.z, -5); B.setXYZW(n, o2.x, 1.0, o2.z, 0.55 * e.fade); n++; }
    for (const v of voices) if (v.t < 1.4 && v.a) { A.setXYZW(n, v.a.x + Math.sin(v.a.yaw) * 0.12, 1.55 * v.a.h + BY, v.a.z + Math.cos(v.a.yaw) * 0.12, v.t); B.setXYZW(n, v.b.x, 1.6 * v.b.h + BY, v.b.z, 0.85); n++; }
    strG.instanceCount = n; A.needsUpdate = B.needsUpdate = true;
    const pa = puffG.attributes.iA, pb = puffG.attributes.iB; let m = 0;
    for (const q of puffs) { if (q.t >= q.L) continue; q.t += dt; const k = q.t / q.L, dr = Math.exp(-dt * 1.7); q.v[0] = q.v[0] * dr + dt * 0.12; q.v[1] = q.v[1] * dr + dt * 0.16; q.v[2] *= dr; for (let i = 0; i < 3; i++) q.p[i] += q.v[i] * dt; pa.setXYZW(m, ...q.p, q.s + q.g * (1 - Math.exp(-k * 2.4))); pb.setXYZW(m, q.a * ss(0, 0.08, k) * (1 - k) * (1 - k * 0.4), q.k, q.k + q.t * 0.35, 0); m++; }
    puffG.instanceCount = m; pa.needsUpdate = pb.needsUpdate = true;
    // 杯子：圓盤上六格（剛被拿走的那格先空著，轉到機器那邊再補）、手上的
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = CAR[0] + Math.cos(-carA + a) * CAR_R, z = CAR[2] + Math.sin(-carA + a) * CAR_R; const k = has[i] || (clock > T.pour0 && clock < T.pour1 && Math.cos(-carA + a) < -0.95) ? 1 : 0; dm.makeScale(k, k, k).setPosition(x, CAR[1] - 0.026, z); cups.setMatrixAt(i, dm); }
    let ci = 6; for (const p of people) if (p.cup && p.fade > 0 && p.wr && ci < CUPS) { const w = p.wr[p.hand > 0 ? 0 : 1]; dm.compose(dv.copy(w).add(ds.set(Math.sin(p.yaw) * 0.03, -0.03, Math.cos(p.yaw) * 0.03)), dq.identity(), ds.setScalar(1)); cups.setMatrixAt(ci++, dm); }
    for (; ci < CUPS; ci++) { dm.makeScale(0, 0, 0); cups.setMatrixAt(ci, dm); } cups.instanceMatrix.needsUpdate = true;
    let pn = 0; for (const p of people) if (men && p.idle === 'phone' && !p.cup && p.fade > 0.5 && !p.free && p.wr && pn < 10) { const w = p.wr[p.hand > 0 ? 0 : 1]; dq.setFromAxisAngle(XY, p.yaw + Math.PI).multiply(rot(0.75, 0, 0)); const g = p.g ? ss(0.1, 0.5, p.g.t) * (p.g.k === 'look' ? 0 : 1) : 0; if (g > 0.5) continue; dm.compose(dv.copy(w).add(ds.set(Math.sin(p.yaw) * 0.0, 0.05, Math.cos(p.yaw) * 0.0)), dq, ds.setScalar(p.h)); phones.setMatrixAt(pn++, dm); }
    phones.count = pn; phones.visible = pn > 0; phones.instanceMatrix.needsUpdate = true;
    if (pour.visible) pour.scale.set(1 + 0.2 * Math.sin(time * 40), 0.13, 1);
    GEARS.forEach(([x, y, z, r, ph, sp], i) => { dm.compose(dv.set(x, y, z), dq.setFromAxisAngle(Z0, ph + gearA * sp), ds.set(r, r, r * 0.55)); gears.setMatrixAt(i, dm); }); gears.instanceMatrix.needsUpdate = true; gearA += dt * (0.25 + (stage === 'brew' ? 1.1 : 0) + (discT - discA > 0.05 ? 2.4 : 0));
    DIAL.forEach(([x, y, z, r], i) => { const a = -0.75 * Math.PI + (i ? 0.45 + 0.2 * Math.sin(time * (1.3 + i)) : press + 0.02 * Math.sin(time * 23)) * 1.5 * Math.PI; dm.compose(dv.set(x, y, z), dq.setFromAxisAngle(Z0, -a), ds.set(r * 0.9, r * 0.78, 0.1)); needles.setMatrixAt(i, dm); }); needles.instanceMatrix.needsUpdate = true;
  }
  let gearA = 0;
  function farPose() { people.forEach((p, i) => { dm.compose(dv.set(p.x, p.y, p.z), dq.setFromAxisAngle(XY, p.yaw), ds.setScalar(p.fade > 0.3 ? p.h : 0)); farP.setMatrixAt(i, dm); farP.instanceColor.setXYZ(i, ...p.look.c[2]); }); farP.instanceMatrix.needsUpdate = true; farP.instanceColor.needsUpdate = true; }
  farPose();

  // 點選用的隱形外形（世界點島上的作品是比對作品自己的網格；人是 shader 動的，射線打不到）
  const hitG = [], hb = (x, y, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); hitG.push(g); };
  hb(1.6, 0.95, 2.05, 6.8, 1.7, 0.6); hb(1.1, 0.95, 0.45, 5.6, 1.7, 0.6); hb(0.7, 0.95, -1.2, 6.2, 1.7, 0.6); hb(MACH[0], 1.4, MACH[1], 1.4, 2.8, 1.4); hb(2.4, 1.25, EXITZ, 7, 2.5, 1.3); hb(-2.4, 0.9, -1.9, 2, 1.8, 2.1);
  const hit = new THREE.Mesh(track(mergeGeometries(hitG)), track(new THREE.MeshBasicMaterial({ visible: false }))); group.add(hit);
  for (const m of [still, rollers, gears, disc, pitM, car, cups, needles, phones, bulbs, frames, farP, pour]) m.raycast = () => {};

  // 遠近分級：0＝只剩機器與軌道、燈泡、白框、錐形的小人（4 次繪製）；1＝人用粗網格、沒有小零件；2＝全部
  let hiMen = false;
  const small = [rollers, gears, disc, pitM, car, cups, needles, phones, halo, veil, shadows, strands, steam];
  function applyLod() {
    stillG.setDrawRange(0, lod ? Infinity : stillG.userData.big);
    for (const o of small) o.visible = lod === 2 || (lod === 1 && (o === disc || o === car || o === halo || o === veil || o === strands || o === rollers));
    pour.visible = pour.visible && lod === 2; const m = !!men && lod > 0; farP.visible = !m; if (men) for (const k in men) { men[k].mesh.visible = m; men[k].mesh.geometry = men[k].geos[lod === 2 && hiMen ? 0 : 1]; } if (!m) farPose();
  }
  function setDetail(l, hi = !phone) { if (l > 0) load(); if (l === lod && hi === hiMen) return; lod = l; hiMen = hi; applyLod(); }
  lod = 0; applyLod();
  function setLight(day, dusk, sun, uScale) { U.uDay.value = day; U.uDusk.value = dusk; U.uSunL.value.copy(sun); U.uLamp.value = lerp(1.25, 0.5, day); U.uScale.value = uScale; }
  const toWorld = (a) => { group.updateWorldMatrix(true, false); return new V3(...a).applyMatrix4(group.matrixWorld); };
  return {
    group, scale, reduce, phone, events, load, update, setDetail, setLight, toWorld, pick, tap, line, U,
    next() { pend = Math.min(4, pend + 1); if (clock < T.pour1 - 0.2 && clock > 0.1) clock = Math.max(clock, T.pour0); },
    get say() { return say; }, get pending() { return pend; }, get ready() { return !!men; },
    dispose() { dead = true; for (const o of trash) o.dispose(); for (const m of [rollers, gears, cups, needles, phones, bulbs, farP]) m.dispose(); group.removeFromParent(); },
  };
}
