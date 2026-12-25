// 臉 · 本體（不碰 DOM 介面）：一面直立的木牆，掛著五張表情各異的面具；漫畫的質感（色階、黑色描邊、暗處的網點）、腦內的天氣
//   const f = createFaces(THREE, { scale })（只在世界裡用，這件沒有獨立頁）
//   f.group：放進場景（作品座標是公尺：牆寬 2.5、高約 2，面具正面朝 +z）
//   每幀 f.update(dt, auto)（auto＝沒人點的時候腦內的天氣也會自己來）；f.setDetail(0–2) 遠近分級；f.setLight(day, bufferHeight)
//   點臉：f.pick(raycaster) → 臉；f.tap(臉) 換下一種天氣。換材質 f.shuffleMats()、換位置 f.shuffleSlots()、重新生成 f.regenerate()
// 第一版是 draft/0015 分支上的測試頁（自己的天空、地面、燈與陰影、調整面板）；進世界時那些都拿掉，用世界的天空、太陽與光。
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 測試頁的預設值（臉的數量、大小、五官起伏、線條、色階、網點、擺動、天氣強度、木頭顏色）
export const DEF = { count: 5, faceSize: 1, morph: 1, line: 1, tone: 3, dots: 0.5, sway: 1, weather: 1, wood: '#9a6a42' };
// 鏡頭（牆的座標）：看整面（直式螢幕退後一點）
export const VIEWS = {
  all: (portrait) => ({ t: [0, 1.25, 0], p: portrait ? [0.42, 1.42, 4.8] : [0.72, 1.4, 3.0] }),
};

const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 表情（喜怒哀樂，加一張「無」：蟲本無相）。bi/bo 眉頭／眉尾高低、eo 眼睛張開、ek 眼形（−1 下垂、+1 笑成彎月）、es 眼尾上挑、
// mc 嘴角（−1 下垂、+1 上揚）、mo 張嘴、mw 嘴寬、ch 臉頰、fu 眉間皺、ho 角、teeth 牙、pale 斑白（慘霧）
const KEYS = ['bi', 'bo', 'eo', 'ek', 'es', 'mc', 'mo', 'mw', 'ch', 'fu', 'ho', 'teeth', 'pale'];
const EXPR = {
  喜: { bi: 0.06, bo: 0, eo: 0.35, ek: 0.85, es: 0, mc: 0.9, mo: 0.18, mw: 0.42, ch: 0.9, fu: 0, ho: 0, teeth: 0, pale: 0 },
  怒: { bi: -0.16, bo: 0.12, eo: 1, ek: 0, es: 0.9, mc: -0.5, mo: 0.75, mw: 0.5, ch: 0.35, fu: 1, ho: 1, teeth: 1, pale: 0 },
  哀: { bi: 0.17, bo: -0.12, eo: 0.5, ek: -0.7, es: -0.2, mc: -0.9, mo: 0.06, mw: 0.32, ch: 0, fu: 0.35, ho: 0, teeth: 0, pale: 0 },
  樂: { bi: 0.12, bo: 0.06, eo: 0, ek: 1, es: 0, mc: 1, mo: 0.95, mw: 0.56, ch: 1, fu: 0, ho: 0, teeth: 0.6, pale: 0 },
  無: { bi: 0, bo: 0, eo: 0.55, ek: 0.05, es: 0, mc: 0.12, mo: 0.14, mw: 0.25, ch: 0.25, fu: 0, ho: 0, teeth: 0.3, pale: 0 },
};
const NAMES = ['喜', '怒', '哀', '樂', '無'];
// 材質（「換材質」從這裡抽）：白漆、朱漆、金、木、鈣化黏土、古褐、青
const MATS = [
  { n: '白漆', base: '#efe6d4', line: '#141110', lip: '#b8262a', hair: true, blush: true },
  { n: '朱漆', base: '#c4321f', line: '#1a0a06', lip: '#5a0c08' },
  { n: '金', base: '#d6a53c', line: '#2a1a04', lip: '#8a2a10', shine: true },
  { n: '木', base: '#b88758', line: '#2a170a', lip: '#7a3a20', grain: true },
  { n: '鈣化黏土', base: '#d8d0bf', line: '#2a2622', lip: '#9a6a5a', clay: true },
  { n: '古褐', base: '#6e4b33', line: '#120a05', lip: '#3a1a10', grain: true },
  { n: '青', base: '#5670aa', line: '#0a0f1e', lip: '#7a1020' },
];
const MAT0 = [0, 1, 5, 2, 4];
// 腦內的天氣：點一張臉就換下一種（原文的四種）
export const WEATHER = [
  { k: 'rain', say: '時而降雨', ex: '哀' },
  { k: 'breeze', say: '時而春風拂面', ex: '喜' },
  { k: 'thunder', say: '偶有驚雷', ex: '怒' },
  { k: 'fog', say: '抑或 慘霧斑白', ex: '無' },
];
// 掛的位置（牆的座標：x、釘子高度、傾斜、大小）
const SLOTS = [[-0.72, 1.86, 0.06, 1.05], [0.02, 1.9, -0.03, 1.1], [0.74, 1.84, -0.07, 1.0], [-0.36, 1.2, -0.05, 0.95], [0.4, 1.17, 0.08, 1.05]];

