// 紅茶茶包 & 柚香 · 核心（圓桌、兩張椅子、茶杯；茶包三層、白色倒影、漩渦、蒸氣、摺紙小船）
// 不碰相機、不碰介面，所以獨立頁和世界都能用同一份。
//   const tea = createTea(THREE, { scale });
//   scene.add(tea.group);   每幀 tea.update(dt, camera)；點的大小：tea.U.uScale（世界裡＝pointScale × scale）
//
// 自己的座標：公尺；桌子中心在原點，地面 y = 0。scale：整件作品的縮放。
// 世界沒有開陰影貼圖、也沒有環境反射，所以作品自己帶一張小的環境貼圖（杯子、水面的反光）和幾片柔和的影子。
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TABLE_H = 0.75, TABLE_R = 0.40;
// 茶杯：底在桌面上；r0 杯底外半徑、r1 杯口外半徑、H 杯高、WALL 杯壁厚、FLOOR 杯內底、WATER 水面（都是杯子自己的高度）
const CUP = { r0: 0.034, r1: 0.044, H: 0.092, WALL: 0.0042, FLOOR: 0.009, WATER: 0.077 };
const CUP_AT = [0.06, TABLE_H, 0.05];
const ro = (y) => CUP.r0 + (CUP.r1 - CUP.r0) * (y - 0.004) / (CUP.H - 0.004);   // 杯壁外緣半徑
const ri = (y) => ro(y) - CUP.WALL;                                                  // 杯壁內緣半徑
// 茶包：正四面體（邊長 BAG_A），水面切在高度的 BAG_W 處：上面是空氣（冰山），水面附近一層泡泡，下面是茶葉
const BAG_A = 0.05, BAG_H = BAG_A * Math.sqrt(2 / 3), BAG_W = 0.6;

const c3 = (x, y, z) => [CUP_AT[0] + x, CUP_AT[1] + y, CUP_AT[2] + z];
// 鏡頭（世界座標 [x,y,z]）：t 看哪裡、p 站哪裡；cut＝杯身要不要變透明；mood＝這一段的氣氛
//   段落順序對應原文八段；room 是全景
export const VIEWS = {
  // 全景：從路的另一側、差不多椅面高度平平地看過去，兩張椅子在桌子左右（網站主人 2026-12 挑的角度）
  room:    { name: '全景',   t: [0.15, 0.55, 0], p: [0.9, 0.6, 2.0], cut: 0 },
  cup:     { name: '茶杯',   t: c3(0, 0.06, 0), p: c3(0.12, 0.21, 0.16), cut: 0 },
  tip:     { name: '冰山',   t: c3(-0.004, 0.073, 0), p: c3(0.05, 0.09, 0.075), cut: 1, mood: { steam: 0.15 } },
  bubbles: { name: '泡泡',   t: c3(-0.002, 0.077, 0), p: c3(0.042, 0.086, 0.062), cut: 1, mood: { rain: 1.25, swirl: 0.6, steam: 0.15 } },
  base:    { name: '地基',   t: c3(0, 0.056, 0), p: c3(0.052, 0.062, 0.078), cut: 1, mood: { swirl: 0.7, steam: 0.15, jig: 1.8, ess: 1.6 } },
  vortex:  { name: '漩渦',   t: c3(0, 0.045, 0), p: c3(0.006, 0.24, 0.012), cut: 0, mood: { swirl: 2.8, ess: 1.6, amb: 2.6, steam: 0.3, spin: 1 } },
};
export const ORDER = ['cup', 'tip', 'bubbles', 'base', 'vortex'];
const MOOD0 = { rain: 1, swirl: 1, ess: 1, amb: 1, jig: 1, steam: 1, glint: 0.3, spin: 0 };

