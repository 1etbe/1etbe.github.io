// 瑪西亞斯 · 本體（不碰 DOM 介面）：一棵松樹、倒吊著吹奧洛斯管的半人羊、阿波羅、最後長出來的月白階梯
//   const m = createMarsyas(THREE, { scale, skyGLSL, shared })
//   m.group：放進場景（作品座標是公尺：地面 y = 0，樹高約 6.5、阿波羅約 2.3，正面朝 +z）
//   每幀：const ev = m.step(dt)（段落的時間軸，回傳這一幀發生的事給聲音用）→ m.update(dt, camera)；m.hour 是這一刻該是幾點
//   m.setStage(0–3)：0＝沒進入（m.idle(幾點) 決定樣子）；1 倒置的極限、2 掃描、3 幻日階梯
//   m.setDetail(0–2) 遠近分級；m.setLight(day, pointScale)
// 風格：Neo classical（白大理石像、凹槽柱、月桂、金）＋一點 Holographic iridescence（膠卷、幻日、鑽石塵）
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PARTS, PIPES, A_HEAD, A_HAND, A_EYES } from './figures.js?v=__BUILD__';
import { carve } from './sdf.js?v=__BUILD__';
import { sunriseHour } from '../../sun.js?v=__BUILD__';

// ── 位置（作品座標）──
const KNOT = [0.25, 4.05, 0.05], HOOF = 3.3;                     // 繩子綁在樹枝上的點、蹄子的高度
const APOLLO = [2.5, 0.32, -0.75], AROT = Math.atan2(KNOT[0] - APOLLO[0], KNOT[2] - APOLLO[2]);   // 站在石座上，面向樹上的人
const N = 33;                                                    // 3：33 → 33 階
const STEP_H = 0.225, STEP_D = 0.31;
export const STROKES = 9;                                        // 掃幾次掃完
const SCAN0 = -0.06, SCAN1 = 2.06;                               // 掃描線在身上的範圍（從蹄尖到髮梢）
// 每一段的時間（幾點）：白天比賽完、今天日落前 45 分鐘 → 日落後兩小時 → 3：33
export const HOURS = [null, 24 - sunriseHour() - 0.75, 24 - sunriseHour() + 2, 27.55];

// 鏡頭（作品座標）：t 看哪裡、p 從哪裡看
export const VIEWS = {
  1: (pt) => (pt ? { t: [1.12, 2.35, 0], p: [0.75, 2.5, 9.9] } : { t: [0.7, 2.12, -0.1], p: [-0.1, 2.05, 5.2] }),
  2: (pt) => (pt ? { t: [1.4, 2.0, -0.2], p: [-0.3, 2.1, 8.0] } : { t: [0.82, 2.08, -0.25], p: [-1.0, 1.85, 4.6] }),
  3: (pt) => (pt ? { t: [1.25, 2.95, -2.2], p: [-0.6, 1.2, 7.0] } : { t: [0.95, 2.75, -2.2], p: [-0.9, 1.25, 5.6] }),
  head: () => ({ t: [0.22, 1.83, 0.12], p: [-0.3, 1.98, 1.75] }),
};

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 階梯的路線：從他吊著的地方往右後方走，再慢慢彎回來、一路走到月亮那邊
const STAIR = (() => {
  const P = []; let x = 0.42, z = -0.42;
  for (let k = 0; k <= N; k++) { const h = 0.66 - 1.25 * ss(3, 30, k) + 0.1 * Math.sin(k * 0.5); P.push({ x, y: 0.13 + k * STEP_H, z, h }); x += Math.sin(h) * STEP_D; z -= Math.cos(h) * STEP_D; }
  return P;
})();
export const stairAt = (k) => { const a = clamp(k, 0, N), i = Math.min(N - 1, Math.floor(a)), f = a - i, p = STAIR[i], q = STAIR[i + 1]; return [p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f, p.z + (q.z - p.z) * f, p.h + (q.h - p.h) * f]; };

const NOISE = /* glsl */`
float mh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float mn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(mh(i),mh(i+vec3(1,0,0)),f.x),mix(mh(i+vec3(0,1,0)),mh(i+vec3(1,1,0)),f.x),f.y),mix(mix(mh(i+vec3(0,0,1)),mh(i+vec3(1,0,1)),f.x),mix(mh(i+vec3(0,1,1)),mh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float mf(vec3 p){return mn(p)*.5+mn(p*2.1+3.)*.27+mn(p*4.3+7.)*.15+mn(p*8.7)*.08;}
vec3 irid(float t){return .5+.5*cos(6.28318*(t+vec3(0.,.33,.67)));}
`;