export function createFaces(THREE, opts = {}) {
  const P = { ...DEF }, V3 = THREE.Vector3, scale = opts.scale ?? 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 手機（和草一樣的判斷）：網格與貼圖都小一點、表情變換時少畫幾次貼圖
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const group = new THREE.Group(); group.scale.setScalar(scale);
  const wall = new THREE.Group(); group.add(wall);
  let lod = 2;

  // ── 漫畫的三件事：色階（toon）、黑色描邊（往外推的背面）、暗處的網點；打雷時整面閃一下（uFlash）──
  const gradTex = (n) => { const d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const v = Math.round(255 * (0.38 + 0.62 * (n > 1 ? i / (n - 1) : 1))); d.set([v, v, v, 255], i * 4); } const t = new THREE.DataTexture(d, n, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
  const grad = gradTex(P.tone);
  const U = { uDots: { value: P.dots }, uDotPx: { value: 6 }, uFlash: { value: 0 } };
  function toon(o) {
    const m = new THREE.MeshToonMaterial({ gradientMap: grad, ...o });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = 'uniform float uDots,uDotPx,uFlash;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `{
 float l=dot(gl_FragColor.rgb,vec3(.299,.587,.114));
 vec2 q=mat2(.7071,-.7071,.7071,.7071)*(gl_FragCoord.xy/uDotPx);vec2 f=fract(q)-.5;
 float rad=clamp((.5-l)*1.5,0.,.62)*uDots;
 gl_FragColor.rgb*=1.-.5*(1.-smoothstep(rad-.07,rad,length(f)))*step(.001,rad);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.97,.85),uFlash);}
