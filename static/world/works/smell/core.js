// 憤怒的氣味 · 本體（不碰 DOM 介面）：半埋在地裡的巨大鼻子、會冒硫磺味的地縫、帶刺的流星錘、五根各不相同的管、長回地縫的神經
//   const s = createSmell(THREE, { scale })（只在世界裡用，這件沒有獨立頁）
//   s.group：放進場景（作品座標：地面 y = 0，鼻孔朝 +z；一個路人約 1.5 高）
//   每幀 s.update(dt, camera, live)；s.setDetail(0–2) 遠近分級；s.setLight(day, dusk, sun（作品座標）, uScale)
//   s.sniff() 聞一下；s.fire(k?) 試著擊發（k 是第幾根管，不給就換下一根）；s.pick(raycaster) → { kind, k }；s.say 目前的句子（原文）；s.events 這一幀的聲音事件
//
// 設計（風格詞：Surrealism＋Dirty Gradient）
//   只有一個鼻子露出地面，比人大好幾倍；鼻孔像山洞（「我們還有原始人的記憶」——鼻子側面畫著洞穴壁畫，記起來時會亮、會跑）。
//   硫磺黃與鐵鏽紅本來就是洞穴壁畫的顏料，整個鼻子就是這兩種顏色帶顆粒的髒漸層。
//   一輪：地縫冒出氣味 → 吸進鼻孔（帶著一顆鐵錘，來得很快）→ 在鼻腔裡冷脹、長刺、結霜，把鼻翼撐起來 → 壁畫亮起來
//        → 憤怒縮成一點光，裝進鼻梁後面的一根管裡 → 沒有真的擊發（三種結果，照原文）→ 剩下的能量沿著神經流回地縫 → 又聞到。
//        每一輪神經都比上一輪亮一點（「已成慣性的神經傳導」）。
//   五根管只有管子（像管風琴），不是槍的模型；名字只出現在狀態列，照搬原文。
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { carve } from './nose.js?v=__BUILD__';
import { figure, BODY_COLOR, HEAD_Y, S as STICK } from '../../stickman.js?v=__BUILD__';

// 鏡頭（作品座標）
export const VIEWS = {
  all: (portrait) => (portrait ? { t: [0.7, 2.6, -0.6], p: [8.8, 8.2, 25.5] } : { t: [0.2, 1.75, -0.2], p: [6.6, 4.0, 14.6] }),
  list: [
    { n: '流星錘', t: [0.95, 1.05, 1.3], p: [1.75, 1.2, 5.3] },
    { n: '壁畫', t: [0.9, 1.15, -0.95], p: [8.2, 2.3, -2.7] },
    { n: '管子', t: [0, 3.5, -4.9], p: [3.9, 5.0, 4.6] },
    { n: '神經', t: [-2.6, 0.2, 0.7], p: [-7.6, 4.0, 5.6] },
    { n: '鼻孔外面', t: [-1.0, 1.02, 2.6], p: [-0.8, 1.2, 0.35] },
  ],
};
// 五根管（照原文的順序，由左到右）：x、z、長度、會亮的那條縫 [從, 到, 半寬]
const TUBES = [
  { say: '可能是毛瑟槍', x: -3.7, z: -4.3, L: 7.0, slot: [1.5, 6.3, 0.05] },
  { say: '沙漠之鷹', x: -1.95, z: -5.2, L: 4.3, slot: [1.5, 3.7, 0.1] },
  { say: 'Street Sweeper', x: 0, z: -5.6, L: 5.2, slot: [2.2, 4.7, 0.085] },
  { say: 'MP5', x: 1.95, z: -5.2, L: 4.8, slot: [1.5, 4.2, 0.07] },
  { say: '或是 CheyTac M200', x: 3.7, z: -4.3, L: 8.6, slot: [1.5, 7.2, 0.06] },
];
const NT = TUBES.length;
// 三種結果，都沒有真的擊發（照搬原文）
const OUT = ['有些人不一定有機會擊發', '通常要嘛動能沒那麼大', '要嘛化學能或動能被轉向 導流'];
// 一輪的時間軸（秒）
const T = { inh: 2.8, hit: 3.35, swell: 3.5, spike: 5.4, mem: 7.4, away: 9.4, load: 11.4, tube: 13.0, out: 15.2, nerve: 17.8, end: 22.2 };
// 地縫（主幹與分支，[x, z]）
const CRACKS = [[[-3.8, 3.9], [-3.0, 4.5], [-2.1, 4.75], [-1.2, 5.2], [-0.4, 5.05], [0.5, 5.3], [1.3, 4.9], [2.2, 5.15], [3.0, 4.7], [3.9, 4.2]], [[-2.1, 4.75], [-2.5, 5.4], [-3.1, 5.9]], [[-0.4, 5.05], [-0.7, 4.3], [-0.5, 3.75]], [[1.3, 4.9], [1.5, 5.6], [1.2, 6.3]], [[2.2, 5.15], [2.7, 5.7], [3.4, 5.8]], [[3.0, 4.7], [2.9, 4.0], [3.3, 3.5]]];
const EX = 6.0, EZ = 7.0;                                             // 地面那塊橢圓的半徑
const CHAIN_A = [1.32, -0.14, 4.92], BALL_0 = [0.72, 0.24, 3.95], BALL_1 = [0.93, 1.06, 1.42];   // 鏈子從地縫出來的地方、錘平常躺的地方、在鼻腔裡的地方

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const crackD = (x, z) => { let d = 9; for (const c of CRACKS) for (let i = 1; i < c.length; i++) d = Math.min(d, segD(x, z, c[i - 1], c[i])); return d; };
const wob = (x, z) => Math.sin(x * 1.9 + z * 0.7) * Math.sin(z * 1.6 - x * 0.5 + 2);
const edge = (x, z) => 1 - Math.hypot(x / EX, z / EZ);
const groundY = (x, z) => { const e = edge(x, z); return 0.02 + 0.13 * ss(0, 0.35, e) + 0.05 * wob(x, z) * ss(0, 0.3, e) + 0.12 * Math.exp(-((crackD(x, z) / 0.42) ** 2)) * ss(0, 0.12, e); };

// ── 光（所有材質共用）與雜訊 ──
const LIT = /* glsl */`
#ifndef OCT
#define OCT 3
#endif
uniform vec3 uSunL,uEye;uniform float uDay,uDusk,uT;
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){
#if OCT > 2
return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;
#else
return vn(p)*.62+vn(p*2.3+7.)*.38;
#endif
}
vec3 sunCol(){float low=1.-smoothstep(.02,.45,uSunL.y);return vec3(1.,.93-.36*low,.82-.52*low)*smoothstep(-.05,.12,uSunL.y);}
vec3 ambient(vec3 N){vec3 sky=mix(vec3(.035,.045,.095),vec3(.40,.47,.56),uDay)+vec3(.13,.07,.03)*uDusk;vec3 gr=mix(vec3(.022,.018,.016),vec3(.22,.17,.10),uDay);return mix(gr,sky,N.y*.5+.5);}
vec3 tone(vec3 c){c*=1.12;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
// 髒漸層：硫磺黃 → 橘 → 鐵鏽紅 → 暗酒紅 → 鐵黑
vec3 dirty(float g){g=clamp(g,0.,1.)*4.;vec3 a=vec3(.90,.70,.055),b=vec3(.88,.33,.03),c=vec3(.52,.085,.03),d=vec3(.17,.022,.045),e=vec3(.036,.026,.052);
 return g<1.?mix(a,b,g):g<2.?mix(b,c,g-1.):g<3.?mix(c,d,g-2.):mix(d,e,g-3.);}
const vec3 EMBER=vec3(1.,.42,.05),SULF=vec3(1.,.74,.10);
float glowK(){return mix(1.9,1.15,uDay);}   // 自己會亮的東西：夜裡亮一點
`;
const VS = (attr = '', body = '', out = '') => `${attr}varying vec3 vP,vN;${LIT}
void main(){vec3 p=position,n=normal;${body}vP=p;vN=n;${out}gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;

// 路人的帽子：磚紅底、一圈黃色的尖角（下面一塊大的、尖角朝上，上面一片扁的小三角，兩個尖角相對）
//   這個圖案原本是意外：手機版的帽子面太少，頭從帽子裡戳出來。網站主人喜歡那個樣子（2026-12-28），但不要穿模，
//   所以把當時的形狀算出來畫在完整的帽子上：帽子是轉 7 面、3 圈的多邊形，頭是 11 × 7 的球，頭比帽子外面的地方就是黃色。
//   貼圖：橫的是繞一圈的角度、直的是從頭頂往下的角度，存的是「頭比帽子凸出多少」，shader 在交界切一條清楚的邊。不增加面數。
const CAP_LA = 1.5, CAP_K = 6;
function capTexture(THREE) {
  const R = 1.05, P = [0, 1, 2, 3].map((i) => { const a = 0.1 + i / 3 * (Math.PI / 2 - 0.1); return new THREE.Vector2(Math.cos(a) * R + 0.0034, Math.sin(a) * R); }), W = 384, H = 96, D = new Uint8Array(W * H);
  // 凸多面體：從中心往某個方向走，最先碰到的那一面就是表面
  const planes = (g) => { const p = g.attributes.position, ix = g.index, out = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i < ix.count; i += 3) { a.fromBufferAttribute(p, ix.getX(i)); b.fromBufferAttribute(p, ix.getX(i + 1)).sub(a); c.fromBufferAttribute(p, ix.getX(i + 2)).sub(a); b.cross(c); if (b.length() < 1e-5) continue; b.normalize(); const d = b.dot(a); out.push(d < 0 ? [-b.x, -b.y, -b.z, -d] : [b.x, b.y, b.z, d]); } g.dispose(); return out; };
  const dist = (F, x, y, z) => { let t = 9; for (const [a, b, c, d] of F) { const n = a * x + b * y + c * z; if (n > 0.02 && d < t * n) t = d / n; } return t; };
  const cap = planes(new THREE.LatheGeometry(P, 7)), head = planes(new THREE.SphereGeometry(1, 11, 7).rotateX(0.1));   // 帽子往前斜 0.1，這裡用帽子的座標，所以頭反過來轉
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const la = (j + 0.5) / H * CAP_LA, a = ((i + 0.5) / W - 0.5) * TAU, x = Math.sin(la) * Math.sin(a), y = Math.cos(la), z = Math.sin(la) * Math.cos(a); D[j * W + i] = 255 * clamp(0.5 + CAP_K * (dist(head, x, y, z) - dist(cap, x, y, z)), 0, 1); }
  const t = new THREE.DataTexture(D, W, H, THREE.RedFormat); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const CAP_GLSL = /* glsl */`uniform sampler2D uCap;
