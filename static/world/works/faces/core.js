// 臉 · 本體（不碰 DOM 介面）：九張各不相同的面具飄在草地上空；漫畫的質感（色階、黑色描邊、抖色）、腦內的天氣
//   const f = createFaces(THREE, { scale })（只在世界裡用，這件沒有獨立頁）
//   f.group：放進場景（作品座標是公尺：地面 y = 0，面具飄在約 0.7–2.9 高，正面朝 +z）
//   每幀 f.update(dt, auto)（auto＝沒人點的時候腦內的天氣也會自己來）；f.setDetail(0–2) 遠近分級；f.setLight(day, bufferHeight)
//   點臉：f.pick(raycaster) → 臉；f.tap(臉) 換下一種天氣。換材質 f.shuffleMats()、換位置 f.shuffleSlots()、重新生成 f.regenerate()
// 第一版是 draft/0015 分支上的測試頁（自己的天空、地面、燈與陰影、調整面板）；進世界時那些都拿掉，用世界的天空、太陽與光。
// 2026-12-25 網站主人要的：不要木牆（架子），面具飄在空中，套一些風格；之後再改成九張，每張都不同、元素多一點、長得更分歧，但仍然像面具。
//   風格用了技能裡的三個風格詞：
//   Dither（面具的顏色用 Bayer 4×4 有序抖色量化成 6 階，暗處再加墨點；地上的影子也是抖色點）
//   TECHNOLOGICAL GEOMETRY（每張臉背後一圈慢慢轉的細刻度環、地上一個量測用的圓、從臉往下的虛線高度標、「長鼻」臉上的幾何線）
//   Pixel lacing（「三眼」額頭上一條像素蕾絲：有的格子塗色、有的格子鏤空）
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 預設值（臉的數量、大小、五官起伏、線條、色階、抖色濃度、漂浮擺動、天氣強度）
export const DEF = { count: 9, faceSize: 1, morph: 1, line: 1, tone: 3, dots: 0.55, sway: 1, weather: 1 };
// 鏡頭（作品座標）：看整群（直式螢幕退後一點）
export const VIEWS = {
  all: (portrait) => ({ t: [0.08, 1.9, 0], p: portrait ? [0.25, 2.1, 7.2] : [0.7, 2.0, 4.1] }),
};
// 細線（刻度環、地上的圓、高度虛線）的顏色；地上的圓半徑（作品座標）
const GEO_COL = 0xeae2cc, DISC_R = 1.55;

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
const mix = (a, b, t, extra) => { const o = {}; for (const k of KEYS) o[k] = EXPR[a][k] * (1 - t) + EXPR[b][k] * t; return Object.assign(o, { ho: 0 }, extra); };
// 材質（「換材質」從這裡抽）
const MATS = [
  { n: '白漆', base: '#efe6d4', line: '#141110', lip: '#b8262a', hair: true, blush: true },
  { n: '朱漆', base: '#c4321f', line: '#1a0a06', lip: '#5a0c08' },
  { n: '金', base: '#d6a53c', line: '#2a1a04', lip: '#8a2a10', shine: true },
  { n: '木', base: '#b88758', line: '#2a170a', lip: '#7a3a20', grain: true },
  { n: '鈣化黏土', base: '#d8d0bf', line: '#2a2622', lip: '#9a6a5a', clay: true },
  { n: '古褐', base: '#6e4b33', line: '#120a05', lip: '#3a1a10', grain: true },
  { n: '青', base: '#5670aa', line: '#0a0f1e', lip: '#7a1020' },
  { n: '玉', base: '#5f9e86', line: '#0c1a14', lip: '#7a2a2a', shine: true },
  { n: '白瓷', base: '#f1eee6', line: '#16131a', lip: '#b8262a' },
  { n: '黑漆', base: '#221f24', line: '#efe6d4', lip: '#c4321f', shine: true },
];
// 九種面具：輪廓（shape：寬 w、高 h、下巴尖 chin、方 sq（超橢圓指數，2＝橢圓）、歪扭 wob）、
// 起伏（relief：flat 壓平、brow 眉骨、nose 鼻、cheek 顴、third 第三眼、carve 刻線）、眼（almond／big／slit／round）、嘴（normal／none／o／rect）、
// 畫上去的花紋（paint）、裝在臉上的東西（deco）
const TYPES = [
  { n: '白面', mat: 0, expr: { ...EXPR.喜 }, shape: { w: 0.95, h: 1, chin: 0.15, sq: 2 }, eye: 'almond', mouth: 'normal', paint: ['beauty'], deco: ['jewel', 'combs'] },
  { n: '朱鬼', mat: 1, expr: { ...EXPR.怒 }, shape: { w: 1, h: 0.95, chin: 0, sq: 2.8 }, relief: { brow: 1.7, cheek: 1.3 }, eye: 'big', mouth: 'normal', paint: ['kumadori'], deco: ['fangs', 'mane'] },
  { n: '長愁', mat: 5, expr: { ...EXPR.哀 }, shape: { w: 0.76, h: 1, chin: 0.55, sq: 2 }, relief: { nose: 1.3 }, eye: 'almond', mouth: 'normal', paint: ['tears', 'cracks'], deco: ['tassels'] },
  { n: '日輪', mat: 2, expr: { ...EXPR.樂 }, shape: { w: 1, h: 0.8, chin: 0, sq: 2 }, relief: { cheek: 1.4 }, eye: 'almond', mouth: 'normal', paint: ['rays', 'dots'], deco: ['rays'] },
  { n: '蟲', mat: 4, expr: { ...EXPR.無 }, shape: { w: 0.9, h: 0.95, chin: 0.1, sq: 2, wob: 1 }, relief: { flat: 0.55 }, eye: 'slit', mouth: 'none', paint: ['spots', 'cracks'], deco: ['antennae'] },
  { n: '長鼻', mat: 6, expr: mix('喜', '怒', 0.4), shape: { w: 0.92, h: 1, chin: 0.25, sq: 2.2 }, relief: { brow: 1.5 }, eye: 'almond', mouth: 'normal', paint: ['geo'], deco: ['nose', 'crest'] },
  { n: '三眼', mat: 7, expr: mix('無', '喜', 0.3), shape: { w: 0.88, h: 0.98, chin: 0.35, sq: 2 }, relief: { third: 1 }, eye: 'almond', mouth: 'o', paint: ['lace', 'third'], deco: ['ears'] },
  { n: '丑', mat: 8, expr: mix('哀', '樂', 0.5), shape: { w: 0.86, h: 1, chin: 0.8, sq: 2 }, eye: 'round', mouth: 'normal', paint: ['checker', 'star', 'tear'], deco: ['jester'] },
  { n: '木雕', mat: 3, expr: mix('樂', '怒', 0.35, { mo: 0.5 }), shape: { w: 0.92, h: 0.9, chin: 0, sq: 4.5 }, relief: { flat: 0.45, carve: 1 }, eye: 'round', mouth: 'rect', paint: ['dots', 'geo'], deco: ['fringe'] },
];
const RELIEF0 = { flat: 0, brow: 1, nose: 1, cheek: 1, third: 0, carve: 0 };
// 腦內的天氣：點一張臉就換下一種（原文的四種）
export const WEATHER = [
  { k: 'rain', say: '時而降雨', ex: '哀' },
  { k: 'breeze', say: '時而春風拂面', ex: '喜' },
  { k: 'thunder', say: '偶有驚雷', ex: '怒' },
  { k: 'fog', say: '抑或 慘霧斑白', ex: '無' },
];
// 飄的位置（作品座標：x、錨點高度（面具頂上一點）、傾斜、大小、前後 z），和 TYPES 同一個順序
const SLOTS = [
  [-0.56, 2.84, 0.05, 0.95, -0.26], [0.54, 2.9, -0.06, 1.0, -0.12],
  [-1.08, 2.3, 0.07, 0.92, 0.02], [0.0, 2.4, -0.02, 1.1, 0.22], [1.06, 2.28, -0.07, 0.92, -0.22],
  [-0.6, 1.74, -0.05, 1.0, 0.38], [0.58, 1.7, 0.06, 1.0, 0.42],
  [-1.1, 1.24, 0.05, 0.9, -0.12], [1.1, 1.2, -0.05, 0.95, 0.06],
];
const bayerGLSL = 'float bayer4(vec2 a){vec2 a1=floor(a),a2=floor(a*.5);return fract(a2.x*.5+a2.y*a2.y*.75)*.25+fract(a1.x*.5+a1.y*a1.y*.75);}\n';
// 像素蕾絲的花樣（一排 8 格，左右對稱鋪開；1 塗色、2 鏤空）
const LACE = ['10200201', '01022010', '00122100', '00011000'];