export function createMarsyas(THREE, opts = {}) {
  const V3 = THREE.Vector3, scale = opts.scale ?? 1, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 手機（和草一樣的判斷）：網格粗一點、粒子少、毛只有幾層
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const group = new THREE.Group(); group.scale.setScalar(scale);
  const rnd = mulberry(1), geos = [], mats = [];
  const keep = (g) => (geos.push(g), g), keepM = (m) => (mats.push(m), m);
  const toWorld = (a) => group.localToWorld(new V3(...a));
  const noPick = (o) => { o.raycast = () => {}; return o; };      // 點選另外用幾個看不見的簡單形狀（picks）

  // ── 共用的 uniform：L＝阿波羅手上的光（點光，世界座標）、M＝月光（方向光）──
  const U = {
    uT: { value: 0 }, uLP: { value: new V3() }, uLC: { value: new THREE.Color(0, 0, 0) }, uMD: { value: new V3(-0.3, 0.8, 0.12).normalize() }, uMC: { value: new THREE.Color(0, 0, 0) },
    uS: { value: scale }, uSun: opts.shared.uSun, uDay: opts.shared.uDay, uDusk: opts.shared.uDusk,
  };
  const LAMPS = /* glsl */`
uniform vec3 uLP,uLC,uMD,uMC;uniform float uS;
vec3 lamps(vec3 P,vec3 n,vec3 V,float gloss){vec3 t=(uLP-P)/uS;float d=length(t);t/=d+1e-4;float a=smoothstep(.15,1.7,d)/(1.+d*d*.09);   // 光離手很近的地方不要燒白
 vec3 h=normalize(t+V),hm=normalize(uMD+V);
 return uLC*a*(max(dot(n,t),0.)+gloss*1.6*pow(max(dot(n,h),0.),60.))+uMC*(max(dot(n,uMD)*.75+.25,0.)+gloss*1.2*pow(max(dot(n,hm),0.),50.));}
`;

  // ── 石材：aW = (黑石, 金, 毛, 明暗)。白大理石帶灰脈、黑大理石帶金脈、金屬反射世界的天空 ──
  // kind：'' 柱子與石座；'cut' 阿波羅（uCut 以下換成西裝）；'scan' 瑪西雅斯（掃過的地方只剩一層一層的切片線）
  function stone(kind, extra = {}) {
    const m = keepM(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, side: kind === 'scan' ? THREE.DoubleSide : THREE.FrontSide }));
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, extra);
      sh.vertexShader = 'attribute vec4 aW;varying vec4 vW;varying vec3 vO,vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=aW;vO=position;vP=(modelMatrix*vec4(position,1.)).xyz;');
      sh.fragmentShader = 'varying vec4 vW;varying vec3 vO,vP;uniform float uT;\n' + NOISE + opts.skyGLSL + LAMPS +
        (kind === 'cut' ? 'uniform float uCut,uSide;\n' : kind === 'scan' ? 'uniform float uScan,uGhost;\n' : '') +
        sh.fragmentShader.replace('#include <color_fragment>', /* glsl */`
 ${kind === 'cut' ? 'if((vO.y-uCut)*uSide<0.)discard;' : ''}
 ${kind === 'scan' ? `float done=step(vO.y,uScan),line=0.;
 if(done>.5){float f=fract(vO.y*46.),w=fwidth(vO.y*46.);line=1.;if(f>max(.2,min(w*1.2,.85))||mh(floor(vP*90.))>uGhost)discard;}` : ''}
 vec3 q=vO*${kind ? '3.1' : '1.35'};float wq=mf(q+2.);
 float v1=pow(1.-abs(2.*mn(q*1.4+wq*3.5)-1.),14.),v2=pow(1.-abs(2.*mn(q*3.3+wq*4.+9.)-1.),18.);
 vec3 white=mix(vec3(.9,.885,.845),vec3(.97,.96,.93),wq);white=mix(white,vec3(.5,.51,.54),v1*.36+v2*.14);
 ${kind ? '' : 'white=mix(white,vec3(.5,.49,.4),smoothstep(.5,.75,mf(vP*.8))*.45);'}
 vec3 black=mix(vec3(.02,.021,.026),vec3(.052,.052,.06),wq);black=mix(black,vec3(.85,.62,.28),v1*.5*smoothstep(.45,.6,wq)+v2*.14);
 vec3 fur=mix(vec3(.2,.145,.105),vec3(.42,.33,.25),mf(vO*vec3(34.,9.,34.)));
 vec3 base=mix(mix(white,black,vW.x),fur,vW.z);base=mix(base,vec3(.8,.52,.17),vW.y);
 float ao=vW.w;diffuseColor.rgb=base*mix(.32,1.,ao)*mix(vec3(1.),vec3(1.05,.98,.9),1.-ao);`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.16,vW.x),.95,vW.z);roughnessFactor=mix(roughnessFactor,.3,vW.y);')
          .replace('#include <emissivemap_fragment>', /* glsl */`{
 vec3 Nw=inverseTransformDirection(normal,viewMatrix),Vw=normalize(cameraPosition-vP);
 float fr=pow(1.-max(dot(Nw,Vw),0.),4.);
 vec3 R=reflect(-Vw,Nw);float gl=(1.-vW.z)*mix(.35,1.,max(vW.x,vW.y));
 vec3 en=pow(skyCol(normalize(vec3(R.x,abs(R.y)+.02,R.z))),vec3(2.2))*mix(.25,1.,smoothstep(-.15,.12,R.y));
 vec3 F=mix(vec3(.03+.3*fr),vec3(.05+.5*fr),vW.x);F=mix(F,vec3(.95,.66,.27),vW.y)*(1.-vW.z);
 totalEmissiveRadiance+=en*F*ao+lamps(vP,Nw,Vw,gl)*diffuseColor.rgb*mix(1.,.8,vW.y)+uLC*.02*fr;
 ${kind === 'cut' ? 'totalEmissiveRadiance+=vec3(1.,.72,.3)*3.*exp(-abs(vO.y-uCut)*70.);' : ''}
 ${kind === 'scan' ? `float e=vO.y-uScan;
 if(done>.5){diffuseColor.rgb=vec3(0.);float g=exp(e*3.5);totalEmissiveRadiance=mix(vec3(.62,.66,.8)*.5+irid(vO.y*.9+vP.x*.4+fr)*.2,vec3(1.,.82,.45)*1.7,g)*(.35+.65*uGhost)*(gl_FrontFacing?1.:.45);}
 else totalEmissiveRadiance+=(vec3(1.,.8,.42)*2.4*exp(-e*75.)+vec3(.7,.04,.05)*.55*exp(-e*17.)*mn(vO*70.))*step(${(SCAN0 + 0.02).toFixed(3)},uScan);` : ''}
}
#include <emissivemap_fragment>`);
    };
    m.customProgramCacheKey = () => 'marsyas-stone-' + kind;
    return m;
  }

  // ── 三尊像：遠看用粗網格（格子 3.6 公分），走近（want）才分好幾幀切細的，切完直接換上 ──
  const cutU = { uCut: { value: SCAN0 } }, scanU = { uScan: { value: SCAN0 }, uGhost: { value: 1 } };
  const figs = {
    marsyas: { mat: stone('scan', scanU) },
    apolloA: { mat: stone('cut', { ...cutU, uSide: { value: 1 } }) },
    apolloB: { mat: stone('cut', { ...cutU, uSide: { value: -1 } }) },
  };
  const apollo = new THREE.Group(); apollo.position.set(...APOLLO); apollo.rotation.y = AROT; group.add(apollo);
  const pivot = new THREE.Group(); pivot.position.set(...KNOT); group.add(pivot);
  const hang = new THREE.Group(); hang.rotation.z = Math.PI; hang.rotation.y = -0.18; hang.position.y = HOOF - KNOT[1]; pivot.add(hang);   // 整個人倒過來
  for (const k in figs) { const f = figs[k]; f.mesh = noPick(new THREE.Mesh(new THREE.BufferGeometry(), f.mat)); f.mesh.visible = false; (k === 'marsyas' ? hang : apollo).add(f.mesh); }
  function* build(k, h) {
    const o = { pos: [], nor: [], w: [], idx: [] }, P = PARTS[k], mod = (figs[k].model ||= P.make());
    for (const [b, m] of P.boxes) yield* carve(mod, b, h * (h > 0.03 ? Math.max(m, 0.55) : m), o);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3));
    g.setAttribute('aW', new THREE.Uint8BufferAttribute(o.w, 4, true)); g.setIndex(o.idx); g.computeBoundingSphere();
    return g;
  }
  const FINE = phone ? 0.0185 : 0.0138;
  let job = null, want = 0;                                   // want：0 只要粗的、1 要細的
  const queue = [['marsyas', 0], ['apolloA', 0], ['apolloB', 0], ['marsyas', 1], ['apolloA', 1], ['apolloB', 1]];
  let lastT = 0;
  function work(ms) {                                         // 每幀最多花 ms 毫秒刻石頭（本來就慢的機器，最多用掉一幀的三成）
    const t0 = performance.now(), end = t0 + Math.max(ms, Math.min(45, (t0 - lastT) * 0.3)); lastT = t0;
    while (performance.now() < end) {
      if (!job) { if (!queue.length || queue[0][1] > want) return; const [k, fine] = queue.shift(); job = { k, fine, it: build(k, fine ? FINE : 0.036) }; }
      const r = job.it.next(); if (!r.done) continue;
      const f = figs[job.k]; if (job.fine) f.hi = r.value; else f.lo = r.value;
      f.mesh.geometry = f.hi || f.lo; f.ready = true;
      if (job.k === 'marsyas' && (job.fine || !morph.ready)) morph.fill(r.value);
      job = null;
    }
  }

  // ── 柱子、石座、散落的石板、靠在石座旁的里拉琴（全部合成一個網格）──
  const parts = [];
  const put = (g, w = [0, 0, 0], ao = 1) => {                 // 補上 aW；ao 可以是 (x, y, z) => 0–1
    if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, a = new Uint8Array(p.count * 4);
    for (let i = 0; i < p.count; i++) a.set([w[0] * 255, w[1] * 255, w[2] * 255, 255 * (typeof ao === 'function' ? clamp(ao(p.getX(i), p.getY(i), p.getZ(i))) : ao)], i * 4);
    g.deleteAttribute('uv'); g.setAttribute('aW', new THREE.BufferAttribute(a, 4, true)); return g;
  };
  function drum(x, z, r, h, { flutes = 18, broken = 0, seed = 1, y0 = 0 } = {}) {   // 有凹槽的柱身；broken＝斷口的高低差
    const seg = flutes * (phone ? 3 : 4), rows = Math.max(2, Math.ceil(h / 0.5)), P = [], I = [], A = [];
    const top = (a) => h - broken * (0.5 + 0.5 * Math.sin(a * 2 + seed) * Math.cos(a * 3.3 + seed * 2) + 0.18 * Math.sin(a * 9 + seed));
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
      const a = i / seg * TAU, t = j / rows, c = Math.abs(Math.sin(a * flutes / 2)), R = r * (1 - 0.16 * t * Math.min(1, h / 4)) * (0.93 + 0.07 * (1 - Math.pow(c, 0.7)));
      P.push(x + Math.cos(a) * R, y0 + top(a) * t, z + Math.sin(a) * R); A.push(0.55 + 0.45 * (1 - c));
      if (j < rows && i < seg) { const o = j * (seg + 1) + i; I.push(o, o + seg + 1, o + 1, o + 1, o + seg + 1, o + seg + 2); }
    }
    const c0 = P.length / 3; P.push(x, y0 + h - broken * 0.6, z); A.push(1);
    for (let i = 0; i < seg; i++) { const o = rows * (seg + 1); I.push(o + i, c0, o + i + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const a = new Uint8Array(A.length * 4); A.forEach((v, i) => a.set([0, 0, 0, v * 255], i * 4)); g.setAttribute('aW', new THREE.BufferAttribute(a, 4, true));
    return g.toNonIndexed();
  }
  const bx = (x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateX(rx); g.rotateZ(rz); g.rotateY(ry); g.translate(x, y, z); return put(g); };
  const cyl = (x, y, z, r0, r1, h, n = 28) => { const g = new THREE.CylinderGeometry(r1, r0, h, n); g.translate(x, y + h / 2, z); return put(g); };
  const column = (x, z, h, whole, seed) => {
    parts.push(bx(x, 0.07, z, 0.92, 0.2, 0.92, seed), cyl(x, 0.17, z, 0.4, 0.37, 0.1), drum(x, z, 0.32, h, { broken: whole ? 0 : 0.5, seed, y0: 0.26 }));
    if (whole) parts.push(cyl(x, h + 0.26, z, 0.285, 0.44, 0.17), bx(x, h + 0.5, z, 0.98, 0.15, 0.98));
  };
  column(-3.75, -2.7, 2.6, false, 1); column(-1.5, -4.7, 4.1, true, 2); column(4.35, -4.3, 4.1, true, 3); column(5.75, -1.9, 4.1, true, 4); column(-4.7, 0.5, 0.95, false, 5);
  { // 兩根柱子上的橫樑（楣樑＋三道線腳）
    const a = [4.35, -4.3], b = [5.75, -1.9], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    parts.push(bx(mx, 4.86, mz, L + 1.0, 0.36, 0.7, ry), bx(mx, 5.1, mz, L + 1.12, 0.1, 0.82, ry), bx(mx, 5.27, mz, L + 1.06, 0.24, 0.66, ry), bx(mx, 5.45, mz, L + 1.3, 0.12, 0.98, ry));
  }
  { const g = drum(0, 0, 0.3, 1.15, { broken: 0.12, seed: 7 }); g.rotateZ(Math.PI / 2 - 0.05); g.rotateY(0.5); g.translate(4.9, 0.28, 1.5); parts.push(g); const g2 = drum(0, 0, 0.3, 0.6, { broken: 0.16, seed: 9 }); g2.rotateX(0.16); g2.translate(3.95, -0.04, 2.35); parts.push(g2); }
  parts.push(cyl(APOLLO[0], 0, APOLLO[2], 0.66, 0.64, 0.12, 40), cyl(APOLLO[0], 0.12, APOLLO[2], 0.54, 0.53, 0.16, 40), cyl(APOLLO[0], 0.28, APOLLO[2], 0.6, 0.6, APOLLO[1] - 0.28, 40));   // 阿波羅的石座
  for (let i = 0; i < 15; i++) {                              // 半埋在草裡的石板
    const a = rnd() * TAU, r = 1.1 + 2.7 * Math.sqrt(rnd()), n = 5 + Math.floor(rnd() * 3), w = 0.3 + rnd() * 0.34, g = new THREE.CylinderGeometry(w * 0.97, w, 0.07, n);
    g.scale(1, 1, 0.65 + rnd() * 0.5); g.rotateY(rnd() * TAU); g.rotateX((rnd() - 0.5) * 0.05); g.translate(0.7 + Math.cos(a) * r, 0.008 + rnd() * 0.012, 0.1 + Math.sin(a) * r * 0.85); parts.push(put(g, [0, 0, 0], 0.86));
  }
  // 粗細會變的管子（樹幹、繩子、琴臂、笛管）
  function tube(pts, r0, r1, seg = 24, rad = 8, bump = 0, pow = 1) {
    const cv = new THREE.CatmullRomCurve3(pts.map((p) => new V3(...p))), fr = cv.computeFrenetFrames(seg, false), P = [], I = [], q = new V3();
    for (let j = 0; j <= seg; j++) {
      const t = j / seg, c = cv.getPointAt(t), r = r0 + (r1 - r0) * Math.pow(t, pow);
      for (let i = 0; i <= rad; i++) { const a = i / rad * TAU, b = 1 + bump * (Math.sin(a * 3 + j * 0.5) * 0.5 + Math.sin(a * 5 - j * 1.1) * 0.35 + Math.sin(j * 1.7 + a) * 0.3); q.copy(c).addScaledVector(fr.normals[j], Math.cos(a) * r * b).addScaledVector(fr.binormals[j], Math.sin(a) * r * b); P.push(q.x, q.y, q.z); if (j < seg && i < rad) { const o = j * (rad + 1) + i; I.push(o, o + 1, o + rad + 1, o + 1, o + rad + 2, o + rad + 1); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  }
  { // 里拉琴：兩根彎角、橫桿、琴身、七根弦
    const L = [], G = [0, 1, 0];
    for (const s of [-1, 1]) L.push(put(tube([[s * 0.1, 0.12, 0], [s * 0.2, 0.28, 0], [s * 0.17, 0.46, 0], [s * 0.21, 0.62, 0]], 0.026, 0.016, 14, 8), G));
    L.push(put(tube([[-0.26, 0.55, 0], [0, 0.555, 0], [0.26, 0.55, 0]], 0.014, 0.014, 6, 8), G));
    const b = new THREE.SphereGeometry(0.15, 18, 12); b.scale(1, 0.72, 0.42); b.translate(0, 0.1, 0); L.push(put(b, G, 0.9));
    for (let i = -3; i <= 3; i++) { const g = new THREE.CylinderGeometry(0.0028, 0.0028, 0.42, 4); g.rotateZ(-i * 0.02); g.translate(i * 0.022, 0.345, 0.02); L.push(put(g, G)); }
    for (const g of L) { g.rotateX(-0.3); g.rotateY(-0.35); g.translate(APOLLO[0] + 0.32, 0.03, APOLLO[2] + 0.86); parts.push(g); }
  }
  const ruins = noPick(new THREE.Mesh(keep(mergeGeometries(parts)), stone(''))); parts.forEach((g) => g.dispose()); group.add(ruins);

  // ── 松樹：樹幹與枝（起伏的樹皮）、一團一團的樹冠（遠看是墨綠的團，走近才有一撮一撮的針葉）──
  const PADS = [[2.0, 4.72, -0.05, 1.05, 0.36, 0.85], [0.85, 4.62, 0.1, 0.8, 0.3, 0.7], [-0.75, 6.2, -0.5, 1.55, 0.5, 1.3], [-2.45, 5.05, -0.75, 1.1, 0.4, 1.0], [-3.2, 4.1, 0.05, 0.95, 0.34, 0.85], [0.1, 5.45, -1.25, 1.15, 0.4, 0.95], [-1.95, 5.75, 0.25, 0.95, 0.36, 0.85], [0.75, 5.75, -0.35, 0.95, 0.34, 0.8]];
  const bark = [
    tube([[-1.95, -0.1, -0.5], [-1.85, 0.6, -0.42], [-1.7, 1.5, -0.35], [-1.32, 2.5, -0.55], [-1.08, 3.4, -0.42], [-1.25, 4.6, -0.6], [-0.85, 5.95, -0.5]], 0.34, 0.08, phone ? 34 : 54, phone ? 10 : 16, 0.13, 0.8),
    tube([[-1.1, 3.25, -0.45], [-0.55, 3.8, -0.2], [KNOT[0], KNOT[1] + 0.02, KNOT[2]], [1.1, 4.06, 0.12], [1.95, 4.55, -0.05]], 0.16, 0.045, 26, 10, 0.1),
    tube([[-1.35, 2.45, -0.5], [-2.2, 3.2, -0.25], [-3.15, 3.95, 0.05]], 0.12, 0.035, 16, 8, 0.1), tube([[-1.2, 4.3, -0.55], [-1.9, 4.7, -0.7], [-2.5, 4.95, -0.75]], 0.09, 0.03, 12, 7, 0.1),
    tube([[-1.15, 4.0, -0.5], [-0.5, 4.8, -0.95], [0.15, 5.35, -1.25]], 0.1, 0.03, 12, 7, 0.1), tube([[-1.15, 4.9, -0.58], [-1.6, 5.3, -0.1], [-1.95, 5.65, 0.25]], 0.07, 0.025, 10, 7, 0.1), tube([[0.5, 4.06, 0.09], [0.75, 4.35, 0.1], [0.85, 4.55, 0.1]], 0.05, 0.02, 6, 6), tube([[-1.05, 5.2, -0.55], [-0.1, 5.4, -0.4], [0.75, 5.68, -0.35]], 0.07, 0.025, 12, 7, 0.1),
    ...[[-1.95, 0.9], [-1.4, 0.5], [-2.35, -0.6], [-1.7, -1.35]].map(([x, z], i) => tube([[-1.88, 0.22, -0.46], [(x - 1.88) / 2, 0.1, (z - 0.46) / 2], [x, -0.06, z]], 0.17, 0.04, 8, 7, 0.12)),
  ].map((g) => put(g, [0, 0, 0], (x, y) => 0.55 + 0.45 * ss(0, 0.5, y) * (1 - 0.35 * ss(3.8, 4.6, y))));
  for (const [x, y, z, a, b, c] of PADS) {
    const g = new THREE.IcosahedronGeometry(1, phone ? 2 : 3), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), n = 0.86 + 0.2 * Math.sin(X * 5 + x * 3) * Math.sin(Z * 6 + z * 7) + 0.1 * Math.sin(X * 11 + Z * 13); p.setXYZ(i, x + X * a * n, y + (Y < 0 ? Y * 0.45 : Y) * b * n, z + Z * c * n); const l = Math.hypot(X / a, Y / b, Z / c); g.attributes.normal.setXYZ(i, X / a / l, Y / b / l, Z / c / l); }
    bark.push(put(g, [1, 0, 0], (_, Y) => 0.35 + 0.65 * ss(y - b * 0.4, y + b * 0.8, Y)));
  }
  const treeMat = keepM(new THREE.MeshStandardMaterial({ roughness: 1 }));
  const leafTone = 'vec3 leaf(float h,float r){return mix(vec3(.024,.058,.034),mix(vec3(.05,.13,.055),vec3(.12,.21,.075),r),h);}\n';
  treeMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec4 aW;varying vec4 vW;varying vec3 vO,vP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=aW;vO=position;vP=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = 'varying vec4 vW;varying vec3 vO,vP;\n' + NOISE + LAMPS + leafTone + sh.fragmentShader.replace('#include <color_fragment>', /* glsl */`
 float n=mf(vO*vec3(9.,2.6,9.)),cr=pow(1.-abs(2.*mn(vO*vec3(7.,2.2,7.)+n*2.)-1.),3.);
 vec3 bk=mix(vec3(.23,.15,.1),vec3(.42,.29,.2),n);bk=mix(bk,vec3(.055,.035,.028),cr*.85);
 diffuseColor.rgb=mix(bk*vW.w,leaf(.25+vW.w*.6,mf(vO*vec3(16.,9.,16.)))*(.5+.5*vW.w),vW.x);`)
      .replace('#include <emissivemap_fragment>', '{vec3 Nw=inverseTransformDirection(normal,viewMatrix);totalEmissiveRadiance+=lamps(vP,Nw,normalize(cameraPosition-vP),0.)*diffuseColor.rgb;}\n#include <emissivemap_fragment>');
  };
  treeMat.customProgramCacheKey = () => 'marsyas-tree';
  const tree = noPick(new THREE.Mesh(keep(mergeGeometries(bark)), treeMat)); bark.forEach((g) => g.dispose()); group.add(tree);
  // 針葉：一撮 11 根細三角形，全部一次繪製
  const tuft = new THREE.InstancedBufferGeometry(); geos.push(tuft);
  {
    const P = [], T = [], r = mulberry(5);
    for (let i = 0; i < 11; i++) { const a = i * 2.4, s = 0.25 + 0.75 * Math.sqrt(i / 11), d = [Math.cos(a) * s, 0.8 - 0.4 * s, Math.sin(a) * s], w = 0.04, px = -Math.sin(a) * w, pz = Math.cos(a) * w; P.push(px, 0, pz, -px, 0, -pz, d[0], d[1], d[2]); T.push(0, 0, 1); }
    tuft.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); tuft.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
    const A = [], B = [], tot = PADS.reduce((s, p) => s + p[3] * p[5], 0), NT = phone ? 1300 : 3400;
    for (const [x, y, z, a, b, c] of PADS) for (let i = 0; i < NT * a * c / tot; i++) {
      const h = r() < 0.3 ? -r() * 0.95 : r(), t = r() * TAU, s = Math.sqrt(Math.max(0, 1 - h * h)), X = Math.cos(t) * s, Z = Math.sin(t) * s, n = 0.8 + 0.22 * r(), nx = X / a, ny = (h + 0.3) / b * 0.5, nz = Z / c, l = Math.hypot(nx, ny, nz);
      A.push(x + X * a * n, y + (h < 0 ? h * 0.45 : h) * b * n, z + Z * c * n, 0.17 + r() * 0.12); B.push(nx / l, ny / l, nz / l, clamp(0.5 + h * 0.6) * (0.75 + 0.25 * r()));
    }
    tuft.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); tuft.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); tuft.instanceCount = A.length / 4;
    tuft.boundingSphere = new THREE.Sphere(new V3(-0.5, 5, -0.3), 4);
  }
  const needles = noPick(new THREE.Mesh(tuft, keepM(new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: `attribute float aT;attribute vec4 iA,iB;uniform float uT,uDay,uDusk;uniform vec3 uSun;varying vec3 vC;
${LAMPS}${leafTone}void main(){vec3 n=iB.xyz,u=normalize(cross(n,vec3(.31,.2,.93))),w=cross(u,n);vec3 p=iA.xyz+(u*position.x+n*position.y+w*position.z)*iA.w;
 float s=sin(uT*1.1+iA.x*.9+iA.z*.7)+.5*sin(uT*2.7+iA.x*3.);p.x+=s*(.012+.012*aT);p.y+=s*.006*aT;
 vec4 wp=modelMatrix*vec4(p,1.);vec3 N=normalize(mat3(modelMatrix)*normalize(n+vec3(0.,.35,0.)));
 vec3 c=leaf(iB.w*(.55+.45*aT),fract(iA.x*7.3+iA.z*3.1));
 vec3 sc=vec3(1.,.75+.25*uDay*(1.-uDusk),.55+.45*uDay*(1.-uDusk))*(.05+1.6*uDay)*(.35+.65*max(dot(N,uSun),0.));
 vC=c*(sc+vec3(.45,.55,.85)*(.45+.35*uDay)*(.6+.4*N.y)+lamps(wp.xyz,N,vec3(0.),0.)*1.2);
 vC=pow(vC,vec3(1./2.2));gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: 'varying vec3 vC;void main(){gl_FragColor=vec4(vC,1.);}',
  })))); group.add(needles);

  // ── 繩子（跟著他晃）與奧洛斯管 ──
  const ankle = -(KNOT[1] - HOOF) - 0.1, loops = [];
  for (let i = 0; i < 4; i++) { const g = new THREE.TorusGeometry(0.092, 0.0135, 6, 22); g.scale(1, 1.0, 1); g.rotateX(Math.PI / 2 + (i % 2 ? 0.16 : -0.14)); g.scale(1, 1, 0.62); g.translate(0, ankle + 0.04 - i * 0.024, 0.01); loops.push(put(g, [0, 0, 1])); }
  for (let i = 0; i < 3; i++) { const g = new THREE.TorusGeometry(0.135, 0.014, 6, 20); g.rotateY(Math.PI / 2 + 0.1 * (i - 1)); g.translate((i - 1) * 0.03, 0.02, 0); loops.push(put(g, [0, 0, 1])); }
  loops.push(put(tube([[0, -0.1, 0.02], [0.012, -0.3, 0.02], [0, ankle + 0.05, 0.02]], 0.017, 0.015, 8, 6), [0, 0, 1]));
  const rope = noPick(new THREE.Mesh(keep(mergeGeometries(loops)), ruins.material)); loops.forEach((g) => g.dispose()); pivot.add(rope);
  const pp = [];
  for (const [a, b] of PIPES) {
    const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), at = (t) => A.clone().addScaledVector(d, t).toArray();
    pp.push(put(tube([at(0), at(0.5), at(1)], 0.0085, 0.0135, 8, 10), [0, 0.75, 0.2]), put(tube([at(0.06), at(0.1), at(0.15)], 0.0155, 0.0155, 4, 10), [0, 1, 0]), put(tube([at(0.95), at(1), at(1.035)], 0.0135, 0.022, 5, 12), [0, 1, 0]));
    for (const t of [0.42, 0.52, 0.62, 0.74]) { const g = new THREE.SphereGeometry(0.0062, 8, 6); const p = at(t); g.translate(p[0], p[1] + 0.0085, p[2] + 0.0095); pp.push(put(g, [1, 0, 0])); }
  }
  const pipes = noPick(new THREE.Mesh(keep(mergeGeometries(pp)), ruins.material)); pp.forEach((g) => g.dispose()); hang.add(pipes);
  // 階梯出現以後，管子掉在地上（另一個網格，同一份幾何）
  const fallen = noPick(new THREE.Mesh(pipes.geometry, ruins.material)); fallen.rotation.order = 'YXZ'; fallen.rotation.set(-0.84, 2.4, 0); group.add(fallen);
  { fallen.updateMatrix(); const b = new THREE.Box3().setFromBufferAttribute(pipes.geometry.attributes.position).getCenter(new V3()).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(fallen.rotation)); fallen.position.set(-0.35 - b.x, 0.05 - b.y, 0.85 - b.z); }

  // ── 墨鏡 ──
  const lens = (s) => { const h = new THREE.Shape(); h.moveTo(0.006, 0.016); h.bezierCurveTo(0.02, 0.021, 0.046, 0.02, 0.055, 0.015); h.bezierCurveTo(0.057, -0.004, 0.047, -0.02, 0.032, -0.021); h.bezierCurveTo(0.016, -0.021, 0.008, -0.008, 0.006, 0.016); const g = new THREE.ExtrudeGeometry(h, { depth: 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 10 }); if (s < 0) { g.scale(-1, 1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const a = [p.getX(i), p.getY(i), p.getZ(i)]; p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)); p.setXYZ(i + 1, ...a); } g.computeVertexNormals(); } g.rotateY(s * 0.2); return g; };
  const gl = [lens(1), lens(-1), (() => { const g = new THREE.BoxGeometry(0.018, 0.0055, 0.006); g.translate(0, 0.011, 0.003); return g.toNonIndexed(); })(), ...[-1, 1].map((s) => { const g = new THREE.BoxGeometry(0.0045, 0.006, 0.115); g.translate(s * 0.0745, 0.011, -0.066); return g.toNonIndexed(); }), ...[-1, 1].map((s) => { const g = new THREE.BoxGeometry(0.024, 0.0065, 0.005); g.rotateY(s * 0.75); g.translate(s * 0.064, 0.011, -0.011); return g.toNonIndexed(); })].map((g) => { g.deleteAttribute('uv'); return put(g, [1, 0, 0]); });
  const shades = noPick(new THREE.Mesh(keep(mergeGeometries(gl)), ruins.material)); gl.forEach((g) => g.dispose()); shades.scale.setScalar(1.12); apollo.add(shades);

  // ── 會發光的東西共用的混合：premultiplied（顏色×a 加上去、a×遮蓋），白天黃昏晚上都看得到 ──
  const glow = (o) => keepM(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, side: THREE.DoubleSide, ...o }));

  // ── 倒置的極限：從管子出來的聲音畫成 ∞，超越極限時轉成 8 ──
  // 五股線：精準的旋律、顆粒感、兩股泛音、破音；uL 是各自的強度
  const waveU = { ...U, uRot: { value: 0 }, uL: { value: new THREE.Vector4(1, 0, 0, 0) }, uA: { value: 1 }, uPx: { value: 0.002 }, uB: { value: 0.3 } };
  const SEG = phone ? 520 : 960, wg = keep(new THREE.BufferGeometry());
  { const P = [], I = []; for (let s = 0; s < 5; s++) for (let i = 0; i <= SEG; i++) { P.push(i / SEG, -1, s, i / SEG, 1, s); if (i < SEG) { const o = (s * (SEG + 1) + i) * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } } wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wg.setIndex(I); }
  const wave = noPick(new THREE.Mesh(wg, glow({
    uniforms: waveU,
    vertexShader: `uniform float uT,uRot,uPx,uB;uniform vec4 uL;varying vec3 vK;varying float vU;
vec3 cur(float u,float s){float t=u*6.28318,c=cos(t),n=sin(t),d=1./(1.+n*n);vec2 p=vec2(c,n*c)*d;
 float w=0.,ph=u*6.28318,e=.35+.65*pow(abs(c),.7);
 if(s<.5)w=sin(ph*28.-uT*7.)*.018;
 else if(s<1.5)w=sin(ph*28.-uT*7.)*.032+sin(ph*67.+uT*3.)*.014;
 else if(s<2.5)w=.055+sin(ph*56.-uT*9.)*.028;
 else if(s<3.5)w=-.06+sin(ph*84.-uT*12.)*.026;
 else w=clamp(sin(ph*28.-uT*7.)*2.4+sin(ph*91.+uT*31.)*.8*sin(ph*13.+uT*5.),-1.,1.)*.1;
 vec2 g=normalize(vec2(-n*(3.-n*n),1.-3.*n*n)+1e-4);vec2 q=p*(1.5+.18*uB)+vec2(-g.y,g.x)*w*e*(.5+uB);q.y*=1.18;
 float z=.42*n*(1.-.3*uB);float a=uRot,ca=cos(a),sa=sin(a);return vec3(ca*q.x-sa*q.y,sa*q.x+ca*q.y,z);}
void main(){float u=position.x,s=position.z;vU=u;float on=s<.5?uL.x:s<1.5?uL.y:s<3.5?uL.z:uL.w;
 vec4 a=modelViewMatrix*vec4(cur(u,s),1.),b=modelViewMatrix*vec4(cur(u+.0008,s),1.);
 vec2 d=normalize(b.xy/-b.z-a.xy/-a.z+1e-7);float w=max((s<.5?.02:s<1.5?.016:s<3.5?.011:.017)*${scale.toFixed(3)},-a.z*uPx*1.6);
 a.xy+=vec2(-d.y,d.x)*position.y*w;vK=vec3(position.y,s,on);gl_Position=on<.01?vec4(2.,2.,2.,1.):projectionMatrix*a;}`,
    fragmentShader: `${NOISE}uniform float uT,uA,uB;varying vec3 vK;varying float vU;
void main(){float s=vK.y,x=abs(vK.x),a=exp(-x*x*7.);vec3 c=vec3(1.,.86,.56);
 float fl=.55+.45*sin((abs(fract(vU*2.+.5)-.5)*2.)*14.-uT*3.2);
 if(s>.5&&s<1.5){a*=step(.52,mh(floor(vec3(vU*900.,uT*9.,1.))))*1.5;c=vec3(1.,.93,.8);}
 else if(s>1.5&&s<3.5){c=mix(vec3(.75,.86,1.),irid(vU*3.+uT*.12+s*.3),.5);a*=.75;}
 else if(s>3.5){c=mix(vec3(1.,.42,.2),vec3(1.,.8,.5),mh(floor(vec3(vU*300.,uT*20.,3.))));a*=.95;}
 a*=vK.z*uA*(.45+.55*fl);gl_FragColor=vec4(pow(c,vec3(.8))*a,a*.55);}`,
  }))); wave.position.set(0.25, 1.98, 0.62); wave.frustumCulled = false; group.add(wave);

  // ── 阿波羅頭後的圓：第一部是完美的日輪（Sun-0），第二部長成一枚聲音指紋，第三部是耳鳴 ──
  const haloU = { ...U, uW: { value: new V3(1, 0, 0) }, uProg: { value: 0 }, uA: { value: 1 } };
  const halo = noPick(new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), glow({
    uniforms: haloU,
    vertexShader: `varying vec2 vQ;void main(){vQ=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xyz+=normalize(m.xyz)*${(0.2 * scale).toFixed(3)};m.xy+=position.xy*${(0.62 * scale).toFixed(3)};gl_Position=projectionMatrix*m;}`,
    fragmentShader: `${NOISE}uniform float uT,uProg,uA;uniform vec3 uW;varying vec2 vQ;
float ln(float d,float w){return 1.-smoothstep(w*.5,w*1.5,abs(d));}
void main(){float r=length(vQ),a=atan(vQ.y,vQ.x),w=max(fwidth(r),.004);if(r>1.)discard;vec2 u=vQ/(r+1e-4);
 float sun=ln(r-.42,w*1.2)+.6*ln(r-.46,w*.7)+ln(abs(fract(a*24./6.28318)-.5)*r*6.28318/24.,w*.8)*smoothstep(.5,.52,r)*(1.-smoothstep(.55+.22*step(.5,fract(a*12./6.28318)),.57+.22*step(.5,fract(a*12./6.28318)),r))*.9;
 float f=r+.075*(mn(vec3(vQ*3.2,2.))-.5)+.03*(mn(vec3(u*4.,r*3.))-.5),k=f*24.,id=floor(k),amp=mn(vec3(u*(5.+id*.35),id*3.1));
 float fp=(1.-smoothstep(.16,.16+w*30.,abs(fract(k)-.5)))*step(8.,id)*step(id,8.+uProg*15.)*(.18+1.1*amp*amp);
 float j=mh(vec3(floor(a*40.),floor(uT*24.),1.))-.5,ri=.46+.035*j+.02*sin(a*61.+uT*47.),tn=ln(r-ri,w*1.1)+.5*ln(r-.46-.05*sin(uT*31.),w*.6)+.35*ln(r-.6-.07*j,w*.5);
 float v=sun*uW.x+fp*uW.y+tn*uW.z;vec3 c=mix(vec3(1.,.8,.4),vec3(1.,.36,.3),uW.z*.75);v=min(v,1.4)*uA*(1.-smoothstep(.85,1.,r));
 gl_FragColor=vec4(c*v,min(v,1.)*.6);}`,
  }))); halo.position.set(A_HEAD[0], A_HEAD[1] + 0.02, A_HEAD[2]); halo.frustumCulled = false; apollo.add(halo);

  // ── 掃描的光：從阿波羅指尖張開的一片光，落在他身上的那條線 ──
  const fanU = { ...U, uA: { value: 0 } }, fg = keep(new THREE.BufferGeometry());
  fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); fg.setAttribute('uv', new THREE.Float32BufferAttribute([0.5, 0, 0, 1, 1, 1], 2));
  const fan = noPick(new THREE.Mesh(fg, glow({
    uniforms: fanU, vertexShader: 'varying vec2 vV;void main(){vV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${NOISE}uniform float uT,uA;varying vec2 vV;void main(){float x=(vV.x-.5)/max(vV.y,.02),s=mn(vec3(x*26.,uT*1.4,0.)),e=1.-smoothstep(.42,.5,abs(x));
 float a=(.1+.32*s*s+.5*exp(-vV.y*9.)+.55*smoothstep(.965,1.,vV.y))*e*uA;gl_FragColor=vec4(mix(vec3(1.,.72,.3),vec3(1.,.93,.75),s)*a,a*.25);}`,
  }))); fan.frustumCulled = false; group.add(fan);

  // ── 膠卷：掃過的那一層從身上滑下來（虹彩薄膜，上面印著聲波）；掃完整條掉到地上 ──
  const FS = phone ? 44 : 72, filmU = { ...U, uLen: { value: 0 }, uDrop: { value: 0 }, uA: { value: 1 } }, filmG = keep(new THREE.BufferGeometry()), fpos = new Float32Array((FS + 1) * 6), fuv = [], fidx = [];
  for (let i = 0; i <= FS; i++) { fuv.push(i / FS, 0, i / FS, 1); if (i < FS) { const o = i * 2; fidx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
  filmG.setAttribute('position', new THREE.BufferAttribute(fpos, 3)); filmG.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(fpos.length), 3)); filmG.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2)); filmG.setIndex(fidx);
  const film = noPick(new THREE.Mesh(filmG, glow({
    uniforms: filmU, vertexShader: 'varying vec2 vV;varying vec3 vN,vP;void main(){vV=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `${NOISE}${LAMPS}uniform float uT,uLen,uDrop,uA,uDay;varying vec2 vV;varying vec3 vN,vP;
void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vP);if(!gl_FrontFacing)n=-n;float f=1.-abs(dot(n,V)),L=vV.x*uLen*2.;
 vec3 ir=irid(f*1.5+L*.35+.12*sin(vV.y*7.)+.08*sin(uT*.5));
 float y=(vV.y-.5)*2.,am=.75*mn(vec3(L*3.,1.,0.))*mn(vec3(L*19.,2.,0.))+.03,wv=(1.-smoothstep(am,am+.04,abs(y)))*step(.5,fract(L*46.));   // 印在膠卷上的聲波
 float hole=smoothstep(.86,.9,abs(y))*(1.-smoothstep(.95,.97,abs(y)))*step(.45,fract(L*11.));
 vec3 lat=mix(vec3(.55,.33,.2),vec3(.85,.62,.42),mn(vec3(L*4.,y*3.,5.)));                                                             // 掉到地上以後：毛皮混著天然乳膠
 vec3 c=mix(vec3(.05,.045,.06)+ir*(.2+.5*f),lat*(.18+.35*uDay)+ir*.14*f,uDrop*.75);c+=vec3(1.,.82,.5)*wv*(.55-.35*uDrop);
 c+=lamps(vP,n,V,1.4)*mix(vec3(.25),lat,uDrop*.6)*.5;c+=pow(f,3.)*.35*ir;
 float a=(.52+.3*f+.35*wv+.3*uDrop)*uA*(1.-hole*.85);a=min(a,.96);gl_FragColor=vec4(pow(c,vec3(.75))*a,a);}`,
  }))); film.frustumCulled = false; group.add(film);

  // ── 粒子一：掃描時從光線飛向阿波羅腦中的資料；身體化成階梯時的骨肉；他腦中三個溫暖的記憶（自己、老婆、孩子）──
  const dataN = phone ? 260 : 620, dU = { ...U, uFrom: { value: new V3() }, uTo: { value: new V3() }, uA: { value: 0 }, uScale: { value: 800 } };
  const seedGeo = (n, f) => { const g = keep(new THREE.BufferGeometry()), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([rnd(), rnd(), rnd(), rnd()], i * 4); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4)); if (f) f(g); return g; };
  const data = noPick(new THREE.Points(seedGeo(dataN), glow({
    uniforms: dU,
    vertexShader: `attribute vec4 aR;uniform vec3 uFrom,uTo;uniform float uT,uScale,uA;varying float vA;varying float vK;
void main(){float t=fract(aR.x+uT*(.28+.2*aR.y)),e=t*t*(3.-2.*t);vec3 a=uFrom+vec3((aR.y-.5)*.62,(aR.z-.5)*.03,(aR.w-.5)*.3),b=uTo+(aR.zwy-.5)*.16;
 vec3 p=mix(a,b,e);p.y+=sin(t*3.14159)*(.12+.42*aR.w);p.z+=sin(t*3.14159)*(aR.z-.35)*.7;p.y=mix(p.y,floor(p.y*34.)/34.,.6);vA=sin(t*3.14159)*uA;vK=aR.w;
 vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=min(uScale*.016/-m.z*(.6+aR.z),14.);gl_Position=projectionMatrix*m;}`,
    fragmentShader: 'varying float vA,vK;void main(){vec2 q=abs(gl_PointCoord-.5);if(vK>.5&&q.y>.16)discard;gl_FragColor=vec4(mix(vec3(1.,.8,.42),vec3(1.,.96,.85),vK)*vA,vA*.4);}',
  }))); data.frustumCulled = false; group.add(data);
  const memU = { ...U, uFade: { value: 0 }, uScale: dU.uScale, uA: { value: 0 } };
  const memory = noPick(new THREE.Points(keep(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 2, 0, 0], 3))), glow({
    uniforms: memU,
    vertexShader: `uniform float uT,uFade,uScale,uA;varying float vA,vB;void main(){float i=position.x,a=uT*(.34+.05*i)+i*2.1;vec3 p=vec3(cos(a)*(.36+.06*i),-.02+.1*sin(uT*.6+i*2.)+.08*i,.2+sin(a)*.2);
 vB=clamp(uFade*3.-(2.-i),0.,1.);vA=(1.-vB)*uA*(.8+.2*sin(uT*2.+i*1.7));vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=min(uScale*(i<.5?.1:i<1.5?.085:.06)*(1.+vB*3.5)/-m.z,160.);gl_Position=projectionMatrix*m;}`,
    fragmentShader: 'varying float vA,vB;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=(exp(-r*r*mix(26.,3.,vB))+.35*exp(-r*r*5.)*(1.-r))*vA;gl_FragColor=vec4(vec3(1.,.66,.34)*a,a*.35);}',
  }))); memory.position.set(0.25, 1.72, 0.05); memory.frustumCulled = false; group.add(memory);

  // ── 幻日階梯 ──────────────────────────────────────────────
  // 33 階＋兩條扶骨合成一份幾何，用幾層往外推的殼畫出絨毛（毛絨軟暖）；每一階都有一點不完美
  const SH = phone ? 5 : 9, stairU = { ...U, uGrow: { value: 0 }, uHit: { value: new Float32Array(N + 1) }, uAge: { value: new Float32Array(N + 1).fill(99) }, uA: { value: 1 }, uSh: { value: SH } };
  const stairG = new THREE.InstancedBufferGeometry(); geos.push(stairG); stairG.instanceCount = SH;
  {
    const P = [], NN = [], K = [], UV = [], I = [], NX = phone ? 12 : 18, PR = 12, pr = [];
    for (let i = 0; i < PR; i++) { const a = i / PR * TAU + TAU / 24, c = Math.cos(a), s = Math.sin(a); pr.push([Math.sign(c) * Math.pow(Math.abs(c), 0.42) * 0.145, Math.sign(s) * Math.pow(Math.abs(s), 0.6) * 0.042]); }
    for (let k = 0; k < N; k++) {
      const s = STAIR[k], o0 = P.length / 3, w = 0.47 - 0.0035 * k + 0.02 * Math.sin(k * 2.3), roll = 0.045 * Math.sin(k * 1.9) + 0.02 * Math.sin(k * 5.1), yaw = s.h + 0.06 * Math.sin(k * 1.3), cy = Math.cos(yaw), sy = Math.sin(yaw), dst = 0.25 + 0.75 * k / N;   // 越往上，諧波失真越多
      for (let i = 0; i <= NX; i++) {
        const u = i / NX * 2 - 1, e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 7)), 0.5), x = u * w, bow = dst * (0.018 * Math.sin(x * 9 + k) + 0.011 * Math.sin(x * 23 + k * 2.1) + 0.007 * Math.sin(x * 41 + k * 0.7)), sag = 0.018 * (u * u) - 0.012;
        for (let j = 0; j < PR; j++) { const z = pr[j][0] * (0.3 + 0.7 * e) + bow, y = pr[j][1] * (0.25 + 0.75 * e) + sag + roll * x + bow * 0.4; P.push(s.x + cy * x - sy * z, s.y + y, s.z + sy * x + cy * z); K.push(k); UV.push(x + 3, j / PR * 0.62 + k * 1.7);
          if (i < NX) { const a = o0 + i * PR + j, b = o0 + i * PR + (j + 1) % PR; I.push(a, b, a + PR, b, b + PR, a + PR); } }
      }
    }
    for (const sd of [-1, 1]) { // 扶骨：像脊椎一樣一節一節，連起每一階
      const o0 = P.length / 3, M = N * 4, q = new V3();
      for (let i = 0; i <= M; i++) { const t = i / M * (N - 0.6), [x, y, z, h] = stairAt(t), off = sd * (0.5 - 0.0035 * t + 0.02 * Math.sin(t * 1.7 + sd)), r = 0.022 + 0.015 * Math.pow(0.5 + 0.5 * Math.cos(t * TAU), 3), cx = x + Math.cos(h) * off, cz = z + Math.sin(h) * off, yy = y + 0.05 + 0.03 * Math.sin(t * 2.9 + sd * 2);
        for (let j = 0; j < 6; j++) { const a = j / 6 * TAU; P.push(cx + Math.cos(h) * Math.cos(a) * r, yy + Math.sin(a) * r, cz + Math.sin(h) * Math.cos(a) * r); K.push(t); UV.push(j / 6 * 0.16, i * 0.09 + 90); if (i < M) { const A = o0 + i * 6 + j, B = o0 + i * 6 + (j + 1) % 6; I.push(A, B, A + 6, B, B + 6, A + 6); } } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    // 法線統一朝外（每一階的中心往外）
    const nn = g.attributes.normal, pp2 = g.attributes.position; let flip = 0; for (let v = 0; v < PR * (NX + 1); v++) flip += (pp2.getY(v) - STAIR[0].y) * nn.getY(v); if (flip < 0) for (let v = 0; v < nn.count; v++) nn.setXYZ(v, -nn.getX(v), -nn.getY(v), -nn.getZ(v));
    stairG.setAttribute('position', pp2); stairG.setAttribute('normal', nn); stairG.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); stairG.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); stairG.setIndex(I);
    stairG.boundingSphere = new THREE.Sphere(new V3(1, 3.7, -5), 7);
  }
  const stairs = noPick(new THREE.Mesh(stairG, keepM(new THREE.ShaderMaterial({
    uniforms: stairU, side: THREE.DoubleSide,
    vertexShader: `attribute float aK;uniform float uT,uGrow,uSh,uHit[${N + 1}],uAge[${N + 1}];varying vec3 vN,vP;varying vec2 vV;varying float vS,vG,vR;
void main(){float s=float(gl_InstanceID)/max(uSh-1.,1.),g=clamp(uGrow-aK,0.,1.);vS=s;vR=g;vV=uv;int k=int(clamp(aK+.5,0.,${N}.));vG=uHit[k];
 vec3 p=position+normal*(s*.034-.004);p.y-=s*s*.008;p.y+=.02*sin(uT*.7+aK*.35)*min(1.,aK*.2)-(1.-g)*(1.-g)*.5-.02*vG*exp(-uAge[k]*3.);p.x+=s*.006*sin(uT*1.6+uv.x*5.+aK);
 vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=g<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `${NOISE}${LAMPS}uniform float uT,uA,uDay;varying vec3 vN,vP;varying vec2 vV;varying float vS,vG,vR;
void main(){vec2 q=vV*vec2(210.);float px=smoothstep(.45,1.3,length(fwidth(q))*.7);vec2 i=floor(q),f=fract(q)-.5;float h=mix(mh(vec3(i,3.)),mh(vec3(floor(gl_FragCoord.xy),vS*9.)),px),d=mix(length(f),0.,px);
 if(vS>.01&&(d>.54*(1.-vS*.75)||h*.95+.1<vS*mix(1.,1.15,px)))discard;if(mh(floor(vP*120.))>vR*1.3)discard;
 vec3 n=normalize(vN),V=normalize(cameraPosition-vP);if(!gl_FrontFacing)n=-n;float fr=pow(1.-abs(dot(n,V)),2.);
 vec3 c=mix(vec3(.5,.52,.64),vec3(.95,.92,.87),(mix(h,.55,px)*.4+vS*.6)*(1.-px*.25));float up=.5+.5*n.y;
 vec3 l=vec3(.2,.23,.34)+vec3(.55,.6,.72)*uDay*up+uMC*(.45+.75*up)+lamps(vP,n,V,0.)*.4;
 c*=l*(.42+.5*vS);c+=vec3(.55,.62,.85)*fr*.35*(.4+.6*vS);                       // 毛尖透著月光
 c+=(vec3(1.,.86,.66)*.34+irid(vV.x*.8+vP.y*.05+uT*.05)*.2)*vG*(.35+.65*vS);   // 踩過的地方暖起來
 gl_FragColor=vec4(pow(c,vec3(1./2.2))*1.,1.);}`,
  })))); group.add(stairs);

  // 骨肉化成梯子：從身上的點飛到階梯上
  const morphN = phone ? 1800 : 4200, morphU = { ...U, uM: { value: 0 }, uScale: dU.uScale };
  const morphG = seedGeo(morphN, (g) => g.setAttribute('aTo', new THREE.BufferAttribute(new Float32Array(morphN * 3), 3)));
  const morph = {
    ready: false,
    fill(g) { // 起點取自瑪西雅斯的網格（換成吊著的樣子），終點散在階梯上
      const p = g.attributes.position, a = morphG.attributes.position, b = morphG.attributes.aTo, R = morphG.attributes.aR, M = new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().makeTranslation(...KNOT), hang.matrix.compose(hang.position, hang.quaternion, hang.scale)), v = new V3();
      for (let i = 0; i < morphN; i++) {
        v.fromBufferAttribute(p, Math.floor(R.getX(i) * p.count)).applyMatrix4(M); a.setXYZ(i, v.x, v.y, v.z);
        const k = Math.floor(R.getY(i) * N), s = STAIR[k], x = (R.getZ(i) - 0.5) * 0.92, z = (R.getW(i) - 0.5) * 0.28; b.setXYZ(i, s.x + Math.cos(s.h) * x - Math.sin(s.h) * z, s.y + 0.04, s.z + Math.sin(s.h) * x + Math.cos(s.h) * z);
      }
      a.needsUpdate = b.needsUpdate = true; this.ready = true;
    },
  };
  const bones = noPick(new THREE.Points(morphG, glow({
    uniforms: morphU,
    vertexShader: `attribute vec4 aR;attribute vec3 aTo;uniform float uM,uScale,uT;varying float vA,vK;
void main(){float d=aR.y*.45+aR.x*.12,t=clamp((uM-d)/.43,0.,1.),e=t*t*(3.-2.*t),b=sin(t*3.14159);vec3 p=mix(position,aTo,e);float an=aR.z*6.283+t*5.;
 p+=vec3(cos(an),.6*sin(an*1.3)+.5,sin(an))*b*(.15+.55*aR.w);vA=smoothstep(0.,.06,uM)*(1.-smoothstep(.93,1.,t)*step(.5,t))*.9;vK=aR.w+t;vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(uScale*.02*(.5+aR.z)/-m.z,1.5,16.);gl_Position=projectionMatrix*m;}`,
    fragmentShader: `${NOISE}varying float vA,vK;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=(1.-r)*(1.-r)*vA;gl_FragColor=vec4(mix(vec3(.86,.9,1.),irid(vK*.7),.3)*a*1.3,a*.5);}`,
  }))); bones.frustumCulled = false; group.add(bones);

  // 足跡：煙、光、鑽石塵（每一階一小群點）＋一個小小的幻日（光環、左右兩個亮點）
  const PER = phone ? 26 : 54, dustG = seedGeo((N + 1) * PER, (g) => { const K = new Float32Array((N + 1) * PER), p = g.attributes.position; for (let i = 0; i < K.length; i++) { const k = K[i] = Math.floor(i / PER), s = STAIR[k]; p.setXYZ(i, s.x, s.y + 0.07, s.z); } g.setAttribute('aK', new THREE.BufferAttribute(K, 1)); });
  const dust = noPick(new THREE.Points(dustG, glow({
    uniforms: { ...stairU, uScale: dU.uScale },
    vertexShader: `attribute vec4 aR;attribute float aK;uniform float uT,uScale,uHit[${N + 1}],uAge[${N + 1}];varying float vA,vT,vI;
void main(){int k=int(aK+.5);float ag=uAge[k],sm=step(aR.x,.3),life=mix(1.6+aR.y*2.4,3.2+aR.y*2.,sm),t=ag/life,loop=fract(uT*(.05+.06*aR.y)+aR.z);
 float live=step(t,1.);t=mix(loop,min(t,1.),live);float a=aR.y*6.283+uT*.25;vec3 p=position+vec3((aR.x-.5)*.62,0.,(aR.w-.5)*.3);
 p+=vec3(cos(a),0.,sin(a))*(.1+.42*t)*aR.z+vec3(.07*sin(uT*.6+aR.w*9.)*t,(.1+.75*aR.w)*t*(1.2-.5*t),0.);
 vT=sm;vI=aR.w+uT*.1+aK*.11;float tw=pow(.5+.5*sin(uT*(3.+6.*aR.x)+aR.z*40.),mix(8.,1.,sm));
 vA=uHit[k]*sin(min(t,1.)*3.14159)*mix(tw*1.6,.16,sm)*mix(.35,1.,live);vec4 m=modelViewMatrix*vec4(p,1.);
 gl_PointSize=clamp(uScale*mix(.02+.02*aR.y,.3+.25*t,sm)/-m.z,1.,90.);gl_Position=vA<.004?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
    fragmentShader: `${NOISE}varying float vA,vT,vI;void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.)discard;
 float sp=exp(-r*r*9.)+.6*max(0.,1.-abs(q.x)*22.)*(1.-r)+.6*max(0.,1.-abs(q.y)*22.)*(1.-r),a=mix(sp,(1.-r)*(1.-r),vT)*vA;
 gl_FragColor=vec4(mix(mix(vec3(1.),irid(vI),.55),vec3(.75,.8,.95),vT)*a,a*.4);}`,
  }))); dust.frustumCulled = false; group.add(dust);
  // 幻日的 shader（小的在每個足跡上、大的繞著月亮）：22° 光環（內紅外藍）、左右兩個亮點、一條橫的幻日環
  const SUNDOG = `float R=.62,r=length(p),x=(r-R)/.1;vec3 spec=vec3(exp(-pow((x-.05)*2.2,2.)),exp(-pow((x-.42)*2.2,2.)),exp(-pow((x-.85)*2.,2.)));
 float sd=exp(-pow(p.y*9.,2.));vec3 c=spec*(.34+.12*sin(atan(p.y,p.x)*3.));
 float dx=abs(p.x)-R*1.03;vec3 dog=vec3(exp(-pow((dx-.0)*13.,2.)),exp(-pow((dx-.045)*13.,2.)),exp(-pow((dx-.09)*11.,2.)))*1.25;
 c+=(dog+vec3(.8,.85,1.)*.5*exp(-max(dx,0.)*7.)*step(0.,dx)*(1.-smoothstep(.2,.36,dx)))*sd;c+=vec3(.75,.8,.95)*.13*exp(-pow(p.y*26.,2.))*(1.-smoothstep(.7,.98,r));`;
  const dogG = new THREE.InstancedBufferGeometry(); geos.push(dogG);
  { const q = new THREE.PlaneGeometry(2, 2); dogG.index = q.index; dogG.attributes.position = q.attributes.position; const A = new Float32Array((N + 1) * 4); STAIR.forEach((s, k) => A.set([s.x, s.y + 0.36, s.z, k], k * 4)); dogG.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); dogG.instanceCount = N + 1; }
  const dogs = noPick(new THREE.Mesh(dogG, glow({
    uniforms: stairU,
    vertexShader: `attribute vec4 iA;uniform float uHit[${N + 1}],uAge[${N + 1}];varying vec2 vQ;varying float vA;void main(){vQ=position.xy;int k=int(iA.w+.5);float g=1.-exp(-uAge[k]*2.2);
 vA=uHit[k]*mix(1.,.55,smoothstep(0.,4.,uAge[k]));vec4 m=modelViewMatrix*vec4(iA.xyz,1.);m.xy+=position.xy*(.2+.32*g)*${scale.toFixed(3)};gl_Position=vA<.01?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
    fragmentShader: `varying vec2 vQ;varying float vA;void main(){vec2 p=vQ;if(length(p)>1.)discard;${SUNDOG}
 c+=vec3(1.,.95,.86)*(exp(-r*r*160.)*1.2+exp(-r*r*16.)*.16);c*=vA*.55;gl_FragColor=vec4(c,max(c.r,max(c.g,c.b))*.35);}`,
  }))); dogs.frustumCulled = false; group.add(dogs);
  // 月亮與大的幻日（放得很遠；只在第三部、或世界的 0–5 點亮起來）
  const MD = 430 / scale, moonU = { ...U, uA: { value: 0 } };
  const moon = noPick(new THREE.Mesh(keep(new THREE.PlaneGeometry(2, 2)), glow({
    uniforms: moonU,
    vertexShader: `varying vec2 vQ;void main(){vQ=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*${(430 * 0.62).toFixed(1)};gl_Position=projectionMatrix*m;}`,
    fragmentShader: `${NOISE}uniform float uA,uT;varying vec2 vQ;void main(){vec2 p=vQ;if(length(p)>1.)discard;${SUNDOG}
 float md=smoothstep(.0525,.0495,r);vec3 mo=vec3(.96,.97,1.)*(.72+.34*mf(vec3(p*36.,2.)));c=c*.15+vec3(.7,.76,.95)*(exp(-r*r*70.)*.4+exp(-r*3.4)*.1);c=mix(c,mo,md);
 gl_FragColor=vec4(c*uA,max(md,max(c.r,max(c.g,c.b))*.4)*uA);}`,
  }))); moon.position.set(0.185, 0.36, -0.93).normalize().multiplyScalar(MD); moon.renderOrder = -0.5; moon.frustumCulled = false; group.add(moon);

  // ── 地面：影子（樹、他、阿波羅）、光掃過的亮、階梯口的月光；一片圓盤、一次繪製 ──
  const gU = { ...U, uMx: { value: new THREE.Vector2(KNOT[0], KNOT[2]) }, uBody: { value: 1 }, uFoot: { value: 0 } };
  const ground = noPick(new THREE.Mesh(keep(new THREE.CircleGeometry(5.2, 48).rotateX(-Math.PI / 2)), glow({
    uniforms: gU, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 vQ;varying vec3 vP;void main(){vQ=position.xz;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `${NOISE}${LAMPS}uniform vec3 uSun;uniform vec2 uMx;uniform float uDay,uBody,uFoot,uT;varying vec2 vQ;varying vec3 vP;
float bl(vec2 c,float a,float b){return 1.-smoothstep(a,b,length(vQ-c));}
void main(){float k=smoothstep(.02,.35,uSun.y);vec2 o=-uSun.xz/max(uSun.y,.35);float n=mf(vec3(vQ*2.2,1.));
 float sh=.5*bl(uMx+o*.35*k,.08,.6)*uBody+.62*bl(vec2(${APOLLO[0]},${APOLLO[2]}),.5,1.05)+.6*bl(vec2(-1.9,-.5),.25,.95);
 sh=max(sh,.42*uDay*k*(bl(vec2(-.8,-.5)+o*3.2,.9,2.4)*smoothstep(.32,.6,n)));
 vec3 L=lamps(vP,vec3(0.,1.,0.),vec3(0.),0.)*vec3(.3,.3,.2)*(.6+.8*n);
 L+=vec3(.5,.58,.8)*uFoot*(bl(vec2(.5,-.4),0.,1.7)*.32+.05);
 float ed=1.-smoothstep(3.2,5.1,length(vQ)+n*1.2-.6);
 // 一地的松針：順著各種方向的細線
 vec2 q=vQ*7.;float fb=0.;for(int i=0;i<3;i++){float a=float(i)*1.05+mn(vec3(floor(q*.5),float(i)))*1.4;vec2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*q*vec2(1.,7.);fb=max(fb,smoothstep(.62,.9,mn(vec3(r,float(i)*7.))));}
 float lit=smoothstep(.28,.62,n+.25*bl(vec2(-1.2,-.3),.5,3.4))*(.25+.6*fb);
 vec3 lc=mix(vec3(.2,.12,.07),vec3(.46,.29,.15),fb)*(vec3(.1,.11,.17)+vec3(.95,.8,.66)*uDay*(.35+.65*smoothstep(-.05,.3,uSun.y)));
 float al=lit*.75,sk=clamp(sh,0.,.75);
 gl_FragColor=vec4((lc*al*(1.-sk)+L*.6)*ed,(1.-(1.-al)*(1.-sk))*ed);}`,
  }))); ground.position.y = 0.012; ground.renderOrder = -0.4; group.add(ground);

  // ── 點得到的形狀（看不見；世界與作品都用它們判斷點到什麼）──
  const picks = [], pm = keepM(new THREE.MeshBasicMaterial({ visible: false }));
  const pick = (g, kind, x, y, z, ry = 0) => { const m = new THREE.Mesh(keep(g), pm); m.position.set(x, y, z); m.rotation.y = ry; m.userData.kind = kind; group.add(m); picks.push(m); return m; };
  pick(new THREE.CylinderGeometry(0.42, 0.36, 2.1, 8), 'marsyas', KNOT[0], 2.3, 0.1);
  pick(new THREE.CylinderGeometry(0.36, 0.62, 2.35, 8), 'apollo', APOLLO[0], 1.18, APOLLO[2]);
  pick(new THREE.CylinderGeometry(0.25, 0.4, 5.6, 7), 'tree', -1.5, 2.8, -0.5); pick(new THREE.SphereGeometry(1, 10, 6).scale(3.1, 1.2, 1.6), 'tree', -0.6, 5.35, -0.4);
  for (const [x, z, h] of [[-3.75, -2.7, 2.6], [-1.5, -4.7, 4.6], [4.35, -4.3, 5.4], [5.75, -1.9, 5.4], [-4.7, 0.5, 1.1]]) pick(new THREE.CylinderGeometry(0.42, 0.45, h, 7), 'ruin', x, h / 2, z);
  const stairPick = Array.from({ length: N }, (_, k) => { const s = STAIR[k], m = pick(stairPick0(), 'step', s.x, s.y, s.z, -s.h); m.userData.k = k; return m; });
  function stairPick0() { return (stairPick0.g ||= keep(new THREE.BoxGeometry(0.96, 0.16, 0.34))); }
  const showSteps = (v) => { if (stairPick[0].visible !== v) stairPick.forEach((m) => (m.visible = v)); };

  // ── 段落（時間軸）──────────────────────────────────────────
  // s：目前畫面的樣子；進入後由 step() 推著走，沒進入時由 idle(幾點) 決定
  const s = { stage: 0, t: 0, breath: 0, push: 0, peak: 0, won: false, cut: SCAN0, scan: 0, stroke: 0, sT: 0, sDur: 0, rest: 0, done: false, drop: 0, morph: 0, grow: 0, glasses: 0, moon: 0, walk: -1, walkT: 0, swing: 0, swingV: 0, lamp: 0 };
  const hitV = stairU.uHit.value, ageV = stairU.uAge.value;
  let hour = null, hourT = null, ev = [], lod = 2, day = 1, clock = 0, say = '';
  function resetSteps(v = 0) { hitV.fill(v); ageV.fill(v ? 6 : 99); }
  function setStage(n, from) {   // from：進入時世界是幾點（從那裡平順地接過去）
    s.stage = n; s.t = 0; ev = [];
    s.breath = 0.12; s.push = 0; s.peak = 0; s.won = false; s.stroke = 0; s.sT = s.sDur = 0; s.rest = 0; s.done = false; s.drop = 0; s.morph = 0; s.grow = 0; s.walk = -1; s.walkT = 0; s.scan = 0; s.moon = 0; s.lamp = 0;
    if (n === 1 || n === 0) { s.cut = SCAN0; s.glasses = 0; }
    if (n === 2) { s.cut = SCAN0; s.glasses = 0; }
    if (n === 3) { s.cut = 2.1; s.glasses = 1; s.scan = 1; s.done = true; s.drop = 1; }
    resetSteps(0);
    if (n) { if (hour === null) hour = from ?? HOURS[n]; hourT = HOURS[n]; if (hour > hourT + 0.5 && n !== 3) hour -= 24; if (n === 3 && hour < 6) hour += 24; if (reduce || Math.abs(hourT - hour) > 11) hour = hourT; }
    else hour = hourT = null;
  }
  // 沒進入時，照世界的時間換樣子：白天是第一部、入夜是掃到一半、0–5 點半是階梯
  let idleN = 0;
  function idle(h) {
    const n = h < 5.4 ? 3 : h >= 18.2 ? 2 : 1; if (n === idleN) return; idleN = n; setStage(0);
    if (n === 1) { s.breath = 0.35; }
    if (n === 2) { s.cut = 2.1; s.glasses = 1; s.scan = 0.42; s.lamp = 0.75; s.stroke = 4; }
    if (n === 3) { s.cut = 2.1; s.glasses = 2; s.scan = 1; s.done = true; s.drop = 1; s.morph = 1; s.grow = N + 1; resetSteps(0.3); }
  }
  function strokeNow() { // 掃一下（每次只要掃一點點）；最後一下把剩下的掃完
    if (s.stage !== 2 || s.done || s.sDur || s.cut < 2.05) return false;
    const last = s.stroke >= STROKES - 1; s.sDur = last ? 3.4 : 1.5; s.sT = 0; ev.push({ k: 'scan', last, p: s.stroke / (STROKES - 1), dur: s.sDur }); s.swingV += (s.stroke % 2 ? -1 : 1) * 0.55; return true;
  }
  function hit(k) { if (k < 0 || k > N || s.grow < k + 0.5) return false; hitV[k] = 1; ageV[k] = 0; ev.push({ k: 'step', i: k }); return true; }
  function step(dt) {
    s.t += dt;
    const out = ev; ev = [];
    if (hour !== null && hour !== hourT) { const d = hourT - hour, v = Math.max(0.6, Math.abs(d) * 1.1) * dt; hour = Math.abs(d) <= v ? hourT : hour + Math.sign(d) * v; }
    if (s.stage === 1) {
      const rest = s.won ? 0.62 : 0.16 + 0.08 * Math.sin(s.t * 0.9);
      s.breath += ((s.push ? 1.06 : rest) - s.breath) * Math.min(1, dt * (s.push ? 0.62 : 0.4)); s.breath = clamp(s.breath);
      if (!s.won && s.breath > 0.965) { s.won = true; s.swingV += 0.4; ev.push({ k: 'peak' }); }
      s.peak += ((s.won ? 1 : 0) - s.peak) * Math.min(1, dt * 1.5);
      say = s.won ? '我就承認你贏了！' : s.breath > 0.8 ? '破音' : s.breath > 0.62 ? '泛音' : s.breath > 0.44 ? '顆粒感' : s.breath > 0.29 ? '精準的旋律' : '你現在倒著吹奏';
    } else if (s.stage === 2) {
      s.breath = 0;
      if (s.t > 1.2 && s.cut < 2.1) { if (s.cut === SCAN0) ev.push({ k: 'suit' }); s.cut = Math.min(2.1, s.cut + dt * 0.8); }
      if (s.cut > 1.95 && s.glasses < 1) { if (!s.glasses) ev.push({ k: 'glasses' }); s.glasses = Math.min(1, s.glasses + dt * 1.6); }
      if (!s.done && s.glasses >= 1) {
        s.lamp = Math.min(1, s.lamp + dt * 1.5);
        if (s.sDur) {
          s.sT += dt; const e = ss(0, 1, s.sT / s.sDur), a = (s.stroke) / (STROKES + 2), b = s.stroke >= STROKES - 1 ? 1 : (s.stroke + 1) / (STROKES + 2); s.scan = a + (b - a) * e;
          if (s.sT >= s.sDur) { s.stroke++; s.sDur = 0; s.rest = 1.7; if (s.stroke >= STROKES) { s.done = true; s.rest = 1; } }
        } else { s.rest -= dt; if (s.rest <= 0) strokeNow(); }
      }
      if (s.done) { s.rest -= dt; s.lamp = Math.max(0, s.lamp - dt * 0.9); if (s.rest <= 0 && s.drop < 1) { if (!s.drop) ev.push({ k: 'drop' }); s.drop = Math.min(1, s.drop + dt / 1.5); } }
      say = s.done ? (s.drop > 0 ? '掉到地上' : '已經被格式化了') : s.glasses < 1 ? (s.cut > SCAN0 ? '變換成 企業家西裝' : '"Genius."') : s.sDur ? (s.stroke >= STROKES - 1 ? '像撕滑開高質感膠卷' : '[ 掃 ]') : s.stroke > 5 ? '快樂記憶逐漸模糊' : s.stroke ? '[ 驚笛聲 ]' : '戴上了墨鏡';
    } else if (s.stage === 3) {
      s.moon = Math.min(1, s.moon + dt / 2.5);
      if (s.t - dt < 0.6 && s.t >= 0.6) { ev.push({ k: 'last' }); s.swingV += 0.35; }
      if (s.t > 3) { if (!s.morph) ev.push({ k: 'morph' }); s.morph = Math.min(1, s.morph + dt / 5); }
      if (s.t > 4.2) s.grow = Math.min(N + 1, s.grow + dt * 9);
      if (s.t > 4) s.glasses = Math.min(2, s.glasses + dt * 0.9);
      if (s.t > 8.4) { s.walkT -= dt; if (s.walkT <= 0) { if (s.walk >= N - 1) { s.walk = -1; s.walkT = 5; ev.push({ k: 'top' }); } else { s.walk++; s.walkT = 0.82; hit(s.walk); } } }
      say = s.t < 3 ? '3：33...' : s.t < 8.4 ? '奇蹟發生了...' : s.walk < 0 && s.walkT > 0 && s.t > 10 ? '一具不完美的 完美階梯' : s.walk > 21 ? '諧波失真' : s.walk > 10 ? '煙 光 鑽石塵 的東西' : '每走一步';
    }
    return out;
  }

  // ── 每幀 ──
  const tip = new V3(), a0 = new V3(), b0 = new V3(), cdir = new V3();
  const LAMP = new THREE.Color(1, 0.74, 0.36);
  function updateFilm() { // 膠卷的形狀：從掃描線往前滑出來 → 彎下去 → 在地上一折一折疊起來；drop 時整條掉下去
    const len = s.scan * 2.55; filmU.uLen.value = len; film.visible = lod > 0 && len > 0.02 && !(s.stage === 3 && s.morph > 0.5) && idleN !== 3; if (!film.visible) return;
    const top = HOOF - (SCAN0 + (SCAN1 - SCAN0) * s.scan), d = ss(0, 1, s.drop), zf = 0.24 + 0.05 * Math.sin(s.scan * 9), ty = Math.max(0.1, top);
    for (let i = 0; i <= FS; i++) {
      const t = i / FS * len; let y, z, x = 0.26 + 0.03 * Math.sin(t * 2 + clock * 0.6), tw = 0.1 * Math.sin(t * 1.3 + clock * 0.4);
      const arc = 0.32; // 一開始往前彎的弧
      if (t < arc) { const q = t / arc * Math.PI * 0.5; z = zf + 0.2 * Math.sin(q); y = ty - 0.2 * (1 - Math.cos(q)); }
      else { const f = t - arc, fall = Math.max(0, ty - 0.2 - 0.07); if (f < fall) { y = ty - 0.2 - f; z = zf + 0.2 + 0.05 * Math.sin(f * 4 + clock * 0.9) + f * 0.09; } else { const g = f - fall, k = Math.floor(g / 0.26), r = (g / 0.26) % 1; y = 0.05 + 0.045 * Math.sin(r * Math.PI) + Math.min(0.12, k * 0.024); z = zf + 0.2 + fall * 0.09 + (k % 2 ? 0.26 * (1 - r) : 0.26 * r) - k * 0.01; x += 0.05 * Math.sin(k * 2.1); tw += 0.2 * Math.sin(k * 1.7); } }
      if (d > 0) { const g = t / len, py = 0.05 + 0.16 * Math.abs(Math.sin(g * 17)) * (1 - g * 0.3) + 0.05 * Math.sin(g * 41), pz = 0.55 + 0.3 * Math.sin(g * 9.5), px = 0.24 + 0.24 * Math.sin(g * 6.1 + 1); const e = Math.min(1, d * 1.5 - (1 - g) * 0.5 * (1 - d)); const q = clamp(e); y += (py - y) * q * q; z += (pz - z) * q; x += (px - x) * q; tw += q * 1.1 * Math.sin(g * 13); }
      const w = 0.2 * (1 - 0.35 * d), c = Math.cos(tw) * w, sn = Math.sin(tw) * w; fpos.set([x - c, y, z - sn * 0.8, x + c, Math.max(0.03, y + d * 0.05 * Math.sin(i)), z + sn * 0.8], i * 6);
    }
    filmG.attributes.position.needsUpdate = true; filmG.computeVertexNormals();
  }
  function update(dt, camera, budget = 6) {
    clock += dt; U.uT.value = clock % 1000;
    if (s.stage === 0) s.moon = clamp(s.moon + (idleN === 3 && lod > 0 ? dt : -dt) / 2);   // 沒進入時，走近島才看得到月亮
    work(budget);
    for (let k = 0; k <= N; k++) { ageV[k] += dt; if (hitV[k] > 0.28) hitV[k] = Math.max(0.28, hitV[k] - dt * 0.22); }
    // 晃：風＋被掃到時的抽動（阻尼擺）
    const wind = reduce ? 0 : 0.022 * Math.sin(clock * 0.8) + 0.012 * Math.sin(clock * 1.7 + 1) + (s.stage === 3 ? 0.03 * Math.sin(clock * 1.05) : 0);
    s.swingV += (-s.swing * 11 - s.swingV * 0.9) * dt; s.swing += s.swingV * dt; if (reduce) s.swing = 0;
    pivot.rotation.set(wind * 0.6 + s.swing * 0.1, 0, wind + s.swing * 0.35);
    const vib = !reduce && (s.push || s.sDur) ? 0.0035 * Math.sin(clock * 90) : 0; hang.position.x = vib;
    // 雕像
    cutU.uCut.value = s.cut; const scanY = SCAN0 + (SCAN1 - SCAN0) * s.scan; scanU.uScan.value = scanY;
    const body = s.morph > 0 ? 1 - ss(0.02, 0.4, s.morph) : 1; scanU.uGhost.value = body * (s.done ? 0.9 : 1);
    figs.marsyas.mesh.visible = !!figs.marsyas.ready && body > 0.01;
    figs.apolloA.mesh.visible = !!figs.apolloA.ready && s.cut < 2; figs.apolloB.mesh.visible = !!figs.apolloB.ready && s.cut > SCAN0 + 0.02;
    const held = s.morph <= 0.02; pipes.visible = held; fallen.visible = !held && lod > 0;
    // 墨鏡：第二部從上面滑下來戴上；第三部摘下來，停在手邊
    const g1 = clamp(s.glasses), g2 = clamp(s.glasses - 1); shades.visible = lod > 0 && g1 > 0;
    if (shades.visible) { const e = 1 - ss(0, 1, g1), h = ss(0, 1, g2); shades.position.set(A_EYES[0] + (-0.13 - A_EYES[0]) * h, A_EYES[1] + e * 0.3 + (1.5 - A_EYES[1]) * h + 0.12 * Math.sin(h * Math.PI), A_EYES[2] + (0.74 - A_EYES[2]) * h); shades.rotation.set(-e * 0.8 + 0.5 * h, 0.7 * h, 0.5 * h); }
    // 光：指尖 → 掃描線
    apollo.updateMatrixWorld(); tip.set(A_HAND[0], A_HAND[1], A_HAND[2] + 0.02); apollo.localToWorld(tip);
    const pulse = s.stage === 2 && s.sDur ? 1 : s.stage === 0 && idleN === 2 ? 0.8 : 0.45, L = s.lamp * pulse;
    U.uLP.value.copy(tip); const cutting = s.cut > SCAN0 && s.cut < 2.05;
    if (cutting) { a0.set(0, s.cut, 0.35); apollo.localToWorld(a0); U.uLP.value.copy(a0); }
    U.uLC.value.copy(LAMP).multiplyScalar(cutting ? 2.6 : L * 2.9);
    U.uMC.value.setRGB(0.5, 0.58, 0.8).multiplyScalar(s.moon * 0.85);
    group.worldToLocal(a0.copy(tip)); const sy = HOOF - scanY;
    fan.visible = lod > 0 && s.lamp > 0.01 && !s.done; fanU.uA.value = L * 0.95 + 0.06 * s.lamp;
    if (fan.visible) { const dx = KNOT[0] - a0.x, dz = KNOT[2] - a0.z, l = Math.hypot(dx, dz), px = -dz / l * 0.42, pz = dx / l * 0.42, ex = KNOT[0] + dx / l * 0.1, ez = KNOT[2] + dz / l * 0.1; fg.attributes.position.array.set([a0.x, a0.y, a0.z, ex - px, sy, ez - pz, ex + px, sy, ez + pz]); fg.attributes.position.needsUpdate = true; }
    data.visible = lod > 1 && s.stage === 2 && s.lamp > 0.05 && !s.done && s.stroke + (s.sDur ? 1 : 0) > 0; dU.uA.value = data.visible ? 0.35 + 0.65 * pulse : 0; dU.uFrom.value.set(KNOT[0], sy, 0.12);
    b0.set(A_HEAD[0], A_HEAD[1] + 0.03, A_HEAD[2]); apollo.localToWorld(b0); group.worldToLocal(b0); dU.uTo.value.copy(b0);
    memory.visible = lod > 1 && s.stage === 2 && !s.done; memU.uA.value = memory.visible ? ss(1, 4, s.t) : 0; memU.uFade.value = clamp(s.scan * 1.15);
    // 聲音的 ∞ → 8
    wave.visible = lod > 0 && (s.stage === 1 || (s.stage === 0 && idleN === 1)); if (wave.visible) { const b = s.breath; waveU.uB.value = b; waveU.uRot.value = Math.PI / 2 * ss(0, 1, s.peak); waveU.uL.value.set(1, ss(0.3, 0.5, b), ss(0.5, 0.68, b), ss(0.7, 0.86, b)); waveU.uA.value = 0.55 + 0.45 * b; }
    halo.visible = lod > 0 && !!figs.apolloA.ready; const w2 = s.stage === 2 || idleN === 2 && !s.stage ? ss(0, 0.06, s.scan) : 0, w3 = s.stage === 3 || idleN === 3 && !s.stage ? 1 : 0; haloU.uW.value.set((1 - w2) * (1 - w3), w2 * (1 - w3), w3); haloU.uProg.value = s.scan; haloU.uA.value = 0.85 + (s.won ? 0.5 * Math.exp(-(1 - s.peak) * 3) * (0.5 + 0.5 * Math.sin(clock * 9)) * (1 - s.peak) : 0);
    updateFilm(); filmU.uDrop.value = ss(0.2, 1, s.drop); filmU.uA.value = s.stage === 3 ? 1 - ss(0, 0.5, s.morph) : 1;
    // 階梯
    stairU.uGrow.value = s.grow; stairs.visible = s.grow > 0; stairG.instanceCount = lod > 1 ? SH : lod > 0 ? 3 : 1; stairU.uSh.value = stairG.instanceCount;
    bones.visible = lod > 0 && s.morph > 0 && s.morph < 1 && morph.ready; morphU.uM.value = s.morph;
    dust.visible = dogs.visible = lod > 1 && s.grow > 1; moon.visible = s.moon > 0.01; moonU.uA.value = s.moon; showSteps(s.grow > N);
    gU.uBody.value = body; gU.uFoot.value = ss(0, 8, s.grow); ground.visible = lod > 0; needles.visible = lod > 0; rope.visible = lod > 0;
  }
  function setDetail(n) { lod = n; want = n > 1 ? 1 : 0; }
  function setLight(d, ps) { day = d; dU.uScale.value = ps * scale; waveU.uPx.value = 1 / Math.max(200, ps); }
  function dispose() {
    for (const k in figs) { figs[k].lo?.dispose(); figs[k].hi?.dispose(); figs[k].mesh.geometry.dispose(); }
    geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); queue.length = 0; job = null; group.clear();
  }
  return {
    group, scale, reduce, phone, state: s, toWorld, picks, stairAt, steps: N,
    get hour() { return hour === null ? null : ((hour % 24) + 24) % 24; }, get say() { return say; }, get building() { return !!job || (queue.length > 0 && queue[0][1] <= want); },
    setStage, idle(h) { if (s.stage === 0) idle(h); }, leave() { idleN = 0; setStage(0); }, step, update, setDetail, setLight, strokeNow, hit, dispose,
    push(v) { s.push = v ? 1 : 0; }, puff() { s.breath = clamp(s.breath + 0.16); },
  };
}