float capMark(vec3 p){vec3 d=normalize(p);float la=acos(clamp(d.y,-1.,1.)),v=texture2D(uCap,vec2(atan(d.x,d.z)/6.283185+.5,la/${CAP_LA.toFixed(2)})).r-.5,w=max(fwidth(v)*.7,.004);
 return smoothstep(-w,w,v)*(1.-smoothstep(1.395,1.405,la));}   // 最下面留一圈磚紅的帽緣，才看得出是帽子上的花樣
`;

export function createSmell(THREE, opts = {}) {
  const V3 = THREE.Vector3, scale = opts.scale ?? 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const group = new THREE.Group(); group.scale.setScalar(scale);
  const trash = [], track = (o) => { trash.push(o); return o; }, r = mulberry(20);
  const events = [];
  const U = {
    uSunL: { value: new V3(0.3, 0.8, 0.5) }, uEye: { value: new V3(0, 2, 12) }, uDay: { value: 1 }, uDusk: { value: 0 }, uT: { value: 0 }, uScale: { value: 800 },
    uFlare: { value: 0 }, uSwell: { value: 0 }, uFrost: { value: 0 }, uMem: { value: 0 }, uFrame: { value: 0 }, uSuck: { value: 0 }, uFlow: { value: 0 }, uHabit: { value: 0.1 }, uBreath: { value: 0 },
    uBall: { value: new THREE.Vector4(...BALL_0, 0.15) }, uSpike: { value: 0 }, uHot: { value: 0 },
    uSlot: { value: TUBES.map((t) => new V3(...t.slot)) }, uCh: { value: TUBES.map(() => new THREE.Vector2(0, 0)) }, uFeed: { value: TUBES.map(() => new THREE.Vector2(-1, 0)) }, uPul: { value: TUBES.map(() => new THREE.Vector2(-1, 0)) },
    uMuz: { value: new THREE.Vector4(0, 0, 0, -1) }, uPaint: { value: null }, uMap: { value: null }, uMan: { value: 0 }, uCap: { value: null },
  };
  const mat = (vs, fs, o = {}) => track(new THREE.ShaderMaterial({ uniforms: U, defines: { OCT: phone ? 2 : 3 }, vertexShader: vs, fragmentShader: fs, ...o }));
  const add = (geo, m, o = {}) => { const x = new THREE.Mesh(track(geo), m); Object.assign(x, o); group.add(x); return x; };
  const none = () => {};

  // ── 洞穴壁畫：自己畫的野獸、拿長矛奔跑的人（各兩格，記起來時輪流亮，像在跑）、手印、圓點 ──
  // 座標就是鼻子側面的位置（z 往右、y 往上，單位和作品一樣）；R、G＝兩格動作，B＝不動的
  // 走近才畫（全景看不到，省開場時間）
  const paint = () => {
    const PX = phone ? 100 : 142, W = Math.round(7.2 * PX), H = Math.round(2.9 * PX), chan = [];
    const spray = mulberry(7);
    for (let c = 0; c < 3; c++) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d', { willReadFrequently: true });
      g.setTransform(PX, 0, 0, -PX, 4.6 * PX, H + 0.1 * PX); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
      const line = (w, ...pts) => { g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
      const local = (x, y, s, a, f) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); f(); g.restore(); };
      // 野獸：高高的背、低著的頭、一對彎角；腿是兩格跑步
      const beast = (x, y, s, a, horn) => local(x, y, s, a, () => {
        g.beginPath(); g.moveTo(-0.62, 0.42); g.bezierCurveTo(-0.55, 0.66, -0.2, 0.6, 0.02, 0.72); g.bezierCurveTo(0.2, 0.86, 0.42, 0.72, 0.5, 0.56); g.bezierCurveTo(0.62, 0.54, 0.74, 0.44, 0.76, 0.3); g.bezierCurveTo(0.68, 0.2, 0.58, 0.26, 0.5, 0.3); g.bezierCurveTo(0.42, 0.12, 0.2, 0.16, 0, 0.2); g.bezierCurveTo(-0.24, 0.12, -0.46, 0.14, -0.6, 0.24); g.closePath(); g.fill();
        const L = c ? [[-0.5, -0.66, -0.12], [-0.38, -0.2, -0.16], [0.26, 0.1, -0.16], [0.4, 0.62, -0.1]] : [[-0.5, -0.36, -0.16], [-0.38, -0.56, -0.1], [0.26, 0.5, -0.1], [0.4, 0.28, -0.17]];
        for (const [x0, x1, y1] of L) line(0.075, [x0, 0.26], [(x0 + x1) / 2 + 0.05, 0.05], [x1, y1]);
        line(0.03, [-0.6, 0.42], [-0.78, 0.5 + (c ? 0.08 : -0.02)], [-0.84, 0.36]);
        if (horn === 1) { line(0.035, [0.58, 0.52], [0.7, 0.62], [0.68, 0.8]); line(0.035, [0.52, 0.56], [0.58, 0.72], [0.5, 0.86]); }
        else { line(0.03, [0.56, 0.52], [0.6, 0.78], [0.5, 1.02]); line(0.026, [0.6, 0.74], [0.74, 0.88]); line(0.026, [0.56, 0.88], [0.68, 1.04]); line(0.03, [0.52, 0.54], [0.44, 0.74], [0.3, 0.92]); line(0.026, [0.42, 0.78], [0.44, 0.98]); }
      });
      // 拿長矛的人（火柴人）
      const hunter = (x, y, s) => local(x, y, s, 0, () => {
        g.beginPath(); g.arc(0.06, 0.92, 0.095, 0, TAU); g.fill(); line(0.075, [0.04, 0.8], [-0.03, 0.42]);
        if (c) { line(0.055, [-0.03, 0.42], [0.16, 0.24], [0.04, 0.0]); line(0.055, [-0.03, 0.42], [-0.12, 0.2], [-0.36, 0.12]); } else { line(0.055, [-0.03, 0.42], [0.2, 0.3], [0.32, 0.02]); line(0.055, [-0.03, 0.42], [-0.2, 0.24], [-0.3, 0.0]); }
        line(0.045, [0.03, 0.72], [-0.18, 0.64], [-0.26, c ? 0.86 : 0.8]); line(0.045, [0.03, 0.72], [0.24, 0.66], [0.32, 0.78]); line(0.022, [-0.62, c ? 0.9 : 0.82], [0.62, 0.86]);
      });
      // 手印：手按在石頭上，把顏料噴在周圍
      const hand = (x, y, s, a) => local(x, y, s, a, () => {
        for (let i = 0; i < 900; i++) { const q = 0.62 * Math.sqrt(-Math.log(1 - spray() * 0.98)) * 0.62, b = spray() * TAU; g.globalAlpha = 0.5; g.beginPath(); g.arc(Math.cos(b) * q, 0.04 + Math.sin(b) * q, 0.016 + spray() * 0.02, 0, TAU); g.fill(); }
        g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(0, -0.05, 0.14, 0.17, 0, 0, TAU); g.fill();
        [[-0.1, 0.06, -0.17, 0.34], [-0.035, 0.1, -0.05, 0.42], [0.035, 0.1, 0.055, 0.4], [0.1, 0.05, 0.155, 0.3], [0.09, -0.1, 0.27, 0.06]].forEach(([a0, b0, a1, b1]) => line(0.075, [a0, b0], [a1, b1])); line(0.17, [0, -0.1], [0.02, -0.42]); g.globalCompositeOperation = 'source-over';
      });
      if (c < 2) { beast(-0.35, 1.15, 1.0, 0.06, 1); beast(-1.85, 0.95, 0.72, 0.12, 2); beast(-2.75, 0.52, 0.5, 0.16, 1); hunter(-0.95, 0.42, 0.62); hunter(-1.55, 0.38, 0.56); hunter(-0.3, 0.4, 0.66); beast(0.85, 0.95, 0.62, 0.0, 2); }
      else {
        hand(1.35, 1.75, 0.8, 0.2); hand(0.45, 2.35, 0.72, -0.3); hand(1.95, 1.05, 0.62, 0.5); hand(-1.2, 2.0, 0.5, -0.15);
        for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(-3.6 + i * 0.17, 0.5 + 0.09 * i + 0.03 * Math.sin(i * 2), 0.036, 0, TAU); g.fill(); }
        g.lineWidth = 0.035; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU * 2.6, q = 0.02 + i / 60 * 0.23; g[i ? 'lineTo' : 'moveTo'](0.35 + Math.cos(a) * q, 0.62 + Math.sin(a) * q); } g.stroke();
      }
      chan.push(g.getImageData(0, 0, W, H).data);
    }
    const D = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, i = ((H - 1 - y) * W + x) * 4; D[o] = chan[0][i + 3]; D[o + 1] = chan[1][i + 3]; D[o + 2] = chan[2][i + 3]; D[o + 3] = 255; }
    const t = track(new THREE.DataTexture(D, W, H)); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  };

  // ── 鼻子 ──
  const noseM = mat(VS('attribute vec4 aI;varying vec2 vI;uniform float uFlare,uSwell;', `
    // 吸氣時鼻翼張開；流星錘脹起來時，右邊的鼻翼被撐得鼓起
    float wing=smoothstep(.95,2.,abs(p.x))*smoothstep(-.5,.7,p.z)*smoothstep(2.4,1.4,p.y)*smoothstep(-.1,.4,p.y);
    p.x+=sign(p.x)*wing*uFlare*.17;
    vec3 q=(p-vec3(1.9,1.02,1.3))/vec3(1.,.95,1.05);float b=exp(-dot(q,q)*1.5)*uSwell;p+=n*b*mix(.30,-.14,aI.y);vI=aI.xy;`), `
    varying vec3 vP,vN;varying vec2 vI;uniform float uMem,uFrame,uFrost,uSwell,uBreath;uniform vec4 uBall;uniform sampler2D uPaint;${LIT}
    void main(){vec3 p=vP,N=normalize(vN),V=normalize(uEye-p);float inn=vI.y,fw=length(fwidth(p));
     // 毛孔與粗糙的起伏（遠了就淡掉）
     float k1=1.-smoothstep(.02,.09,fw),k2=1.-smoothstep(.006,.03,fw);vec3 e=vec3(.03,0.,0.);
     float a0=vn(p*7.);vec3 bm=vec3(vn(p*7.+e.xyy*7.)-a0,vn(p*7.+e.yxy*7.)-a0,vn(p*7.+e.yyx*7.)-a0)*k1*1.5;
#if OCT > 2
     if(k2>0.){float b0=vn(p*31.);bm+=vec3(vn(p*31.+e.xyy*8.)-b0,vn(p*31.+e.yxy*8.)-b0,vn(p*31.+e.yyx*8.)-b0)*k2*.55;}
#endif
     N=normalize(N-bm*(1.-inn*.5));
     // 髒漸層：從鼻孔往外、往鼻梁，硫磺黃一路混濁成鐵黑；顆粒讓交界變髒
     vec3 o=vec3(abs(p.x)-.95,p.y-1.,p.z-2.5);float d=length(o*vec3(1.05,1.25,.8)),w=fbm(p*.75+vec3(3.,0.,uT*.012));
     float gr=.5+(vn(p*58.)-.5)*1.35*k1+(vn(p*131.+5.)-.5)*.8*k2;
     float g=smoothstep(.0,4.7,d+(w-.5)*2.3)*1.04+(gr-.5)*.26-.03;vec3 c=dirty(g);
     c*=.80+.36*vn(p*3.1+9.);
     // 鼻腔裡：濕的黏膜；越裡面越暗
     vec3 muc=mix(vec3(.46,.052,.04),vec3(.13,.012,.03),smoothstep(1.9,-.6,p.z+(w-.5)))*(.75+.5*vn(p*5.));c=mix(c,muc,inn);
     // 壁畫：用鐵鏽和木炭畫在側面，畫在暗的地方時換成淡淡的赭石
     float side=smoothstep(.22,.55,abs(normalize(vN).x))*(1.-inn*.35);vec3 pt=texture2D(uPaint,vec2((p.z+4.6)/7.2,(p.y-.1)/2.9)).rgb;
     float dry=smoothstep(.18,.5,vn(p*9.)*.7+gr*.45),run=mix(pt.r,pt.g,uFrame),ink=clamp(run+pt.b*.9,0.,1.)*side*dry*step(.08,p.y);
     vec3 pig=mix(vec3(.075,.012,.012),vec3(.62,.34,.11),smoothstep(.40,.62,g));c=mix(c,pig,ink*.86);
     // 流星錘附近結霜
     float fr=uFrost*exp(-pow(max(length(p-uBall.xyz)-uBall.w,0.)*1.15,2.));fr=smoothstep(.32,.75,fr+(fbm(p*6.)-.5)*.7)*step(.02,uFrost);c=mix(c,vec3(.72,.86,.95),fr*.8);
     float ao=mix(vI.x*vI.x*.8+vI.x*.2,1.,.06),dif=max(dot(N,uSunL),0.);
     vec3 l=ambient(N)*(.25+.75*ao)*1.15+sunCol()*dif*1.35*smoothstep(.15,.75,vI.x+.15)*(1.-inn*.55);
     // 地縫的光從下面照上來
     vec3 q=vec3(clamp(p.x,-3.,3.),.1,5.)-p;float up=max(dot(N,normalize(q)),0.)/(1.+dot(q,q)*.22);l+=EMBER*up*(.35+1.3*uBreath)*mix(1.,.35,uDay);
     vec3 col=c*l;vec3 hv=normalize(uSunL+V);
     col+=sunCol()*pow(max(dot(N,hv),0.),mix(18.,70.,inn))*mix(.10,.5,inn)*ao+ambient(reflect(-V,N))*pow(1.-max(dot(N,V),0.),4.)*mix(.18,.5,inn)*ao;
     // 記起來：壁畫像被火光照著
     float fl=.75+.25*vn(vec3(uT*7.,p.z*1.3,0.));col+=mix(EMBER,SULF,run*.6)*ink*uMem*fl*glowK()*1.25+EMBER*c*uMem*side*.35*fl;
     col+=vec3(.25,.5,.75)*fr*.10+muc*inn*uMem*.4;
     gl_FragColor=vec4(tone(col),1.);}`);
  const BOX = [[-2.95, -0.4, -5.6], [2.95, 3.75, 3.25]];
  const noseGeo = (d) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3)); g.setAttribute('aI', new THREE.BufferAttribute(d.inf, 4, true)); g.setIndex(new THREE.BufferAttribute(d.idx, 1)); return g; };
  const roughG = track(noseGeo((() => { const it = carve(0.27, BOX); let s; while (!(s = it.next()).done); return s.value; })()));
  const nose = add(roughG, noseM); nose.geometry.computeBoundingSphere(); let fineG = null, job = null;
  // 點選一律用粗的網格算（細的有好幾萬面）
  const proxy = new THREE.Mesh(roughG, noseM); nose.raycast = (rc, out) => { proxy.matrixWorld = nose.matrixWorld; const t = []; proxy.raycast(rc, t); for (const h of t) { h.object = nose; out.push(h); } };

  // ── 地面：地縫、硫磺的結晶殼、鐵鏽，一塊邊緣參差的橢圓 ──
  U.uMap.value = (() => {
    const N = phone ? 224 : 352, D = new Uint8Array(N * N * 4), bases = TUBES.map((t) => [t.x, t.z]);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = (i / (N - 1) - 0.5) * 15, z = (j / (N - 1) - 0.5) * 15, w = 0.11 * Math.sin(x * 6.1 + z * 2.3) * Math.sin(z * 5.3 - x * 1.7), d = crackD(x + w, z - w), o = (j * N + i) * 4;
      let b = 9; for (const q of bases) b = Math.min(b, Math.hypot(x - q[0], z - q[1]));
      D[o] = 255 * clamp(1 - d / 0.5, 0, 1); D[o + 1] = 255 * Math.exp(-((d / 1.15) ** 2)); D[o + 2] = 255 * clamp(Math.exp(-((b / 1.3) ** 2)) + 0.55 * Math.exp(-((d / 2.6) ** 2)), 0, 1); D[o + 3] = 255 * clamp(edge(x, z) * 2 + 0.25, 0, 1);
    }
    const t = track(new THREE.DataTexture(D, N, N)); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  })();
  const soilG = new THREE.BufferGeometry(); (() => {
    const RN = 22, AN = 72, P = [0, groundY(0, 0), 0], I = []; for (let q = 1; q <= RN; q++) for (let a = 0; a < AN; a++) { const x = Math.cos(a / AN * TAU) * EX * 1.1 * q / RN, z = Math.sin(a / AN * TAU) * EZ * 1.1 * q / RN; P.push(x, groundY(x, z), z); }
    const id = (q, a) => (q ? 1 + (q - 1) * AN + (a % AN) : 0); for (let a = 0; a < AN; a++) { I.push(0, id(1, a + 1), id(1, a)); for (let q = 1; q < RN; q++) I.push(id(q, a), id(q, a + 1), id(q + 1, a), id(q, a + 1), id(q + 1, a + 1), id(q + 1, a)); }
    soilG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); soilG.setIndex(I); soilG.computeVertexNormals();
  })();
  const soil = add(soilG, mat(VS(), `varying vec3 vP,vN;uniform sampler2D uMap;uniform float uBreath,uMem;${LIT}
    void main(){vec3 p=vP;vec4 m=texture2D(uMap,p.xz/15.+.5);float fw=length(fwidth(p.xz)),k=1.-smoothstep(.02,.1,fw);
     float n=fbm(vec3(p.xz*1.7,2.)),n2=vn(vec3(p.xz*9.,1.)),gr=.5+(vn(vec3(p.xz*70.,3.))-.5)*1.7*k;
     if(m.a+(n-.5)*.7+(vn(vec3(p.xz*27.,6.))-.5)*.22+(gr-.5)*.12<.36)discard;
     vec3 q=vec3(p.xz*5.,4.);float b0=fbm(q);vec3 N=normalize(vN+vec3(b0-fbm(q+vec3(.2,0.,0.)),0.,b0-fbm(q+vec3(0.,.2,0.)))*2.6*k);
     // 泥土是燒過的暗褐色；越靠近地縫越黃，管子腳下是鐵鏽
     vec3 c=mix(vec3(.050,.036,.026),vec3(.125,.085,.048),n)*(.8+.4*gr);
     c=mix(c,vec3(.30,.075,.022)*(.6+.8*n2),smoothstep(.35,.95,m.b+(n-.5)*.9+(gr-.5)*.3)*.85);
     float s=smoothstep(.46,.88,m.g+(n-.5)*.85+(gr-.5)*.35);c=mix(c,mix(vec3(.52,.27,.02),vec3(.72,.56,.15),n2),s*.94);
     float cd=m.r+(n2-.5)*.10,cr=smoothstep(.66,.78,cd),co=smoothstep(.89,1.,cd);c=mix(c,vec3(.010,.006,.006),cr);
     vec3 col=c*(ambient(N)+sunCol()*max(dot(N,uSunL),0.)*1.05)*(1.-.45*smoothstep(.55,.8,m.r)*(1.-cr));
     col+=mix(EMBER,SULF,.25)*(co*(.55+1.6*uBreath)*(.5+.8*vn(vec3(p.xz*3.,uT*.8)))+cr*(1.-co)*.05+smoothstep(.45,.9,m.r)*.10*(.3+uBreath))*glowK();
     gl_FragColor=vec4(tone(col),1.);}`)); soil.renderOrder = -1;

  // ── 硫磺的結晶：長在地縫旁邊 ──
  const NC = phone ? 130 : 240, cry = new THREE.InstancedMesh(track(new THREE.OctahedronGeometry(1, 0)), mat(`varying vec3 vP,vN;varying float vH;${LIT}
    void main(){vec4 q=instanceMatrix*vec4(position,1.);vP=q.xyz;vN=normalize(mat3(instanceMatrix)*normal);vH=position.y;gl_Position=projectionMatrix*modelViewMatrix*q;}`, `varying vec3 vP,vN;varying float vH;uniform float uBreath;${LIT}
    void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);float f=pow(1.-max(dot(N,V),0.),2.);vec3 c=mix(vec3(.80,.42,.01),vec3(.98,.80,.12),clamp(vH*.5+.5,0.,1.)*.7+f*.4);
     vec3 l=ambient(N)*1.2+sunCol()*(max(dot(N,uSunL),0.)*.9+.22);vec3 col=c*l+sunCol()*pow(max(dot(reflect(-V,N),uSunL),0.),30.)*.9+SULF*(.05+.30*uBreath)*(1.-vH*.4)*glowK()*.5;gl_FragColor=vec4(tone(col),1.);}`), NC);
  (() => { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let n = 0, seg = CRACKS.flatMap((c) => c.slice(1).map((b, i) => [c[i], b]));
    while (n < NC) { const [a, b] = seg[Math.floor(r() * seg.length)], t = r(), side = r() < 0.5 ? -1 : 1, off = side * (0.12 + 0.55 * r() * r()), dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), x = a[0] + dx * t - dz / L * off, z = a[1] + dz * t + dx / L * off;
      if (edge(x, z) < 0.08) continue; const s = (0.045 + 0.10 * r() ** 2) * (1.2 - Math.abs(off)); m.compose(new V3(x, groundY(x, z) + s * 0.6, z), q.setFromEuler(e.set((r() - 0.5) * 1.3, r() * TAU, (r() - 0.5) * 1.3)), new V3(s * 0.62, s * (1.3 + r()), s * 0.62)); cry.setMatrixAt(n++, m); }
    cry.computeBoundingSphere(); cry.raycast = none; group.add(cry); })();

  // ── 管子、鐵：一個網格。aK 第幾根、aQ 在管子自己座標裡的位置（畫那條會亮的縫用）、aC 顏色 ──
  const tubeM = TUBES.map((t) => { const g = groundY(t.x, t.z); return new THREE.Matrix4().compose(new V3(t.x, g - 0.1, t.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.035, 0, -t.x * 0.016)), new V3(1, 1, 1)); });
  const muzzle = TUBES.map((t, k) => new V3(0, t.L, 0).applyMatrix4(tubeM[k]));
  const tubes = (() => {
    const list = [], IRON = '#3c3a3e', DARK = '#0b0a0c', WOOD = '#5d3219', OLIVE = '#474a34', BRASS = '#a8781f', col = new THREE.Color(), m4 = new THREE.Matrix4(), e = new THREE.Euler(), qt = new THREE.Quaternion();
    const put = (k, g, c, p = [0, 0, 0], rot = [0, 0, 0]) => { g.applyMatrix4(m4.compose(new V3(...p), qt.setFromEuler(e.set(...rot)), new V3(1, 1, 1))); if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); g.deleteAttribute('uv'); const n = g.attributes.position.count, K = new Float32Array(n).fill(k), C = new Float32Array(n * 3); col.set(c); for (let i = 0; i < n; i++) col.toArray(C, i * 3);
      g.setAttribute('aQ', g.attributes.position.clone()); g.setAttribute('aK', new THREE.BufferAttribute(K, 1)); g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); g.applyMatrix4(tubeM[k]); list.push(g); };
    const lathe = (k, c, P, n = 18) => put(k, new THREE.LatheGeometry(P.map(([y, q]) => new THREE.Vector2(q, y)), n).rotateY(Math.PI / n), c);   // 剖面由下到上 [y, 半徑]
    const box = (k, c, w, h, d, p) => put(k, new THREE.BoxGeometry(w, h, d), c, p), ring = (k, c, q, t, y) => put(k, new THREE.TorusGeometry(q, t, 6, 20).rotateX(Math.PI / 2), c, [0, y, 0]);
    // 每根都有：管身、管口往裡凹（黑的）、腳下的法蘭與螺絲
    const pipe = (k, R, y0, y1, bore = R * 0.6) => { lathe(k, IRON, [[y0, R], [y1 - 0.05, R], [y1, R - 0.03], [y1, bore]]); lathe(k, DARK, [[y1, bore], [y1 - 0.5, bore * 0.95], [y1 - 0.5, 0.001]], 14); };
    const foot = (k, R) => { lathe(k, IRON, [[0, R + 0.3], [0.2, R + 0.3], [0.24, R + 0.26], [0.26, R + 0.08], [0.42, R + 0.03], [0.5, R]]); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; put(k, new THREE.CylinderGeometry(0.045, 0.05, 0.08, 6), BRASS, [Math.cos(a) * (R + 0.19), 0.25, Math.sin(a) * (R + 0.19)]); } };
    // 0：細長，下半截包著木頭，三道鐵箍
    pipe(0, 0.17, 0, 7.0); foot(0, 0.25); lathe(0, WOOD, [[0.42, 0.33], [1.1, 0.33], [3.4, 0.28], [5.7, 0.25], [5.82, 0.2], [5.82, 0.17]]); for (const [y, q] of [[1.35, 0.33], [3.3, 0.285], [5.2, 0.262]]) { lathe(0, BRASS, [[y, q - 0.02], [y, q + 0.02], [y + 0.16, q + 0.018], [y + 0.16, q - 0.02]]); } box(0, BRASS, 0.05, 0.12, 0.05, [0, 6.8, -0.19]);
    // 1：又短又厚的方管，背上一條脊
    foot(1, 0.44); box(1, IRON, 0.74, 3.75, 0.82, [0, 2.35, 0]); box(1, IRON, 0.34, 3.75, 0.2, [0, 2.35, -0.48]); box(1, IRON, 0.86, 0.5, 0.94, [0, 0.65, 0]); for (let i = 0; i < 7; i++) for (const s of [1, -1]) box(1, DARK, 0.02, 0.6, 0.05, [s * 0.372, 1.35, -0.28 + i * 0.095]);
    lathe(1, DARK, [[4.232, 0.24], [4.235, 0.001]], 14); lathe(1, IRON, [[4.22, 0.31], [4.3, 0.31], [4.3, 0.235], [4.22, 0.235]], 16);
    // 2：腳邊抱著一個大圓鼓，鼓上十二個孔
    pipe(2, 0.29, 0, 5.2); foot(2, 0.6); lathe(2, OLIVE, [[0.55, 0.3], [0.55, 0.92], [0.62, 0.98], [1.7, 0.98], [1.77, 0.92], [1.77, 0.3]], 28); for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU; put(2, new THREE.CylinderGeometry(0.15, 0.15, 0.04, 12), DARK, [Math.cos(a) * 0.7, 1.785, Math.sin(a) * 0.7]); put(2, new THREE.TorusGeometry(0.155, 0.02, 4, 12).rotateX(Math.PI / 2), BRASS, [Math.cos(a) * 0.7, 1.79, Math.sin(a) * 0.7]); put(2, new THREE.CylinderGeometry(0.05, 0.05, 1.0, 5), IRON, [Math.cos(a) * 0.985, 1.16, Math.sin(a) * 0.985]); }
    lathe(2, OLIVE, [[2.0, 0.29], [2.0, 0.37], [2.12, 0.37], [2.12, 0.29]]); lathe(2, IRON, [[4.75, 0.29], [4.75, 0.35], [5.05, 0.35], [5.05, 0.29]]);
    // 3：細管，一圈一圈的散熱環
    pipe(3, 0.19, 0, 4.8); foot(3, 0.3); lathe(3, IRON, [[0.42, 0.36], [1.3, 0.34], [1.36, 0.19]]); for (let i = 0; i < 9; i++) ring(3, IRON, 0.265, 0.05, 1.62 + i * 0.27); lathe(3, IRON, [[4.3, 0.19], [4.33, 0.27], [4.55, 0.27], [4.58, 0.19]]); ring(3, BRASS, 0.2, 0.035, 4.7);
    // 4：最長，刻著凹槽，頂端一個開了橫縫的大頭
    pipe(4, 0.2, 0, 8.6); foot(4, 0.32); lathe(4, OLIVE, [[0.42, 0.42], [1.3, 0.38], [1.38, 0.2]]); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; put(4, new THREE.CylinderGeometry(0.045, 0.055, 5.9, 5), IRON, [Math.cos(a) * 0.2, 4.35, Math.sin(a) * 0.2]); } box(4, IRON, 0.66, 0.95, 0.5, [0, 7.95, 0]); for (const y of [7.68, 7.95, 8.22]) for (const s of [1, -1]) box(4, DARK, 0.03, 0.13, 0.36, [s * 0.325, y, 0]);
    const g = mergeGeometries(list); list.forEach((x) => x.dispose());
    return add(g, mat(VS(`attribute float aK;attribute vec3 aQ,aC;varying vec3 vQ,vC;varying float vK;`, 'vQ=aQ;vC=aC;vK=aK;'), `varying vec3 vP,vN,vQ,vC;varying float vK;uniform vec3 uSlot[${NT}];uniform vec2 uCh[${NT}];${LIT}
      void main(){int k=int(vK+.5);vec3 p=vP,N=normalize(vN),V=normalize(uEye-p);if(!gl_FrontFacing)N=-N;vec3 sl=uSlot[k];vec2 ch=uCh[k];
       float fw=length(fwidth(p)),far=1.-smoothstep(.02,.1,fw),n=fbm(p*vec3(2.3,.8,2.3)),n2=mix(vn(p*17.),.5,1.-far),gr=mix(h1(floor(p*70.)),.5,1.-far);
       vec3 c=vC;bool iron=abs(c.r-c.b)<.02;float dk=step(c.r,.01);
       float ru=smoothstep(.50,.72,n+.30*exp(-vQ.y*.5)+(gr-.5)*.22)*(1.-dk);c=mix(c*(.75+.5*n2),mix(vec3(.20,.050,.016),vec3(.40,.145,.035),n2),ru*.85);
       vec3 l=ambient(N)*1.1+sunCol()*max(dot(N,uSunL),0.)*1.15;float sp=(1.-ru)*(1.-dk);vec3 R=reflect(-V,N);
       vec3 col=c*l+ambient(R)*sp*.42*(.3+.7*pow(1.-max(dot(N,V),0.),3.))+sunCol()*pow(max(dot(R,uSunL),0.),34.)*sp*.9;
       // 那條縫：看得到裡面裝著什麼
       float y=vQ.y,cy=clamp(y,sl.x+sl.z,sl.y-sl.z),sd=length(vec2(vQ.x,y-cy))-sl.z,on=step(0.,vQ.z)*step(-.35,normalize(vN).z),aa=max(fw,.004);
       float hole=smoothstep(aa,-aa,sd)*on,rim=smoothstep(aa*1.5,0.,abs(sd-.015)-.012)*on;
       float hy=mix(sl.x,sl.y,ch.x),dy=y-hy,lv=ch.y*smoothstep(.06,-.10,dy)*(.28+.72*exp(min(dy,0.)*1.3)),core=ch.y*exp(-dy*dy*22.);
       col=mix(col,vec3(.012,.010,.012),hole);col=mix(col,vec3(.55,.36,.12)*l,rim*.55);
       col+=(mix(EMBER*vec3(1.,.55,.4),SULF,exp(min(dy,0.)*2.2)*.7)*lv*(.6+.6*vn(vec3(p.xy*14.,uT*5.)))*1.25+vec3(1.,.85,.5)*core*1.2)*hole*glowK();
       col+=EMBER*ch.y*exp(-dy*dy*.9)*.16*(1.-hole)*glowK();
       gl_FragColor=vec4(tone(col),1.);}`, { side: THREE.DoubleSide }));
  })();

  // ── 神經與導管：從每根管的側面接出來，一開始是鐵管，慢慢長成神經，繞過鼻子回到地縫；鼻梁到管腳還有一小段「裝填」用的管 ──
  // aN：第幾根、沿路的位置 0–1（分支接著往下算）、鐵 0 → 肉 1、種類（0 導流、1 裝填）
  const nerves = (() => {
    const P = [], N = [], A = [], I = [], v = new V3();
    function tube(pts, seg, rad, rn, at) {
      const cv = new THREE.CatmullRomCurve3(pts), F = cv.computeFrenetFrames(seg, false), base = P.length / 3;
      for (let i = 0; i <= seg; i++) { const t = i / seg, c = cv.getPoint(t), q = rad(t); for (let j = 0; j < rn; j++) { const a = j / rn * TAU; v.copy(F.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(F.binormals[i], Math.sin(a)); P.push(c.x + v.x * q, c.y + v.y * q, c.z + v.z * q); N.push(v.x, v.y, v.z); A.push(...at(t)); } }
      for (let i = 0; i < seg; i++) for (let j = 0; j < rn; j++) { const a = base + i * rn + j, b = base + i * rn + (j + 1) % rn; I.push(a, b, a + rn, b, b + rn, a + rn); }
      return cv;
    }
    const gy = (x, z, h = 0.06) => new V3(x, groundY(x, z) + h, z), rn = phone ? 5 : 7;
    const lanes = [[0, -1, 4.35, -3.5, 4.1], [1, -1, 3.35, -2.3, 4.7], [2, -1, 3.85, -3.0, 4.5], [2, 1, 3.85, 2.95, 4.35], [3, 1, 3.35, 2.1, 5.0], [4, 1, 4.35, 3.8, 4.0]];
    for (const [k, s, L, ex, ez] of lanes) {
      const t = TUBES[k], p0 = new V3(s * 0.1, 1.05, 0.1).applyMatrix4(tubeM[k]), wig = () => (r() - 0.5) * 0.36;
      const pts = [p0, new V3(p0.x + s * (k === 2 ? 1.05 : 0.6), p0.y + 0.12, p0.z + 0.35), new V3(p0.x + s * (k === 2 ? 1.35 : 0.78), 0.55, p0.z + 0.75)];
      const zs = [Math.max(t.z + 1.45, -3.6), -2.3, -1.2, -0.1, 1.0, 2.1, 3.1], a = Math.abs(pts[2].x);
      zs.forEach((z, i) => { const f = ss(0, 2, i); pts.push(gy(s * (lerp(a + 0.05, L, f) * (i === 6 ? 0.93 : 1)) + wig(), z + wig() * 0.4)); }); pts.push(gy(ex, ez, 0.03), new V3(ex * 0.985, -0.1, ez + 0.3));
      const somas = [0.42 + r() * 0.08, 0.7 + r() * 0.08], ph = r() * 9;
      const rad = (u) => { const pipe = 0.1 * (1 - ss(0.17, 0.3, u)), ner = ss(0.14, 0.3, u) * (0.062 + 0.018 * Math.sin(u * 46 + ph)) * (1 - 0.45 * ss(0.75, 1, u)); return pipe + ner + somas.reduce((q, c) => q + 0.15 * Math.exp(-(((u - c) / 0.02) ** 2)), 0); };
      const cv = tube(pts, phone ? 70 : 110, rad, rn, (u) => [k, u, ss(0.16, 0.3, u), 0]);
      // 樹突：從神經細胞和沿路長出來，越外面越細
      const spots = [...somas.flatMap((c) => [0, 1, 2, 3, 4].map(() => c)), ...Array.from({ length: phone ? 5 : 9 }, () => 0.34 + r() * 0.6)];
      for (const c of spots) { const o = cv.getPoint(c); let a = r() * TAU, x = o.x, z = o.z; const len = 0.45 + r() * 0.95, st = 5, q = [o.clone()]; for (let i = 1; i <= st; i++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * len / st; z += Math.sin(a) * len / st; q.push(gy(x, z, 0.045 * (1 - i / st) + 0.012)); }
        if (edge(x, z) < 0.05) continue; const fat = 0.026 + r() * 0.02; tube(q, 9, (u) => fat * (1 - u * 0.8) + 0.05 * Math.exp(-u * 14), 4, (u) => [k, c + u * len * 0.09, 1, 0]); }
    }
    TUBES.forEach((t, k) => { const b = new V3(0, 0.2, 0.2).applyMatrix4(tubeM[k]), a = new V3(t.x * 0.13, 0.45, -4.05), m = a.clone().lerp(b, 0.5); m.y = 0.34; tube([a, m, b], 20, () => 0.075, rn, (u) => [k, u, 0.25, 1]); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aN', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
    const x = add(g, mat(VS('attribute vec4 aN;varying vec4 vA;', 'vA=aN;'), `varying vec3 vP,vN;varying vec4 vA;uniform vec2 uPul[${NT}],uFeed[${NT}];uniform float uHabit;${LIT}
      void main(){int k=int(vA.x+.5);vec3 p=vP,N=normalize(vN),V=normalize(uEye-p);float n=fbm(p*3.),s=vA.y;
       vec3 iron=mix(vec3(.05,.047,.05),vec3(.30,.085,.025),smoothstep(.4,.62,n)),flesh=mix(vec3(.60,.20,.13),vec3(.30,.07,.12),smoothstep(.3,1.,s)+(n-.5));
       vec3 c=mix(iron,flesh,vA.z),l=ambient(N)*1.1+sunCol()*max(dot(N,uSunL),0.)*1.1;vec3 col=c*l+sunCol()*pow(max(dot(reflect(-V,N),uSunL),0.),26.)*.35;
       // 一次傳導：前面一個亮點，後面拖著慢慢暗掉的尾巴；平常也有零星的小訊號，越來越多（慣性）
       vec2 q=vA.w>.5?uFeed[k]:uPul[k];float d=s-q.x,pl=q.y*(exp(-d*d*420.)*2.+step(d,0.)*exp(d*3.4)*.95)*mix(1.,1.7,uDay);
       float idle=vA.w>.5?0.:uHabit*(.05+pow(max(0.,sin((s*2.-uT*.24+vA.x*.37)*6.2832)),24.)*1.1)*vA.z;
       float e=pl+idle,rim=.55+.45*max(dot(N,V),0.);col+=mix(EMBER,SULF,clamp(e*.7,0.,1.))*e*rim*glowK();
       gl_FragColor=vec4(tone(col),1.);}`)); x.raycast = none; return x;
  })();

  // ── 流星錘：會脹大、長刺、結霜；鏈子從地縫一路拉進鼻孔 ──
  const ball = (() => {
    const g0 = new THREE.IcosahedronGeometry(1, phone ? 3 : 5), list = [], NS = 34; g0.deleteAttribute('uv');
    const tag = (g, d, f) => { const n = g.attributes.position.count, D = new Float32Array(n * 4); for (let i = 0; i < n; i++) D.set([d.x, d.y, d.z, f(i)], i * 4); g.setAttribute('aD', new THREE.BufferAttribute(D, 4)); if (!g.index) g.setIndex([...Array(n).keys()]); list.push(g); };
    tag(g0, new V3(), () => 0);
    for (let i = 0; i < NS; i++) { const y = 1 - (i + 0.5) / NS * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = new V3(Math.cos(a) * q, y, Math.sin(a) * q), L = 0.5 + 0.22 * r(), g = new THREE.ConeGeometry(0.115, L, 7, 3); g.translate(0, L / 2, 0); const Y = Float32Array.from({ length: g.attributes.position.count }, (_, j) => g.attributes.position.getY(j)); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d)); g.translate(d.x * 0.94, d.y * 0.94, d.z * 0.94); g.deleteAttribute('uv'); tag(g, d, (j) => Y[j]); }
    const g = mergeGeometries(list); list.forEach((x) => x.dispose());
    const x = add(g, mat(`attribute vec4 aD;varying vec3 vP,vN,vL;varying float vS;uniform float uSpike;uniform mat4 matB;${LIT}
      void main(){vec3 q=position-aD.xyz*aD.w*(1.-uSpike);vS=aD.w;vL=q;vP=(matB*vec4(q,1.)).xyz;vN=normalize(mat3(matB)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`, `varying vec3 vP,vN,vL;varying float vS;uniform float uFrost,uHot,uSwell;${LIT}
      void main(){vec3 N=normalize(vN),V=normalize(uEye-vP),R=reflect(-V,N);float n=fbm(vL*4.),n2=vn(vL*23.);
       vec3 c=mix(vec3(.055,.055,.065),vec3(.26,.075,.022),smoothstep(.52,.72,n)*.8);
       float f=smoothstep(.30,.75,uFrost*(.55+.4*N.y+vS*.9)+(fbm(vL*7.)-.5)*.9*uFrost);c=mix(c,vec3(.70,.86,.97)*(.75+.4*n2),f*.9);
       vec3 l=ambient(N)*1.25+sunCol()*max(dot(N,uSunL),0.)*1.0+vec3(.10,.16,.22)*uFrost*.8;
       vec3 col=c*l+ambient(R)*(.13+.5*pow(1.-max(dot(N,V),0.),3.))*(1.-f*.6)+sunCol()*pow(max(dot(R,uSunL),0.),40.)*1.1;
       col+=vec3(.55,.85,1.)*pow(1.-max(dot(N,V),0.),2.5)*uFrost*.55+vec3(.8,.95,1.)*step(.93,n2)*f*.5*(.5+.5*sin(uT*3.+n*40.));
       col=mix(col,(EMBER*1.2+SULF*.5)*(.6+.8*n),uHot*.85);
       gl_FragColor=vec4(tone(col),1.);}`, { uniforms: { ...U, matB: { value: new THREE.Matrix4() } } })); x.raycast = none; x.frustumCulled = false; return x;
  })();
  const NL = 40, links = new THREE.InstancedMesh(track(new THREE.TorusGeometry(0.085, 0.026, phone ? 5 : 7, phone ? 10 : 16).scale(1, 1.5, 1)), mat(`varying vec3 vP,vN;${LIT}
    void main(){vec4 q=instanceMatrix*vec4(position,1.);vP=q.xyz;vN=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*q;}`, `varying vec3 vP,vN;uniform float uFrost;uniform vec4 uBall;${LIT}
    void main(){vec3 N=normalize(vN),V=normalize(uEye-vP),R=reflect(-V,N);float n=fbm(vP*9.);vec3 c=mix(vec3(.075,.07,.075),vec3(.34,.10,.03),smoothstep(.40,.62,n));float f=uFrost*smoothstep(1.7,.4,length(vP-uBall.xyz)-uBall.w);c=mix(c,vec3(.7,.86,.96),f*smoothstep(.3,.6,n+f*.3));
     vec3 col=c*(ambient(N)*1.15+sunCol()*max(dot(N,uSunL),0.)*1.1)+ambient(R)*.10+sunCol()*pow(max(dot(R,uSunL),0.),30.)*.7;gl_FragColor=vec4(tone(col),1.);}`), NL);
  links.frustumCulled = false; links.raycast = none; group.add(links);
  // 一小塊沒什麼力氣的憤怒，從管口掉下來（「通常要嘛動能沒那麼大」）
  const slug = add(new THREE.IcosahedronGeometry(0.13, 1), mat(`varying vec3 vP;void main(){vP=position*9.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec3 vP;uniform float uHot;${LIT}void main(){float n=vn(vP*.9);gl_FragColor=vec4(tone(mix(vec3(.05,.03,.03),EMBER*1.6+SULF*.5,smoothstep(.25,.7,n))*1.1),1.);}`), { visible: false, raycast: none });

  // ── 氣味：帶顆粒的煙（大）與粉（小），平常從地縫慢慢往上飄，吸氣時全部被拉進鼻孔。另外兩小群：管口的一口悶煙、錘旁邊的冰屑 ──
  const KN = phone ? [650, 62, 26, 50] : [1500, 130, 44, 100], NP = KN.reduce((a, b) => a + b);
  const cloudG = new THREE.BufferGeometry(); (() => { const P = [], A = [], seg = CRACKS.flatMap((c) => c.slice(1).map((b, i) => [c[i], b]));
    KN.forEach((n, kind) => { for (let i = 0; i < n; i++) { const [a, b] = seg[Math.floor(r() * seg.length)], t = r(); P.push(a[0] + (b[0] - a[0]) * t, 0.1, a[1] + (b[1] - a[1]) * t); A.push(r(), r(), r(), kind); } });
    cloudG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); cloudG.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); cloudG.boundingSphere = new THREE.Sphere(new V3(0, 3, 0), 10); })();
  const cloud = new THREE.Points(track(cloudG), mat(`attribute vec4 aA;uniform float uFlow,uSuck,uScale,uFrost;uniform vec4 uMuz,uBall;varying vec4 vC;varying vec2 vK;${LIT}
    void main(){vec3 s=position,p;float a,sz,k=aA.w,z=aA.z;
     if(k<1.5){float u=fract(aA.x+uFlow*(.75+.5*aA.y));vec3 j=vec3(sin(aA.x*57.+uT*.5),sin(aA.y*71.+uT*.43),sin(z*83.+uT*.37));
      // 平常：往上飄、慢慢散開
      vec3 pi=s+vec3(j.x*.5*u-.45*u*u,u*(1.2+2.2*aA.y),j.z*.45*u+.15*u*u);
      // 吸氣：先抬起來，越來越快地衝進鼻孔
      float v=u*u*1.3,sd=aA.y>.5?1.:-1.;vec3 e=vec3(sd*.95,1.02,2.1)+j*vec3(.32,.36,.1),c=mix(s,e,.4)+vec3(0.,1.0+.9*z,.5)+j*.35;float w=min(v,1.);
      vec3 pb=mix(mix(s,c,w),mix(c,e,w),w)+vec3(0.,.12,-2.4)*max(v-1.,0.);
      p=mix(pi,pb,uSuck);float big=step(.5,k);
      a=mix(sin(3.14159*u)*mix(.75,.21,big),smoothstep(0.,.08,u)*smoothstep(1.,.88,u)*mix(1.,.62,big),uSuck);
      sz=big>.5?mix(.42+.85*u,.7-.35*w,uSuck)*(.7+.6*z):(.015+.026*z*z)*(1.+uSuck*.3);
      float g=mix(u*.42+z*.18,w*.62+z*.12,uSuck);vC=vec4(dirty(g*.8),a);}
     else if(k<2.5){float t=uMuz.w;float g=aA.x*6.2832,rr=(.10+.42*sqrt(max(t,0.)))*(.5+.6*aA.y);p=uMuz.xyz+vec3(cos(g)*rr,.1+.55*z*(1.-exp(-t*2.5))+.18*t,sin(g)*rr);a=t<0.?0.:.55*exp(-t*1.1)*smoothstep(0.,.08,t);sz=.22+.35*sqrt(max(t,0.));vC=vec4(dirty(.35+.4*z)*.8,a);}
     else{float u=fract(aA.x+uT*.16),y=aA.y*2.-1.,g=z*6.2832,q=sqrt(1.-y*y);p=uBall.xyz+vec3(cos(g)*q,y,abs(sin(g))*q*1.2)*(uBall.w*1.1+u*.7)+vec3(0.,-.5*u*u,1.1*u);a=uFrost*sin(3.14159*u)*.9;sz=.03+.03*aA.y;vC=vec4(.75,.9,1.,a);}
     vK=vec2(k,aA.x);vec3 up=vec3(0.,1.,0.);vC.rgb*=ambient(up)*1.25+sunCol()*.95+EMBER*.12*glowK();
     vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float px=sz*uScale/max(-m.z,.05);
     // 貼到鏡頭前的煙淡掉；太小的粉至少一個像素、改成變淡
     vC.a*=smoothstep(.3,1.6,-m.z);if(px<1.6){vC.a*=px/1.6;px=1.6;}gl_PointSize=min(px,260.);if(vC.a<.004)gl_Position=vec4(2.,2.,2.,1.);}`, `varying vec4 vC;varying vec2 vK;${LIT}
    void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;float a=vC.a;
     if(vK.x>.5&&vK.x<2.5){float n=vn(vec3(q*1.9+vK.y*40.,uT*.25));a*=smoothstep(1.,.05,d+(n-.5)*1.1);float g=h1(vec3(floor(gl_FragCoord.xy*.7),floor(uT*8.)));a*=.5+1.1*g*g;}   // 髒：顆粒打在煙上
     else a*=smoothstep(1.,.5,d);
     gl_FragColor=vec4(tone(vC.rgb),min(a,1.));}`, { transparent: true, depthWrite: false })); cloud.renderOrder = 5; cloud.raycast = none; group.add(cloud);

  // ── 路人：公版火柴人，從鼻子前面走過去、聞到了、停一下、繼續走；頭裡留著一點亮（「但大腦會記得 留意」）──
  const man = (() => {
    const { geo, J } = figure(THREE, 'hoodie', phone ? 1 : 0), PAR = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8], n = geo.attributes.position.count, bo = geo.attributes.aBo, am = geo.attributes.aM, col = new THREE.Color();
    const SI = new Uint8Array(n * 4), SW = new Float32Array(n * 4), C = new Float32Array(n * 3), H = new Float32Array(n), PAL = [BODY_COLOR, '#e8e2d2', '#d8cdb4', '#efeadc', '#2a2b33', '#17161a', '#8a3b1c', '#f2c14e'].map((c) => new THREE.Color(c));
    const bv = new V3(), bq = new THREE.Euler(-0.14, 0, 0), brim = (i) => { bv.fromBufferAttribute(geo.attributes.position, i).sub(new V3(0, HEAD_Y + 0.03, STICK.head * 0.98)).applyEuler(bq).divide(new V3(0.105, 0.009, 0.1)); const l = bv.length(); return l > 0.93 && l < 1.07; };   // 帽簷：stickman.js 的 cap() 裡那片壓扁的球
    for (let i = 0; i < n; i++) { const w = bo.getZ(i) / 255; SI.set([bo.getX(i), bo.getY(i), 0, 0], i * 4); SW.set([1 - w, w, 0, 0], i * 4); col.copy(PAL[am.getX(i)]).multiplyScalar(bo.getW(i) / 255).toArray(C, i * 3); H[i] = bo.getX(i) !== 2 ? 0 : am.getX(i) === 0 ? 1 : am.getX(i) === 6 && !brim(i) ? 2 : 0; }   // aH：1 頭（會亮）、2 帽子（畫花樣；帽簷是素的）
    geo.deleteAttribute('aBo'); geo.deleteAttribute('aM'); geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.setAttribute('aH', new THREE.BufferAttribute(H, 1));
    const m = track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, side: THREE.DoubleSide }));
    m.onBeforeCompile = (s) => { s.uniforms.uMan = U.uMan; s.uniforms.uCap = U.uCap; s.uniforms.uCapCol = { value: new THREE.Color(BODY_COLOR) }; s.vertexShader = 'attribute float aH;varying float vHd,vHt;varying vec3 vCap;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vHd=aH==1.?1.:0.;vHt=aH==2.?1.:0.;vCap=position-vec3(0.,${HEAD_Y.toFixed(4)},0.);vCap.yz=mat2(.995,.0998,-.0998,.995)*vCap.yz;`); s.fragmentShader = 'varying float vHd,vHt;varying vec3 vCap;uniform float uMan;uniform vec3 uCapCol;\n' + CAP_GLSL + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(vHt>.5)diffuseColor.rgb=mix(diffuseColor.rgb,uCapCol,capMark(vCap));').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.52,.03)*vHd*uMan;'); };
    const bones = PAR.map(() => new THREE.Bone()); PAR.forEach((p, i) => { const j = J[i], q = p < 0 ? [0, 0, 0] : J[p]; bones[i].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); if (p >= 0) bones[p].add(bones[i]); });
    const mesh = new THREE.SkinnedMesh(track(geo), m); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.frustumCulled = false; mesh.raycast = none; mesh.scale.setScalar(0.94); group.add(mesh);
    return { mesh, bones, hip: bones[0].position.y, x: -6.4, dir: 1, yaw: Math.PI / 2, ph: 0, walk: 1, stop: 0, wave: 0, sm: 0, look: 0, smelt: 0 };
  })();
  const MAN_Z = 7.1, MAN_X = 7.2;
  function moveMan(dt) {
    const m = man, B = m.bones; m.stop = Math.max(0, m.stop - dt); m.wave = Math.max(0, m.wave - dt); m.smelt = Math.max(0, m.smelt - dt);
    const go = m.stop > 0 || m.wave > 0 ? 0 : 1; m.walk += (go - m.walk) * Math.min(1, dt * 7);
    if (m.x * m.dir > MAN_X) m.dir = -m.dir;
    const want = m.wave > 0 ? 0.35 : m.dir > 0 ? Math.PI / 2 : -Math.PI / 2; m.yaw += (want - m.yaw) * Math.min(1, dt * 5); const facing = Math.max(0, Math.sin(m.yaw) * m.dir);
    const sp = 0.98 * m.walk * facing; m.x += m.dir * sp * dt; m.ph += (sp * dt) / 1.06 * TAU;
    const w = m.walk * facing, s = Math.sin(m.ph), c = Math.cos(m.ph), sm = (m.sm += ((m.smelt > 0 && m.wave <= 0 ? 1 : 0) - m.sm) * Math.min(1, dt * 9)), wv = ss(0, 0.4, m.wave) , t = U.uT.value;
    m.mesh.position.set(m.x, -0.012, MAN_Z); m.mesh.rotation.y = m.yaw;
    const toNose = clamp(Math.atan2(-m.x, -MAN_Z) - m.yaw + TAU * 2, 0, TAU * 3); let look = ((toNose + Math.PI) % TAU) - Math.PI; look = clamp(look, -1.1, 1.1);
    B[0].position.y = m.hip - 0.022 * w * Math.abs(s); B[0].rotation.set(0.03 * w - 0.10 * sm, 0.06 * w * s, 0); B[1].rotation.set(0.05 * w - 0.20 * sm, -0.12 * w * s, 0.012 * Math.sin(t * 1.3));
    m.look += ((sm > 0.3 ? look * 0.75 : 0) - m.look) * Math.min(1, dt * 4); B[2].rotation.set(0.02 + 0.10 * sm, m.look + 0.06 * Math.sin(t * 0.5), 0);
    B[7].rotation.x = -0.39 * w * s; B[8].rotation.x = 0.39 * w * s; B[9].rotation.x = w * (0.12 + 0.62 * Math.max(0, c)); B[10].rotation.x = w * (0.12 + 0.62 * Math.max(0, -c));
    // 手：走路擺動；聞到時一隻手捂到臉前；被點到時揮手
    B[3].rotation.set(0.36 * w * s, 0, 0.2); B[4].rotation.set(lerp(-0.36 * w * s, -1.25, sm), 0, lerp(-0.2, 0.32, sm));   // 手臂張開一點，不會穿過背帶
    B[5].rotation.x = -0.28 * w - 0.08; B[6].rotation.set(lerp(-0.28 * w - 0.08, -1.95, sm), 0, lerp(0, 0.25, sm));
    if (wv > 0) { B[3].rotation.set(lerp(B[3].rotation.x, -0.25, wv), 0, lerp(0.2, 2.45, wv)); B[5].rotation.set(lerp(B[5].rotation.x, 0, wv), 0, wv * (0.45 + 0.4 * Math.sin(t * 9))); }
    U.uMan.value += ((m.smelt > 0 ? 1.1 : 0.0) - U.uMan.value) * Math.min(1, dt * (m.smelt > 0 ? 4 : 0.12));
  }

  // ── 一輪 ──
  let clock = 0, cur = 0, out = 0, say = '憤怒聞起來有硫磺混著鐵的味道', again = false, memT = 0, shots = 1, muzT = -1;
  const S = { b: 0, rad: 0.2, spin: 0, slugT: -1 }, slugP = new V3(), mB = new THREE.Matrix4(), dm = new THREE.Matrix4(), dq = new THREE.Quaternion(), dv = new V3(), ds = new V3(1, 1, 1), dt3 = new V3(), up = new V3(0, 1, 0), q2 = new THREE.Quaternion(), A0 = new V3(...CHAIN_A), Bp = new V3(...BALL_0), c1 = new V3(), c2 = new V3();
  const LINE = () => [[0, '憤怒聞起來有硫磺混著鐵的味道'], [T.inh - 0.5, '當人聞到時'], [T.hit, '很像憤怒噴衝進了鼻子裡'], [T.swell + 0.9, '然後在鼻腔黏膜冷脹'], [T.spike + 0.2, '帶刺 金屬流星錘'], [T.mem, '但大腦會記得 留意'], [T.mem + 2, '我們還有原始人的記憶'], [T.load, '精神上 憤怒被裝進一根管裡'], [T.tube, TUBES[cur].say], [T.out, OUT[out]], [T.nerve, '又或許 它成了個人病症'], [T.nerve + 2, '已成慣性的神經傳導']];
  const ease = (o, k, v, rate, dt) => { o[k] += (v - o[k]) * (1 - Math.exp(-dt * rate)); };
  function sniff() { if (clock < T.inh - 0.6 || clock > T.nerve) { clock = T.inh - 0.6; events.push({ k: 'inhale' }); } else again = true; }
  function fire(k) { cur = k ?? (cur + 1) % NT; out = shots++ % 3; clock = T.tube - 0.7; }   // 直接跳到「裝進去」；其他東西自己慢慢回到該在的地方
  function cycle(dt) {
    const t0 = clock; clock += dt; const t = clock, hit = (x) => t0 < x && t >= x, span = (a, b, f = 0.4, g = 0.4) => ss(a, a + f, t) * (1 - ss(b - g, b, t));
    if (hit(T.inh - 0.6)) events.push({ k: 'inhale' });
    if (hit(T.inh + 0.12)) events.push({ k: 'chain' });
    if (hit(T.hit)) { events.push({ k: 'slam' }); if (Math.abs(man.x) < 5.5 && man.wave <= 0) man.stop = 2.6; man.smelt = 4.2; }
    if (hit(T.swell)) events.push({ k: 'cold', L: T.mem - T.swell });
    if (hit(T.spike)) events.push({ k: 'spikes' });
    if (hit(T.mem)) events.push({ k: 'drum' });
    if (hit(T.away)) events.push({ k: 'chain', soft: 1 });
    if (hit(T.load)) events.push({ k: 'load' });
    if (hit(T.tube)) events.push({ k: 'rise', k2: cur });
    if (hit(T.out)) { if (out === 1) { muzT = 0; S.slugT = 0; S.land = 0; slugP.copy(muzzle[cur]); events.push({ k: 'puff', x: TUBES[cur].x }); } else events.push({ k: out ? 'divert' : 'click', x: TUBES[cur].x }); }
    if (hit(T.nerve)) events.push({ k: 'nerve' });
    if (t >= T.end) { clock = again ? T.inh - 0.6 : 0; again = false; if (clock) events.push({ k: 'inhale' }); cur = (cur + 1) % NT; out = shots++ % 3; }
    let s = LINE()[0][1]; for (const [a, l] of LINE()) if (clock >= a) s = l; say = s;

    const u = (k) => U[k];
    ease(u('uSuck'), 'value', span(T.inh - 0.35, T.hit + 0.9, 0.35, 0.6), 9, dt); ease(u('uBreath'), 'value', span(T.inh - 0.6, T.swell + 1, 0.4, 1) + 0.12, 5, dt);
    ease(u('uFlare'), 'value', span(T.inh - 0.5, T.swell + 0.4, 0.4, 0.8), 8, dt);
    u('uFlow').value += dt * (reduce ? 0.6 : 1) * lerp(0.085, 0.62, u('uSuck').value);
    // 流星錘：噴衝進來（很快）→ 脹 → 縮回去、掉出來
    const inside = t > T.inh + 0.12 && t < T.away + 0.9 ? 1 : 0; ease(S, 'b', inside, inside ? 13 : 2.6, dt);
    const sw = ss(T.swell, T.mem - 0.3, t) * (1 - ss(T.mem + 1.2, T.away + 0.5, t)); ease(u('uSwell'), 'value', sw, 6, dt); ease(u('uFrost'), 'value', ss(T.swell + 0.2, T.spike, t) * (1 - ss(T.mem + 1.6, T.away + 0.8, t)), 5, dt);
    ease(u('uSpike'), 'value', 0.12 + 0.88 * ss(T.spike - 0.7, T.spike + 0.35, t) * (1 - ss(T.mem + 1.4, T.away + 0.6, t)), 9, dt); ease(u('uHot'), 'value', span(T.away - 0.3, T.load + 0.3, 0.6, 0.5), 6, dt);
    S.rad = 0.2 + 0.31 * u('uSwell').value;
    ease(u('uMem'), 'value', span(T.mem, T.load + 0.6, 0.8, 1.4), 5, dt); memT += dt; if (memT > 0.21) { memT = 0; if (u('uMem').value > 0.08) u('uFrame').value = 1 - u('uFrame').value; }
    // 裝填 → 往上爬 → 三種結果
    for (let k = 0; k < NT; k++) {
      const me = k === cur, ch = u('uCh').value[k], fd = u('uFeed').value[k], pu = u('uPul').value[k];
      fd.x = me ? (t - T.load - 0.1) / 1.4 * 1.25 : -1; ease(fd, 'y', me && t > T.load && t < T.tube + 0.5 ? 1 : 0, 8, dt);
      let h = 0, a = 0;
      if (me && t > T.tube - 0.4) {
        const up1 = ss(T.tube - 0.3, T.out - 0.5, t);
        if (out === 0) { h = 0.66 * up1 + (reduce ? 0 : 0.012 * Math.sin(t * 38) * span(T.out - 0.9, T.out + 0.4)); h *= 1 - 0.9 * ss(T.out + 0.3, T.nerve, t); a = 1 - 0.55 * ss(T.out, T.out + 0.5, t) - 0.45 * ss(T.nerve - 0.6, T.nerve + 0.4, t); }
        else if (out === 1) { h = 0.9 * up1 + 0.12 * ss(T.out - 0.5, T.out, t); a = 1 - ss(T.out, T.out + 0.35, t); }
        else { h = 0.5 * up1 * (1 - ss(T.out - 0.2, T.out + 1.2, t)); a = 1 - ss(T.out + 0.8, T.out + 1.6, t); }
      }
      ch.x = h; ease(ch, 'y', a, 10, dt);
      const p0 = out === 2 ? T.out - 0.1 : T.nerve - 0.4, dur = out === 2 ? 4.6 : 3.4; pu.x = me ? (t - p0) / dur * 1.3 : pu.x + dt * 0.25; ease(pu, 'y', me && t > p0 ? (out === 2 ? 1.25 : 0.7) : 0, me ? 7 : 1.5, dt);
    }
    u('uHabit').value = Math.min(1, u('uHabit').value + (t > T.nerve ? dt * 0.028 : 0));
    if (muzT >= 0) { muzT += dt; if (muzT > 5) muzT = -1; } u('uMuz').value.set(muzzle[cur].x, muzzle[cur].y, muzzle[cur].z, muzT);
    // 掉下來的那一小塊：往上跳一點點就落地，彈兩下、暗掉（slugT 幾秒了、land 第幾秒落地）
    if (S.slugT >= 0) {
      const q = (S.slugT += dt), at = (f) => [slugP.x + 0.55 * f, slugP.z + 1.15 * f], f = S.land ? S.land + 0.25 * (1 - Math.exp(-(q - S.land) * 3)) : q, [x, z] = at(f), gy = groundY(x, z) + 0.1; let y = slugP.y + 1.5 * q - 3.5 * q * q;
      if (S.land || y < gy) { if (!S.land) { S.land = q; events.push({ k: 'plop', x }); } y = gy + 0.3 * Math.abs(Math.sin((q - S.land) * 7)) * Math.exp(-(q - S.land) * 4); }
      slug.visible = lod > 0; slug.position.set(x, y, z); slug.rotation.set(f * 5, f * 3, 0); slug.scale.setScalar(S.land ? Math.max(0.001, 1 - ss(0.6, 2, q - S.land)) : 1); if (S.land && q - S.land > 2) { S.slugT = -1; slug.visible = false; }
    }
  }
  function placeBall(dt) {
    const b = clamp(S.b, 0, 1); Bp.set(lerp(BALL_0[0], BALL_1[0], b), lerp(BALL_0[1], BALL_1[1], b) + 0.55 * Math.sin(b * Math.PI), lerp(BALL_0[2], BALL_1[2], b)); if (b > 0.96) Bp.y += 0.03 * Math.sin(U.uT.value * 1.7);
    U.uBall.value.set(Bp.x, Bp.y, Bp.z, S.rad); S.spin += dt * (0.12 + 9 * Math.abs(b - (S.pb ?? b)) / Math.max(dt, 1e-3) * 0.2); S.pb = b;
    ball.position.copy(Bp); ball.scale.setScalar(S.rad); ball.rotation.set(S.spin * 0.7, S.spin, 0.4); ball.updateMatrix(); ball.material.uniforms.matB.value.copy(ball.matrix);
    // 鏈子：從錘往回量，一節一節排到地縫；多出來的藏在地底
    c1.set(1.5, 0.16, 4.55); c2.set(lerp(1.35, 1.0, b), lerp(0.14, 0.40, b), lerp(3.95, 3.1, b)); const cv = (t, o) => { const i = 1 - t; return o.set(0, 0, 0).addScaledVector(A0, i * i * i).addScaledVector(c1, 3 * i * i * t).addScaledVector(c2, 3 * i * t * t).addScaledVector(Bp, t * t * t); };
    let t = 1 - S.rad * 0.25 * b, n = 0; const pitch = 0.165;
    for (; n < NL && t > 0; n++) {
      cv(t, dv); cv(Math.max(t - 0.02, 0), dt3).sub(dv); const sp = dt3.length() / 0.02 || 1; dt3.normalize(); const gy = groundY(dv.x, dv.z) + 0.035; if (dv.z > 2.75 && dv.y < gy && t > 0.12) dv.y = gy;
      dq.setFromUnitVectors(up, dt3); q2.setFromAxisAngle(up, n % 2 ? Math.PI / 2 : 0); dq.multiply(q2); links.setMatrixAt(n, dm.compose(dv, dq, ds.setScalar(1))); t -= pitch / sp;
    }
    for (; n < NL; n++) links.setMatrixAt(n, dm.makeScale(0, 0, 0)); links.instanceMatrix.needsUpdate = true;
  }

  // ── 遠近分級：2 全部；1 粗的鼻子、沒有煙；0 只剩鼻子、地面、管子（三次繪製）──
  let lod = -1; function setDetail(l) { if (l === lod) return; lod = l; if (l > 0 && !U.uPaint.value) { U.uPaint.value = paint(); U.uCap.value = track(capTexture(THREE)); } nose.geometry = l === 2 && fineG ? fineG : roughG; for (const o of [cry, nerves, ball, links, man.mesh]) o.visible = l > 0; cloud.visible = l === 2; if (l === 0) slug.visible = false; }
  // 走近才切細的鼻子，分很多幀做（每幀約 5 毫秒）
  function refine() { if (fineG) return; if (!job) job = carve(phone ? 0.115 : 0.085, BOX); const t = performance.now(); let s; do { s = job.next(); } while (!s.done && performance.now() - t < 5); if (s.done) { fineG = track(noseGeo(s.value)); fineG.computeBoundingSphere(); job = null; if (lod === 2) nose.geometry = fineG; } }
  setDetail(0); placeBall(0.016); moveMan(0.016);

  const vE = new V3();
  function update(dt, camera) {
    U.uT.value += dt; if (camera) U.uEye.value.copy(group.worldToLocal(vE.copy(camera.position)));
    if (lod === 2) refine(); cycle(dt); if (lod > 0) { placeBall(dt); moveMan(dt); }
  }
  const setLight = (day, dusk, sun, uScale) => { U.uDay.value = day; U.uDusk.value = dusk; U.uSunL.value.copy(sun); U.uScale.value = uScale * scale; };
  const toWorld = (a) => group.localToWorld(new V3(...a));
  // 點到什麼：管子、鼻子、路人（路人當成一根直立的圓柱算）
  const lr = new THREE.Ray(), im = new THREE.Matrix4();
  function pick(rc) {
    const h = rc.intersectObjects([tubes, nose], false)[0]; let best = h ? { d: h.distance, kind: h.object === nose ? 'nose' : 'tube', k: h.object === nose ? -1 : Math.round(tubes.geometry.attributes.aK.getX(h.face.a)) } : null;
    if (lod > 0) { lr.copy(rc.ray).applyMatrix4(im.copy(group.matrixWorld).invert()); const dx = lr.direction.x, dz = lr.direction.z, ox = man.x - lr.origin.x, oz = MAN_Z - lr.origin.z, l2 = dx * dx + dz * dz, t = (ox * dx + oz * dz) / l2, y = lr.origin.y + lr.direction.y * t; if (t > 0 && y > -0.05 && y < 1.7 && Math.hypot(ox - dx * t, oz - dz * t) < 0.32 && (!best || t * scale < best.d)) best = { d: t, kind: 'man', k: -1 }; }
    return best;
  }
  return {
    group, scale, reduce, phone, events, update, setDetail, setLight, toWorld, pick, sniff, fire, U, T, wave() { man.wave = 2.4; },
    begin() { clock = 0; man.x = -3.2; man.dir = 1; man.yaw = Math.PI / 2; man.stop = man.wave = man.smelt = 0; },   // 進入時從頭聞一次，路人剛好走到鼻子前面
    get say() { return say; }, get cur() { return cur; }, get clock() { return clock; }, set clock(v) { clock = v; }, get fine() { return !!fineG; },
    dispose() { for (const o of trash) o.dispose(); cry.dispose(); links.dispose(); man.mesh.skeleton.dispose(); group.removeFromParent(); },
  };
}