export function createFaces(THREE, opts = {}) {
  const P = { ...DEF }, V3 = THREE.Vector3, scale = opts.scale ?? 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 手機（和草一樣的判斷）：網格與貼圖都小一點、表情變換時少畫幾次貼圖
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const group = new THREE.Group(); group.scale.setScalar(scale);
  const rig = new THREE.Group(); group.add(rig);   // 面具、天氣、地上的圓都掛在這裡（作品座標）
  let lod = 2;

  // ── 漫畫的三件事：色階（toon）、黑色描邊（往外推的背面）、抖色（Bayer 4×4：顏色量化成 6 階＋暗處的墨點，Dither 風格）；打雷時整面閃一下（uFlash）──
  // back：雙面畫，從背後看是墨色的背殼（從路那邊會看到面具的背面）
  const gradTex = (n) => { const d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const v = Math.round(255 * (0.38 + 0.62 * (n > 1 ? i / (n - 1) : 1))); d.set([v, v, v, 255], i * 4); } const t = new THREE.DataTexture(d, n, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
  const grad = gradTex(P.tone);
  const U = { uDots: { value: P.dots }, uDotPx: { value: 2 }, uFlash: { value: 0 } };
  function toon(o, back) {
    const m = new THREE.MeshToonMaterial({ gradientMap: grad, ...o });
    if (back) m.side = THREE.DoubleSide;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = 'uniform float uDots,uDotPx,uFlash;\n' + bayerGLSL + sh.fragmentShader.replace('#include <dithering_fragment>', `{
 float th=bayer4(gl_FragCoord.xy/uDotPx),l=dot(gl_FragColor.rgb,vec3(.299,.587,.114));
 vec3 q=gl_FragColor.rgb*6.;gl_FragColor.rgb=(floor(q)+step(th,fract(q)))/6.;
 float k=clamp((.42-l)*2.2,0.,1.)*uDots;
 gl_FragColor.rgb*=1.-.55*step(th+.001,k);
 ${back ? 'if(!gl_FrontFacing)gl_FragColor.rgb=vec3(.075,.062,.055)+gl_FragColor.rgb*.1;' : ''}
 gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(1.,.97,.85),uFlash);}
#include <dithering_fragment>`);
    };
    m.customProgramCacheKey = () => (back ? 'faces-dither-back' : 'faces-dither') + (o.vertexColors ? '-vc' : '');
    return m;
  }
  const lineU = { uT: { value: 0.004 * P.line }, uC: { value: new THREE.Color(0x0e0b0a) } };
  const hullMat = new THREE.ShaderMaterial({
    uniforms: lineU, side: THREE.BackSide,
    vertexShader: 'uniform float uT;void main(){vec4 c=projectionMatrix*modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);vec2 o=(projectionMatrix*vec4(n,0.)).xy;float l=length(o);if(l>1e-5)c.xy+=o/l*uT*c.w;gl_Position=c;}',
    fragmentShader: 'uniform vec3 uC;void main(){gl_FragColor=vec4(uC,1.);}',
  });
  const outlined = (geo, mat) => { const g = new THREE.Group(), m = new THREE.Mesh(geo, mat), h = new THREE.Mesh(geo, hullMat); g.add(m, h); g.userData.mesh = m; g.userData.hull = h; return g; };

  // ── 地上量測用的圓（TECHNOLOGICAL GEOMETRY）＋面具正下方的抖色影子（Dither）：一片圓盤、一次繪製 ──
  // 線和影子以外的地方 discard，但圓盤整片都能被點（世界點島上的作品是比對作品自己的網格）
  const discU = { uM: { value: Array.from({ length: P.count }, () => new THREE.Vector4()) }, uCol: { value: new THREE.Color(GEO_COL) }, uInk: { value: new THREE.Color(0x15110d) }, uDay: { value: 1 }, uPx: { value: 2 } };
  const disc = new THREE.Mesh(new THREE.CircleGeometry(DISC_R + 0.1, 80).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: discU, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec4 uM[${P.count}];uniform vec3 uCol,uInk;uniform float uDay,uPx;varying vec2 vP;
${bayerGLSL}float ln(float d,float w){return 1.-smoothstep(0.,w,abs(d));}
void main(){
 const float R=${DISC_R.toFixed(2)};
 vec2 p=vP;float r=length(p),w=fwidth(r)*1.15,a=atan(p.y,p.x)/6.28318+.5,L=0.;
 L=max(L,ln(r-R,w));
 L=max(L,ln(r-R*.77,w)*step(.5,fract(a*56.)));
 L=max(L,ln(abs(fract(a*48.+.5)-.5)*6.28318*r/48.,w*1.3)*step(R-.08,r)*step(r,R));
 L=max(L,ln(abs(fract(a*4.+.5)-.5)*6.28318*r/4.,w*1.3)*step(R-.2,r)*step(r,R));
 L=max(L,ln(p.x,w)*step(abs(p.y),.07));L=max(L,ln(p.y,w)*step(abs(p.x),.07));
 float sh=0.;for(int i=0;i<${P.count};i++){vec4 m=uM[i];sh=max(sh,(1.-smoothstep(.2,1.,length(p-m.xy)/m.z))*m.w);}
 if(L>.5)gl_FragColor=vec4(uCol*(.55+.45*uDay),1.);
 else if(sh>bayer4(gl_FragCoord.xy/uPx)+.02)gl_FragColor=vec4(uInk,1.);
 else discard;
 #include <colorspace_fragment>
}`,
  }));
  disc.position.y = 0.004; rig.add(disc);
  const geoLineMat = new THREE.LineBasicMaterial({ color: GEO_COL });
  // 從每張臉往下到地面的虛線（高度標），一次繪製
  const DASH = 30;
  const drops = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.count * DASH * 6), 3)), geoLineMat);
  drops.frustumCulled = false; rig.add(drops);
  // 每張臉背後一圈細刻度環（面具的座標：臉寬 ±1、高 ±1.3）：外圈＋36 個刻度（每 90° 長一點）＋兩段內弧。
  // 九張的環合成一條線（每幀用 CPU 把每張的位置、轉角算進去），一次繪製
  const HALO = (() => {
    const v = [], ring = (r, a0, a1, n) => { for (let i = 0; i < n; i++) { const t0 = a0 + ((a1 - a0) * i) / n, t1 = a0 + ((a1 - a0) * (i + 1)) / n; v.push(Math.cos(t0) * r, Math.sin(t0) * r, 0, Math.cos(t1) * r, Math.sin(t1) * r, 0); } };
    ring(1.78, 0, Math.PI * 2, phone ? 64 : 96);
    for (let i = 0; i < 36; i++) { const t = (i / 36) * Math.PI * 2, r1 = i % 9 === 0 ? 2.06 : 1.88; v.push(Math.cos(t) * 1.78, Math.sin(t) * 1.78, 0, Math.cos(t) * r1, Math.sin(t) * r1, 0); }
    ring(1.6, Math.PI * 0.58, Math.PI * 0.92, 18); ring(1.6, Math.PI * 1.58, Math.PI * 1.92, 18);
    return new Float32Array(v);
  })();
  const halos = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(HALO.length * P.count), 3)), geoLineMat);
  halos.frustumCulled = false; rig.add(halos);

  // ═══ 面具：極座標網格（中心→外緣），臉的起伏全部是位移；眼洞、嘴洞、蕾絲的洞用貼圖的透明挖空 ═══
  const NR = phone ? 26 : 36, NA = phone ? 64 : 88;
  // 每張臉自己的輪廓（超橢圓＋下巴收尖＋歪扭），都在 x ±1、y ±1.3 的框裡（貼圖畫在這個框）
  function outline(sh, seed) {
    const out = [], n = sh.sq || 2, ph = (seed % 7) * 0.9;
    for (let j = 0; j < NA; j++) {
      const t = (j / NA) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t);
      let x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n), y = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
      x *= sh.w * (1 - 0.13 * Math.max(0, -s));
      if (s < 0) x *= 1 - (sh.chin || 0) * 0.55 * Math.pow(-s, 1.6);
      y *= 1.3 * sh.h;
      if (sh.wob) { const k = 1 + sh.wob * (0.07 * Math.sin(3 * t + ph) + 0.045 * Math.sin(5 * t + ph * 2.1)); x *= k; y *= k; }
      out.push([Math.max(-1, Math.min(1, x)), Math.max(-1.3, Math.min(1.3, y))]);
    }
    return out;
  }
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
  function depth(X, Y, r, E, T) {
    const R = T.R, ax = Math.abs(X), m = P.morph * (1 - R.flat), f = (v) => v * m;
    let z = 0.52 * Math.pow(Math.max(0, 1 - r * r), 0.5);
    z += f(0.05 * g2(X, Y - 0.8, 0.7, 0.35));
    const d = segD(ax, Y, [0.13, 0.43 + E.bi], [0.66, 0.44 + E.bo]); z += f(0.06 * R.brow * Math.exp((-d * d) / 0.005) * (1 + 0.6 * E.fu));
    z -= f(0.03 * E.fu * Math.exp(-((ax - 0.045) ** 2) / 0.0006) * g2(0, Y - 0.42, 1, 0.12));
    z -= f(0.08 * g2(ax - 0.37, Y - 0.19, 0.2, 0.12));
    z += f(0.03 * E.eo * g2(ax - 0.37, Y - 0.19, 0.12, 0.06));
    z += f((0.03 + 0.07 * E.ch) * R.cheek * g2(ax - 0.42, Y + 0.2 - 0.05 * E.ch, 0.2, 0.17));
    if (Y > -0.32 && Y < 0.34) { const t = (0.34 - Y) / 0.66; z += f((0.04 + 0.1 * t) * R.nose * Math.exp((-X * X) / (0.01 + 0.012 * t))); }
    z += f(0.11 * R.nose * g2(X, Y + 0.3, 0.1, 0.085));
    z += f((0.045 + 0.03 * E.fu) * g2(ax - 0.105 - 0.02 * E.fu, Y + 0.33, 0.07, 0.05));
    if (T.mouth !== 'none') {
      z -= f(0.025 * E.ch * Math.exp(-((segD(ax, Y, [0.16, -0.36], [E.mw + 0.03, -0.66 + E.mc * 0.1]) ** 2) / 0.0015)));
      if (ax < E.mw * 1.15) { const M = mouthAt(E, ax); z += f(0.045 * M.bump * (Math.exp(-((Y - M.U - 0.02) ** 2) / 0.0015) + Math.exp(-((Y - M.L + 0.025) ** 2) / 0.0018))); if (Y < M.U && Y > M.L) z -= f(0.07 * M.bump); }
    }
    z += f(0.06 * g2(X, Y + 1.0, 0.33, 0.18));
    if (R.third) z += 0.07 * R.third * g2(X, Y - 0.64, 0.08, 0.13);
    if (R.carve) for (const yc of [0.84, 0.7, -0.98]) z -= 0.03 * R.carve * Math.exp(-((Y - yc) ** 2) / 0.0007);
    return z;
  }
  // 臉上某一點的高度（放裝飾用）
  const surfZ = (F, X, Y) => { const sh = F.T.shape, r = Math.min(1, Math.hypot(X / sh.w, Y / (1.3 * sh.h))); return depth(X, Y, r, F.E0, F.T); };
  function shapeMask(F) {
    const a = F.geo.attributes.position.array, uv = F.geo.attributes.uv.array, E = F.E, B = F.bnd;
    a[0] = 0; a[1] = 0; a[2] = depth(0, 0, 0, E, F.T); uv[0] = 0.5; uv[1] = 0.5;
    for (let i = 1; i <= NR; i++) { const r = i / NR; for (let j = 0; j < NA; j++) { const k = 1 + (i - 1) * NA + j, X = r * B[j][0], Y = r * B[j][1]; a[k * 3] = X; a[k * 3 + 1] = Y; a[k * 3 + 2] = depth(X, Y, r, E, F.T); uv[k * 2] = (X + 1) / 2; uv[k * 2 + 1] = (Y + 1.3) / 2.6; } }
    for (let j = 0; j < NA; j++) { const k = 1 + NR * NA + j; a[k * 3] = B[j][0] * 1.015; a[k * 3 + 1] = B[j][1] * 1.015; a[k * 3 + 2] = -0.04; uv[k * 2] = (B[j][0] + 1) / 2; uv[k * 2 + 1] = (B[j][1] + 1.3) / 2.6; }
    F.geo.attributes.position.needsUpdate = true; F.geo.attributes.uv.needsUpdate = true; F.geo.computeVertexNormals(); F.geo.computeBoundingSphere();
  }
  function newMaskGeo() {
    const n = 1 + NR * NA + NA, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    g.setIndex(TOPO); return g;
  }

  // 貼圖：底色＋材質紋理＋花紋＋漫畫線條（眉、眼線、鼻孔、嘴、皺紋）；眼睛、張開的嘴、蕾絲的洞挖空
  // 畫在 512×666 的座標裡；手機的畫布小一點（384×500），用 setTransform 縮放
  const CW = 512, CH = 666, KS = phone ? 0.75 : 1, PX = (X) => ((X + 1) / 2) * CW, PY = (Y) => ((1.3 - Y) / 2.6) * CH;
  function eyeOf(F, s) {
    const E = F.E, t = F.T.eye, k = Math.max(0, E.ek);
    let inn = [s * 0.19, 0.18], out = [s * 0.55, 0.18 + E.es * 0.07 - Math.max(0, -E.ek) * 0.06], up = 0.21 + 0.12 * E.eo + k * 0.04, lo = 0.18 - 0.07 * E.eo * (1 - k) + k * 0.05;
    if (t === 'big') { inn = [s * 0.16, 0.18]; out = [s * 0.6, out[1] + 0.02]; up = 0.18 + (up - 0.18) * 1.5; lo = 0.18 + (lo - 0.18) * 1.6 - 0.01; }
    if (t === 'slit') { up = 0.18 + (up - 0.18) * 0.3; lo = 0.18 + (lo - 0.18) * 0.3; }
    return { inn, out, up, lo, round: t === 'round', cx: s * 0.37, cy: 0.19, rr: 0.075 + 0.06 * E.eo * (1 - 0.5 * k) };
  }
  function paintFace(F) {
    const c = F.ctx, E = F.E, M = F.mat, T = F.T, rnd = mulberry(F.seed), has = (p) => T.paint.includes(p);
    c.setTransform(KS, 0, 0, KS, 0, 0);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, CW, CH); c.fillStyle = M.base; c.fillRect(0, 0, CW, CH);
    if (M.grain) { for (let i = 0; i < 30; i++) { const y0 = rnd() * CH; c.strokeStyle = `rgba(40,20,5,${0.12 + rnd() * 0.2})`; c.lineWidth = 1 + rnd() * 2; c.beginPath(); for (let x = 0; x <= CW; x += 16) c.lineTo(x, y0 + Math.sin(x * 0.015 + i) * 8); c.stroke(); } }
    if (M.clay) { for (let i = 0; i < 700; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(110,100,85,.28)' : 'rgba(255,255,250,.35)'; c.fillRect(rnd() * CW, rnd() * CH, 2 + rnd() * 3, 2 + rnd() * 3); } }
    if (M.shine) { const g = c.createRadialGradient(PX(-0.25), PY(0.55), 10, PX(-0.25), PY(0.55), 280); g.addColorStop(0, 'rgba(255,245,200,.45)'); g.addColorStop(1, 'rgba(255,245,200,0)'); c.fillStyle = g; c.fillRect(0, 0, CW, CH); }
    c.lineCap = 'round'; c.lineJoin = 'round';
    const curve = (a, ctl, b, w) => { c.lineWidth = w; c.beginPath(); c.moveTo(PX(a[0]), PY(a[1])); c.quadraticCurveTo(PX(ctl[0]), PY(ctl[1]), PX(b[0]), PY(b[1])); c.stroke(); };
    const dot = (x, y, r) => { c.beginPath(); c.arc(PX(x), PY(y), r, 0, 6.283); c.fill(); };
    // ── 花紋（線條底下的一層）──
    if (has('checker')) {   // 丑：左半邊菱格
      const D = 0.2; c.save(); c.beginPath(); c.rect(0, 0, PX(0), CH); c.clip();
      for (let i = -6; i <= 1; i++) for (let j = -8; j <= 8; j++) { const x = i * D + (j % 2 ? D / 2 : 0), y = j * D * 0.75; c.fillStyle = (i + j) % 2 ? '#16131a' : '#b8262a'; c.beginPath(); c.moveTo(PX(x), PY(y + D * 0.75)); c.lineTo(PX(x + D / 2), PY(y)); c.lineTo(PX(x), PY(y - D * 0.75)); c.lineTo(PX(x - D / 2), PY(y)); c.closePath(); c.fill(); }
      c.restore(); c.strokeStyle = '#16131a'; c.lineWidth = 3; c.beginPath(); c.moveTo(PX(0), 0); c.lineTo(PX(0), CH); c.stroke();
    }
    if (has('kumadori')) {   // 朱鬼：從眼尾往太陽穴、從鼻翼往下巴的粗紋
      c.strokeStyle = '#1a0a06'; c.globalAlpha = 0.9;
      for (const s of [-1, 1]) { curve([s * 0.5, 0.24], [s * 0.86, 0.42], [s * 0.72, 0.98], 16); curve([s * 0.17, -0.3], [s * 0.6, -0.36], [s * 0.66, -0.86], 11); curve([s * 0.14, 0.56], [s * 0.3, 0.84], [s * 0.06, 1.08], 9); }
      c.globalAlpha = 1;
    }
    if (has('rays')) {   // 日輪：外緣一圈放射線
      c.strokeStyle = M.line; c.globalAlpha = 0.5;
      for (let i = 0; i < 32; i++) { const t = (i / 32) * Math.PI * 2, x = Math.cos(t), y = Math.sin(t) * 1.3 * T.shape.h; c.lineWidth = i % 2 ? 2 : 4; c.beginPath(); c.moveTo(PX(x * 0.74), PY(y * 0.74)); c.lineTo(PX(x * 0.98), PY(y * 0.98)); c.stroke(); }
      c.globalAlpha = 1;
    }
    if (has('dots')) {   // 日輪、木雕：額頭和臉頰的點
      c.fillStyle = M.line; c.globalAlpha = 0.75;
      for (let i = -4; i <= 4; i++) dot(i * 0.1, 0.88 - Math.abs(i) * 0.015, 6);
      for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let q = 0; q <= r; q++) dot(s * (0.5 + q * 0.08 - r * 0.04), -0.08 - r * 0.07, 5);
      c.globalAlpha = 1;
    }
    if (has('spots')) {   // 蟲：甲殼上的斑
      c.fillStyle = M.line;
      for (let i = 0; i < 14; i++) { c.globalAlpha = 0.12 + rnd() * 0.18; c.beginPath(); c.ellipse(PX((rnd() - 0.5) * 1.6), PY((rnd() - 0.4) * 2.2), 10 + rnd() * 30, 8 + rnd() * 18, rnd() * 3, 0, 6.283); c.fill(); }
      c.globalAlpha = 1;
    }
    if (has('beauty')) {   // 白面：額上的紅點、眼角一抹紅
      c.fillStyle = '#b8262a'; dot(0, 0.66, 9);
      c.strokeStyle = 'rgba(184,38,42,.55)'; for (const s of [-1, 1]) curve([s * 0.5, 0.21], [s * 0.6, 0.26], [s * 0.66, 0.34], 6);
    }
    if (M.hair) { c.fillStyle = '#151312'; c.beginPath(); c.moveTo(0, 0); c.lineTo(CW, 0); c.lineTo(CW, PY(0.6)); c.quadraticCurveTo(PX(0.55), PY(1.05), PX(0.03), PY(1.0)); c.lineTo(PX(0), PY(0.9)); c.lineTo(PX(-0.03), PY(1.0)); c.quadraticCurveTo(PX(-0.55), PY(1.05), 0, PY(0.6)); c.closePath(); c.fill(); }
    if (M.blush && E.ch > 0.1) for (const s of [-1, 1]) { const g = c.createRadialGradient(PX(s * 0.45), PY(-0.2), 4, PX(s * 0.45), PY(-0.2), 70); g.addColorStop(0, `rgba(235,120,120,${0.45 * E.ch})`); g.addColorStop(1, 'rgba(235,120,120,0)'); c.fillStyle = g; c.fillRect(0, 0, CW, CH); }
    if (has('geo')) {   // 長鼻、木雕：細的幾何線（眼睛的同心弧、中線、三角）
      c.strokeStyle = M.line; c.globalAlpha = 0.7; c.lineWidth = 2;
      for (const s of [-1, 1]) { for (const rr of [0.26, 0.31]) { c.beginPath(); c.ellipse(PX(s * 0.37), PY(0.19), rr * CW / 2, rr * CH / 2.6, 0, Math.PI * 0.9, Math.PI * 2.1); c.stroke(); } c.beginPath(); c.moveTo(PX(s * 0.32), PY(-0.2)); c.lineTo(PX(s * 0.58), PY(-0.2)); c.lineTo(PX(s * 0.45), PY(-0.42)); c.closePath(); c.stroke(); }
      c.beginPath(); c.moveTo(PX(0), PY(1.12)); c.lineTo(PX(0), PY(0.5)); c.stroke();
      c.globalAlpha = 1;
    }
    if (has('lace')) {   // 三眼：額頭一條像素蕾絲（塗色的格子）
      c.fillStyle = M.line; const cell = 14, y0 = PY(1.12);
      for (let gx = -16; gx < 16; gx++) for (let gy = 0; gy < LACE.length; gy++) { const k = LACE[gy][((gx % 8) + 8) % 8]; if (k === '1') c.fillRect(CW / 2 + gx * cell + 1, y0 + gy * cell + 1, cell - 2, cell - 2); }
    }
    c.strokeStyle = M.line; c.fillStyle = M.line;
    // 眉
    for (const s of [-1, 1]) {
      const a = [s * 0.13, 0.43 + E.bi], b = [s * 0.66, 0.44 + E.bo], m = [s * 0.4, 0.5 + (E.bi + E.bo) / 2 + 0.03];
      if (M.hair && E.fu < 0.2 && Math.abs(E.bi) < 0.05) { c.fillStyle = 'rgba(30,25,22,.55)'; c.beginPath(); c.ellipse(PX(s * 0.3), PY(0.74), 22, 13, 0, 0, 6.283); c.fill(); c.fillStyle = M.line; }
      else { curve(a, m, b, (10 + 8 * E.fu) * (T.R.brow > 1.2 ? 1.5 : 1)); curve([a[0] + s * 0.02, a[1] + 0.005], [m[0], m[1] - 0.012], [b[0] - s * 0.06, b[1] - 0.01], 5); }
    }
    // 皺紋（漫畫的排線）
    c.globalAlpha = 0.85;
    if (E.fu > 0.15) { for (const x of [-0.05, 0, 0.05]) curve([x, 0.5], [x * 1.3, 0.42], [x * 0.6, 0.33], 2 + 3 * E.fu); for (let i = 0; i < 2; i++) curve([-0.1, 0.18 - i * 0.05], [0, 0.2 - i * 0.05], [0.1, 0.18 - i * 0.05], 2 * E.fu); }
    if (E.bi > 0.08) for (let i = 0; i < 3; i++) curve([-0.35, 0.68 + i * 0.07], [0, 0.78 + i * 0.07 + E.bi * 0.3], [0.35, 0.68 + i * 0.07], 2.5 * Math.min(1, E.bi * 6));
    if (E.ch > 0.6 && T.mouth !== 'none') for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) curve([s * 0.58, 0.18 + (i - 1) * 0.04], [s * 0.64, 0.18 + (i - 1) * 0.05], [s * 0.7, 0.18 + (i - 1) * 0.07], 2); curve([s * 0.16, -0.36], [s * (E.mw + 0.06), -0.42], [s * (E.mw + 0.04), -0.66 + E.mc * 0.1], 3 * E.ch); }
    c.globalAlpha = 1;
    if (has('cracks')) { c.strokeStyle = M.line; c.globalAlpha = 0.6; c.lineWidth = 2; for (let i = 0; i < 7; i++) { const t = rnd() * 6.283; let x = Math.cos(t) * 0.95 * T.shape.w, y = Math.sin(t) * 1.2 * T.shape.h; c.beginPath(); c.moveTo(PX(x), PY(y)); for (let k = 0; k < 5; k++) { x *= 0.86; y *= 0.86; x += (rnd() - 0.5) * 0.08; y += (rnd() - 0.5) * 0.08; c.lineTo(PX(x), PY(y)); } c.stroke(); } c.globalAlpha = 1; c.strokeStyle = M.line; }
    // 鼻孔
    for (const s of [-1, 1]) curve([s * 0.04, -0.37], [s * 0.1, -0.42], [s * 0.15, -0.35], 3 + 2 * E.fu);
    // 嘴唇
    const mw = E.mw, mt = T.mouth;
    if (mt === 'normal') {
      c.fillStyle = M.lip; c.beginPath();
      for (let i = 0; i <= 24; i++) { const x = -mw + (2 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.U + 0.035 * Mo.bump)); }
      for (let i = 24; i >= 0; i--) { const x = -mw + (2 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.L - 0.04 * Mo.bump)); }
      c.closePath(); c.fill();
    }
    const oR = 0.05 + 0.09 * E.mo, rW = mw * 0.85, rH = 0.04 + 0.14 * E.mo;
    if (mt === 'o') { c.fillStyle = M.lip; c.beginPath(); c.ellipse(PX(0), PY(-0.66), (oR + 0.05) * CW / 2, (oR + 0.05) * CH / 2.6, 0, 0, 6.283); c.fill(); }
    if (mt === 'rect') { c.fillStyle = M.lip; c.fillRect(PX(-rW - 0.04), PY(-0.56 + 0.04), (rW + 0.04) * CW, (rH + 0.08) * CH / 2.6); }
    // 慘霧斑白：一塊一塊的白斑蓋上去
    if (E.pale > 0.02) { const r2 = mulberry(F.seed + 99); for (let i = 0; i < 46; i++) { c.fillStyle = `rgba(250,250,247,${(0.35 + r2() * 0.5) * E.pale})`; c.beginPath(); c.ellipse(r2() * CW, r2() * CH, 10 + r2() * 46, 8 + r2() * 30, r2() * 3, 0, 6.283); c.fill(); } }
    // 挖洞：眼睛、張開的嘴、蕾絲
    const eyePath = (e, sh = 1) => { if (e.round) { c.beginPath(); c.ellipse(PX(e.cx), PY(e.cy), e.rr * sh * CW / 2, e.rr * sh * CH / 2.6, 0, 0, 6.283); return; } const mx = (e.inn[0] + e.out[0]) / 2, my = (e.inn[1] + e.out[1]) / 2; c.beginPath(); c.moveTo(PX(e.inn[0]), PY(e.inn[1])); c.quadraticCurveTo(PX(mx), PY(my + (e.up - 0.18) * sh), PX(e.out[0]), PY(e.out[1])); c.quadraticCurveTo(PX(mx), PY(my + (e.lo - 0.18) * sh), PX(e.inn[0]), PY(e.inn[1])); };
    c.globalCompositeOperation = 'destination-out';
    for (const s of [-1, 1]) { const e = eyeOf(F, s); if (e.round || e.up - e.lo > 0.03) { eyePath(e, 0.82); c.fill(); } }
    if (mt === 'normal' && E.mo > 0.08) { c.beginPath(); for (let i = 0; i <= 24; i++) { const x = -mw * 0.95 + (1.9 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.U)); } for (let i = 24; i >= 0; i--) { const x = -mw * 0.95 + (1.9 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.L)); } c.closePath(); c.fill(); }
    if (mt === 'o') { c.beginPath(); c.ellipse(PX(0), PY(-0.66), oR * CW / 2, oR * CH / 2.6, 0, 0, 6.283); c.fill(); }
    if (mt === 'rect') c.fillRect(PX(-rW), PY(-0.56), rW * CW, rH * CH / 2.6);
    if (has('lace')) { const cell = 14, y0 = PY(1.12); for (let gx = -16; gx < 16; gx++) for (let gy = 0; gy < LACE.length; gy++) if (LACE[gy][((gx % 8) + 8) % 8] === '2') c.fillRect(CW / 2 + gx * cell + 3, y0 + gy * cell + 3, cell - 6, cell - 6); }
    c.globalCompositeOperation = 'source-over';
    // 牙（怒、樂；木雕的方嘴是一排方牙）
    if (mt === 'normal' && E.mo > 0.08 && E.teeth > 0.1) {
      c.fillStyle = '#f4efe2'; c.beginPath();
      for (let i = 0; i <= 20; i++) { const x = -mw * 0.8 + (1.6 * mw * i) / 20, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.U + 0.004)); }
      for (let i = 20; i >= 0; i--) { const x = -mw * 0.8 + (1.6 * mw * i) / 20, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.U - 0.05 * E.teeth * Mo.bump)); }
      c.closePath(); c.fill();
      if (E.fu > 0.5) for (const s of [-1, 1]) { const x = s * mw * 0.55, Mo = mouthAt(E, Math.abs(x)); c.beginPath(); c.moveTo(PX(x - 0.03), PY(Mo.L)); c.lineTo(PX(x), PY(Mo.L + 0.09 * E.fu)); c.lineTo(PX(x + 0.03), PY(Mo.L)); c.closePath(); c.fill(); }
    }
    if (mt === 'rect') { c.fillStyle = '#efe6d4'; const n = 6, tw = (2 * rW) / n; for (let i = 0; i < n; i++) c.fillRect(PX(-rW + i * tw + 0.008), PY(-0.56), tw * CW / 2 - 4, Math.min(rH, 0.07) * CH / 2.6); }
    // 眼線、嘴線（最後描，蓋在洞邊）
    c.strokeStyle = M.line; c.fillStyle = M.line;
    for (const s of [-1, 1]) { const e = eyeOf(F, s); eyePath(e); c.lineWidth = 5; c.stroke(); if (!e.round) { const mx = (e.inn[0] + e.out[0]) / 2, my = (e.inn[1] + e.out[1]) / 2; curve(e.inn, [mx, my + (e.up - 0.18)], e.out, 9); } else { c.lineWidth = 3; c.beginPath(); c.ellipse(PX(e.cx), PY(e.cy), e.rr * 1.35 * CW / 2, e.rr * 1.35 * CH / 2.6, 0, 0, 6.283); c.stroke(); } }
    if (mt === 'normal') {
      c.lineWidth = 4; c.beginPath(); for (let i = 0; i <= 24; i++) { const x = -mw + (2 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(E.mo > 0.08 ? Mo.U : Mo.ly)); } c.stroke();
      if (E.mo > 0.08) { c.beginPath(); for (let i = 0; i <= 24; i++) { const x = -mw * 0.95 + (1.9 * mw * i) / 24, Mo = mouthAt(E, Math.abs(x)); c.lineTo(PX(x), PY(Mo.L)); } c.stroke(); }
    }
    if (mt === 'o') { c.lineWidth = 4; c.beginPath(); c.ellipse(PX(0), PY(-0.66), oR * CW / 2, oR * CH / 2.6, 0, 0, 6.283); c.stroke(); }
    if (mt === 'rect') { c.lineWidth = 4; c.strokeRect(PX(-rW), PY(-0.56), rW * CW, rH * CH / 2.6); }
    // ── 花紋（線條上面的一層）──
    if (has('third')) {   // 三眼：額頭直立的第三隻眼（畫的，有虹膜）
      const x = PX(0), y = PY(0.64), hw = 0.06 * CW / 2, hh = 0.15 * CH / 2.6;
      c.fillStyle = '#f4efe2'; c.beginPath(); c.moveTo(x, y - hh); c.quadraticCurveTo(x + hw * 2, y, x, y + hh); c.quadraticCurveTo(x - hw * 2, y, x, y - hh); c.fill();
      c.fillStyle = '#f2c14e'; c.beginPath(); c.arc(x, y, hw * 0.9, 0, 6.283); c.fill(); c.fillStyle = '#120a05'; c.beginPath(); c.arc(x, y, hw * 0.4, 0, 6.283); c.fill();
      c.strokeStyle = M.line; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y - hh); c.quadraticCurveTo(x + hw * 2, y, x, y + hh); c.quadraticCurveTo(x - hw * 2, y, x, y - hh); c.stroke();
    }
    if (has('tears')) { c.strokeStyle = 'rgba(44,76,132,.85)'; c.fillStyle = 'rgba(44,76,132,.85)'; for (const s of [-1, 1]) { curve([s * 0.36, 0.06], [s * 0.42, -0.2], [s * 0.38, -0.5], 6); c.beginPath(); c.ellipse(PX(s * 0.38), PY(-0.56), 7, 10, 0, 0, 6.283); c.fill(); } }
    if (has('tear')) { c.fillStyle = '#16131a'; c.beginPath(); const x = PX(0.37), y = PY(-0.02); c.moveTo(x, y - 14); c.quadraticCurveTo(x + 11, y + 6, x, y + 12); c.quadraticCurveTo(x - 11, y + 6, x, y - 14); c.fill(); }
    if (has('star')) { c.fillStyle = '#16131a'; const x = PX(0.4), y = PY(0.5), R1 = 16, R2 = 7; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? R2 : R1; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.fill(); }
    F.tex.needsUpdate = true;
  }

  // ── 裝在臉上的東西（每張臉合成一個網格＋一個描邊；頂點顏色）──
  const decoMat = toon({ vertexColors: true }, true);
  const tmpM = new THREE.Matrix4(), UP = new V3(0, 1, 0), DS = phone ? 0.7 : 1;
  const qDir = (d) => new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  function part(base, color, pos, quat, scl) {
    const g = base.index ? base.toNonIndexed() : base.clone();
    if (g.attributes.uv) g.deleteAttribute('uv');
    g.applyMatrix4(tmpM.compose(pos, quat || new THREE.Quaternion(), scl || new V3(1, 1, 1)));
    const col = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
  }
  const bndAt = (F, t) => F.bnd[((Math.round((t / (Math.PI * 2)) * NA) % NA) + NA) % NA];
  function tube(pts, r, seg) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, Math.max(4, Math.round(6 * DS))); }
  function buildDeco(F) {
    if (F.deco) { F.holder.remove(F.deco); F.deco.children[0].geometry.dispose(); F.deco = null; }
    const parts = [], tmp = [], T = F.T, M = F.mat, sz = (X, Y) => surfZ(F, X, Y);
    const prim = (g) => (tmp.push(g), g);
    for (const d of T.deco) {
      if (d === 'jewel') { const g = prim(new THREE.SphereGeometry(0.075, 10, 8)); parts.push(part(g, '#c42a2a', new V3(0, 0.92, sz(0, 0.92) + 0.03))); }
      if (d === 'combs') { const g = prim(new THREE.CylinderGeometry(0.025, 0.012, 0.55, 6)); for (const s of [-1, 1]) { const p = bndAt(F, Math.PI / 2 - s * 0.5); parts.push(part(g, '#2a2420', new V3(p[0] * 0.9, p[1] * 0.92, 0.12), qDir(new V3(s * 0.9, 0.5, 0.1)))); const b = prim(new THREE.SphereGeometry(0.06, 8, 6)); parts.push(part(b, '#d6a53c', new V3(p[0] * 0.9 + s * 0.25, p[1] * 0.92 + 0.14, 0.14))); } }
      if (d === 'fangs') { const g = prim(new THREE.ConeGeometry(0.055, 0.26, 8)); for (const s of [-1, 1]) parts.push(part(g, '#f1ead8', new V3(s * 0.3, -0.78, sz(s * 0.3, -0.7) - 0.02), qDir(new V3(s * 0.15, -1, 0.25)))); }
      if (d === 'mane') { const g = prim(new THREE.ConeGeometry(0.11, 0.55, 6)); for (let i = 0; i < 11; i++) { const t = Math.PI * (0.12 + (0.76 * i) / 10), p = bndAt(F, t), dir = new V3(Math.cos(t), Math.sin(t) * 1.15, -0.35); parts.push(part(g, i % 2 ? '#1a1414' : '#3a2a26', new V3(p[0] * 1.02, p[1] * 1.02, -0.06).addScaledVector(dir.clone().normalize(), 0.2), qDir(dir), new V3(1, 1 + (i % 3) * 0.25, 0.6))); } }
      if (d === 'tassels') { const g = prim(new THREE.CylinderGeometry(0.014, 0.014, 1, 5)), b = prim(new THREE.SphereGeometry(0.045, 8, 6)); for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.09, p = bndAt(F, -Math.PI / 2 + x * 1.6), L = 0.42 + ((i * 37) % 5) * 0.08; parts.push(part(g, i % 2 ? '#8a1a14' : '#1a1210', new V3(x * 0.9, p[1] * 0.96 - L / 2, 0.02), null, new V3(1, L, 1))); parts.push(part(b, '#d6a53c', new V3(x * 0.9, p[1] * 0.96 - L, 0.02))); } }
      if (d === 'rays') { const g = prim(new THREE.ConeGeometry(0.09, 1, 4)); for (let i = 0; i < 18; i++) { const t = (i / 18) * Math.PI * 2 + 0.17, p = bndAt(F, t), L = i % 2 ? 0.34 : 0.55, dir = new V3(Math.cos(t), Math.sin(t), 0); parts.push(part(g, i % 2 ? '#b8862a' : '#e2b84a', new V3(p[0], p[1], -0.04).addScaledVector(dir, L / 2 - 0.02), qDir(dir), new V3(1, L, 0.45))); } }
      if (d === 'antennae') { const b = prim(new THREE.SphereGeometry(0.07, 8, 6)); for (const s of [-1, 1]) { const p = bndAt(F, Math.PI / 2 - s * 0.35), pts = [new V3(p[0] * 0.8, p[1] * 0.95, 0.05), new V3(s * 0.5, p[1] + 0.35, 0.12), new V3(s * 0.75, p[1] + 0.62, 0.02), new V3(s * 0.95, p[1] + 0.66, -0.06)], g = prim(tube(pts, 0.022, Math.round(14 * DS))); parts.push(part(g, '#2a2622', new V3())); parts.push(part(b, '#2a2622', pts[3])); } }
      if (d === 'nose') { const g = prim(new THREE.ConeGeometry(0.13, 1, Math.round(10 * DS), 3)), dir = new V3(0, -0.55, 1).normalize(), nc = new THREE.Color(M.base).multiplyScalar(0.62); parts.push(part(g, nc, new V3(0, -0.12, sz(0, -0.1) - 0.02).addScaledVector(dir, 0.55), qDir(dir), new V3(1, 1.15, 1))); const t = prim(new THREE.SphereGeometry(0.05, 8, 6)); parts.push(part(t, '#b8262a', new V3(0, -0.12, sz(0, -0.1) - 0.02).addScaledVector(dir, 1.12))); }
      if (d === 'crest') { const g = prim(new THREE.ConeGeometry(0.1, 1, 5)); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.2, dir = new V3(Math.sin(a), Math.cos(a), -0.25), p = bndAt(F, Math.PI / 2 - a * 0.6); parts.push(part(g, i % 2 ? '#f1eee6' : '#2a3c66', new V3(p[0] * 0.9, p[1] * 0.92, -0.05).addScaledVector(dir.clone().normalize(), 0.32), qDir(dir), new V3(0.8, 0.7 - Math.abs(i - 3) * 0.07, 0.35))); } }
      if (d === 'ears') { const g = prim(new THREE.CylinderGeometry(0.22, 0.22, 0.06, Math.round(18 * DS))), h = prim(new THREE.CylinderGeometry(0.11, 0.11, 0.08, Math.round(14 * DS))); for (const s of [-1, 1]) { const p = bndAt(F, s > 0 ? 0 : Math.PI), q = qDir(new V3(0, 0, 1)); parts.push(part(g, '#d6a53c', new V3(p[0] + s * 0.13, 0.05, 0), q)); parts.push(part(h, '#5f9e86', new V3(p[0] + s * 0.13, 0.05, 0.02), q)); } }
      if (d === 'jester') { const b = prim(new THREE.SphereGeometry(0.08, 8, 6)); for (let i = 0; i < 3; i++) { const s = i - 1, p = bndAt(F, Math.PI / 2 - s * 0.55), top = new V3(s * 0.85, p[1] + 0.55 - Math.abs(s) * 0.12, -0.05), pts = [new V3(p[0] * 0.85, p[1] * 0.9, 0), new V3(p[0] * 0.9 + s * 0.2, p[1] + 0.35, 0), top, top.clone().add(new V3(s * 0.18, -0.25, 0.02))], g = prim(tube(pts, 0.07 - Math.abs(s) * 0.01, Math.round(12 * DS))); parts.push(part(g, i === 1 ? '#b8262a' : '#16131a', new V3())); parts.push(part(b, '#e2b84a', pts[3])); } }
      if (d === 'fringe') { const g = prim(new THREE.BoxGeometry(0.035, 1, 0.02)); for (let i = 0; i < 26; i++) { const t = Math.PI * (1.08 + (0.84 * i) / 25), p = bndAt(F, t), dir = new V3(Math.cos(t) * 0.6, -1, -0.15).normalize(), L = 0.36 + ((i * 7) % 5) * 0.05; parts.push(part(g, i % 3 ? '#c9a66b' : '#9a7a44', new V3(p[0], p[1], -0.03).addScaledVector(dir, L / 2), qDir(dir), new V3(1, L, 1))); } }
    }
    for (const g of tmp) g.dispose();
    if (!parts.length) return;
    const geo = mergeGeometries(parts); for (const g of parts) g.dispose();
    const grp = new THREE.Group(), mesh = new THREE.Mesh(geo, decoMat), hull = new THREE.Mesh(geo, hullMat);
    mesh.userData.face = F; grp.add(mesh, hull); grp.userData.hull = hull; F.deco = grp; F.holder.add(grp); F.decoMesh = mesh;
  }

  // 角（怒的時候長出來）
  const hornGeo = new THREE.ConeGeometry(0.07, 0.36, 14, 4, true).translate(0, 0.18, 0);
  { const p = hornGeo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + y * y * 0.6); } hornGeo.computeVertexNormals(); }
  const hornMat = toon({ color: 0xe9dcae });

  // 每張臉：pivot＝錨點（面具頂上一點，飄的位置），holder＝面具中心（在錨點下面，繞著臉的中心轉）
  const faces = [];
  function setType(F, T, jitter) {
    const j = jitter ? mulberry(F.seed * 3 + 1) : null, jj = (v, a) => (j ? v + (j() - 0.5) * a : v);
    F.T = { ...T, R: { ...RELIEF0, ...(T.relief || {}) }, shape: { ...T.shape, w: Math.min(1, jj(T.shape.w, 0.1)), h: Math.min(1, jj(T.shape.h, 0.08)), chin: Math.max(0, jj(T.shape.chin || 0, 0.2)) } };
    F.bnd = outline(F.T.shape, F.seed);
  }
  function makeFace(i, T) {
    const F = { i, seed: 11 + i * 17, E: { ...T.expr }, E0: { ...T.expr }, Et: null, mat: MATS[T.mat], wi: -1, w: null, s: 1, tilt: 0, ph: Math.random() * 6.28, hr: i * 0.7, from: null, to: null, mv: 1, kick: 0 };
    setType(F, T);
    const cv = document.createElement('canvas'); cv.width = Math.round(CW * KS); cv.height = Math.round(CH * KS); F.ctx = cv.getContext('2d');
    F.tex = new THREE.CanvasTexture(cv); F.tex.colorSpace = THREE.SRGBColorSpace; F.tex.anisotropy = 4;
    F.geo = newMaskGeo(); shapeMask(F); paintFace(F);
    F.pivot = new THREE.Group(); F.holder = new THREE.Group(); F.pivot.add(F.holder);
    F.matl = toon({ map: F.tex, alphaTest: 0.5 }, true);
    F.mesh = new THREE.Mesh(F.geo, F.matl); F.mesh.userData.face = F;
    F.hull = new THREE.Mesh(F.geo, hullMat);
    F.holder.add(F.mesh, F.hull);
    F.horns = new THREE.Group();
    for (const s of [-1, 1]) { const h = outlined(hornGeo, hornMat); h.position.set(s * 0.5, 1.02, 0.18); h.rotation.set(-0.35, 0, -s * 0.55); h.scale.x = s; F.horns.add(h); }
    F.holder.add(F.horns);
    buildDeco(F);
    rig.add(F.pivot); faces.push(F); return F;
  }
  function fitFace(F) {
    const S = 0.19 * P.faceSize * F.s;
    F.holder.scale.setScalar(S); F.holder.position.set(0, -0.05 - 1.3 * S, 0);
    F.horns.scale.setScalar(Math.max(0.001, F.E.ho));
    detailOf(F);
  }
  // 遠近分級：2 全部；1 拿掉描邊、角、天氣、高度虛線（裝飾、刻度環、地上的圓還在）；0 只剩九張面具（9 次繪製）
  function detailOf(F) {
    const hi = lod >= 2;
    F.hull.visible = hi;
    F.horns.visible = hi && F.E.ho > 0.03;
    if (F.deco) { F.deco.visible = lod >= 1; F.deco.userData.hull.visible = hi; }
    if (F.w) F.w.g.visible = hi;
  }
  function setDetail(l) { if (l === lod) return; lod = l; disc.visible = halos.visible = l >= 1; drops.visible = l >= 2; faces.forEach(detailOf); }
  function setSlots(slots, instant) {
    faces.forEach((F, k) => { const s = slots[k]; F.s = s[3]; F.tilt = s[2]; F.to = new V3(s[0], s[1], s[4] || 0); if (instant || !F.from) { F.pivot.position.copy(F.to); F.mv = 1; F.from = F.to.clone(); } else { F.from = F.pivot.position.clone(); F.mv = 0; } fitFace(F); });
  }
  // 換位置：在地上的圓裡面隨機找位置（正面看不互相蓋住，或前後離得夠遠）
  function randomSlots(n, rnd) {
    for (let tries = 0; tries < 400; tries++) {
      const out = [];
      for (let k = 0; k < n; k++) {
        let ok = false;
        for (let t = 0; t < 300 && !ok; t++) { const s = 0.85 + rnd() * 0.25, x = -1.15 + rnd() * 2.3, y = 1.25 + rnd() * 1.7, z = (rnd() - 0.5) * 0.9, w = 0.26 * P.faceSize * s + 0.05, h = 0.62 * P.faceSize * s; ok = Math.hypot(x, z) + w < DISC_R - 0.05 && y - h > 0.65 && out.every((o) => Math.abs(o[0] - x) > w + o[5] || Math.abs(o[1] - y) > Math.max(h, o[6]) + 0.06 || Math.abs(o[4] - z) > 0.45); if (ok) out.push([x, y, (rnd() - 0.5) * 0.3, s, z, w, h]); }
        if (!ok) break;
      }
      if (out.length === n) return out;
    }
    return SLOTS.slice(0, n);
  }
  for (let i = 0; i < P.count; i++) makeFace(i, TYPES[i % TYPES.length]);
  setSlots(SLOTS.slice(0, P.count), true);

  // ═══ 腦內的天氣：一朵小雲（雨、雷）、閃電、花瓣、霧 ═══
  const cloudGeo = new THREE.SphereGeometry(1, 16, 12), cloudMats = [toon({ color: 0x9aa3b0 }), toon({ color: 0x4c5160 })];
  const softTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })();
  const petalTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(16, 16, 14, 7, 0.6, 0, 6.283); c.fill(); return new THREE.CanvasTexture(cv); })();
  const boltShape = new THREE.Shape([[0, 0], [0.07, -0.16], [0.015, -0.15], [0.09, -0.34], [-0.05, -0.12], [0.01, -0.13], [-0.04, 0]].map((p) => new THREE.Vector2(p[0], p[1])));
  const boltGeo = new THREE.ShapeGeometry(boltShape), boltMat = new THREE.MeshBasicMaterial({ color: 0xffd640 }), boltBack = new THREE.MeshBasicMaterial({ color: 0x0e0b0a });
  const rainMat = new THREE.LineBasicMaterial({ color: 0x2c4c84 });
  const shared = new Set([cloudGeo, boltGeo, hornGeo]);
  let flash = 0, say = '';
  function startWeather(F, W) {
    endWeather(F);
    const S = 0.19 * P.faceSize * F.s, g = new THREE.Group(), k = P.weather, top = -0.05 + 0.06, mid = -0.05 - 1.3 * S;
    g.position.copy(F.pivot.position); rig.add(g);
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
    rig.remove(F.w.g); F.w = null;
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

  // ── 換材質、換位置、重新生成（百面百相：九種面具重新分給九張臉，輪廓微調、表情換成兩種之間的隨機混合）──
  const perm = (n) => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function shuffleMats() { const pool = perm(MATS.length); faces.forEach((F, k) => { F.mat = MATS[pool[k % pool.length]]; F.seed += 7; paintFace(F); buildDeco(F); detailOf(F); }); }
  function shuffleSlots() { setSlots(randomSlots(faces.length, mulberry((Math.random() * 1e9) | 0))); faces.forEach((F) => (F.kick = 0.8)); }
  function regenerate() {
    const order = perm(TYPES.length);
    faces.forEach((F, k) => {
      const T = TYPES[order[k % order.length]], a = EXPR[NAMES[(Math.random() * 5) | 0]], t = Math.random(), E = {};
      for (const key of KEYS) E[key] = T.expr[key] * (1 - t * 0.7) + a[key] * t * 0.7 + (key === 'pale' || key === 'ho' ? 0 : (Math.random() - 0.5) * 0.12);
      E.mw = Math.max(0.22, E.mw); E.eo = Math.max(0, Math.min(1, E.eo)); E.ho = T.expr.ho;
      F.seed += 3; setType(F, T, true); F.E0 = E; if (!F.w) F.Et = { ...E }; F.mat = MATS[Math.random() < 0.6 ? T.mat : (Math.random() * MATS.length) | 0];
      shapeMask(F); paintFace(F); buildDeco(F); fitFace(F); F.kick = 0.8;
    });
  }

  // ── 每幀 ──
  let autoT = 2.2, T = 0, painting = 0;
  const hm = new THREE.Matrix4(), hl = new THREE.Matrix4(), hv = new V3();
  function update(dt, auto) {
    T += dt;
    // 沒人點的時候，腦內的風暴也會自己來
    if (auto && !reduce) { autoT -= dt; if (autoT < 0) { const F = faces[(Math.random() * faces.length) | 0]; if (!F.w) tap(F); autoT = 7 + Math.random() * 5; } }
    painting++;
    for (const F of faces) {
      // 表情慢慢變過去（變的時候才重算網格、重畫貼圖；手機每三幀畫一次）
      if (F.Et) {
        let moving = false;
        for (const key of KEYS) { const d = F.Et[key] - F.E[key]; if (Math.abs(d) > 0.004) { F.E[key] += d * Math.min(1, dt * 2.6); moving = true; } else F.E[key] = F.Et[key]; }
        if (moving) { shapeMask(F); if (painting % (phone ? 3 : 2) === 0) paintFace(F); fitFace(F); } else { paintFace(F); fitFace(F); F.Et = null; }
      }
      // 飄：上下浮動、繞著臉的中心輕輕擺頭（換位置時從原處滑過去）
      if (F.mv < 1) F.mv = Math.min(1, F.mv + dt / 1.1);
      const e = F.mv < 0.5 ? 2 * F.mv * F.mv : 1 - Math.pow(-2 * F.mv + 2, 2) / 2;
      F.pivot.position.lerpVectors(F.from, F.to, e);
      F.kick = Math.max(0, F.kick - dt * 0.35);
      const amp = (0.02 + F.kick * 0.09) * P.sway, m = reduce ? 0 : 1;
      F.pivot.position.y += m * Math.sin(T * (0.62 + F.i * 0.07) + F.ph) * 0.04 * P.sway;
      F.pivot.position.x += m * Math.sin(T * 0.41 + F.ph * 2) * 0.012 * P.sway;
      F.holder.rotation.z = F.tilt + m * Math.sin(T * (0.9 + F.i * 0.13) + F.ph) * amp;
      F.holder.rotation.y = m * Math.sin(T * 0.33 + F.ph * 1.7) * (0.14 + F.kick * 0.3) * P.sway;
      F.holder.rotation.x = m * Math.sin(T * 0.27 + F.ph) * 0.05 * P.sway;
      F.hr += m * dt * (F.i % 2 ? 0.09 : -0.07);
      if (F.w) F.w.g.position.copy(F.pivot.position);
      updateWeather(F, dt, T);
    }
    flash = Math.max(0, flash - dt * 4); U.uFlash.value = flash * 0.3;
    if (lod < 1) return;
    // 刻度環（合成一條線）、地上的抖色影子、高度虛線跟著臉
    const ha = halos.geometry.attributes.position.array, da = drops.geometry.attributes.position.array, nH = HALO.length;
    faces.forEach((F, k) => {
      F.pivot.updateMatrix(); F.holder.updateMatrix();
      hm.multiplyMatrices(F.pivot.matrix, F.holder.matrix).multiply(hl.makeRotationZ(F.hr).setPosition(0, 0, -0.16));
      const e = hm.elements;
      for (let i = 0; i < nH; i += 3) { const x = HALO[i], y = HALO[i + 1]; ha[k * nH + i] = e[0] * x + e[4] * y + e[12]; ha[k * nH + i + 1] = e[1] * x + e[5] * y + e[13]; ha[k * nH + i + 2] = e[2] * x + e[6] * y + e[14]; }
      const S = 0.19 * P.faceSize * F.s, x = F.pivot.position.x, z = F.pivot.position.z, hb = F.pivot.position.y - 0.05 - 2.6 * S;
      discU.uM.value[k].set(x, z, 0.3 * F.s * P.faceSize * (1 + 0.25 * hb), Math.min(0.7, Math.max(0.2, 0.95 - 0.3 * hb)));
      if (lod < 2) return;
      const top = hb - 0.04, len = Math.max(0, top - 0.02), step = len / DASH;
      for (let j = 0; j < DASH; j++) { const y0 = top - j * step; da.set([x, y0, z, x, y0 - step * 0.55, z], (k * DASH + j) * 6); }
    });
    halos.geometry.attributes.position.needsUpdate = true;
    if (lod >= 2) drops.geometry.attributes.position.needsUpdate = true;
  }
  // 世界的天色：抖色點跟著天色（夜裡整面都暗，點收淡一點，不會糊成一片）；點的大小跟著畫面高度
  function setLight(day, bufH) { U.uDots.value = P.dots * (0.35 + 0.65 * day); discU.uDay.value = day; if (bufH) U.uDotPx.value = discU.uPx.value = Math.max(2, bufH / 380); }
  // 點臉（面具或臉上的裝飾）
  const meshes = () => faces.flatMap((F) => (F.decoMesh && F.deco.visible ? [F.mesh, F.decoMesh] : [F.mesh]));
  function pick(raycaster) { const h = raycaster.intersectObjects(meshes(), false)[0]; return h ? h.object.userData.face : null; }
  // 近看一張臉（世界座標）：站在臉的正前方，略偏右上
  function faceView(i, portrait) {
    const F = faces[((i % faces.length) + faces.length) % faces.length], S = 0.19 * P.faceSize * F.s;
    const t = F.to.clone().add(new V3(0, -0.05 - 1.3 * S, 0.12)), p = t.clone().add(new V3(0.14, 0.05, portrait ? 1.3 : 0.88));
    group.updateMatrixWorld(true);
    return { t: rig.localToWorld(t), p: rig.localToWorld(p) };
  }
  function dispose() {
    for (const F of faces) endWeather(F);
    group.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? [].concat(o.material) : []; for (const m of ms) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } });
    for (const x of [cloudGeo, boltGeo, softTex, petalTex, rainMat, boltMat, boltBack, ...cloudMats, grad]) x.dispose();
  }

  update(0, false);   // 刻度環、地上的影子、高度虛線先對到初始位置

  return {
    group, rig, faces, U, P, scale, reduce, phone,
    get say() { return say; },
    update, setDetail, setLight, pick, tap, shuffleMats, shuffleSlots, regenerate, faceView, dispose,
    toWorld: (a) => { group.updateMatrixWorld(true); return rig.localToWorld(new V3(...a)); },
  };
}