#include <dithering_fragment>`);
    };
    m.customProgramCacheKey = () => 'faces-toon';
    return m;
  }
  const lineU = { uT: { value: 0.004 * P.line }, uC: { value: new THREE.Color(0x0e0b0a) } };
  const hullMat = new THREE.ShaderMaterial({
    uniforms: lineU, side: THREE.BackSide,
    vertexShader: 'uniform float uT;void main(){vec4 c=projectionMatrix*modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);vec2 o=(projectionMatrix*vec4(n,0.)).xy;float l=length(o);if(l>1e-5)c.xy+=o/l*uT*c.w;gl_Position=c;}',
    fragmentShader: 'uniform vec3 uC;void main(){gl_FragColor=vec4(uC,1.);}',
  });
  // 方塊的法線是每一面分開的，描邊會在角落斷開；改用「從中心往外」的法線
  const smoothHullGeo = (g) => { const h = g.clone(), p = h.attributes.position, n = h.attributes.normal, v = new V3(); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new V3()), s = g.boundingBox.getSize(new V3()); for (let i = 0; i < p.count; i++) { v.set((p.getX(i) - c.x) / s.x, (p.getY(i) - c.y) / s.y, (p.getZ(i) - c.z) / s.z).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return h; };
  const outlined = (geo, mat, smooth) => { const g = new THREE.Group(), m = new THREE.Mesh(geo, mat), h = new THREE.Mesh(smooth ? smoothHullGeo(geo) : geo, hullMat); g.add(m, h); g.userData.mesh = m; g.userData.hull = h; return g; };

  // ── 木牆：七片直立木板、頂上一根橫木、後面兩根柱子與一根橫檔；全部合成一個網格（描邊也合成一個）──
  // 木紋貼圖左右兩半是兩種紋路，木板輪流用
  const woodTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024; const c = cv.getContext('2d');
    c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, 512, 1024);
    for (const [ox, seed] of [[0, 3], [256, 8]]) {
      const rnd = mulberry(seed);
      for (let i = 0; i < 26; i++) { const x0 = ox + rnd() * 256, w = 1 + rnd() * 2.5; c.strokeStyle = `rgba(60,40,25,${0.15 + rnd() * 0.3})`; c.lineWidth = w; c.beginPath(); for (let y = 0; y <= 1024; y += 16) c.lineTo(x0 + Math.sin(y * 0.01 + i) * 6 + Math.sin(y * 0.043 + i * 2) * 2, y); c.stroke(); }
      for (let k = 0; k < 2; k++) { const x = ox + 40 + rnd() * 176, y = 100 + rnd() * 820; c.strokeStyle = 'rgba(40,25,15,.55)'; c.lineWidth = 2.5; for (let r = 4; r < 22; r += 5) { c.beginPath(); c.ellipse(x, y, r * 0.7, r * 1.6, 0, 0, 6.283); c.stroke(); } }
      c.strokeStyle = 'rgba(20,12,6,.5)'; c.lineWidth = 2; for (let i = 0; i < 18; i++) { const y = rnd() * 1024, s = ox + (rnd() < 0.5 ? 6 : 250); c.beginPath(); c.moveTo(s, y); c.lineTo(s + (s - ox < 100 ? 14 : -14), y + 10); c.stroke(); }   // 板邊的漫畫排線
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const woodMat = toon({ map: woodTex, color: new THREE.Color(P.wood) });
  let wallMesh, wallHull;
  {
    const parts = [], hulls = [], rnd = mulberry(4), N = 7, W = 2.5, pw = W / N;
    const piece = (w, h, d, x, y, z, rz, half, horiz) => {
      const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
      for (let k = 0; k < uv.count; k++) { let u = uv.getX(k), v = uv.getY(k); if (horiz) [u, v] = [v, u]; uv.setXY(k, u * 0.5 + half * 0.5, v); }
      const hg = smoothHullGeo(g), m = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)), new V3(1, 1, 1));
      g.applyMatrix4(m); hg.applyMatrix4(m); parts.push(g); hulls.push(hg);
    };
    for (let i = 0; i < N; i++) { const h = 1.7 + (rnd() - 0.5) * 0.06; piece(pw - 0.012, h, 0.045, -W / 2 + pw * (i + 0.5), 0.3 + h / 2, -0.0225, (rnd() - 0.5) * 0.008, i % 2); }
    piece(W + 0.14, 0.07, 0.08, 0, 2.03, -0.01, 0, 1, true);
    for (const x of [-1.05, 1.05]) { piece(0.08, 2.1, 0.08, x, 1.05, -0.09, 0, 0); piece(0.1, 0.06, 0.5, x, 0.03, -0.09, 0, 0, true); }
    piece(W, 0.06, 0.03, 0, 0.7, -0.06, 0, 0, true);
    wallMesh = new THREE.Mesh(mergeGeometries(parts), woodMat); wallHull = new THREE.Mesh(mergeGeometries(hulls), hullMat);
    for (const g of [...parts, ...hulls]) g.dispose();
    wall.add(wallMesh, wallHull);
  }

  // ═══ 面具：極座標網格（中心→外緣），臉的起伏全部是位移；眼洞、嘴洞用貼圖的透明挖空 ═══
  const NR = phone ? 26 : 36, NA = phone ? 64 : 88, BND = [];
  for (let j = 0; j < NA; j++) { const t = (j / NA) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t); BND.push([c * (1 - 0.13 * Math.max(0, -s)), 1.3 * s]); }
  const TOPO = (() => {
    const idx = [];
    for (let j = 0; j < NA; j++) idx.push(0, 1 + j, 1 + ((j + 1) % NA));
    for (let i = 1; i < NR; i++) for (let j = 0; j < NA; j++) { const a = 1 + (i - 1) * NA + j, b = 1 + (i - 1) * NA + ((j + 1) % NA), c = 1 + i * NA + j, d = 1 + i * NA + ((j + 1) % NA); idx.push(a, c, d, a, d, b); }
    const rim = 1 + (NR - 1) * NA, sk = 1 + NR * NA;
    for (let j = 0; j < NA; j++) { const a = rim + j, b = rim + ((j + 1) % NA), c = sk + j, d = sk + ((j + 1) % NA); idx.push(a, c, d, a, d, b); }
    return idx;
  })();
  const g2 = (dx, dy, sx, sy) => Math.exp(-(dx * dx) / (sx * sx) - (dy * dy) / (sy * sy));
  const segD = (x, y, a, b) => { const vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (y - a[1]) * vy) / (vx * vx + vy * vy))); return Math.hypot(x - a[0] - vx * t, y - a[1] - vy * t); };
  const mouthAt = (E, ax) => { const w = E.mw, c = E.mc * 0.16, q = Math.min(1, ax / w), ly = -0.66 + c * (q * q - 0.4), bump = Math.pow(Math.max(0, 1 - q * q), 0.8), oh = E.mo * 0.2; return { ly, U: ly + oh * 0.25 * bump, L: ly - oh * bump, bump, q }; };
  function depth(X, Y, r, E) {
    const ax = Math.abs(X), m = P.morph, f = (v) => v * m;
    let z = 0.52 * Math.pow(Math.max(0, 1 - r * r), 0.5);
    z += f(0.05 * g2(X, Y - 0.8, 0.7, 0.35));
    const d = segD(ax, Y, [0.13, 0.43 + E.bi], [0.66, 0.44 + E.bo]); z += f(0.06 * Math.exp((-d * d) / 0.005) * (1 + 0.6 * E.fu));
    z -= f(0.03 * E.fu * Math.exp(-((ax - 0.045) ** 2) / 0.0006) * g2(0, Y - 0.42, 1, 0.12));
    z -= f(0.08 * g2(ax - 0.37, Y - 0.19, 0.2, 0.12));
    z += f(0.03 * E.eo * g2(ax - 0.37, Y - 0.19, 0.12, 0.06));
    z += f((0.03 + 0.07 * E.ch) * g2(ax - 0.42, Y + 0.2 - 0.05 * E.ch, 0.2, 0.17));
    if (Y > -0.32 && Y < 0.34) { const t = (0.34 - Y) / 0.66; z += f((0.04 + 0.1 * t) * Math.exp((-X * X) / (0.01 + 0.012 * t))); }
    z += f(0.11 * g2(X, Y + 0.3, 0.1, 0.085));
    z += f((0.045 + 0.03 * E.fu) * g2(ax - 0.105 - 0.02 * E.fu, Y + 0.33, 0.07, 0.05));
    z -= f(0.025 * E.ch * Math.exp(-((segD(ax, Y, [0.16, -0.36], [E.mw + 0.03, -0.66 + E.mc * 0.1]) ** 2) / 0.0015)));
    if (ax < E.mw * 1.15) { const M = mouthAt(E, ax); z += f(0.045 * M.bump * (Math.exp(-((Y - M.U - 0.02) ** 2) / 0.0015) + Math.exp(-((Y - M.L + 0.025) ** 2) / 0.0018))); if (Y < M.U && Y > M.L) z -= f(0.07 * M.bump); }
    z += f(0.06 * g2(X, Y + 1.0, 0.33, 0.18));
    return z;
  }
  function shapeMask(F) {
    const a = F.geo.attributes.position.array, E = F.E;
    a[0] = 0; a[1] = 0; a[2] = depth(0, 0, 0, E);
    for (let i = 1; i <= NR; i++) { const r = i / NR; for (let j = 0; j < NA; j++) { const k = (1 + (i - 1) * NA + j) * 3, X = r * BND[j][0], Y = r * BND[j][1]; a[k] = X; a[k + 1] = Y; a[k + 2] = depth(X, Y, r, E); } }
    for (let j = 0; j < NA; j++) { const k = (1 + NR * NA + j) * 3; a[k] = BND[j][0] * 1.015; a[k + 1] = BND[j][1] * 1.015; a[k + 2] = -0.04; }
    F.geo.attributes.position.needsUpdate = true; F.geo.computeVertexNormals(); F.geo.computeBoundingSphere();
  }
  function newMaskGeo() {
    const n = 1 + NR * NA + NA, g = new THREE.BufferGeometry(), uv = new Float32Array(n * 2);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    uv.set([0.5, 0.5], 0);
    for (let i = 1; i <= NR; i++) for (let j = 0; j < NA; j++) { const r = i / NR, k = 1 + (i - 1) * NA + j; uv.set([(r * BND[j][0] + 1) / 2, (r * BND[j][1] + 1.3) / 2.6], k * 2); }
    for (let j = 0; j < NA; j++) uv.set([(BND[j][0] + 1) / 2, (BND[j][1] + 1.3) / 2.6], (1 + NR * NA + j) * 2);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(TOPO); return g;
  }
  // 貼圖：底色＋材質紋理＋漫畫線條（眉、眼線、鼻孔、嘴、皺紋）；眼睛、張開的嘴挖空
  // 畫在 512×666 的座標裡；手機的畫布小一點（384×500），用 setTransform 縮放
  const CW = 512, CH = 666, KS = phone ? 0.75 : 1, PX = (X) => ((X + 1) / 2) * CW, PY = (Y) => ((1.3 - Y) / 2.6) * CH;
  function paintFace(F) {
    const c = F.ctx, E = F.E, M = F.mat, rnd = mulberry(F.seed);
    c.setTransform(KS, 0, 0, KS, 0, 0);
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, CW, CH); c.fillStyle = M.base; c.fillRect(0, 0, CW, CH);
    if (M.grain) { for (let i = 0; i < 30; i++) { const y0 = rnd() * CH; c.strokeStyle = `rgba(40,20,5,${0.12 + rnd() * 0.2})`; c.lineWidth = 1 + rnd() * 2; c.beginPath(); for (let x = 0; x <= CW; x += 16) c.lineTo(x, y0 + Math.sin(x * 0.015 + i) * 8); c.stroke(); } }
    if (M.clay) { for (let i = 0; i < 700; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(110,100,85,.28)' : 'rgba(255,255,250,.35)'; c.fillRect(rnd() * CW, rnd() * CH, 2 + rnd() * 3, 2 + rnd() * 3); } c.strokeStyle = 'rgba(70,60,50,.5)'; c.lineWidth = 1.4; for (let i = 0; i < 9; i++) { let x = rnd() * CW, y = rnd() * CH; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 40; y += (rnd() - 0.3) * 30; c.lineTo(x, y); } c.stroke(); } }
    if (M.shine) { const g = c.createRadialGradient(PX(-0.25), PY(0.55), 10, PX(-0.25), PY(0.55), 280); g.addColorStop(0, 'rgba(255,245,200,.55)'); g.addColorStop(1, 'rgba(255,245,200,0)'); c.fillStyle = g; c.fillRect(0, 0, CW, CH); }
    if (M.hair) { c.fillStyle = '#151312'; c.beginPath(); c.moveTo(0, 0); c.lineTo(CW, 0); c.lineTo(CW, PY(0.6)); c.quadraticCurveTo(PX(0.55), PY(1.05), PX(0.03), PY(1.0)); c.lineTo(PX(0), PY(0.9)); c.lineTo(PX(-0.03), PY(1.0)); c.quadraticCurveTo(PX(-0.55), PY(1.05), 0, PY(0.6)); c.closePath(); c.fill(); c.strokeStyle = 'rgba(20,18,16,.6)'; c.lineWidth = 1.2; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(PX(0.05 + i * 0.07), PY(1.0)); c.quadraticCurveTo(PX(0.45 + i * 0.05), PY(0.95 - i * 0.02), PX(0.8 + i * 0.02), PY(0.45 - i * 0.05)); c.stroke(); c.beginPath(); c.moveTo(PX(-0.05 - i * 0.07), PY(1.0)); c.quadraticCurveTo(PX(-0.45 - i * 0.05), PY(0.95 - i * 0.02), PX(-0.8 - i * 0.02), PY(0.45 - i * 0.05)); c.stroke(); } }
    if (M.blush && E.ch > 0.1) for (const s of [-1, 1]) { const g = c.createRadialGradient(PX(s * 0.45), PY(-0.2), 4, PX(s * 0.45), PY(-0.2), 70); g.addColorStop(0, `rgba(235,120,120,${0.45 * E.ch})`); g.addColorStop(1, 'rgba(235,120,120,0)'); c.fillStyle = g; c.fillRect(0, 0, CW, CH); }
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = M.line; c.fillStyle = M.line;
    const curve = (a, ctl, b, w) => { c.lineWidth = w; c.beginPath(); c.moveTo(PX(a[0]), PY(a[1])); c.quadraticCurveTo(PX(ctl[0]), PY(ctl[1]), PX(b[0]), PY(b[1])); c.stroke(); };
    // 眉（白漆、沒有表情的時候是淡淡的高眉點）
    for (const s of [-1, 1]) {
      const a = [s * 0.13, 0.43 + E.bi], b = [s * 0.66, 0.44 + E.bo], m = [s * 0.4, 0.5 + (E.bi + E.bo) / 2 + 0.03];
      if (M.hair && E.fu < 0.2 && Math.abs(E.bi) < 0.05) { c.fillStyle = 'rgba(30,25,22,.55)'; c.beginPath(); c.ellipse(PX(s * 0.3), PY(0.74), 22, 13, 0, 0, 6.283); c.fill(); c.fillStyle = M.line; }
      else { curve(a, m, b, 10 + 8 * E.fu); curve([a[0] + s * 0.02, a[1] + 0.005], [m[0], m[1] - 0.012], [b[0] - s * 0.06, b[1] - 0.01], 5); }
    }
    // 皺紋（漫畫的排線）
    c.globalAlpha = 0.85;
    if (E.fu > 0.15) { for (const x of [-0.05, 0, 0.05]) curve([x, 0.5], [x * 1.3, 0.42], [x * 0.6, 0.33], 2 + 3 * E.fu); for (let i = 0; i < 2; i++) curve([-0.1, 0.18 - i * 0.05], [0, 0.2 - i * 0.05], [0.1, 0.18 - i * 0.05], 2 * E.fu); }
    if (E.bi > 0.08) for (let i = 0; i < 3; i++) curve([-0.35, 0.68 + i * 0.07], [0, 0.78 + i * 0.07 + E.bi * 0.3], [0.35, 0.68 + i * 0.07], 2.5 * Math.min(1, E.bi * 6));
    if (E.ch > 0.6) for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) curve([s * 0.58, 0.18 + (i - 1) * 0.04], [s * 0.64, 0.18 + (i - 1) * 0.05], [s * 0.7, 0.18 + (i - 1) * 0.07], 2); curve([s * 0.16, -0.36], [s * (E.mw + 0.06), -0.42], [s * (E.mw + 0.04), -0.66 + E.mc * 0.1], 3 * E.ch); }
    c.globalAlpha = 1;
    // 鼻孔
    for (const s of [-1, 1]) curve([s * 0.04, -0.37], [s * 0.1, -0.42], [s * 0.15, -0.35], 3 + 2 * E.fu);
    // 嘴唇
    const mw = E.mw;
    c.fillStyle = M.lip; c.beginPath();
    for (let i = 0; i <= 24; i++) { const x = -mw + (2 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.U + 0.035 * Mo.bump)); }
    for (let i = 24; i >= 0; i--) { const x = -mw + (2 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.L - 0.04 * Mo.bump)); }
    c.closePath(); c.fill();
    // 慘霧斑白：一塊一塊的白斑蓋上去
    if (E.pale > 0.02) { const r2 = mulberry(F.seed + 99); for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(250,250,247,${(0.35 + r2() * 0.5) * E.pale})`; c.beginPath(); c.ellipse(r2() * CW, r2() * CH, 10 + r2() * 46, 8 + r2() * 30, r2() * 3, 0, 6.283); c.fill(); } }
    // 挖洞：眼睛、張開的嘴
    const eye = (s) => { const inn = [s * 0.19, 0.18], out = [s * 0.55, 0.18 + E.es * 0.07 - Math.max(0, -E.ek) * 0.06], k = Math.max(0, E.ek); return { inn, out, up: 0.21 + 0.12 * E.eo + k * 0.04, lo: 0.18 - 0.07 * E.eo * (1 - k) + k * 0.05 }; };
    const eyePath = (e, sh = 1) => { const mx = (e.inn[0] + e.out[0]) / 2, my = (e.inn[1] + e.out[1]) / 2; c.beginPath(); c.moveTo(PX(e.inn[0]), PY(e.inn[1])); c.quadraticCurveTo(PX(mx), PY(my + (e.up - 0.18) * sh), PX(e.out[0]), PY(e.out[1])); c.quadraticCurveTo(PX(mx), PY(my + (e.lo - 0.18) * sh), PX(e.inn[0]), PY(e.inn[1])); };
    c.globalCompositeOperation = 'destination-out';
    for (const s of [-1, 1]) { const e = eye(s); if (e.up - e.lo > 0.05) { eyePath(e, 0.82); c.fill(); } }
    if (E.mo > 0.08) { c.beginPath(); for (let i = 0; i <= 24; i++) { const x = -mw * 0.95 + (1.9 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.U)); } for (let i = 24; i >= 0; i--) { const x = -mw * 0.95 + (1.9 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.L)); } c.closePath(); c.fill(); }
    c.globalCompositeOperation = 'source-over';
    // 牙（怒、樂）
    if (E.mo > 0.08 && E.teeth > 0.1) {
      c.fillStyle = '#f4efe2'; c.beginPath();
      for (let i = 0; i <= 20; i++) { const x = -mw * 0.8 + (1.6 * mw * i) / 20, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.U + 0.004)); }
      for (let i = 20; i >= 0; i--) { const x = -mw * 0.8 + (1.6 * mw * i) / 20, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.U - 0.05 * E.teeth * Mo.bump)); }
      c.closePath(); c.fill();
      if (E.fu > 0.5) for (const s of [-1, 1]) { const x = s * mw * 0.55, Mo = mouthAt(E, Math.abs(x)); c.beginPath(); c.moveTo(PX(x - 0.03), PY(Mo.L)); c.lineTo(PX(x), PY(Mo.L + 0.09 * E.fu)); c.lineTo(PX(x + 0.03), PY(Mo.L)); c.closePath(); c.fill(); }
    }
    // 眼線、嘴線（最後描，蓋在洞邊）
    c.strokeStyle = M.line;
    for (const s of [-1, 1]) { const e = eye(s); eyePath(e); c.lineWidth = 5; c.stroke(); const mx = (e.inn[0] + e.out[0]) / 2, my = (e.inn[1] + e.out[1]) / 2; curve(e.inn, [mx, my + (e.up - 0.18)], e.out, 9); }
    c.lineWidth = 4; c.beginPath(); for (let i = 0; i <= 24; i++) { const x = -mw + (2 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(E.mo > 0.08 ? Mo.U : Mo.ly)); } c.stroke();
    if (E.mo > 0.08) { c.beginPath(); for (let i = 0; i <= 24; i++) { const x = -mw * 0.95 + (1.9 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.L)); } c.stroke(); }
    F.tex.needsUpdate = true;
  }

  // 角（怒的時候長出來）、釘子、掛繩
  const hornGeo = new THREE.ConeGeometry(0.07, 0.36, 14, 4, true).translate(0, 0.18, 0);
  { const p = hornGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + y * y * 0.6); } hornGeo.computeVertexNormals(); }
  const hornMat = toon({ color: 0xe9dcae });
  const stringMat = new THREE.LineBasicMaterial({ color: 0x1a1410 });
  const pegGeo = new THREE.CylinderGeometry(0.012, 0.014, 0.05, 10).rotateX(Math.PI / 2);
  const pegMat = toon({ color: 0x3a2a1e });

  const faces = [];
  function makeFace(i, name, matIdx) {
    const F = { i, name, seed: 11 + i * 17, E: { ...EXPR[name] }, E0: { ...EXPR[name] }, Et: null, mat: MATS[matIdx], wi: -1, w: null, s: 1, tilt: 0, ph: Math.random() * 6.28, from: null, to: null, mv: 1, kick: 0 };
    const cv = document.createElement('canvas'); cv.width = Math.round(CW * KS); cv.height = Math.round(CH * KS); F.ctx = cv.getContext('2d');
    F.tex = new THREE.CanvasTexture(cv); F.tex.colorSpace = THREE.SRGBColorSpace; F.tex.anisotropy = 4;
    F.geo = newMaskGeo(); shapeMask(F); paintFace(F);
    F.pivot = new THREE.Group(); F.holder = new THREE.Group(); F.pivot.add(F.holder);
    F.matl = toon({ map: F.tex, alphaTest: 0.5 });
    F.mesh = new THREE.Mesh(F.geo, F.matl); F.mesh.userData.face = F;
    F.hull = new THREE.Mesh(F.geo, hullMat);
    F.holder.add(F.mesh, F.hull);
    F.horns = new THREE.Group();
    for (const s of [-1, 1]) { const h = outlined(hornGeo, hornMat); h.position.set(s * 0.5, 1.02, 0.18); h.rotation.set(-0.35, 0, -s * 0.55); h.scale.x = s; F.horns.add(h); }
    F.holder.add(F.horns);
    F.peg = outlined(pegGeo, pegMat); F.peg.position.z = 0.025; F.pivot.add(F.peg);
    F.str = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)), stringMat); F.pivot.add(F.str);
    wall.add(F.pivot); faces.push(F); return F;
  }
  function fitFace(F) {
    const S = 0.19 * P.faceSize * F.s;
    F.holder.scale.setScalar(S); F.holder.position.set(0, -0.05 - 1.3 * S, 0.012);
    const a = F.str.geometry.attributes.position.array, ty = -0.05 - 1.3 * S + 1.0 * S;
    a.set([0, 0, 0.03, -0.62 * S, ty, 0.03 + 0.3 * S, 0, 0, 0.03, 0.62 * S, ty, 0.03 + 0.3 * S]); F.str.geometry.attributes.position.needsUpdate = true; F.str.geometry.computeBoundingSphere();
    F.horns.scale.setScalar(Math.max(0.001, F.E.ho));
    detailOf(F);
  }
  // 遠近分級：2 全部；1 拿掉面具的描邊、釘子、掛繩、角、天氣（牆的描邊還在）；0 只剩牆和五張面具（6 次繪製）
  function detailOf(F) {
    const hi = lod >= 2;
    F.hull.visible = F.peg.visible = F.str.visible = hi;
    F.horns.visible = hi && F.E.ho > 0.03;
    if (F.w) F.w.g.visible = hi;
  }
  function setDetail(l) { if (l === lod) return; lod = l; wallHull.visible = l >= 1; faces.forEach(detailOf); }
  function setSlots(slots, instant) {
    faces.forEach((F, k) => { const s = slots[k]; F.s = s[3]; F.tilt = s[2]; F.to = new V3(s[0], s[1], 0); if (instant || !F.from) { F.pivot.position.copy(F.to); F.mv = 1; F.from = F.to.clone(); } else { F.from = F.pivot.position.clone(); F.mv = 0; } fitFace(F); });
  }
  function randomSlots(n, rnd) {
    for (let tries = 0; tries < 400; tries++) {
      const out = [];
      for (let k = 0; k < n; k++) {
        let ok = false;
        for (let t = 0; t < 200 && !ok; t++) { const s = 0.85 + rnd() * 0.3, x = -0.9 + rnd() * 1.8, y = 1.1 + rnd() * 0.8, w = 0.24 * P.faceSize * s + 0.04, h = 0.6 * P.faceSize * s; ok = Math.abs(x) + w < 1.2 && y - h > 0.42 && out.every((o) => Math.abs(o[0] - x) > w + o[4] || Math.abs(o[1] - y) > Math.max(h, o[5]) + 0.06); if (ok) out.push([x, y, (rnd() - 0.5) * 0.3, s, w, h]); }
        if (!ok) break;
      }
      if (out.length === n) return out;
    }
    return SLOTS.slice(0, n);
  }
  for (let i = 0; i < P.count; i++) makeFace(i, NAMES[i], MAT0[i]);
  setSlots(SLOTS.slice(0, P.count), true);

  // ═══ 腦內的天氣：一朵小雲（雨、雷）、閃電、花瓣、霧 ═══
  const cloudGeo = new THREE.SphereGeometry(1, 16, 12), cloudMats = [toon({ color: 0x9aa3b0 }), toon({ color: 0x4c5160 })];
  const softTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const petalTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(16, 16, 14, 7, 0.6, 0, 6.283); c.fill(); return new THREE.CanvasTexture(cv); })();
  const boltShape = new THREE.Shape([[0, 0], [0.07, -0.16], [0.015, -0.15], [0.09, -0.34], [-0.05, -0.12], [0.01, -0.13], [-0.04, 0]].map((p) => new THREE.Vector2(p[0], p[1])));
  const boltGeo = new THREE.ShapeGeometry(boltShape), boltMat = new THREE.MeshBasicMaterial({ color: 0xffd640 }), boltBack = new THREE.MeshBasicMaterial({ color: 0x0e0b0a });
  const rainMat = new THREE.LineBasicMaterial({ color: 0x2c4c84 });
  const shared = new Set([cloudGeo, boltGeo, hornGeo, pegGeo]);
  let flash = 0, say = '';
  function startWeather(F, W) {
    endWeather(F);
    const S = 0.19 * P.faceSize * F.s, g = new THREE.Group(), k = P.weather, top = -0.05 + 0.06, mid = -0.05 - 1.3 * S;
    g.position.copy(F.to); wall.add(g);
    const w = { W, t: 0, g, life: 7.5, parts: {} };
    if (W.k === 'rain' || W.k === 'thunder') {
      const cl = new THREE.Group(), m = W.k === 'rain' ? cloudMats[0] : cloudMats[1];
      for (const [x, y, r] of [[-0.12, 0, 0.07], [-0.04, 0.03, 0.09], [0.06, 0.02, 0.08], [0.13, -0.005, 0.06], [0.0, -0.02, 0.07]]) { const b = outlined(cloudGeo, m); b.position.set(x, y, 0); b.scale.setScalar(r); cl.add(b); }
      cl.position.set(0, top + 0.08, 0.2); cl.scale.setScalar(P.faceSize * F.s); g.add(cl); w.parts.cloud = cl;
      const n = Math.round((phone ? 40 : 60) * k), seeds = [];
      for (let i = 0; i < n; i++) seeds.push([(Math.random() - 0.5) * 0.36 * F.s * P.faceSize, Math.random(), 0.12 + Math.random() * 0.16]);
      const ln = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)), rainMat);
      ln.frustumCulled = false; g.add(ln); w.parts.rain = { ln, seeds, y0: top + 0.04, y1: mid - 1.4 * S };
    }
    if (W.k === 'thunder') {
      const b = new THREE.Group(), f = new THREE.Mesh(boltGeo, boltMat), bk = new THREE.Mesh(boltGeo, boltBack);
      bk.scale.setScalar(1.18); bk.position.set(-0.006, 0.01, -0.003); b.add(bk, f); b.position.set(0.12 * F.s, top + 0.03, 0.22); b.scale.setScalar(P.faceSize * F.s); g.add(b); w.parts.bolt = b;
    }
    if (W.k === 'breeze') {
      const n = Math.round(36 * k), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), seeds = [];
      for (let i = 0; i < n; i++) { seeds.push([Math.random(), Math.random(), Math.random()]); col.set(Math.random() < 0.6 ? [1, 0.72, 0.78] : [1, 1, 0.96], i * 3); }
      const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.035 * scale, map: petalTex, alphaTest: 0.5, vertexColors: true }));
      pts.frustumCulled = false; g.add(pts); w.parts.petals = { pts, seeds, mid };
    }
    if (W.k === 'fog') {
      const n = Math.round(16 * k), seeds = [];
      for (let i = 0; i < n; i++) seeds.push([Math.random(), Math.random(), Math.random()]);
      const pts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)), new THREE.PointsMaterial({ size: 0.42 * P.faceSize * scale, map: softTex, transparent: true, opacity: 0.55, depthWrite: false, color: 0xf4f4f0 }));
      pts.frustumCulled = false; g.add(pts); w.parts.fog = { pts, seeds, mid };
    }
    g.visible = lod >= 2;
    F.w = w; F.Et = { ...EXPR[W.ex], pale: W.k === 'fog' ? 1 : 0 }; F.kick = W.k === 'breeze' ? 1 : W.k === 'thunder' ? 0.6 : 0.2;
    if (W.k === 'fog') Object.assign(F.Et, { eo: 0.5, mo: 0.1 });
    say = W.say;
  }
  function endWeather(F) {
    if (!F.w) return;
    F.w.g.traverse((o) => { if (o.geometry && !shared.has(o.geometry)) o.geometry.dispose(); if (o.material && o.material.isPointsMaterial) o.material.dispose(); });
    wall.remove(F.w.g); F.w = null;
  }
  function updateWeather(F, dt, T) {
    const w = F.w; if (!w) return;
    w.t += dt; const fade = Math.min(1, w.t / 0.6, (w.life - w.t) / 0.8);
    if (w.t > w.life) { endWeather(F); F.Et = { ...F.E0 }; if (!faces.some((o) => o.w)) say = ''; return; }
    if (lod < 2) return;   // 天氣只在近處畫（遠了雲、雨、花瓣都看不見）
    const p = w.parts;
    if (p.cloud) { p.cloud.position.x = Math.sin(T * 0.7 + F.i) * 0.02; p.cloud.scale.setScalar(P.faceSize * F.s * Math.max(0.01, fade)); }
    if (p.rain) { const a = p.rain.ln.geometry.attributes.position.array; p.rain.seeds.forEach((s, i) => { s[1] = (s[1] + dt * 1.6) % 1; const y = p.rain.y0 + (p.rain.y1 - p.rain.y0) * s[1], x = s[0] - s[1] * 0.04; a.set([x, y, s[2], x + 0.008, y - 0.05 * fade, s[2]], i * 6); }); p.rain.ln.geometry.attributes.position.needsUpdate = true; }
    if (p.bolt) { const on = fade > 0.3 && (Math.sin(T * 23) > 0.6 || Math.sin(T * 7.3 + 1) > 0.94); p.bolt.visible = on; if (on && !reduce && Math.random() < dt * 3) flash = 1; }
    if (p.petals) { const a = p.petals.pts.geometry.attributes.position.array; p.petals.seeds.forEach((s, i) => { const u = (s[0] + w.t * (0.18 + s[2] * 0.12)) % 1; a.set([-0.5 + u * 1.0, p.petals.mid + (s[1] - 0.5) * 0.5 + Math.sin(u * 9 + s[2] * 6) * 0.05, 0.12 + s[2] * 0.15], i * 3); }); p.petals.pts.geometry.attributes.position.needsUpdate = true; p.petals.pts.material.size = 0.035 * scale * fade; }
    if (p.fog) { const a = p.fog.pts.geometry.attributes.position.array; p.fog.seeds.forEach((s, i) => { a.set([Math.sin(T * 0.3 * (0.5 + s[0]) + s[1] * 6) * 0.25, p.fog.mid + (s[2] - 0.5) * 0.45, 0.1 + s[0] * 0.15], i * 3); }); p.fog.pts.geometry.attributes.position.needsUpdate = true; p.fog.pts.material.opacity = 0.55 * fade; }
  }
  const tap = (F) => { F.wi = (F.wi + 1) % WEATHER.length; startWeather(F, WEATHER[F.wi]); autoT = 14; };

  // ── 換材質、換位置、重新生成（百面百相：每張臉換成兩種表情之間的隨機混合）──
  function shuffleMats() { const pool = MATS.map((_, i) => i).sort(() => Math.random() - 0.5); faces.forEach((F, k) => { F.mat = MATS[pool[k % pool.length]]; F.seed += 7; paintFace(F); }); }
  function shuffleSlots() { setSlots(randomSlots(faces.length, mulberry((Math.random() * 1e9) | 0))); faces.forEach((F) => (F.kick = 0.8)); }
  function regenerate() {
    faces.forEach((F) => {
      const a = EXPR[NAMES[(Math.random() * 5) | 0]], b = EXPR[NAMES[(Math.random() * 5) | 0]], t = Math.random(), E = {};
      for (const key of KEYS) E[key] = a[key] * (1 - t) + b[key] * t + (key === 'pale' ? 0 : (Math.random() - 0.5) * 0.12);
      E.mw = Math.max(0.22, E.mw); E.eo = Math.max(0, Math.min(1, E.eo));
      F.E0 = E; if (!F.w) F.Et = { ...E }; F.mat = MATS[(Math.random() * MATS.length) | 0]; F.seed += 3;
    });
  }

  // ── 每幀 ──
  let autoT = 2.2, T = 0, painting = 0;
  function update(dt, auto) {
    T += dt;
    // 沒人點的時候，腦內的風暴也會自己來
    if (auto && !reduce) { autoT -= dt; if (autoT < 0) { const F = faces[(Math.random() * faces.length) | 0]; if (!F.w) tap(F); autoT = 9 + Math.random() * 6; } }
    painting++;
    for (const F of faces) {
      // 表情慢慢變過去（變的時候才重算網格、重畫貼圖；手機每三幀畫一次）
      if (F.Et) {
        let moving = false;
        for (const key of KEYS) { const d = F.Et[key] - F.E[key]; if (Math.abs(d) > 0.004) { F.E[key] += d * Math.min(1, dt * 2.6); moving = true; } else F.E[key] = F.Et[key]; }
        if (moving) { shapeMask(F); if (painting % (phone ? 3 : 2) === 0) paintFace(F); fitFace(F); } else { paintFace(F); fitFace(F); F.Et = null; }
      }
      if (F.mv < 1) { F.mv = Math.min(1, F.mv + dt / 1.1); const e = F.mv < 0.5 ? 2 * F.mv * F.mv : 1 - Math.pow(-2 * F.mv + 2, 2) / 2; F.pivot.position.lerpVectors(F.from, F.to, e); if (F.w) F.w.g.position.copy(F.pivot.position); }
      F.kick = Math.max(0, F.kick - dt * 0.35);
      const amp = (0.012 + F.kick * 0.09) * P.sway;
      F.pivot.rotation.z = F.tilt + (reduce ? 0 : Math.sin(T * (1.1 + F.i * 0.13) + F.ph) * amp);
      updateWeather(F, dt, T);
    }
    flash = Math.max(0, flash - dt * 4); U.uFlash.value = flash * 0.3;
  }
  // 世界的天色：網點跟著天色（夜裡整面都暗，網點收淡一點，不會糊成一片）；網點大小跟著畫面高度
  function setLight(day, bufH) { U.uDots.value = P.dots * (0.35 + 0.65 * day); if (bufH) U.uDotPx.value = Math.max(4, bufH / 160); }
  // 點臉
  const meshes = () => faces.map((F) => F.mesh);
  function pick(raycaster) { const h = raycaster.intersectObjects(meshes(), false)[0]; return h ? h.object.userData.face : null; }
  // 近看一張臉（世界座標）：站在臉的正前方，略偏右上
  function faceView(i, portrait) {
    const F = faces[((i % faces.length) + faces.length) % faces.length], S = 0.19 * P.faceSize * F.s;
    const t = F.to.clone().add(new V3(0, -0.05 - 1.3 * S, 0.12)), p = t.clone().add(new V3(0.14, 0.05, portrait ? 1.3 : 0.88));
    group.updateMatrixWorld(true);
    return { t: wall.localToWorld(t), p: wall.localToWorld(p) };
  }
  function dispose() {
    for (const F of faces) endWeather(F);
    group.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? [].concat(o.material) : []; for (const m of ms) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } });
    for (const x of [cloudGeo, boltGeo, softTex, petalTex, rainMat, boltMat, boltBack, ...cloudMats, grad]) x.dispose();
  }

  return {
    group, wall, faces, U, P, scale, reduce, phone,
    get say() { return say; },
    update, setDetail, setLight, pick, tap, shuffleMats, shuffleSlots, regenerate, faceView, dispose,
    toWorld: (a) => { group.updateMatrixWorld(true); return wall.localToWorld(new V3(...a)); },
  };
}
