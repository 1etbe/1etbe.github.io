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
//   人：全世界共用的火柴人（公版，stickman.js），每個人的顏色、光澤、畫法都不一樣（finish.js：塗鴉、清水混凝土、抖色、網點⋯），十種衣服（西裝、窄裙、藍白細條紋襯衫、大衣、帽 T⋯）。全部由程式生成，不下載模型。
//     骨頭每幀在 CPU 算（兩節 IK 的手腳），寫進一張小的浮點貼圖，一種衣服一次繪製；領子、領帶、細線、扣子畫在 shader 裡。
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FINISH_GLSL, patternTexture, outfitStyle } from './finish.js?v=__BUILD__';
import { figure, S as STICK, SHY, HEAD_Y, HEIGHT } from '../../stickman.js?v=__BUILD__';

// 鏡頭（作品座標）
export const VIEWS = {
  all: (portrait) => (portrait ? { t: [-0.75, 0.7, 0], p: [-1.2, 8.4, 16.8] } : { t: [0.45, 0.95, 0], p: [-0.7, 2.85, 9.8] }),
  list: [
    { n: '隊首', t: [-2.75, 1.22, -1.2], p: [-2.3, 1.75, 1.75] },
    { n: '臉上的光', t: [0.55, 1.45, 2.2], p: [-2.0, 1.66, 3.7] },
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
  U.uD = { value: tex }; U.uTex = { value: track(patternTexture(THREE)) }; U.uPx = { value: 2 };   // uPx：抖色與網點的一格是幾個像素（跟畫面高度走）
  const KEYS = ['suit', 'blazer', 'shirt', 'shirtW', 'big', 'coat', 'trench', 'hoodie', 'vest', 'knit'];
  // 顏色：身體、第二個顏色（給花紋用）、外衣、襯衫、褲裙、鞋、包帽、點綴；st 襯衫的藍白細線（0 沒有、1 有）；pat 外衣的花紋（1 細條紋、2 人字紋、3 針織）
  const pal = { suit: ['#2b303b', '#24407a', '#6a2438', '#1f5f57', '#8a6236', '#4b3a78', '#c9c2b2', '#7d8b99'], coat: ['#c8452f', '#dba93a', '#2f5fa8', '#33363e', '#d58fae', '#6f7f55', '#a8764a'], soft: ['#f0825f', '#7fb5d6', '#f5c95a', '#86bd8c', '#b79be0', '#ece6d8', '#d94f6b'], pants: ['#2c2f36', '#5a5663', '#33518c', '#7a6a4c', '#a34a34', '#2f6a5c'], tie: ['#d2362c', '#2f72c8', '#f0b02c', '#8a4bb0', '#2f9a6c'], bag: ['#7a4d28', '#e06a2c', '#34373d', '#c23a30', '#2f6fae', '#e8c04a'], shirt: ['#f3f6fa', '#eef3fa', '#f8f6ee'] };
  const pickOf = (a, r) => a[Math.floor(r() * a.length)];
  function wardrobe(k, r) {
    const sty = outfitStyle(r), c = [sty.body, sty.accent, pickOf(pal.suit, r), pickOf(pal.shirt, r), '', r() < 0.5 ? '#1d1815' : '#4a2e1c', pickOf(pal.bag, r), pickOf(pal.tie, r)];
    c[4] = k === 'suit' || k === 'blazer' || k === 'big' ? c[2] : pickOf(pal.pants, r);
    if (k === 'trench' || k === 'coat') { c[2] = pickOf(pal.coat, r); c[3] = k === 'trench' ? pickOf(['#ece7da', '#3a3e46', '#7f93a4'], r) : c[3]; if (k === 'coat') c[6] = pickOf(pal.soft, r); if (k === 'trench') c[7] = pickOf(['#22242a', '#d8dce2', '#b32f27'], r); }
    if (k === 'hoodie') { c[2] = pickOf(pal.soft, r); c[3] = '#efefea'; c[6] = pickOf(['#34507e', '#a83a30', '#3d6a50'], r); }
    if (k === 'knit') { c[2] = pickOf(pal.soft, r); c[3] = '#f1ece1'; c[4] = pickOf(['#6b4f40', '#34436a', '#8a3a3a', '#6f7a58'], r); }
    if (k === 'vest') { c[2] = pickOf(['#6b4d33', '#3f4a38', '#343b4a'], r); c[6] = pickOf(['#3a3230', '#6b4d33', '#5a5e66'], r); }
    if ([1, 4, 8, 14].includes(sty.sc)) { c[2] = sty.accent; if (['suit', 'blazer', 'big'].includes(k) || r() < 0.5) c[4] = k === 'suit' || r() < 0.5 ? sty.accent : sty.body; }   // 畫滿花紋的衣服用鮮豔的底色
    // 衣服的色相、飽和度、明暗也各自偏一點（襯衫不動，藍白細線才看得出來）
    const hsl = {}, tc = new THREE.Color(), out = c.map((x, i) => { tc.set(x); if (i > 1 && i !== 3 && i !== 5) { tc.getHSL(hsl); tc.setHSL((hsl.h + (r() - 0.5) * 0.11 + 1) % 1, clamp(hsl.s * (0.75 + r() * 0.85), 0, 1), clamp(hsl.l * (0.85 + r() * 0.5), 0.08, 0.9)); } return [tc.r, tc.g, tc.b]; }); if (['suit', 'blazer', 'big'].includes(k) && c[4] === c[2]) out[4] = out[2];
    return { c: out, sty, st: ['suit', 'blazer', 'shirt', 'shirtW', 'big', 'vest'].includes(k) ? 1 : 0, pat: k === 'suit' ? (r() < 0.6 ? 1 : 0) : k === 'coat' || k === 'vest' ? 2 : k === 'knit' ? 3 : 0 };
  }
  const people = Array.from({ length: POOL }, (_, i) => ({ row: i, key: KEYS[[1, 0, 2, 9, 4, 7, 3, 8, 6, 5][i % 10]], r: mulberry(900 + i * 77) }));
  function newcomer(p) { // 換一個人：一樣是火柴人，換身體的顏色與畫法、衣服的顏色、身高、習慣
    const r = p.r; p.look = wardrobe(p.key, r); p.h = (['shirtW', 'blazer', 'knit', 'coat'].includes(p.key) ? 0.95 : 1.03) * (0.965 + r() * 0.085); p.seed = r() * 100;
    p.idle = r() < 0.36 && p.key !== 'coat' ? 'phone' : r() < 0.4 ? 'pocket' : 'hang'; p.hand = r() < 0.5 ? 1 : -1; if (p.key === 'suit' || p.key === 'blazer' || p.key === 'shirtW') p.hand = -1;
    p.g = null; p.gN = 0.5 + r() * 6; p.lookT = 0; p.cup = 0; p.st = 0; p.fade = 1; p.arms = [null, null];
    p.lean = (r() - 0.5) * 0.05; p.stance = [STICK.spread + 0.008 + r() * 0.02, (r() - 0.5) * 0.09];
    const o = p.row * COLS * 4;
    p.look.c.forEach((c, k) => { DT.set(c, o + (40 + k) * 4); });
    DT[o + 42 * 4 + 3] = p.look.pat; DT[o + 43 * 4 + 3] = p.look.st; DT[o + 41 * 4 + 3] = p.look.sty.sb; DT[o + 44 * 4 + 3] = p.look.sty.sc; DT[o + 45 * 4 + 3] = p.look.sty.gloss; DT[o + 46 * 4 + 3] = p.look.sty.sharp;
  }
  people.forEach(newcomer);

  const manVS = `attribute float aM;attribute vec4 aBo;attribute float iRow;uniform highp sampler2D uD;
varying vec4 vR;varying vec3 vN,vP,vW;flat varying ivec3 vI;${LIT}
mat4 bone(int b,int r){vec4 x=texelFetch(uD,ivec2(b*3,r),0),y=texelFetch(uD,ivec2(b*3+1,r),0),z=texelFetch(uD,ivec2(b*3+2,r),0);return transpose(mat4(x,y,z,vec4(0,0,0,1)));}
void main(){int r=int(iRow+.5),b=int(aBo.x+.5);vI=ivec3(r,int(aM+.5),b);mat4 M=bone(b,r);if(aBo.z>1.)M+=(bone(int(aBo.y+.5),r)-M)*(aBo.z/255.);
 vec4 p=M*vec4(position,1.);vec3 n=normalize(mat3(M)*normal);float st=texelFetch(uD,ivec2(40,r),0).w;
 if(st>0.){float q=fract(sin(floor(position.y*46.)*12.9+floor(position.z*30.)*4.1)*437.5);p.x-=st*(.25+1.6*q)*smoothstep(.35,-.35,n.x);}   // 發射：身體往後拖成光的殘影
 vP=p.xyz;vN=n;vR=vec4(position,aBo.w/255.);vW=warmAt(vP);gl_Position=projectionMatrix*modelViewMatrix*p;}`;
  const manFS = `uniform highp sampler2D uD;uniform vec3 uEye;uniform float uSx,uT,uPx;uniform int uPaint;varying vec4 vR;varying vec3 vN,vP,vW;flat varying ivec3 vI;${LIT}
float inside(float d){float f=fwidth(d)*.7+1e-5;return smoothstep(f,-f,d);}          // d<0 的地方塗滿，邊緣剛好一個像素
float ln(float d,float r){return inside(abs(d)-r);}
${FINISH_GLSL}
const float TOP=${(SHY + STICK.torso * 0.75).toFixed(4)};
// 細線：週期 1、線寬 w；太遠看不清楚時變成平均的顏色（不會閃）
float lines(float u,float w){float f=max(fwidth(u),1e-4),x=abs(fract(u)-.5);float l=smoothstep(w*.5+f*.75,w*.5-f*.75,.5-x);return mix(l,w,smoothstep(.45,1.1,f));}
vec3 col(int k){return texelFetch(uD,ivec2(40+k,vI.x),0).rgb;}
float around,stripe;
vec3 shirt(vec3 q){return mix(col(3),vec3(.10,.25,.62),stripe*lines(around/.0165,.3)*.95);}
void main(){
 float st=texelFetch(uD,ivec2(40,vI.x),0).w,fade=texelFetch(uD,ivec2(47,vI.x),0).w;
 if(fade<1.){float n=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));if(n>fade)discard;}
 int k=vI.y,b=vI.z;vec3 q=vR.xyz,c=col(k);
 vec4 A1=texelFetch(uD,ivec2(41,vI.x),0);int sb=int(A1.w+.5),sc=int(texelFetch(uD,ivec2(44,vI.x),0).w+.5);float gloss=texelFetch(uD,ivec2(45,vI.x),0).w,sharp=texelFetch(uD,ivec2(46,vI.x),0).w;
 float gl=k==0?gloss:k==5||k==7?.7:.12+.3*gloss;
 vec3 N=normalize(vN),V=normalize(uEye-vP);bool back=!gl_FrontFacing;if(back)N=-N;
 bool arm=b>=3&&b<=6,trunk=!arm&&b<=1;float ax=abs(q.x);
 around=arm?atan(q.x-sign(q.x)*uSx,q.z)*.074:atan(q.x,q.z)*.11;stripe=texelFetch(uD,ivec2(43,vI.x),0).w;
 float pat=texelFetch(uD,ivec2(42,vI.x),0).w;
 if(k==2||k==4&&pat<1.5){if(pat>.5&&pat<1.5)c=mix(c,c*2.+.06,lines(around/.026,.08)*.75);}
 if(k==2){if(pat>1.5&&pat<2.5)c*=.86+.26*lines((around+abs(fract(q.y/.03)-.5)*.03)/.016,.45);if(pat>2.5)c*=.88+.2*lines(q.y/.02,.5);}
 if(k==3)c=stripe>.5?shirt(q):c;
 Fin F;F.gl=gl;F.sharp=sharp;F.em=vec3(0.);F.metal=0.;F.post=0;int style=k==0?sb:k==2||k==4||k==6?sc:0;
 if(style>0)c=finish(style,c,A1.rgb,q,b,N,V,F);if(sb==sc&&sb>0&&F.post==0)F.post=postOf(sb);gl=F.gl;
 if(k==7)c=mix(c,c*1.5+.08,lines((q.x+q.y)/.026,.3)*step(.5,stripe));
 if(trunk&&q.z>0.&&(k==2||k==3)){ // 衣服正面的圖樣：領子、領帶、扣子、門襟
  float V0=uPaint==8?.96:uPaint==5?1.12:.965,v=clamp((q.y-V0)/(TOP-V0),0.,1.);vec3 cloth=c,dark=c*.45,light=c*1.45+.03;
  if(uPaint==3){c=mix(c,c*.72,ln(ax-.015,.0011));c=mix(c,vec3(.95,.93,.9)*.8,inside(length(vec2(q.x,fract(q.y/.075)*.075-.0375))-.0055));c=mix(c,col(3),inside(max(ax-.05,max(TOP-.052+ax*.55-q.y,.012-ax*.4+(TOP-.02-q.y)*.3))));}
  else if(uPaint==1||uPaint==2||uPaint==8){
   float w=.056*v*step(V0,q.y);float in1=inside(max(ax-w,V0-q.y));vec3 sh=shirt(q);
   if(uPaint!=2){float tw=q.y>TOP-.05?.0145-(TOP-.02-q.y)*.12:.010+(TOP-.05-q.y)*.055;vec3 tie=mix(col(7),col(7)*1.5+.08,lines((q.x+q.y)/.026,.3));sh=mix(sh,tie,inside(ax-tw));}
   if(uPaint!=8){float lw=w+.026*smoothstep(0.,.25,v)*(1.-smoothstep(.93,1.,v));float notch=inside(abs(q.y-(TOP-.085)-(ax-w)*.5)-.0035)*step(w+.01,ax);c=mix(c,light,inside(max(ax-lw,V0-q.y))*(1.-notch));c=mix(c,dark,ln(ax-lw,.0012)*step(V0+.02,q.y));}
   c=mix(c,sh,in1);c=mix(c,dark,ln(q.x-.003,.0013)*step(q.y,V0));
   float by=uPaint==8?fract((V0-.03-q.y)/.065)*.065-.0325:q.y-(V0-.028);float bt=length(vec2(q.x-.003,by));if(uPaint==1)bt=min(bt,length(vec2(q.x-.003,q.y-(V0-.1))));if(uPaint!=8||q.y<V0-.03&&q.y>.77)c=mix(c,uPaint==8?col(7)*.9:dark*.5,inside(bt-.0075));
   if(uPaint!=8)c=mix(c,dark,ln(q.y-.80,.0018)*step(.05,ax)*step(ax,.098));}
  else if(uPaint==4||uPaint==6||uPaint==9){ // 敞開的：看得到裡面
   float w=uPaint==4?.05+.045*smoothstep(TOP,.95,q.y):uPaint==6?.026+.034*smoothstep(1.2,.5,q.y):.03;vec3 inn=uPaint==4?shirt(q):col(3);
   if(uPaint==4){float tw=q.y>TOP-.05?.0155:.012+(TOP-.05-q.y)*.05;vec3 tie=mix(col(7),col(7)*1.5+.08,lines((q.x+q.y)/.026,.3));inn=mix(inn,tie,inside(max(ax-tw,.845-q.y)));inn=mix(inn,col(5),inside(q.y-.79));inn=mix(inn,col(4),inside(q.y-.765));}
   else inn=mix(inn,col(4),inside(q.y-.79));
   float lp=uPaint==9?.008:.03*smoothstep(.98,1.16,q.y)*(1.-smoothstep(TOP-.03,TOP,q.y));c=mix(c,uPaint==9?c*1.35+.03:light,inside(ax-w-lp));c=mix(c,dark,ln(ax-w-lp,.0012));c=mix(c,inn,inside(ax-w));}
  else if(uPaint==5){c=mix(c,dark,ln(q.x-.05,.0014)*step(q.y,1.13));vec2 u=vec2(ax-.034,fract((q.y-.70)/.115)*.115-.0575);c=mix(c,dark*.6,inside(length(u)-.0105)*step(.70,q.y)*step(q.y,1.045));c=mix(c,dark,ln(q.y-.72-ax*.12,.002)*step(.06,ax)*step(ax,.115));}
  else if(uPaint==7){float pk=max(ax-.078+max(0.,q.y-.86)*.55,max(q.y-.935,.80-q.y));c=mix(c,dark,ln(pk,.002));c=mix(c,c*.8,inside(q.y-.765));c=mix(c,vec3(.93),ln(ax-.026,.0036)*step(TOP-.135,q.y)*step(q.y,TOP-.02));}
 }
 if(back){c*=.35;F.em*=0.;}float ao=vR.w;
 float wl=length(vW);vec3 L=vW/max(wl,1e-4),cd=coldAt(vP);float cl=length(cd);cd/=cl;
 // Tenebrism：明暗的界線收得緊，暗的那一面只留一點天光
 float nl=dot(N,L),lit=F.post==2?smoothstep(.0,.16,nl):smoothstep(-.22,.6,nl);
 vec3 key=WARM*uLamp*wl*1.7*lit;float rm=pow(1.-max(dot(N,V),0.),2.4);
 vec3 cold=COLD*uLamp*cl*(1.4*smoothstep(-.1,.6,dot(N,cd))+1.9*rm*smoothstep(-.35,.5,dot(N,cd)));
 vec3 sun=sunCol()*.85*smoothstep(-.05,.75,dot(N,uSunL));
 vec3 l=(ambient(N)*mix(1.,.68,uDay)+key+cold+sun)*(.35+.65*ao);
 if(F.post==1)l=mix(l,vec3(dot(l,vec3(.33)))*1.05,.6);   // 塗鴉：平一點，線才清楚
 // 光澤：每個人的亮度（gl）和反光的大小（sharp）都不一樣，從霧面的黏土到鉻
 vec3 o=c*l*(1.-F.metal*.85),r=reflect(-V,N);float fr=.04+.5*pow(1.-max(dot(N,V),0.),4.);
 float hw=max(dot(r,L),0.),hs=max(dot(r,uSunL),0.),p1=mix(9.,130.,F.sharp),a1=mix(.35,1.7,F.sharp);
 vec3 sp=WARM*uLamp*wl*(pow(hw,p1)*a1+pow(hw,12.)*.10)+sunCol()*(pow(hs,p1*1.2)*a1*.85+pow(hs,12.)*.09)+ambient(r)*fr*.8+COLD*uLamp*cl*pow(max(dot(r,cd),0.),30.)*.7;
 if(F.metal>0.){vec3 e=mix(vec3(.03,.03,.04),mix(vec3(.10,.12,.22),vec3(.86,.93,1.),uDay),smoothstep(-.05,.02,r.y)*(1.-.55*smoothstep(.05,.9,r.y)))+COLD*uLamp*1.3*smoothstep(.10,.0,abs(r.y-.34))*smoothstep(.0,.6,-r.z)+WARM*uLamp*.7*smoothstep(.25,.0,abs(r.y-.62));sp+=e*F.metal*mix(vec3(1.),c*1.5,.75);}
 o+=sp*mix(vec3(max(gl,0.)),vec3(1.),F.metal)+F.em*mix(1.,.42,uDay);
 o=mix(o,vec3(1.35,1.4,1.5),clamp(st*.28,0.,.75));
 vec3 T=tone(o);if(F.post>2&&st<=0.)T=post(F.post,T,c,A1.rgb);
 gl_FragColor=vec4(T,1.);}`;

  // 很遠時：每個人是一個小小的錐形身體＋一顆他自己顏色的頭（一次繪製）
  const FK = kit(); FK.lathe([[0.001, 0], [0.09, 0], [0.12, 0.7], [0.12, 1.15], [0.05, 1.33]], ['#ffffff', 0, 0.8], [0, 0, 0], 7); FK.ball(STICK.head, ['#ffffff', 0, 0.8], [0, HEAD_Y, 0], 1, 7);
  const farG = FK.merge(), headC = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3); farG.setAttribute('iHead', headC);
  const farM = track(new THREE.ShaderMaterial({ uniforms: U, vertexShader: metalVS(true, 'float hd=step(1.335,position.y);').replace('attribute vec3 aC;', 'attribute vec3 aC,iHead;').replace('vC=aC;', 'vC=mix(instanceColor,iHead,hd);'), fragmentShader: metalFS }));
  const farP = new THREE.InstancedMesh(farG, farM, POOL); farP.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 3), 3); farP.frustumCulled = false; group.add(farP);

  // 走近才生成（十種衣服各兩段細節，約幾十毫秒）
  let men = null; const PAINT = { suit: 1, blazer: 2, shirt: 3, shirtW: 3, big: 4, coat: 5, trench: 6, hoodie: 7, vest: 8, knit: 9 };
  function load() {
    if (men) return; men = {};
    for (const key of KEYS) {
      const mine = people.filter((p) => p.key === key); if (!mine.length) continue;
      const rows = new THREE.InstancedBufferAttribute(Float32Array.from(mine, (p) => p.row), 1); let J = null;
      const geos = [0, 1].map((lo) => { const f = figure(THREE, key, lo), g = track(new THREE.InstancedBufferGeometry()); J = f.J; g.index = f.geo.index; for (const k in f.geo.attributes) g.setAttribute(k, f.geo.attributes[k]); g.setAttribute('iRow', rows); g.instanceCount = mine.length; return g; });
      const mat = track(new THREE.ShaderMaterial({ uniforms: { ...U, uSx: { value: J[3][0] }, uPaint: { value: PAINT[key] } }, vertexShader: manVS, fragmentShader: manFS, side: THREE.DoubleSide }));
      const mesh = new THREE.Mesh(geos[1], mat); mesh.frustumCulled = false; mesh.raycast = () => {}; group.add(mesh);
      men[key] = { mesh, geos, J: J.map((j) => new V3(...j)) };
    }
  }

  // ── 骨架：每幀算每個人的 11 根骨頭，寫進貼圖 ──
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
    v1.subVectors(T, S); let d = v1.length() || 1e-4; const m = clamp(d, Math.abs(a - b) + 0.01, a + b - 0.0004); v1.multiplyScalar(1 / d); d = m; T.copy(S).addScaledVector(v1, d);
    const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sa = Math.sqrt(1 - ca * ca); v2.copy(pole).addScaledVector(v1, -pole.dot(v1)).normalize(); vE.copy(S).addScaledVector(v1, a * ca).addScaledVector(v2, a * sa);
  }
  // 手的目標（站直時的座標；s＝1 左手、−1 右手）、手肘往哪彎、前臂再轉多少
  const HANDS = {
    hang: (s, sx) => [s * (sx + 0.13), 0.838, 0.03, s * 0.6, 0, -1, 0],
    carry: (s, sx) => [s * (sx + 0.075), 0.815, 0.02, s * 0.5, 0, -1, 0],
    pocket: (s, sx) => [s * (sx + 0.055), 0.90, 0.06, s * 1, 0, -0.6, 0],
    phone: (s) => [s * 0.05, 1.10, 0.27, s * 0.6, -1, -0.2, 0],
    hair: (s, sx, t) => { const k = 0.5 + 0.5 * Math.sin(t * 3.1); return [s * (0.165 + 0.02 * k), HEAD_Y + 0.12 - 0.05 * k, 0.09 - 0.14 * k, s * 1, 0.1, 0.35, 0]; },
    collar: (s, sx, t) => [s * (0.062 + 0.008 * Math.sin(t * 7)), 1.215 + 0.012 * Math.sin(t * 5 + s), 0.185, s * 1, -0.7, 0.05, 0],
    chin: (s, sx, t) => [s * 0.06, 1.335 + 0.008 * Math.sin(t * 6), 0.21, s * 0.7, -1, 0.15, 0],
    watch: (s) => (s > 0 ? [0.03, 1.12, 0.24, 0.9, -0.8, -0.1, 0] : [-0.02, 1.07, 0.27, -0.9, -0.8, -0.1, 0]),
    cup: (s) => [s * 0.10, 1.09, 0.24, s * 0.7, -1, -0.3, 0],
    strap: (s) => [s * 0.125, 1.16, 0.12, s * 1, -0.7, -0.2, 0],
    wave: (s, sx, t) => [s * (sx + 0.20 + 0.075 * Math.sin(t * 8.5)), SHY + 0.33, 0.07, s * 1, -0.5, 0.1, 0],   // 公版的「揮手」
  };
  const GEST = { hair: { L: 3.6, both: 0 }, collar: { L: 3.2, both: 1 }, chin: { L: 3.4, both: 0 }, watch: { L: 2.8, both: 1 }, strap: { L: 3, both: 0 }, look: { L: 2.6 }, wave: { L: 2.6, both: 0 } };
  let kH = 0.2;   // 手和頭跟上目標的快慢（依幀時間）
  function pose(p, t) {
    const M = men[p.key], J = M.J, sx = J[3].x, sc = p.h;
    rootS = sc; rootP.set(p.x, p.y, p.z); rootQ.setFromAxisAngle(XY, p.yaw); rowO = p.row * COLS * 4;
    // 整理自己的動作：漸入漸出
    let gw = 0, gk = null, gs = p.hand; if (p.g) { const G = GEST[p.g.k]; gw = ss(0, 0.5, p.g.t) * (1 - ss(G.L - 0.55, G.L, p.g.t)); gk = p.g.k; }
    const br = Math.sin(t * 1.5 + p.seed), sw = Math.sin(t * 0.45 + p.seed * 3) * (1 - p.walk), wk = p.walk * Math.sin(p.gait * TAU);
    const pel = v3.set(sw * 0.008 + wk * 0.01, -0.0015 - 0.016 * p.walk * Math.abs(Math.cos(p.gait * TAU)) - 0.07 * p.crouch, p.lean * 0.3 - p.crouch * 0.05).add(J[0]).clone();
    const qP = rot(p.tilt * 0.5, sw * 0.05, -sw * 0.03), qC = rot(0.02 + p.lean + br * 0.008 + p.tilt + 0.05 * gw * (gk === 'watch' ? 1 : 0), sw * -0.06 + wk * 0.05 + (gk === 'look' ? gw * 0.55 * p.hand : 0) + p.lookW * clamp(p.lookYaw, -0.7, 0.7), sw * 0.035 + (gk === 'wave' ? gw * 0.05 * gs : 0));
    put(0, pel, qP, J[0]);
    const inP = (r, base, bp, q) => vT.copy(r).sub(base).applyQuaternion(q).add(bp).clone();
    const cP = inP(J[1], J[0], pel, qP); put(1, cP, qC, J[1]);
    // 頭：看手機時低頭；偶爾張望；被點到時看鏡頭
    const phoneOn = p.idle === 'phone' && !p.cup ? 1 - (gw || 0) * 0.9 : 0;
    let hy = 0.3 * Math.sin(t * 0.31 + p.seed * 7) * Math.sin(t * 0.17 + p.seed) + (gk === 'look' ? gw * 0.75 * p.hand : 0), hx = 0.03 + 0.03 * br + 0.42 * phoneOn + (gk === 'collar' ? 0.12 * gw : 0) + (gk === 'watch' ? 0.45 * gw : 0) - (gk === 'chin' ? 0.04 * gw : 0), hz = (gk === 'hair' ? -0.16 * gw * gs : 0) + 0.03 * Math.sin(t * 0.4 + p.seed * 5);
    hy *= 1 - phoneOn * 0.8;
    if (p.lookW > 0.001) { hy = lerp(hy, clamp(p.lookYaw, -1.15, 1.15) * 0.4, p.lookW); hx = lerp(hx, p.lookPitch, p.lookW); }
    p.hy = lerp(p.hy ?? hy, hy, kH * 0.7); p.hx = lerp(p.hx ?? hx, hx, kH * 0.7);
    const nP = inP(J[2], J[1], cP, qC); put(2, nP, qa.copy(qC).multiply(rot(p.hx, p.hy, hz)), J[2]);
    // 手
    p.wr = p.wr || [new V3(), new V3()];
    for (const s of [1, -1]) {
      const i = s > 0 ? 0 : 1, A = J[3 + i], E = J[5 + i], W = J[13 + i], la = A.distanceTo(E), lb = E.distanceTo(W);
      let key = 'hang'; if (p.idle === 'pocket' && (s === -p.hand || p.key === 'trench')) key = 'pocket'; if (p.idle === 'phone' && s === p.hand) key = 'phone'; if (s > 0 && p.key === 'suit') key = 'carry'; if (s > 0 && p.key === 'blazer' && p.idle !== 'phone') key = 'strap'; if (p.key === 'hoodie' && key === 'hang' && p.idle === 'hang') key = 'strap';
      if (p.cup && s === p.hand) key = 'cup';
      let h = HANDS[key](s, sx, t);
      if (gw > 0 && gk !== 'look' && !p.cup && (GEST[gk].both || s === gs) && !(s > 0 && p.key === 'suit')) { const g = HANDS[gk](s, sx, p.g.t); h = h.map((v, n) => lerp(v, g[n], gw)); }
      if (p.reach && s === p.hand) { vT.set(...p.reach.p).sub(rootP).applyQuaternion(qb.copy(rootQ).invert()).multiplyScalar(1 / sc); vT.sub(cP).applyQuaternion(qb.copy(qC).invert()).add(J[1]); h = h.map((v, n) => lerp(v, [vT.x, vT.y, vT.z, s * 0.6, -1, -0.2, 0.5][n], p.reach.w)); }
      const cur = p.arms[i]; if (cur) { const k = kH; for (let n = 0; n < 7; n++) cur[n] += (h[n] - cur[n]) * k; } else p.arms[i] = h.slice(); const c = p.arms[i];
      if (p.walk > 0 && key === 'hang') { c[2] += s * wk * 0.012; }
      const S0 = inP(A, J[1], cP, qC), T0 = inP(v1.set(c[0], c[1] + br * 0.002, c[2]), J[1], cP, qC), pole = new V3(c[3], c[4], c[5]).applyQuaternion(qC);
      ik(S0, T0, la, lb, pole);
      const El = vE.clone(); qa.setFromUnitVectors(v1.subVectors(E, A).normalize(), v2.subVectors(El, S0).normalize()); put(3 + i, S0, qa, A);
      const fd = new V3().subVectors(T0, El).normalize(); qa.setFromUnitVectors(v1.subVectors(W, E).normalize(), fd); qb.setFromAxisAngle(fd, s * c[6]); qa.premultiply(qb); put(5 + i, El, qa, E);
      // 手心的位置（杯子、手機掛在這裡）
      p.wr[i].copy(T0).addScaledVector(fd, 0.05).multiplyScalar(sc).applyQuaternion(rootQ).add(rootP); if (s === p.hand) { p.hq = p.hq || new Q4(); p.hq.copy(rootQ); p.fd = p.fd || new V3(); p.fd.copy(fd).applyQuaternion(rootQ); }
    }
    // 腳：目標是腳掌踩的地方（世界上的位置換到人的座標）
    qb.copy(rootQ).invert();
    for (const s of [1, -1]) {
      const i = s > 0 ? 0 : 1, H = J[7 + i], Kn = J[9 + i], An = J[11 + i], f = p.feet[i];
      const Hp = inP(H, J[0], pel, qP), T0 = new V3(f.x, f.y, f.z).sub(rootP).applyQuaternion(qb).multiplyScalar(1 / sc); T0.y += An.y;
      const yaw = f.yaw - p.yaw; ik(Hp, T0, H.distanceTo(Kn), Kn.distanceTo(An), v2.set(s * 0.12 + Math.sin(yaw) * 0.6, 0, 1).clone());
      const Kp = vE.clone(); qa.setFromUnitVectors(v1.subVectors(Kn, H).normalize(), v2.subVectors(Kp, Hp).normalize()); put(7 + i, Hp, qa, H);
      qa.setFromUnitVectors(v1.subVectors(An, Kn).normalize(), v2.subVectors(T0, Kp).normalize()); put(9 + i, Kp, qa, Kn);
    }
    DT[rowO + 40 * 4 + 3] = p.st; DT[rowO + 47 * 4 + 3] = p.fade;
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
    for (const p of line) { const ox = rO.x - p.x, oz = rO.z - p.z, a = rD.x * rD.x + rD.z * rD.z, b = 2 * (ox * rD.x + oz * rD.z), c = ox * ox + oz * oz - 0.055, D2 = b * b - 4 * a * c; if (D2 < 0) continue; const t = (-b - Math.sqrt(D2)) / (2 * a), y = rO.y + rD.y * t; if (t > 0 && t < bt && y > BY && y < BY + (HEIGHT + 0.06) * p.h) { bt = t; best = p; } }
    return best;
  }
  function tap(p) { // 輪流：整理自己、揮手（轉過來對著鏡頭）
    p.nk = (p.nk ?? Math.floor(Math.random() * 2)) + 1; const wave = p.nk % 2 === 1, ks = ['hair', 'collar', 'chin']; if (p.key !== 'suit' && p.key !== 'blazer' && p.key !== 'shirtW') p.hand = Math.random() < 0.5 ? 1 : -1;
    p.g = { k: wave ? 'wave' : ks[(p.nk >> 1) % 3], t: 0 }; p.lookT = 2.8; if (!wave) { say = SAY.groom; hold = 2.4; events.push({ k: 'rustle', x: p.x, z: p.z }); } }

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
      if (p.g) { p.g.t += dt; if (p.g.t > GEST[p.g.k].L) p.g = null; } else if ((p.gN -= dt) < 0 && !p.free && p !== headP) { p.gN = 3 + p.r() * 9; const ks = p.key === 'vest' ? ['chin', 'look', 'collar', 'watch'] : p.key === 'big' ? ['chin', 'look', 'collar'] : ['hair', 'hair', 'look', 'collar', 'watch', 'look']; p.g = { k: ks[Math.floor(p.r() * ks.length)], t: 0 }; if (p.g.k !== 'look') events.push({ k: 'rustle', x: p.x, z: p.z, soft: 1 }); }
      p.lookT = Math.max(0, p.lookT - dt); p.lookW = lerp(p.lookW, p.lookT > 0 ? 1 : 0, Math.min(1, dt * 5));
      if (p.lookT > 0) { const dx = eye.x - p.x, dz = eye.z - p.z; p.lookYaw = Math.atan2(Math.sin(Math.atan2(dx, dz) - p.yaw), Math.cos(Math.atan2(dx, dz) - p.yaw)); p.lookPitch = -Math.atan2(eye.y - 1.6, Math.hypot(dx, dz)) * 0.8; }
    }
    if (men) { for (const p of people) if (p.fade > 0 || p.st > 0) pose(p, time); else { rowO = p.row * COLS * 4; for (let b = 0; b < 39 * 4; b++) DT[rowO + b] = 0; DT[rowO + 47 * 4 + 3] = 0; } tex.needsUpdate = true; }
    else farPose();
    if (!full) return;
    // 影子、線、人聲、蒸氣
    people.forEach((p, i) => shG.attributes.iA.setXYZW(i, p.x, p.free ? BY + 0.012 : 0.135, p.z, p.fade * (p.st > 0 ? 0 : 1))); shG.attributes.iA.needsUpdate = true;
    const A = strG.attributes.iA, B = strG.attributes.iB; let n = 0; const ch = (p) => 1.06 * p.h + BY;
    const headC = headP && !headP.free ? headP : null;
    for (let i = 0; i < line.length - 1; i++) { const a = line[i], b = line[i + 1]; A.setXYZW(n, a.x, ch(a), a.z, -1 - i * 0.37); B.setXYZW(n, b.x, ch(b), b.z, Math.min(a.fade, b.fade) * (a.free || (i === 0 && a.d < 0.2 && a === headP && clock > T.disc) ? 0 : 1)); n++; }
    if (headC) { A.setXYZW(n, CAR[0], CAR[1] + 0.05, CAR[2], -3); B.setXYZW(n, headC.x, ch(headC), headC.z, 1); n++; }
    { const e = line[line.length - 1]; at(LEN - 0.3, o2); A.setXYZW(n, e.x, ch(e), e.z, -5); B.setXYZW(n, o2.x, 1.0, o2.z, 0.55 * e.fade); n++; }
    for (const v of voices) if (v.t < 1.4 && v.a) { A.setXYZW(n, v.a.x + Math.sin(v.a.yaw) * 0.12, 1.5 * v.a.h + BY, v.a.z + Math.cos(v.a.yaw) * 0.12, v.t); B.setXYZW(n, v.b.x, 1.5 * v.b.h + BY, v.b.z, 0.85); n++; }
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
  function farPose() { people.forEach((p, i) => { dm.compose(dv.set(p.x, p.y, p.z), dq.setFromAxisAngle(XY, p.yaw), ds.setScalar(p.fade > 0.3 ? p.h : 0)); farP.setMatrixAt(i, dm); farP.instanceColor.setXYZ(i, ...p.look.c[2]); headC.setXYZ(i, ...p.look.c[0]); }); headC.needsUpdate = true; farP.instanceMatrix.needsUpdate = true; farP.instanceColor.needsUpdate = true; }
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
  function setDetail(l, hi = !phone) { const born = l > 0 && !men; if (born) load(); if (!born && l === lod && hi === hiMen) return; lod = l; hiMen = hi; applyLod(); }
  lod = 0; applyLod();
  function setLight(day, dusk, sun, uScale) { U.uDay.value = day; U.uDusk.value = dusk; U.uSunL.value.copy(sun); U.uLamp.value = lerp(1.25, 0.5, day); U.uScale.value = uScale; U.uPx.value = clamp(Math.round(uScale / 480), 1, 4); }
  const toWorld = (a) => { group.updateWorldMatrix(true, false); return new V3(...a).applyMatrix4(group.matrixWorld); };
  return {
    group, scale, reduce, phone, events, load, update, setDetail, setLight, toWorld, pick, tap, line, U,
    next() { pend = Math.min(4, pend + 1); if (clock < T.pour1 - 0.2 && clock > 0.1) clock = Math.max(clock, T.pour0); },
    get say() { return say; }, get pending() { return pend; }, get ready() { return !!men; },
    dispose() { for (const o of trash) o.dispose(); for (const m of [rollers, gears, cups, needles, phones, bulbs, farP]) m.dispose(); group.removeFromParent(); },
  };
}