export const DEFAULTS = {   // 網站主人調好的數值（2026-12-07）
  snow: 1, refl: 1.02, under: 0.65, bubbles: 91, bubbleSize: 1.3, rainbow: 0.95, foam: 38, density: 0.8, tea: '#cd652d',
  current: 1, essence: 1400, steam: 1.3, bob: 1.2, cutLevel: 0.03,
};

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function createTea(THREE, opts = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const P = { ...DEFAULTS, ...(opts.params || {}) };
  if (mobile && !opts.params) P.essence = 1000;
  const V3 = THREE.Vector3;
  const scale = opts.scale || 1;
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };
  // 一開始就是透視杯身（網站主人定的）
  const state = { time: 0, cut: 1, cutTarget: 1, manualCut: true, view: 'room', mood: { ...MOOD0 }, moodTarget: { ...MOOD0 }, detail: 1, near: false };

  // ── 程式畫的貼圖 ──
  function canvasTex(w, h, draw, { srgb = true, repeat = [1, 1] } = {}) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = track(new THREE.CanvasTexture(cv));
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 8;
    return t;
  }
  const R = rng(5);
  const grain = (g, w, h, n, alpha, col) => {
    g.globalAlpha = alpha; g.strokeStyle = col;
    for (let i = 0; i < n; i++) {
      const y = R() * h, amp = 1 + R() * 3, f = 0.005 + R() * 0.02, ph = R() * 6;
      g.lineWidth = 0.5 + R() * 1.4; g.beginPath();
      for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * f + ph) * amp);
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  // 桌面木紋
  const woodTex = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#9a6a40'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 120 + R() * 90) { g.fillStyle = `rgba(${150 + R() * 40},${100 + R() * 30},${60 + R() * 20},.35)`; g.fillRect(x, 0, 60 + R() * 120, h); }
    g.save(); g.rotate(Math.PI / 2); g.translate(0, -w); grain(g, h, w, 260, 0.18, '#5a3418'); g.restore();
  });
  // 椅背木頭（淺一點）
  const oakTex = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = '#b98c5a'; g.fillRect(0, 0, w, h); grain(g, w, h, 70, 0.22, '#6e4524');
  });
  // 椅墊布料
  const fabricTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#a9a39a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = R() < 0.5 ? 'rgba(80,76,70,.18)' : 'rgba(230,226,218,.16)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
  }, { repeat: [3, 3] });
  // 茶包的網：白色細格（PET 纖維）
  const CELL = 0.0085;
  const netTex = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.78)'; g.lineWidth = 1.15;
    for (let i = 0; i <= 16; i++) { const k = i * 8; g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.stroke(); g.beginPath(); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); }
  });
  // 水面的細波（法線貼圖，四方連續的正弦）
  const rippleTex = (() => {
    const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'), img = g.createImageData(N, N), hgt = new Float32Array(N * N);
    const waves = Array.from({ length: 7 }, () => [1 + Math.floor(R() * 5), 1 + Math.floor(R() * 5), R() * 6.28, 0.3 + R() * 0.7]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (const [a, b, p, m] of waves) s += m * Math.sin(6.2832 * (a * x + b * y) / N + p); hgt[y * N + x] = s; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = hgt[y * N + (x + 1) % N] - hgt[y * N + (x + N - 1) % N], dy = hgt[((y + 1) % N) * N + x] - hgt[((y + N - 1) % N) * N + x];
      const n = new V3(-dx, -dy, 4).normalize(), i = (y * N + x) * 4;
      img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = track(new THREE.CanvasTexture(cv)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
  })();

  // ── 材質 ──
  const M = {
    wood: track(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.45 })),
    oak: track(new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.5 })),
    metal: track(new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: 0.42, metalness: 0.65 })),
    fabric: track(new THREE.MeshStandardMaterial({ map: fabricTex, roughness: 0.95 })),
    cup: track(new THREE.MeshPhysicalMaterial({ color: '#f4f1ea', roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.08, side: THREE.DoubleSide })),
  };
  const mesh = (geo, mat, cast = true, recv = true) => { const m = new THREE.Mesh(track(geo), mat); m.castShadow = cast; m.receiveShadow = recv; return m; };

  // ── 圓桌：木頭桌面、四支黑鐵腳、交叉的撐架 ──
  const table = new THREE.Group(); group.add(table);
  const top = mesh(new THREE.CylinderGeometry(TABLE_R, TABLE_R - 0.004, 0.026, 96), [M.wood, M.wood, M.wood]);
  top.position.y = TABLE_H - 0.013; table.add(top);
  // 桌面的木紋在上面（圓柱的頂面 UV 是圓盤）
  const tube = (a, b, r, mat = M.metal) => {
    const d = new V3().subVectors(b, a), len = d.length();
    const m = mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
    m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); return m;
  };
  const legs = [];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + k * Math.PI / 2, x = Math.cos(a) * 0.27, z = Math.sin(a) * 0.27;
    legs.push([x, z]); table.add(tube(new V3(x, 0, z), new V3(x, TABLE_H - 0.026, z), 0.011));
    const foot = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 10), M.metal); foot.position.set(x, 0.004, z); table.add(foot);
  }
  for (let k = 0; k < 4; k++) {
    const [x0, z0] = legs[k], [x1, z1] = legs[(k + 1) % 4];
    table.add(tube(new V3(x0, 0.19, z0), new V3(x1, 0.19, z1), 0.006));
    table.add(tube(new V3(x0, TABLE_H - 0.06, z0), new V3(0, TABLE_H - 0.03, 0), 0.007));
  }
  table.add(tube(new V3(legs[0][0], TABLE_H - 0.05, legs[0][1]), new V3(legs[2][0], TABLE_H - 0.05, legs[2][1]), 0.007));
  table.add(tube(new V3(legs[1][0], TABLE_H - 0.05, legs[1][1]), new V3(legs[3][0], TABLE_H - 0.05, legs[3][1]), 0.007));

  // ── 兩張椅子：黑鐵框、灰色椅墊、木頭椅背（微彎）──
  function chair() {
    const g = new THREE.Group(), S = 0.19, SY = 0.45;
    const seat = mesh(new RoundedBoxGeometry(0.42, 0.05, 0.41, 3, 0.014), M.fabric); seat.position.y = SY; g.add(seat);
    const sq = (w, h, d, x, y, z) => { const m = mesh(new THREE.BoxGeometry(w, h, d), M.metal); m.position.set(x, y, z); g.add(m); return m; };
    const T = 0.02;
    for (const sx of [-1, 1]) {
      sq(T, SY - 0.025, T, sx * S, (SY - 0.025) / 2, S);          // 前腳
      sq(T, 0.9, T, sx * S, 0.45, -S).rotation.x = -0.04;           // 後腳一路到椅背
      sq(T, T, 2 * S, sx * S, SY - 0.04, 0);                        // 椅面下的側框
      sq(0.012, 0.012, 2 * S, sx * S, 0.17, 0);                     // 下面的橫桿
    }
    sq(2 * S, T, T, 0, SY - 0.04, S); sq(2 * S, T, T, 0, SY - 0.04, -S); sq(2 * S, 0.012, 0.012, 0, 0.15, S);
    // 椅背：彎一點的木板
    const bg = new THREE.BoxGeometry(0.44, 0.12, 0.018, 20, 1, 1), bp = bg.attributes.position;
    for (let i = 0; i < bp.count; i++) bp.setZ(i, bp.getZ(i) + 0.9 * bp.getX(i) * bp.getX(i));
    bg.computeVertexNormals();
    const back = mesh(bg, M.oak); back.position.set(0, 0.835, -S - 0.03); back.rotation.x = -0.08; g.add(back);
    return g;
  }
  const chairs = [];
  for (const [x, z, tw] of [[-0.16, 0.6, 0.22], [0.55, -0.36, -0.12]]) {
    const ch = chair(); ch.position.set(x, 0, z); ch.rotation.y = Math.atan2(-x, -z) + tw; group.add(ch); chairs.push(ch);
  }

  // ═════ 茶杯 ═════
  const cupG = new THREE.Group(); cupG.position.set(CUP_AT[0], CUP_AT[1] + 0.0003, CUP_AT[2]); group.add(cupG);
  {
    const pts = [[0.0001, 0], [CUP.r0 - 0.004, 0], [CUP.r0 - 0.001, 0.0008], [CUP.r0, 0.004]];
    for (let i = 1; i <= 12; i++) { const y = 0.004 + (CUP.H - 0.004) * i / 12; pts.push([ro(y), y]); }
    const rc = CUP.r1 - CUP.WALL / 2;
    for (let i = 1; i < 10; i++) { const a = Math.PI * i / 10; pts.push([rc + CUP.WALL / 2 * Math.cos(a), CUP.H + CUP.WALL * 0.45 * Math.sin(a)]); }
    for (let i = 0; i < 12; i++) { const y = CUP.H - (CUP.H - CUP.FLOOR) * i / 12; pts.push([ri(y), y]); }
    pts.push([ri(CUP.FLOOR), CUP.FLOOR], [0.0001, CUP.FLOOR]);
    const lathe = new THREE.LatheGeometry(pts.reverse().map(([x, y]) => new THREE.Vector2(x, y)), 96);
    const body = mesh(lathe, M.cup); cupG.add(body);
    const handle = mesh(new THREE.TorusGeometry(0.023, 0.0055, 14, 40, Math.PI * 1.15), M.cup);
    handle.rotation.z = -Math.PI * 0.575; handle.position.set(ro(0.05) + 0.004, 0.05, 0); cupG.add(handle);
    state.cupMeshes = [body, handle];
    // 杯底實心的一塊：杯身變透明時也擋住下面的桌子（不然會看到桌面從茶底下透出來）
    const footMat = track(new THREE.MeshStandardMaterial({ color: '#efebe4', roughness: 0.35 }));
    const foot = new THREE.Mesh(track(new THREE.CylinderGeometry(ri(CUP.FLOOR) - 0.0003, CUP.r0 - 0.0015, CUP.FLOOR - 0.0004, 64)), footMat);
    foot.position.y = (CUP.FLOOR - 0.0004) / 2; cupG.add(foot);
  }
  const cupBodyMeshes = state.cupMeshes;

  // 茶湯：上面的水面（反光、細波）＋看不見的「體積」（內壁越深越濃、杯身透明時看得到側面）
  const U = {
    uTime: { value: 0 }, uScale: { value: 800 }, uRain: { value: 1 },
    uTeaT: { value: new THREE.Color().setStyle(P.tea, THREE.LinearSRGBColorSpace) }, uDen: { value: P.density }, uFront: { value: 0 },
    uWaterY: { value: CUP_AT[1] + CUP.WATER }, uLen: { value: 1 },
    uSnow: { value: P.snow }, uUnder: { value: P.under }, uRefl: { value: P.refl },
    uBagInv: { value: new THREE.Matrix4() }, uPl: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) },
  };
  // 茶會吸光：底下看到的東西乘上「穿透色」，越深越濃（乘法混合，不經過色調映射）
  const volVS = `varying float vY;void main(){vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  const volFS = (expr) => `uniform vec3 uTeaT;uniform float uDen,uFront;varying float vY;
void main(){float d=clamp((${CUP.WATER.toFixed(4)}-vY)/${(CUP.WATER - CUP.FLOOR).toFixed(4)},0.,1.);
 gl_FragColor=vec4(pow(max(uTeaT,vec3(.001)),vec3(uDen*(${expr}))),1.);}`;
  const volMat = (expr, side) => track(new THREE.ShaderMaterial({
    uniforms: U, vertexShader: volVS, fragmentShader: volFS(expr), transparent: true, depthWrite: false, side, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
  }));
  const sideGeo = track(new THREE.CylinderGeometry(ri(CUP.WATER) - 0.0004, ri(CUP.FLOOR) - 0.0004, CUP.WATER - CUP.FLOOR - 0.0005, 64, 1, true));
  sideGeo.translate(0, (CUP.WATER + CUP.FLOOR + 0.0005) / 2, 0);
  const liqBack = new THREE.Mesh(sideGeo, volMat('.5+2.4*d', THREE.BackSide)); liqBack.renderOrder = 0.5; cupG.add(liqBack);
  const liqFront = new THREE.Mesh(sideGeo, volMat('(1.+1.6*d)*uFront', THREE.FrontSide)); liqFront.renderOrder = 4; cupG.add(liqFront);
  const botGeo = track(new THREE.CircleGeometry(ri(CUP.FLOOR) - 0.0004, 64)); botGeo.rotateX(-Math.PI / 2); botGeo.translate(0, CUP.FLOOR + 0.0005, 0);
  const liqBot = new THREE.Mesh(botGeo, volMat('2.9', THREE.FrontSide)); liqBot.renderOrder = 0.4; cupG.add(liqBot);
  // 水面：一層乘上淺淺的茶色（水面下的茶葉、杯壁都隔著它），一層只有反光（窗、房間、細波）
  const surfMat = track(new THREE.MeshStandardMaterial({
    color: '#000000', roughness: 0.04, metalness: 0, normalMap: rippleTex, normalScale: new THREE.Vector2(0.14, 0.14),
    envMapIntensity: 1.4, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
  const surfGeo = track(new THREE.CircleGeometry(ri(CUP.WATER) - 0.0002, 72)); surfGeo.rotateX(-Math.PI / 2); surfGeo.translate(0, CUP.WATER, 0);
  const surfTint = new THREE.Mesh(surfGeo, volMat('.5', THREE.DoubleSide)); surfTint.renderOrder = 1; cupG.add(surfTint);
  const surf = new THREE.Mesh(surfGeo, surfMat); surf.renderOrder = 1.05; cupG.add(surf);
  // 冰山的白色倒影：水面每一點往上反射的光線，打到茶包露出水面的部分就是白的（直接在 shader 裡跟四面體求交）
  const reflMat = track(new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `varying vec3 vW;varying vec2 vL;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vL=position.xz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `uniform mat4 uBagInv;uniform vec4 uPl[4];uniform float uTime,uRefl;varying vec3 vW;varying vec2 vL;
void main(){vec3 V=normalize(vW-cameraPosition);
 vec3 N=normalize(vec3(sin(vL.x*700.+uTime*2.1)*.012+sin(vL.y*430.-uTime*1.3)*.01,1.,cos(vL.y*650.+uTime*1.7)*.012));
 vec3 R=reflect(V,N);if(R.y<=0.)discard;
 vec3 o=(uBagInv*vec4(vW,1.)).xyz,d=normalize((uBagInv*vec4(R,0.)).xyz);
 float tn=0.,tf=1e3;
 for(int i=0;i<4;i++){vec3 n=uPl[i].xyz;float dn=dot(n,d),on=uPl[i].w-dot(n,o);
  if(abs(dn)<1e-6){if(on<0.)discard;}else{float t=on/dn;if(dn<0.)tn=max(tn,t);else tf=min(tf,t);}}
 if(tn>=tf||tn<=1e-5)discard;
 float a=uRefl*(.45+.55*exp(-tn*60.));
 gl_FragColor=vec4(vec3(1.,.985,.96)*a,1.);}`,
  }));
  const refl = new THREE.Mesh(surfGeo, reflMat); refl.renderOrder = 2.4; cupG.add(refl);   // 畫在茶包之後：水面在水下網面的前面
  // 杯緣一圈淡淡的亮線（水和杯壁接觸的地方）
  const menis = new THREE.Mesh(track(new THREE.TorusGeometry(ri(CUP.WATER) - 0.0004, 0.00045, 6, 96)), track(new THREE.MeshBasicMaterial({ color: '#ffd9a8', transparent: true, opacity: 0.35, depthWrite: false })));
  menis.rotation.x = Math.PI / 2; menis.position.y = CUP.WATER + 0.0002; menis.renderOrder = 1.1; cupG.add(menis);

  // ═════ 茶包：白色軟金字塔，分成三層 ═════
  const bagG = new THREE.Group(); cupG.add(bagG);
  const bagV = (() => { const r = BAG_A / Math.sqrt(3); const v = [0, 1, 2].map((k) => { const t = Math.PI / 2 + k * 2 * Math.PI / 3; return new V3(r * Math.cos(t), 0, r * Math.sin(t)); }); v.push(new V3(0, BAG_H, 0)); return v; })();
  const YW = BAG_H * BAG_W;   // 茶包自己座標裡的水面高度
  const bagSpots = [];        // 水面下的網面上的點（精華從這裡流出去）
  const bagGeo = (() => {
    const n = 18, bulge = BAG_A * 0.085, cen = new V3(0, BAG_H / 4, 0), pos = [], uv = [], idx = [];
    let planeN = 0;
    for (const f of [[0, 1, 3], [1, 2, 3], [2, 0, 3], [0, 2, 1]]) {
      let [A, B, C] = f.map((i) => bagV[i]);
      const nrm = new V3().subVectors(B, A).cross(new V3().subVectors(C, A)).normalize();
      const fc = A.clone().add(B).add(C).multiplyScalar(1 / 3);
      if (nrm.dot(fc.sub(cen)) < 0) { [B, C] = [C, B]; nrm.negate(); }
      U.uPl.value[planeN++].set(nrm.x, nrm.y, nrm.z, nrm.dot(A) + bulge * 0.45);
      const e1 = B.clone().sub(A).normalize(), e2 = nrm.clone().cross(e1), base = pos.length / 3;
      const id = (i, j) => base + i * (n + 1) - (i * (i - 1)) / 2 + j;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
        const u = i / n, v = j / n, w = 1 - u - v;
        const p = A.clone().multiplyScalar(w).addScaledVector(B, u).addScaledVector(C, v).addScaledVector(nrm, bulge * 27 * u * v * w);
        pos.push(p.x, p.y, p.z); const d = p.clone().sub(A); uv.push(d.dot(e1) / CELL, d.dot(e2) / CELL);
        if (p.y < YW - 0.002 && u * v * w > 0.002) bagSpots.push(p.clone().addScaledVector(nrm, 0.0012), nrm.clone());
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
        idx.push(id(i, j), id(i + 1, j), id(i, j + 1));
        if (j < n - i - 1) idx.push(id(i + 1, j), id(i + 1, j + 1), id(i, j + 1));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    return track(g);
  })();
  // 水面下的東西隔著茶：在 shader 裡乘上茶色（水面已經先畫了）；越深越濃
  const UNDER = `float dep=(uWaterY-vWY)/uLen;float uw=smoothstep(0.,.0008,dep);float dk=uDen*(.6+2.2*clamp(dep/.068,0.,1.));
 vec3 tl=pow(max(uTeaT,vec3(.001)),vec3(2.2*dk));`;
  // 茶包像冰山：露出水面的部分雪白、幾乎不透明；進到茶裡，從淺淺的琥珀色一路漸層到深紅褐
  const ICE = `float dep=(uWaterY-vWY)/uLen;float uw=smoothstep(-.0003,.0005,dep);float dn=clamp(dep/.04,0.,1.);
 vec3 T=pow(max(uTeaT,vec3(.001)),vec3(uDen*(.15+3.6*dn)));
 vec3 snowC=mix(gl_FragColor.rgb,vec3(1.,.99,.975),uSnow*.75);float snowA=mix(gl_FragColor.a,.93,uSnow);
 vec3 iceC=mix(gl_FragColor.rgb,vec3(1.),.55)*T*1.25;float iceA=uUnder*(1.-.3*dn)+gl_FragColor.a*.25;
 gl_FragColor=vec4(mix(snowC,iceC,uw),mix(snowA,iceA,uw));`;
  const tintUnder = (mat, ice) => {
    mat.onBeforeCompile = (sh) => {
      for (const k of ['uWaterY', 'uTeaT', 'uDen', 'uLen', 'uSnow', 'uUnder']) sh.uniforms[k] = U[k];
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <project_vertex>', '#include <project_vertex>\nvWY=(modelMatrix*vec4(transformed,1.)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY;uniform float uWaterY,uDen,uLen,uSnow,uUnder;uniform vec3 uTeaT;')
        .replace('#include <tonemapping_fragment>', (ice ? ICE : UNDER + 'gl_FragColor.rgb*=mix(vec3(1.),tl,uw);') + '\n#include <tonemapping_fragment>');
    };
    return mat;
  };
  const bagMat = (side) => tintUnder(track(new THREE.MeshStandardMaterial({ map: netTex, color: '#ffffff', transparent: true, roughness: 0.6, side, depthWrite: true, envMapIntensity: 0.8 })), true);
  const bagBack = new THREE.Mesh(bagGeo, bagMat(THREE.BackSide)); bagBack.renderOrder = 2; bagG.add(bagBack);
  const bagFront = new THREE.Mesh(bagGeo, bagMat(THREE.FrontSide)); bagFront.renderOrder = 2.1; bagG.add(bagFront);
  // 封邊：六條稜線
  const seamMat = tintUnder(track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, transparent: true, opacity: 0.85 })), false);
  for (const [a, b] of [[0, 1], [1, 2], [2, 0], [0, 3], [1, 3], [2, 3]]) {
    const A = bagV[a], B = bagV[b], d = new V3().subVectors(B, A), len = d.length();
    const s = new THREE.Mesh(track(new THREE.CylinderGeometry(0.00055, 0.00055, len, 5)), seamMat);
    s.position.copy(A).addScaledVector(d, 0.5); s.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); s.renderOrder = 2.2; bagG.add(s);
  }
  // 四面體裡隨機取一點（重心座標）；m＝離表面至少多少（0–1）
  const inBag = (rand, m = 0.04) => {
    for (;;) {
      const e = [0, 1, 2, 3].map(() => -Math.log(rand() + 1e-9)), s = e[0] + e[1] + e[2] + e[3];
      const w = e.map((x) => x / s); if (Math.min(...w) < m) continue;
      return new V3().addScaledVector(bagV[0], w[0]).addScaledVector(bagV[1], w[1]).addScaledVector(bagV[2], w[2]).addScaledVector(bagV[3], w[3]);
    }
  };
  // 第三層（地基）：茶葉碎末＋小葉梗
  const leafRand = rng(11);
  const flakeGeo = track(new THREE.IcosahedronGeometry(1, 0));
  const flakeMat = track(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72, envMapIntensity: 0.5 }));
  const NF = 1100, NS = 70;
  const flakes = new THREE.InstancedMesh(flakeGeo, flakeMat, NF); flakes.castShadow = false; bagG.add(flakes);
  const stemGeo = track(new THREE.CylinderGeometry(1, 1, 1, 5));
  const stems = new THREE.InstancedMesh(stemGeo, flakeMat, NS); bagG.add(stems);
  const leafBase = [];
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
    const put = (im, i, kind) => {
      let p; do { p = inBag(leafRand, 0.035); } while (p.y > BAG_H * 0.4);
      q.setFromEuler(new THREE.Euler(leafRand() * 6.28, leafRand() * 6.28, leafRand() * 6.28));
      const s = kind ? new V3(0.0004, 0.0025 + leafRand() * 0.0035, 0.0004) : new V3(0.0009 + leafRand() * 0.0014, 0.00028 + leafRand() * 0.0003, 0.0007 + leafRand() * 0.001);
      m4.compose(p, q, s); im.setMatrixAt(i, m4);
      if (kind) col.setHSL(0.07 + leafRand() * 0.02, 0.45, 0.22 + leafRand() * 0.1); else col.setHSL(0.03 + leafRand() * 0.05, 0.5 + leafRand() * 0.25, 0.025 + leafRand() * 0.05);
      im.setColorAt(i, col);
      leafBase.push({ im, i, p: p.clone(), q: q.clone(), s, ph: leafRand() * 6.28, f: 0.7 + leafRand() * 1.4, ax: new V3(leafRand() - 0.5, leafRand() - 0.5, leafRand() - 0.5).normalize() });
    };
    for (let i = 0; i < NF; i++) put(flakes, i, 0);
    for (let i = 0; i < NS; i++) put(stems, i, 1);
    flakes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); stems.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  // 第二層：近百顆小氣球，下面的較大、越往上越細小，每顆反射小彩虹
  const bubbleMat = track(new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vN,vV;varying float vS,vWY;
void main(){mat4 im=instanceMatrix;vec4 wp=modelMatrix*im*vec4(position,1.);vWY=wp.y;vN=normalize(mat3(modelMatrix*im)*normal);vV=cameraPosition-wp.xyz;
 vS=fract(im[3].x*713.1+im[3].z*311.7+im[3].y*97.3);gl_Position=projectionMatrix*viewMatrix*wp;}`,
    fragmentShader: `uniform float uTime,uRain,uWaterY,uDen,uLen;uniform vec3 uTeaT;varying vec3 vN,vV;varying float vS,vWY;
vec3 film(float x){return mix(vec3(1.,.8,.55),vec3(.86,.4,.16),.5+.5*cos(6.2832*x));}   // 泡泡反射的顏色：接近紅茶的琥珀到紅褐
void main(){vec3 N=normalize(vN),V=normalize(vV);float ndv=abs(dot(N,V));float f=pow(1.-ndv,2.);
 float th=ndv*1.4+vS*2.+N.y*.6+uTime*.06;vec3 rb=film(th);
 vec3 L1=normalize(vec3(-.6,.8,.3)),L2=normalize(vec3(.5,.6,-.6));
 float sp=pow(max(dot(reflect(-L1,N),V),0.),90.)*1.6+pow(max(dot(reflect(-L2,N),V),0.),40.)*.5;
 vec3 col=mix(vec3(1.),rb,clamp(uRain*.8,0.,1.))*(.5+.8*f)+sp;
 float a=clamp(.1+f*.8*clamp(.45+uRain*.55,0.,1.6)+sp,0.,1.);
 ${UNDER}col*=mix(vec3(1.),tl,uw*.8);
 gl_FragColor=vec4(col,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`,
  }));
  const bubbleGeo = track(new THREE.SphereGeometry(1, 18, 12));
  let bubbles = null;
  function buildBubbles() {
    if (bubbles) { bagG.remove(bubbles); bubbles.dispose(); }
    const n = Math.round(P.bubbles), r = rng(23), y0 = YW - 0.0105, y1 = YW + 0.0018, list = [];
    let tries = 0;
    while (list.length < n && tries++ < 40000) {
      const p = inBag(r, 0.03); if (p.y < y0 || p.y > y1) continue;
      const t = (p.y - y0) / (y1 - y0), rad = (0.0022 - 0.0016 * t) * (0.75 + r() * 0.5) * P.bubbleSize;
      if (list.some((b) => b.p.distanceTo(p) < (b.r + rad) * 0.9)) continue;
      list.push({ p, r: rad });
    }
    bubbles = new THREE.InstancedMesh(bubbleGeo, bubbleMat, list.length); bubbles.renderOrder = 1.5; bubbles.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    list.forEach((b, i) => { m4.makeScale(b.r, b.r * 0.94, b.r).setPosition(b.p); bubbles.setMatrixAt(i, m4); });
    bagG.add(bubbles); state.bubbleCount = list.length;
  }
  buildBubbles();
  // 一點點泡沫，浮在杯子內壁的邊緣（跟著漩渦慢慢繞）
  const foamG = new THREE.Group(); cupG.add(foamG);
  let foam = null;
  function buildFoam() {
    if (foam) { foamG.remove(foam); foam.dispose(); }
    const n = Math.round(P.foam), r = rng(41), list = [], RW = ri(CUP.WATER);
    const centers = [0.4, 1.9, 3.3, 4.6, 5.6].map((a) => a + r() * 0.4);
    let tries = 0;
    while (list.length < n && tries++ < 20000) {
      const c = centers[Math.floor(r() * centers.length)], a = c + (r() - 0.5) * (r() < 0.25 ? 1.6 : 0.5);
      const rad = (0.0005 + r() * r() * 0.0013) * P.bubbleSize;
      const rr = RW - rad * (0.95 + r() * 1.6) - (r() < 0.3 ? rad * 2.2 : 0);
      const p = new V3(Math.cos(a) * rr, CUP.WATER + rad * 0.25, Math.sin(a) * rr);
      if (list.some((b) => b.p.distanceTo(p) < (b.r + rad) * 0.95)) continue;
      list.push({ p, r: rad });
    }
    foam = new THREE.InstancedMesh(bubbleGeo, bubbleMat, Math.max(1, list.length)); foam.count = list.length; foam.renderOrder = 1.5; foam.frustumCulled = false;
    const m4 = new THREE.Matrix4();
    list.forEach((b, i) => { m4.makeScale(b.r, b.r * 0.8, b.r).setPosition(b.p); foam.setMatrixAt(i, m4); });
    foamG.add(foam);
  }
  buildFoam();
  // 摺紙小船：白紙摺的，船身一半吃進茶裡；平常收著，按「小船」才放下來
  const boatG = new THREE.Group(); boatG.visible = false; cupG.add(boatG);
  {
    const L = 0.02, Lb = 0.012, W = 0.0085, h1 = 0.0052, h2 = 0.0115, pos = [];
    const tri = (a, b, c) => pos.push(...a, ...b, ...c);
    for (const s of [-1, 1]) {
      const k0 = [-Lb / 2, 0, 0], k1 = [Lb / 2, 0, 0], r0 = [-Lb / 2, h1, s * W / 2], r1 = [Lb / 2, h1, s * W / 2];
      tri(k0, k1, r1); tri(k0, r1, r0);                                         // 船身側面
      tri(k0, r0, [-L / 2, h1 * 1.12, 0]); tri(k1, [L / 2, h1 * 1.12, 0], r1);   // 船頭、船尾翹起來的三角
      tri([-Lb / 2 * 1.05, h1 * 0.55, s * 0.0007], [Lb / 2 * 1.05, h1 * 0.55, s * 0.0007], [0, h2, 0]);   // 中間的帆（兩層紙）
      tri(r0, r1, [0, h1 * 0.55, s * 0.0007]);                                  // 船緣往內摺的一片
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const paper = track(new THREE.MeshStandardMaterial({ color: '#f7f3ea', roughness: 0.92, side: THREE.DoubleSide, flatShading: true }));   // 實心的，水面下由茶面那層乘上茶色
    const boat = new THREE.Mesh(track(g), paper); boat.position.y = -0.0024; boat.castShadow = true; boatG.add(boat);
  }
  state.boat = { on: false, k: 0, a: 2.2, drop: 0 };
  function setBoat(on) {
    const b = state.boat; b.on = on;
    if (on && b.k < 0.01) { b.drop = 1; boatG.visible = true; }
  }

  // 茶包的線，越過杯緣掛著一張小標籤
  const tagTex = canvasTex(220, 280, () => {});
  function drawTag() {
    const g = tagTex.image.getContext('2d'), w = 220, h = 280;
    g.fillStyle = '#f5f0e4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9a46a'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = '#6a2410'; g.textAlign = 'center'; g.font = '600 50px "Noto Serif TC",serif'; g.fillText('Black', w / 2, 112); g.fillText('Tea', w / 2, 162);
    g.fillStyle = '#c08a16'; g.font = '500 40px "Noto Serif TC",serif'; g.fillText('& 柚香', w / 2, 210);
    tagTex.needsUpdate = true;
  }
  drawTag(); if (document.fonts) document.fonts.ready.then(drawTag);
  const PHI = -2.25, dirS = new V3(Math.cos(PHI), 0, Math.sin(PHI));
  const tag = new THREE.Mesh(track(new THREE.PlaneGeometry(0.02, 0.0255)), track(new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.8, side: THREE.FrontSide })));
  // 標籤背面是素面的紙（杯身透明時從杯子裡看過去，字才不會左右顛倒）
  const tagBack = new THREE.Mesh(tag.geometry, track(new THREE.MeshStandardMaterial({ color: '#f1ece0', roughness: 0.8 }))); tagBack.rotation.y = Math.PI; tag.add(tagBack);
  const tagY = CUP.H - 0.034, tagR = ro(tagY) + 0.0011;
  tag.position.set(dirS.x * tagR, tagY, dirS.z * tagR); tag.rotation.y = Math.atan2(dirS.x, dirS.z);
  tag.rotateX(Math.atan((CUP.r1 - CUP.r0) / CUP.H)); tag.castShadow = true; cupG.add(tag);
  const stringMat = track(new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: 0.8 }));
  let stringMesh = null;
  const apex = new V3(), tmp = new V3();
  function buildString() {
    bagG.updateMatrix(); apex.set(0, BAG_H + 0.0008, 0).applyMatrix4(bagG.matrix);
    const rim = CUP.r1 - CUP.WALL / 2, top = CUP.H + CUP.WALL * 0.45 + 0.0006;
    const at = (r, y) => new V3(dirS.x * r, y, dirS.z * r);
    const inside = at(rim - CUP.WALL / 2 - 0.0012, CUP.H - 0.002);
    const mid = apex.clone().lerp(inside, 0.5); mid.y += 0.004;
    const pts = [apex.clone(), mid, inside, at(rim, top), at(CUP.r1 + 0.0009, CUP.H - 0.002), at(ro(CUP.H - 0.018) + 0.0009, CUP.H - 0.018), at(tagR, tagY + 0.0128)];
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 48, 0.00035, 4);
    if (stringMesh) { stringMesh.geometry.dispose(); stringMesh.geometry = g; }
    else { stringMesh = new THREE.Mesh(g, stringMat); stringMesh.renderOrder = 2.3; cupG.add(stringMesh); }
  }

  // ═════ 粒子：茶的精華與洋流、蒸氣、柚香的金色光點 ═════
  const ptVS = `attribute float aA,aS;attribute vec3 aC;uniform float uScale,uFadeN;varying float vA;varying vec3 vC;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aS*uScale/-mv.z,1.,120.);vA=aA*smoothstep(uFadeN*.3,uFadeN,-mv.z);vC=aC;}`;
  const ptFS = (hard) => `varying float vA;varying vec3 vC;
void main(){vec2 c=gl_PointCoord-.5;float d=length(c);if(d>.5)discard;float a=vA*(1.-smoothstep(${hard.toFixed(2)},.5,d));gl_FragColor=vec4(vC,a);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
  function pool(n, hard, blending, order, fadeN = 0.0001) {
    const g = track(new THREE.BufferGeometry());
    const pos = new Float32Array(n * 3), a = new Float32Array(n), s = new Float32Array(n), c = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aA', new THREE.BufferAttribute(a, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aS', new THREE.BufferAttribute(s, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aC', new THREE.BufferAttribute(c, 3));
    g.boundingSphere = new THREE.Sphere(new V3(0, 0.12, 0), 0.25);
    const m = track(new THREE.ShaderMaterial({ uniforms: { ...U, uFadeN: { value: fadeN } }, vertexShader: ptVS, fragmentShader: ptFS(hard), transparent: true, depthWrite: false, blending }));
    const pts = new THREE.Points(g, m); pts.renderOrder = order;
    return { pts, g, pos, a, s, c, n, age: new Float32Array(n), life: new Float32Array(n), v: new Float32Array(n * 3), k: new Uint8Array(n), seed: new Float32Array(n) };
  }
  const lin = (h) => new THREE.Color(h);
  const ESS = lin('#c98a4e'), AMB = lin('#dcae78'), STEAM = lin('#fff6ea'), GOLD = lin('#ffc94a');
  let ess = null;
  const pr = rng(31);
  function spawnEss(i, t0) {
    const e = ess, k = e.k[i]; e.age[i] = t0 ? -pr() * 6 : 0; e.life[i] = k ? 7 + pr() * 7 : 4 + pr() * 6;
    if (k === 0) {
      const j = Math.floor(pr() * (bagSpots.length / 2)) * 2;
      tmp.copy(bagSpots[j]).applyMatrix4(bagG.matrix);
      const nn = bagSpots[j + 1].clone().transformDirection(bagG.matrix);
      e.pos.set([tmp.x, tmp.y, tmp.z], i * 3); e.v.set([nn.x * 0.004, nn.y * 0.004 - 0.002, nn.z * 0.004], i * 3);
      e.c.set([ESS.r, ESS.g, ESS.b], i * 3);
    } else {
      const y = CUP.FLOOR + 0.002 + pr() * (CUP.WATER - CUP.FLOOR - 0.004), r = (ri(y) - 0.002) * Math.sqrt(pr()), a = pr() * 6.28;
      e.pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); e.v.fill(0, i * 3, i * 3 + 3);
      e.c.set([AMB.r, AMB.g, AMB.b], i * 3);
    }
  }
  function buildEssence() {
    if (ess) { cupG.remove(ess.pts); }
    ess = pool(Math.round(P.essence), 0.0, THREE.NormalBlending, 3);
    bagG.updateMatrix();
    for (let i = 0; i < ess.n; i++) ess.k[i] = i % 10 < 6 ? 0 : 1;
    for (let i = 0; i < ess.n; i++) spawnEss(i, true);
    ess.g.attributes.aC.needsUpdate = true; cupG.add(ess.pts);
  }
  buildEssence();
  const steam = pool(mobile ? 160 : 260, 0.0, THREE.NormalBlending, 8, 0.22);
  const glint = pool(70, 0.15, THREE.AdditiveBlending, 8.5, 0.05);
  for (const [pl, col] of [[steam, STEAM], [glint, GOLD]]) { for (let i = 0; i < pl.n; i++) { pl.c.set([col.r, col.g, col.b], i * 3); pl.age[i] = -pr() * 5; pl.life[i] = 1; pl.seed[i] = pr() * 100; } pl.g.attributes.aC.needsUpdate = true; cupG.add(pl.pts); }
  function spawnSteam(pl, i, isGlint) {
    const r = (ri(CUP.WATER) - 0.004) * Math.sqrt(pr()), a = pr() * 6.28;
    pl.pos.set([Math.cos(a) * r, CUP.WATER + 0.001, Math.sin(a) * r], i * 3);
    pl.age[i] = 0; pl.life[i] = isGlint ? 3 + pr() * 3 : 2.8 + pr() * 3; pl.seed[i] = pr() * 100;
    pl.v.set([0, (isGlint ? 0.01 : 0.014) + pr() * 0.014, 0], i * 3);
  }

  // ── 柔和的影子（世界沒有陰影貼圖）：桌下、椅下、杯下各一片 ──
  const blobTex = canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { srgb: false });
  blobTex.wrapS = blobTex.wrapT = THREE.ClampToEdgeWrapping;
  const blobMat = track(new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  const blob = (x, y, z, rx, rz, ry = 0, o = 1) => {
    const m = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1)), o === 1 ? blobMat : track(Object.assign(blobMat.clone(), { opacity: o })));
    m.rotation.set(-Math.PI / 2, 0, ry); m.scale.set(rx * 2, rz * 2, 1); m.position.set(x, y, z); m.renderOrder = -1; group.add(m); return m;
  };
  const floorBlobs = [blob(0, 0.002, 0, 0.5, 0.5, 0, 0.8)];
  for (const ch of chairs) floorBlobs.push(blob(ch.position.x, 0.0025, ch.position.z, 0.3, 0.3, -ch.rotation.y, 0.75));
  const cupBlob = blob(CUP_AT[0] + 0.012, TABLE_H + 0.0006, CUP_AT[2] + 0.008, 0.06, 0.06, 0, 0.7);

  // ── 自己帶的環境貼圖：上面亮的天空、一塊暖白的光、下面是土色（給杯子的瓷、水面、紙的反光）──
  const envTex = canvasTex(256, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#9fc3ea'); gr.addColorStop(0.45, '#e9eef0'); gr.addColorStop(0.52, '#c9b08a'); gr.addColorStop(1, '#5a4a36');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * 0.3, h * 0.25, 0, w * 0.3, h * 0.25, 40);
    sun.addColorStop(0, 'rgba(255,250,235,1)'); sun.addColorStop(1, 'rgba(255,250,235,0)');
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(w * 0.62, h * 0.12, w * 0.12, h * 0.22);
  });
  envTex.mapping = THREE.EquirectangularReflectionMapping; envTex.wrapS = THREE.RepeatWrapping;
  group.traverse((o) => { const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; for (const m of ms) if (m.isMeshStandardMaterial) { m.envMap = envTex; m.needsUpdate = true; } });

  // 遠看的樣子（第一次走遠時才做）：桌椅和杯子合成一個網格（顏色寫在頂點上，木紋、布紋取平均色），地上三片影子也合成一個
  let far = null;
  function buildFar() {
    const avg = (m) => { // 貼圖的平均色
      if (!m.map) return m.color.clone().multiplyScalar(1 - 0.5 * m.metalness);
      const cv = document.createElement('canvas'); cv.width = cv.height = 16; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(m.map.image, 0, 0, 16, 16);
      const d = g.getImageData(0, 0, 16, 16).data, c = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) c[k] += d[i + k] / 65280;
      return new THREE.Color().setRGB(...c, THREE.SRGBColorSpace);
    };
    group.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), geos = [], cols = new Map();
    const add = (g0, mat, c) => { const g = g0.index ? g0.toNonIndexed() : g0.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.clearGroups(); g.applyMatrix4(mat);
      const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); geos.push(g); };
    for (const o of [table, ...chairs]) o.traverse((m) => { if (!m.isMesh) return; const mt = Array.isArray(m.material) ? m.material[0] : m.material; if (!cols.has(mt)) cols.set(mt, avg(mt)); add(m.geometry, new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), cols.get(mt)); });
    // 杯子在這個距離只有兩三個像素：杯身是透明的，看到的是茶色，所以是一個茶色的小圓柱
    const at = (y) => new THREE.Matrix4().makeTranslation(CUP_AT[0], CUP_AT[1] + y, CUP_AT[2]), tmpG = [new THREE.CylinderGeometry(CUP.r1, CUP.r0, CUP.H, 12), new THREE.CircleGeometry(CUP.r1 * 0.88, 12).rotateX(-Math.PI / 2)];
    add(tmpG[0], at(CUP.H / 2), new THREE.Color('#8f3322')); add(tmpG[1], at(CUP.H + 0.001), new THREE.Color('#6e1f14')); tmpG.forEach((g) => g.dispose());
    const body = new THREE.Mesh(track(mergeGeometries(geos)), track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, envMap: envTex }))); geos.forEach((g) => g.dispose());
    const bg = floorBlobs.map((m) => m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))), shade = new THREE.Mesh(track(mergeGeometries(bg)), floorBlobs[0].material); bg.forEach((g) => g.dispose()); shade.renderOrder = -1;
    far = new THREE.Group(); far.add(body, shade); group.add(far);
  }
  // 遠近分級：0＝遠看的樣子（兩次繪製，什麼都不動）；1＝全部
  const inner = [ess.pts, steam.pts, glint.pts, flakes, stems, foamG];
  const nearOnly = [table, ...chairs, cupG, ...floorBlobs, cupBlob];
  function setDetail(f) {
    state.detail = f;
    if (f === 0 && !far) buildFar();
    if (far) far.visible = f === 0;
    for (const o of nearOnly) o.visible = f > 0;
    for (const o of inner) o.visible = f > 0;
    if (bubbles) bubbles.visible = f > 0;
  }
  // 作品座標 → 世界座標（鏡頭用）
  const toWorld = (a) => { group.updateWorldMatrix(true, false); return new V3(...a).applyMatrix4(group.matrixWorld); };

  // ── 更新 ──
  const m4 = new THREE.Matrix4(), q2 = new THREE.Quaternion(), p2 = new V3();
  let bobT = 0, strT = 0;
  function update(dt, cam) {
    if (reduce) dt *= 0.5;
    state.time += dt; const t = state.time; U.uTime.value = t;
    if (state.detail === 0) return;   // 遠看的樣子不會動
    // 氣氛、杯身透明度慢慢過去
    const k = 1 - Math.exp(-dt * 2.2);
    for (const key in state.mood) state.mood[key] += (state.moodTarget[key] - state.mood[key]) * k;
    const md = state.mood;
    state.cut += (state.cutTarget - state.cut) * (1 - Math.exp(-dt * 3));
    const op = 1 - state.cut * (1 - P.cutLevel);
    const tr = op < 0.995;
    if (M.cup.transparent !== tr) { M.cup.transparent = tr; M.cup.depthWrite = !tr; M.cup.needsUpdate = true; for (const m of cupBodyMeshes) m.renderOrder = tr ? 6 : 0; }
    M.cup.opacity = op; M.cup.envMapIntensity = 1 - 0.85 * state.cut; M.cup.clearcoat = 0.9 * (1 - state.cut); U.uFront.value = state.cut;
    U.uRain.value = P.rainbow * md.rain;
    rippleTex.offset.set(t * 0.004, t * 0.003);
    // 茶包漂浮：上下輕晃、慢慢轉
    const b = P.bob;
    bagG.position.set(-0.003 + Math.sin(t * 0.13) * 0.0018 * b, CUP.WATER - YW + Math.sin(t * 0.9) * 0.0005 * b, 0.002 + Math.cos(t * 0.11) * 0.0018 * b);
    state.spinA = (state.spinA || 0) - dt * 0.45 * md.spin * P.current;
    foamG.rotation.y -= dt * 0.12 * md.swirl * P.current;
    { // 小船：從上面輕輕放下來，然後跟著漩渦繞著茶包走
      const bt = state.boat;
      bt.k += ((bt.on ? 1 : 0) - bt.k) * (1 - Math.exp(-dt * 4)); if (!bt.on && bt.k < 0.01) { bt.k = 0; boatG.visible = false; }
      bt.drop = Math.max(0, bt.drop - dt / 1.4);
      bt.a += dt * 0.22 * md.swirl * P.current;
      const r = 0.026, e = bt.drop * bt.drop;
      boatG.position.set(Math.cos(bt.a) * r, CUP.WATER + e * 0.045 + Math.sin(t * 1.7) * 0.0004 * b, Math.sin(bt.a) * r);
      boatG.rotation.set(Math.sin(t * 1.3) * 0.06 * b + e * 0.5, -bt.a - Math.PI / 2 + Math.sin(t * 0.8) * 0.08, Math.sin(t * 1.1 + 1) * 0.05 * b);
      boatG.scale.setScalar(Math.max(0.001, bt.k));
    }
    bagG.rotation.order = 'YXZ';
    bagG.rotation.set(0.17 + Math.sin(t * 0.7) * 0.025 * b, 0.4 + Math.sin(t * 0.05) * 0.35 * b + state.spinA, 0.05 + Math.cos(t * 0.6) * 0.02 * b);
    bagG.updateMatrix();
    cupG.updateWorldMatrix(true, false); bagG.updateWorldMatrix(false, false);
    U.uBagInv.value.copy(bagG.matrixWorld).invert();
    U.uWaterY.value = p2.set(0, CUP.WATER, 0).applyMatrix4(cupG.matrixWorld).y;
    U.uLen.value = cupG.matrixWorld.getMaxScaleOnAxis();
    strT += dt; if (strT > 0.05 || !stringMesh) { strT = 0; buildString(); }
    const camD = cam ? cam.position.distanceTo(tmp.setFromMatrixPosition(cupG.matrixWorld)) / scale : 0;
    state.near = camD < 0.7 && state.detail > 0;
    // 小茶匠：茶葉吸水、吐出精華，輕輕地動
    if (state.near) {
      const jig = md.jig;
      for (const L of leafBase) {
        const w = Math.sin(t * L.f + L.ph);
        q2.setFromAxisAngle(L.ax, w * 0.12 * jig).premultiply(L.q);
        p2.copy(L.p); p2.y += Math.sin(t * L.f * 0.7 + L.ph * 2) * 0.00018 * jig;
        const sw = 1 + 0.06 * jig * Math.sin(t * 1.3 + L.ph);
        m4.compose(p2, q2, tmp.copy(L.s).multiplyScalar(sw)); L.im.setMatrixAt(L.i, m4);
      }
      flakes.instanceMatrix.needsUpdate = true; stems.instanceMatrix.needsUpdate = true;
    }
    // 精華與洋流：杯子裡繞圈（旋轉）＋ 中間往下、杯底往外、沿杯壁往上、水面往內的對流
    const e = ess, sw = md.swirl * P.current, A = 0.0042 * sw, essA = Math.min(1, P.density) * md.ess;
    const span = CUP.WATER - CUP.FLOOR;
    for (let i = 0; i < e.n; i++) {
      e.age[i] += dt;
      if (e.age[i] > e.life[i]) spawnEss(i);
      const i3 = i * 3; let x = e.pos[i3], y = e.pos[i3 + 1], z = e.pos[i3 + 2];
      if (e.age[i] < 0) { e.a[i] = 0; continue; }
      const r = Math.hypot(x, z) + 1e-6, rr = ri(y) - 0.0015, rn = Math.min(r / rr, 1), zn = (y - CUP.FLOOR) / span;
      const om = 0.4 * sw * (0.45 + 0.8 * rn);
      const ur = A * Math.sin(Math.PI * rn) * Math.cos(Math.PI * zn), uy = -A * 1.4 * Math.cos(Math.PI * rn) * Math.sin(Math.PI * zn);
      const dv = Math.exp(-dt * 1.2);
      e.v[i3] *= dv; e.v[i3 + 1] *= dv; e.v[i3 + 2] *= dv;
      const sink = e.k[i] === 0 ? -0.0016 * (1 - e.age[i] / e.life[i]) : 0;
      x += (-z * om + x / r * ur + e.v[i3]) * dt; z += (x * om + z / r * ur + e.v[i3 + 2]) * dt; y += (uy + sink + e.v[i3 + 1]) * dt;
      y = Math.min(Math.max(y, CUP.FLOOR + 0.0012), CUP.WATER - 0.001);
      const r2 = Math.hypot(x, z), lim = ri(y) - 0.0012; if (r2 > lim) { x *= lim / r2; z *= lim / r2; }
      e.pos[i3] = x; e.pos[i3 + 1] = y; e.pos[i3 + 2] = z;
      const u = e.age[i] / e.life[i], env = Math.sin(Math.PI * u);
      if (e.k[i] === 0) { e.a[i] = 0.26 * env * essA * (1 - 0.5 * u); e.s[i] = 0.0016 + 0.006 * u; }
      else { e.a[i] = 0.08 * env * md.amb; e.s[i] = 0.0035 + 0.003 * env; }
    }
    e.g.attributes.position.needsUpdate = true; e.g.attributes.aA.needsUpdate = true; e.g.attributes.aS.needsUpdate = true;
    // 蒸氣與柚香
    const stA = P.steam * md.steam, wind = Math.sin(t * 0.3) * 0.004;
    for (const [pl, isG] of [[steam, false], [glint, true]]) {
      for (let i = 0; i < pl.n; i++) {
        pl.age[i] += dt; if (pl.age[i] > pl.life[i]) spawnSteam(pl, i, isG);
        const i3 = i * 3; if (pl.age[i] < 0) { pl.a[i] = 0; continue; }
        const u = pl.age[i] / pl.life[i], sd = pl.seed[i];
        pl.v[i3 + 1] += dt * 0.004;
        let x = pl.pos[i3], z = pl.pos[i3 + 2];
        if (isG) { const ang = dt * (0.9 + 0.2 * Math.sin(sd)); const c = Math.cos(ang), s = Math.sin(ang); const nx = x * c - z * s, nz = x * s + z * c; x = nx * (1 + dt * 0.05); z = nz * (1 + dt * 0.05); }
        x += (Math.sin(t * 0.9 + sd) * 0.006 + wind) * dt * (0.3 + u * 2); z += Math.cos(t * 0.7 + sd * 1.3) * 0.005 * dt * (0.3 + u * 2);
        pl.pos[i3] = x; pl.pos[i3 + 2] = z; pl.pos[i3 + 1] += pl.v[i3 + 1] * dt;
        const env = Math.min(1, u * 5) * (1 - u) * (1 - u);
        if (isG) { pl.a[i] = env * Math.pow(0.5 + 0.5 * Math.sin(t * 7 + sd * 3), 4) * md.glint * P.steam; pl.s[i] = 0.0022; }
        else { pl.a[i] = env * 0.04 * stA; pl.s[i] = 0.008 + 0.04 * u; }
      }
      pl.g.attributes.position.needsUpdate = true; pl.g.attributes.aA.needsUpdate = true; pl.g.attributes.aS.needsUpdate = true;
    }
  }

  function set(key, v) {
    P[key] = v;
    if (key === 'bubbles') { buildBubbles(); bubbles.visible = state.detail > 0; }
    else if (key === 'bubbleSize') { buildBubbles(); buildFoam(); }
    else if (key === 'essence') { buildEssence(); inner[0] = ess.pts; }
    else if (key === 'tea') U.uTeaT.value.setStyle(v, THREE.LinearSRGBColorSpace);
    else if (key === 'density') U.uDen.value = v;
    else if (key === 'foam') buildFoam();
    else if (key === 'snow') U.uSnow.value = v;
    else if (key === 'under') U.uUnder.value = v;
    else if (key === 'refl') U.uRefl.value = v;
  }
  set('density', P.density);
  function setView(name) {
    const v = VIEWS[name]; state.cutTarget = state.manualCut ? 1 : v.cut; state.view = name;
    state.moodTarget = { ...MOOD0, ...(v.mood || {}) };
  }
  function setManualCut(on) { state.manualCut = on; state.cutTarget = on ? 1 : VIEWS[state.view || 'room'].cut; }

  function dispose() {
    for (const d of disposables) d.dispose();
    if (bubbles) bubbles.dispose(); if (foam) foam.dispose(); flakes.dispose(); stems.dispose();
    if (stringMesh) stringMesh.geometry.dispose();
    group.removeFromParent();
  }
  return {
    group, cup: cupG, U, P, state, reduce, mobile, scale, update, set, setView, setManualCut, setBoat, setDetail, toWorld, dispose,
    pick: [...cupBodyMeshes, surfTint, bagFront],
  };
}

