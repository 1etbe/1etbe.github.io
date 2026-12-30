// 路邊的交叉鐵柵欄 · 核心（破爛的柏油路、土、小草與咸豐草、柵欄、交會的火花、機車排氣、風）
// 不碰 DOM、不出聲音、不管相機，所以獨立頁和世界都能用同一份。
//
//   const fe = createFence(THREE, { grown, shared });
//   scene.add(fe.group);  每幀 const info = fe.update(dt)
//   info = { fired: [交會事件], pass: 機車經過?, rattle: 柵欄晃動?, gust: 風 0–1, progress: 0–1, settled: 已硬化? }
//
// grown ：一開始就已經長好（世界裡的預設，遠遠看到的是長好的柵欄）
// scale ：整件作品的縮放（放在島上時用）；roadLength：路長（柵欄座標）；ground：底下墊一塊土丘（獨立頁用）
// k     ：只把柵欄（鐵條、火花）等比例縮小，形狀不變；路不跟著縮（島上用，讓柵欄只有一層樓高）
// fenceLength：柵欄的長度（縮小前的柵欄座標，預設 FL）；cx：柵欄中心在路上的位置（路的座標）
// view：{ from, at }（路的座標）進入時的鏡頭位置與看的點（島上用，由 config 的 enterView 換算）
// shared：要和宿主共用的 uniforms（例如世界的 uDay）
//
// 柵欄在自己的座標裡：沿 x 展開，長 FL、高 H，站在 z = ZF、瀝青面 y = Y0 上。
// 每根鐵條是一條路徑：從瀝青（或端柱）斜斜竄出，穿過別的鐵條，到頂端時繞著對方捲起來。
// 生長由 uG（生長時鐘，秒）決定：鐵條在 start 秒開始長，每秒長 V。

export const SIDE = [7, 5, 22], AIM = [0, 3.2, -2], FRONT = [0, 4.2, 28];
// 在島上時，鏡頭從石碑上方往下看，才不會被石碑擋住
export const ISLAND_SIDE = [8, 14, 22], ISLAND_FRONT = [0, 13, 25];
// 直式螢幕（手機）：改從柵欄的一端斜看，讓整排往畫面深處延伸，再稍微拉遠
export function fit(v, aspect = innerWidth / innerHeight, aim = AIM) {
  if (aspect >= 1) return v;
  if (v === SIDE) v = [17, 5.5, 12];
  else if (v === ISLAND_SIDE) v = [18, 12, 13];
  const k = Math.min(1.8, 0.8 / Math.max(aspect, 0.4));
  return [aim[0] + (v[0] - aim[0]) * k, aim[1] + (v[1] - aim[1]) * k, aim[2] + (v[2] - aim[2]) * k];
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
    uScale: { value: 500 }, uSize: { value: 1 }, uPass: { value: 99 }, uDir: { value: 1 }, uDay: { value: 1 }, uFat: { value: 0 },
    ...(opts.shared || {}),
  };

  // ── 鐵條的路徑 ──────────────────────────────────────────
  // 兩族斜線：A 往右上（x − y = c），B 往左上（x + y = c）。c 每隔 S 一條，合起來就是菱形的棋盤。
  // 縮小（k < 1）時：柵欄座標不變，只在放進網格時乘上 k；路徑的取樣也跟著放粗一點，免得頂點太多
  const K = opts.k || 1, CX = opts.cx || 0, FLN = opts.fenceLength || FL, coarse = Math.max(1, 0.35 / K);
  const KR = K < 1 ? Math.min(1, K * 1.8) / K : 1;   // 鐵條粗細：縮小時稍微粗一點，遠看才不會斷斷續續
  const bars = [];
  const half = FLN / 2;
  function line(x0, y0, x1, y1, pts) {
    const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (0.06 * coarse)));
    for (let i = pts.length ? 1 : 0; i <= n; i++) { const t = i / n; pts.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0]); }
  }
  // 到頂端後，依著對方轉彎：一圈半的渦卷，圓心剛好落在對方的鐵條上，所以是「繞著對方」捲；前後微微錯開
  function curl(pts, heading, sigma) {
    let [x, y] = pts[pts.length - 1], th = heading, turned = 0;
    const T = 1.75 * Math.PI, rho0 = 0.55, ds = 0.05 * coarse;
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
      const pts = []; line(x0, y0, x1, y1, pts); const ns = pts.length;   // ns：直的部分有幾個點，後面是捲起來的
      if (!toPost) curl(pts, Math.PI / 4, -1);
      bars.push({ fam: 'A', c: cA, y0, y1, pts, ns, post: y0 > 0 });
    }
    // B 族（鏡像）
    const cB = half - k * S;
    if (cB < half + H && cB > -half) {
      const y0 = Math.max(0, cB - half), x0 = cB - y0;
      const toPost = cB - H < -half - 1e-6;
      const y1 = toPost ? cB + half : H, x1 = cB - y1;
      const pts = []; line(x0, y0, x1, y1, pts); const ns = pts.length;
      if (!toPost) curl(pts, Math.PI * 3 / 4, 1);
      bars.push({ fam: 'B', c: cB, y0, y1, pts, ns, post: y0 > 0 });
    }
  }
  // 兩端的柱子（最先長）
  const posts = [-half, half].map((x) => { const pts = []; line(x, 0, x, H + 0.4, pts); return { fam: 'P', pts, ns: pts.length, start: 0, post: true }; });

  // 生長順序：從瀝青竄出的一條一條、隨機錯開；從柱子長出的，等柱子長到那個高度才開始
  const fromGround = bars.filter((b) => !b.post);
  for (let i = fromGround.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [fromGround[i], fromGround[j]] = [fromGround[j], fromGround[i]]; }
  const gap = 0.95 * Math.min(1, FL / FLN);   // 柵欄變長時，一條一條冒出來的間隔縮短，長完的時間差不多
  fromGround.forEach((b, i) => { b.start = 1.5 + i * gap + R() * 0.5; });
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
    events.push({ t, x, y, big: Math.abs(y - H) < 1e-6 ? 1 : 0, local: new THREE.Vector3(CX + K * x, Y0 + K * y, ZF) });
  }
  events.sort((p, q) => p.t - q.t);

  // ── 幾何 ────────────────────────────────────────────────
  const group = new THREE.Group();
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  // ── 路：一條破爛、邊緣不整齊、半埋進土裡的柏油路 ─────────────────
  // L：路長（在島上時由島的大小決定）、W：路寬。路面是一張格網：
  //   m(x, z) = 離路緣多遠（>0 在路上）。邊緣與坑洞附近的格點往下沉，沉到土裡；m < 0 的三角形不畫。
  const RR = mulberry(77);
  const hash1 = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const nz1 = (x, sd) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return hash1(i + sd * 57.3) * (1 - u) + hash1(i + 1 + sd * 57.3) * u; };
  const fbm1 = (x, sd) => nz1(x, sd) * 0.55 + nz1(x * 2.3, sd + 1) * 0.3 + nz1(x * 5.7, sd + 2) * 0.15;
  const h2 = (x, y) => hash1(x * 157.31 + y * 113.97);
  const nz2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
  const L = Math.max(K * FLN + 6, opts.roadLength || FL + 8), W = 9;
  const hw = (x) => W / 2 + (fbm1(x * 0.32 + 4, 1) - 0.5) * 2.4;            // 每個 x 的路半寬（忽寬忽窄）
  const hl = (z) => L / 2 + (fbm1(z * 0.5 + 9, 3) - 0.5) * 4.5;            // 兩端參差
  const holeN = (x, z) => nz2(x * 0.3 + 20, z * 0.3 + 5) * 0.75 + nz2(x * 0.9, z * 0.9) * 0.25;
  function m(x, z) {
    let v = Math.min(hw(x) - Math.abs(z), hl(z) - Math.abs(x));
    // 邊緣再咬掉幾口
    v -= Math.max(0, nz2(x * 0.55 + 3, z * 0.55 + 8) - 0.62) * 9;
    // 坑洞（柵欄腳下不挖，鐵條才有地方長）
    if (Math.abs(z - ZF) > 1.3) v = Math.min(v, (0.66 - holeN(x, z)) * 7);
    return v;
  }
  const ySurf = (x, z, mm = m(x, z)) => Y0 - 0.42 * ss(0.9, -0.1, mm) + (nz2(x * 1.3, z * 1.3) - 0.5) * 0.05;
  const SOIL = Y0 - 0.14;                                                   // 土面（比路面低一點；島的草地再低一點）
  const mSoil = (x, z) => Math.min(hw(x) + 1.1 + (fbm1(x * 0.7 + 30, 5) - 0.5) * 1.4 - Math.abs(z), hl(z) + 1.8 - Math.abs(x));
  const ySoil = (x, z, ms = mSoil(x, z)) => SOIL - 0.16 * ss(0.7, -0.05, ms) + (nz2(x * 0.8 + 50, z * 0.8) - 0.5) * 0.06;

  function asphaltTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d'), r = mulberry(4);
    g.fillStyle = '#3a3b3e'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 16000; i++) { const v = 28 + Math.floor(r() * r() * 120), s = 0.6 + r() * 2.2; g.fillStyle = `rgb(${v},${v},${v + 3})`; g.fillRect(r() * 512, r() * 512, s, s); }
    for (let i = 0; i < 900; i++) {   // 露出來的碎石
      const v = 110 + Math.floor(r() * 90), s = 1.5 + r() * 3.5; g.fillStyle = `rgb(${v},${v - 3},${v - 8})`;
      g.beginPath(); g.ellipse(r() * 512, r() * 512, s, s * (0.6 + r() * 0.4), r() * 3, 0, 7); g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return track(t);
  }
  // 格網 → 只留 keep(三個頂點) 為真的三角形
  function sheet(x0, x1, z0, z1, step, at, keep) {
    const nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), P = [], C = [], UV = [], M = [], I = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * step + (j % 2 ? step * 0.5 : 0) * 0, z = z0 + j * step, a = at(x, z);
      P.push(x, a.y, z); C.push(...a.c); UV.push(x / 7, z / 7); M.push(a.m);
    }
    const id = (i, j) => j * (nx + 1) + i;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1);
      if (keep(M[a], M[c], M[b])) I.push(a, c, b);
      if (keep(M[b], M[c], M[d])) I.push(b, c, d);
    }
    const geo = track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    geo.setIndex(I); geo.computeVertexNormals();
    return geo;
  }
  const xr = L / 2 + 4, zr = W / 2 + 3.5;
  // 柏油：邊緣混著塵土的顏色，偶爾一塊比較淡
  const roadGeo = sheet(-xr, xr, -zr, zr, 0.32, (x, z) => {
    const mm = m(x, z), dust = Math.min(1, ss(1.4, -0.1, mm) * 0.75 + Math.max(0, nz2(x * 0.4 + 70, z * 0.4) - 0.55) * 1.2);
    return { y: ySurf(x, z, mm), m: mm, c: [1 - 0.12 * dust, 0.97 - 0.2 * dust, 0.95 - 0.3 * dust] };
  }, (a, b, c) => Math.min(a, b, c) > -0.05);
  const road = new THREE.Mesh(roadGeo, track(new THREE.MeshStandardMaterial({ map: asphaltTexture(), vertexColors: true, roughness: 0.97, metalness: 0 })));
  // 土：路底下和路邊的一圈，坑洞裡也看得到
  const soilGeo = sheet(-xr, xr, -zr, zr, 0.45, (x, z) => {
    const ms = mSoil(x, z), k = nz2(x * 0.7 + 90, z * 0.7);
    return { y: ySoil(x, z, ms), m: ms, c: [0.16 + 0.06 * k, 0.11 + 0.04 * k, 0.07 + 0.03 * k] };
  }, (a, b, c) => Math.min(a, b, c) > -0.05);
  const soil = new THREE.Mesh(soilGeo, track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  group.add(soil, road);

  // 裂縫：幾條歪歪扭扭的線，草沿著它長
  const cracks = [];
  for (let k = 0; k < 9; k++) {
    let x = (RR() - 0.5) * (L - 6), z = (RR() - 0.5) * (W - 2), a = RR() < 0.5 ? RR() * 6.28 : (RR() < 0.5 ? 0 : Math.PI) + (RR() - 0.5);
    if (m(x, z) < 1) continue;
    const pts = [[x, z]];
    for (let s = 0; s < 34; s++) { a += (RR() - 0.5) * 0.9; x += Math.cos(a) * 0.35; z += Math.sin(a) * 0.35; if (m(x, z) < 0.15) break; pts.push([x, z]); }
    if (pts.length > 4) cracks.push(pts);
  }
  {
    const P = [], I = [];
    for (const pts of cracks) for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, w = 0.035 + RR() * 0.04;
      const ox = -dz / l * w, oz = dx / l * w, n = P.length / 3;
      P.push(ax + ox, ySurf(ax, az) + 0.012, az + oz, ax - ox, ySurf(ax, az) + 0.012, az - oz, bx - ox, ySurf(bx, bz) + 0.012, bz - oz, bx + ox, ySurf(bx, bz) + 0.012, bz + oz);
      I.push(n, n + 2, n + 1, n, n + 3, n + 2);
    }
    const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    group.add(new THREE.Mesh(g, track(new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 1 }))));
  }
  // 路邊的白線（舊了，斷斷續續，坑洞裡沒有）
  {
    const P = [], I = [];
    for (let x = -L / 2 + 1; x < L / 2 - 1; x += 0.5) {
      const zz = 0.6;
      if (RR() < 0.15 || m(x, zz) < 0.6 || m(x + 0.5, zz) < 0.6) continue;
      const n = P.length / 3, w = 0.07 + RR() * 0.02;
      P.push(x, ySurf(x, zz) + 0.01, zz - w, x + 0.5, ySurf(x + 0.5, zz) + 0.01, zz - w, x + 0.5, ySurf(x + 0.5, zz) + 0.01, zz + w, x, ySurf(x, zz) + 0.01, zz + w);
      I.push(n, n + 2, n + 1, n, n + 3, n + 2);
    }
    const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    group.add(new THREE.Mesh(g, track(new THREE.MeshStandardMaterial({ color: 0xb9b4a8, roughness: 1 }))));
  }
  // 碎石：路緣和坑洞邊散落的小石頭
  {
    const gravel = new THREE.InstancedMesh(track(new THREE.IcosahedronGeometry(1, 0)), track(new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true })), 420);
    const o = new THREE.Object3D(), col = new THREE.Color();
    let k = 0;
    for (let t = 0; t < 6000 && k < 420; t++) {
      const x = (RR() - 0.5) * 2 * xr, z = (RR() - 0.5) * 2 * zr, mm = m(x, z);
      if (mm < -0.9 || mm > 0.35 || mSoil(x, z) < 0) continue;
      const s = 0.04 + RR() * RR() * 0.12;
      o.position.set(x, Math.max(ySurf(x, z, mm), ySoil(x, z)) + s * 0.3, z); o.rotation.set(RR() * 3, RR() * 3, RR() * 3); o.scale.set(s, s * (0.6 + RR() * 0.5), s); o.updateMatrix();
      gravel.setMatrixAt(k, o.matrix); const v = 0.22 + RR() * 0.35; gravel.setColorAt(k, col.setRGB(v, v * 0.97, v * 0.93)); k++;
    }
    gravel.count = k;
    group.add(gravel);
  }

  // 小草和咸豐草：從裂縫、坑洞邊和路緣長出來
  const grassGroup = new THREE.Group();
  {
    const P = [], C = [], A = [], I = [];
    const vtx = (x, y, z, c, h) => { P.push(x, y, z); C.push(...c); A.push(h); return P.length / 3 - 1; };
    const green = () => { const t = RR(); return [0.07 + 0.12 * t + RR() * 0.04, 0.2 + 0.16 * t, 0.04 + 0.04 * t]; };
    function blade(x, y, z, h, a, lean) {
      const w = 0.035 + RR() * 0.03, ca = Math.cos(a), sa = Math.sin(a), lx = Math.cos(a + 1.57) * lean, lz = Math.sin(a + 1.57) * lean;
      const g0 = green(), g1 = g0.map((v) => v * 1.2), base = g0.map((v) => v * 0.8);
      const p0 = vtx(x - ca * w, y, z - sa * w, base, 0), p1 = vtx(x + ca * w, y, z + sa * w, base, 0);
      const p2 = vtx(x - ca * w * 0.6 + lx * 0.4, y + h * 0.55, z - sa * w * 0.6 + lz * 0.4, g0, 0.55), p3 = vtx(x + ca * w * 0.6 + lx * 0.4, y + h * 0.55, z + sa * w * 0.6 + lz * 0.4, g0, 0.55);
      const p4 = vtx(x + lx, y + h, z + lz, g1, 1);
      I.push(p0, p1, p3, p0, p3, p2, p2, p3, p4);
    }
    function tuft(x, z, big) {
      const y = Math.max(ySurf(x, z), ySoil(x, z)) - 0.02, n = 4 + Math.floor(RR() * (big ? 9 : 5));
      for (let i = 0; i < n; i++) blade(x + (RR() - 0.5) * 0.25, y, z + (RR() - 0.5) * 0.25, (0.18 + RR() * 0.42) * (big ? 1.3 : 1), RR() * 6.28, (RR() - 0.3) * 0.25);
    }
    function quad(a, b, c, d) { I.push(a, b, c, a, c, d); }
    // 咸豐草：細莖、幾片葉子、五片白花瓣圍著黃色的花心
    function bidens(x, z) {
      const y = Math.max(ySurf(x, z), ySoil(x, z)) - 0.02, h = 0.9 + RR() * 0.9, bend = (RR() - 0.5) * 0.5, bendZ = (RR() - 0.5) * 0.5;
      const st = [0.1, 0.2, 0.05], seg = 6, pts = [];
      for (let i = 0; i <= seg; i++) { const t = i / seg; pts.push([x + bend * t * t, y + h * t, z + bendZ * t * t]); }
      for (let i = 0; i < seg; i++) {
        const [ax, ay, az] = pts[i], [bx, by, bz] = pts[i + 1], w = 0.018, t0 = i / seg, t1 = (i + 1) / seg;
        quad(vtx(ax - w, ay, az, st, t0), vtx(ax + w, ay, az, st, t0), vtx(bx + w, by, bz, st, t1), vtx(bx - w, by, bz, st, t1));
        quad(vtx(ax, ay, az - w, st, t0), vtx(ax, ay, az + w, st, t0), vtx(bx, by, bz + w, st, t1), vtx(bx, by, bz - w, st, t1));
      }
      for (let k = 0; k < 3; k++) {   // 葉子
        const t = 0.2 + k * 0.22, [px, py, pz] = pts[Math.round(t * seg)], a = RR() * 6.28, l = 0.22 + RR() * 0.12, lw = 0.07, lc = green();
        const dx = Math.cos(a), dz = Math.sin(a);
        quad(vtx(px, py, pz, lc, t), vtx(px + dx * l * 0.5 - dz * lw, py + 0.05, pz + dz * l * 0.5 + dx * lw, lc, t), vtx(px + dx * l, py + 0.02, pz + dz * l, lc, t), vtx(px + dx * l * 0.5 + dz * lw, py + 0.05, pz + dz * l * 0.5 - dx * lw, lc, t));
      }
      const [cx, cy, cz] = pts[seg], tilt = 0.35, ta = RR() * 6.28, up = [Math.cos(ta) * tilt, 1, Math.sin(ta) * tilt];
      const nrm = Math.hypot(...up); up[0] /= nrm; up[1] /= nrm; up[2] /= nrm;
      const ax1 = [up[1], -up[0], 0], l1 = Math.hypot(...ax1); ax1[0] /= l1; ax1[1] /= l1;
      const ax2 = [up[1] * ax1[2] - up[2] * ax1[1], up[2] * ax1[0] - up[0] * ax1[2], up[0] * ax1[1] - up[1] * ax1[0]];
      const at = (r, an, lift) => [cx + (ax1[0] * Math.cos(an) + ax2[0] * Math.sin(an)) * r + up[0] * lift, cy + (ax1[1] * Math.cos(an) + ax2[1] * Math.sin(an)) * r + up[1] * lift, cz + (ax1[2] * Math.cos(an) + ax2[2] * Math.sin(an)) * r + up[2] * lift];
      const white = [0.96, 0.96, 0.93], yel = [0.98, 0.74, 0.12], r0 = RR() * 6.28;
      for (let p = 0; p < 5; p++) {   // 花瓣
        const an = r0 + p * 1.2566;
        quad(vtx(...at(0.05, an - 0.35, 0.01), white, 1), vtx(...at(0.27, an - 0.2, -0.02), white, 1), vtx(...at(0.3, an + 0.2, -0.02), white, 1), vtx(...at(0.05, an + 0.35, 0.01), white, 1));
      }
      const c0 = vtx(...at(0, 0, 0.06), yel, 1);
      for (let p = 0; p < 7; p++) I.push(c0, vtx(...at(0.085, (p / 7) * 6.28, 0.03), yel, 1), vtx(...at(0.085, ((p + 1) / 7) * 6.28, 0.03), yel, 1));
    }
    // 放哪裡：裂縫上、坑洞邊、路緣
    for (const pts of cracks) for (let i = 0; i < pts.length; i += 2) if (RR() < 0.55) tuft(pts[i][0], pts[i][1], RR() < 0.3);
    let nb = 0;
    for (let t = 0; t < 9000; t++) {
      const x = (RR() - 0.5) * 2 * xr, z = (RR() - 0.5) * 2 * zr, mm = m(x, z);
      if (mSoil(x, z) < 0.1 || Math.abs(z - ZF) < 0.35) continue;
      const edge = mm > -0.6 && mm < 0.5;
      if (edge && RR() < 0.07) tuft(x, z, RR() < 0.5);
      if (edge && nb < 22 && RR() < 0.006) { bidens(x, z); nb++; }
    }
    for (const pts of cracks) if (nb < 30 && RR() < 0.7) { const p = pts[Math.floor(RR() * pts.length)]; bidens(p[0], p[1]); nb++; }
    const g = track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aH', new THREE.Float32BufferAttribute(A, 1));
    g.setIndex(I); g.computeBoundingSphere();
    const mat = track(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = U.uTime; sh.uniforms.uWind = U.uWind;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aH;uniform float uTime,uWind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
float sw=aH*aH*(.05+uWind*.16),ph=uTime*1.8+position.x*.7+position.z*.4;
transformed.x+=sin(ph)*sw;transformed.z+=cos(ph*.8+1.)*sw*.6;`);
    };
    mat.customProgramCacheKey = () => 'fence-grass';
    grassGroup.add(new THREE.Mesh(g, mat));
  }
  group.add(grassGroup);

  // 獨立頁：路底下墊一塊和世界的島一樣的土丘（在世界裡，路就鋪在散篇島上）
  if (opts.ground) {
    const gr = L / 2 + 4;
    const rock = new THREE.Mesh(track(new THREE.CylinderGeometry(gr * 1.05, gr * 1.2, 4, 11)), track(new THREE.MeshStandardMaterial({ color: 0x8a8170, roughness: 1, flatShading: true })));
    rock.position.y = SOIL - 0.08 - 0.3 - 2;
    const top = new THREE.Mesh(track(new THREE.CylinderGeometry(gr * 0.98, gr * 1.04, 0.6, 11)), track(new THREE.MeshStandardMaterial({ color: 0x4f5f46, roughness: 1, flatShading: true })));
    top.position.y = SOIL - 0.08 - 0.3;
    group.add(rock, top);
  }

  // 鐵條：全部合成一個網格（一次繪製）
  //   pts 取樣很密（「摸」要用），但網格不用：直的部分每約 0.9 切一節就夠（風的擺動在頂點上算，要有幾節才彎得起來），捲的部分照原樣。
  //   索引有兩份：近看六邊形；離遠了（setNear(false)）只用三個角、節數再少，另外在 shader 裡加粗一點點，補回三角形比六邊形瘦的部分。
  const RAD = 6;
  const pos = [], nor = [], aS = [], aSt = [], idx = [], idxFar = [];
  const t3 = new THREE.Vector3(), n1 = new THREE.Vector3(), n2 = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1);
  for (const b of all) {
    const r = (b.fam === 'P' ? R_POST : R_BAR) * KR, P = b.pts, base = pos.length / 3;
    const cut = Math.max(2, 2 * Math.round(b.pts[b.ns - 1][3] / 1.8)), rings = [];   // 直的部分切幾節（偶數，遠看用一半）
    for (let i = 0; i <= cut; i++) rings.push(Math.round((i / cut) * (b.ns - 1)));
    for (let i = b.ns; i < P.length; i++) rings.push(i);
    const farRing = rings.map((_, q) => (q <= cut ? q % 2 === 0 : (q - cut) % 3 === 0 || q === rings.length - 1)); let last = -1;
    rings.forEach((i, q) => {
      const a = P[Math.max(0, i - 1)], c = P[Math.min(P.length - 1, i + 1)];
      t3.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize();
      n1.crossVectors(t3, up).normalize(); n2.crossVectors(n1, t3).normalize();
      for (let j = 0; j < RAD; j++) {
        const an = (j / RAD) * Math.PI * 2, cs = Math.cos(an), sn = Math.sin(an);
        const nx = n1.x * cs + n2.x * sn, ny = n1.y * cs + n2.y * sn, nz = n1.z * cs + n2.z * sn;
        pos.push(CX + K * (P[i][0] + nx * r), Y0 + K * (P[i][1] + ny * r), ZF + K * (P[i][2] + nz * r)); nor.push(nx, ny, nz);
        aS.push(P[i][3]); aSt.push(b.start);
      }
      if (q) for (let j = 0; j < RAD; j++) {
        const p0 = base + (q - 1) * RAD + j, p1 = base + (q - 1) * RAD + (j + 1) % RAD, q0 = p0 + RAD, q1 = p1 + RAD;
        idx.push(p0, p1, q1, p0, q1, q0);
      }
      if (farRing[q]) {
        if (last >= 0) for (let j = 0; j < RAD; j += 2) { const p0 = base + last * RAD + j, p1 = base + last * RAD + (j + 2) % RAD, q0 = base + q * RAD + j, q1 = base + q * RAD + (j + 2) % RAD; idxFar.push(p0, p1, q1, p0, q1, q0); }
        last = q;
      }
    });
  }
  const NEAR_N = idx.length, FAR_N = idxFar.length;
  const barGeo = track(new THREE.BufferGeometry());
  barGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  barGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  barGeo.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
  barGeo.setAttribute('aStart', new THREE.Float32BufferAttribute(aSt, 1));
  barGeo.setIndex(idx.concat(idxFar));   // 前半近看、後半遠看，用 setDrawRange 切換
  barGeo.computeBoundingSphere();
  // 灰鐵：新長出來的部分先是白鐵的亮光，再慢慢黯淡、硬化成灰
  // 淺灰色（RGB 225, 223, 217）；金屬感調低一點，沒有環境貼圖時金屬面才不會變暗
  const barMat = track(new THREE.MeshStandardMaterial({ color: 0xe1dfd9, metalness: 0.25, roughness: 0.45 }));
  barMat.onBeforeCompile = (sh) => {
    for (const k of ['uG', 'uV', 'uAge', 'uTime', 'uWind', 'uTouchP', 'uTouchA', 'uRing', 'uFat']) sh.uniforms[k] = U[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute float aS,aStart;uniform float uTime,uWind,uFat;varying float vS,vStart;varying vec3 vLoc;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vS=aS;vStart=aStart;vLoc=transformed;transformed+=normal*uFat;
float hy=clamp((transformed.y-${Y0.toFixed(2)})/${(H * K).toFixed(3)},0.,1.3);
transformed.z+=uWind*(.075*sin(uTime*2.3+transformed.x*${(0.35 / K).toFixed(3)})+.02*sin(uTime*17.+transformed.x*${(1.3 / K).toFixed(3)}))*hy*hy*${K.toFixed(3)};`);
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
float dT=distance(vLoc,uTouchP)/${K.toFixed(3)};totalEmissiveRadiance+=vec3(1.,.83,.58)*uTouchA*exp(-dT*dT/.22)*1.7;
float rd=abs(distance(vLoc,uRing.xyz)/${K.toFixed(3)}-uRing.w*3.5);totalEmissiveRadiance+=vec3(.82,.88,1.)*exp(-rd*rd/.03)*exp(-uRing.w*1.4)*.8;`);
  };
  barMat.customProgramCacheKey = () => 'fence-bar';
  const fence = new THREE.Mesh(barGeo, barMat);
  group.add(fence);

  // 擊掌的火花
  const spGeo = track(new THREE.BufferGeometry());
  spGeo.setAttribute('position', new THREE.Float32BufferAttribute(events.flatMap((e) => [CX + K * e.x, Y0 + K * e.y, ZF + 0.02]), 3));
  spGeo.setAttribute('aT', new THREE.Float32BufferAttribute(events.map((e) => e.t), 1));
  spGeo.setAttribute('aBig', new THREE.Float32BufferAttribute(events.map((e) => e.big), 1));
  const spMat = track(new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aT,aBig;uniform float uG,uScale,uSize;varying float vA;
 void main(){float d=uG-aT;vA=d>0.?exp(-d*2.2)*(.8+.6*aBig):0.;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=vA>.004?min(max((.4+.45*aBig)*(1.+d*1.6)*uSize*${K.toFixed(3)}*uScale/-mv.z,1.),72.):0.;}`,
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
  exGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), L / 2 + 6);
  const exMat = track(new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute float aO;attribute vec3 aR;uniform float uPass,uDir,uScale,uSize,uWind,uDay;varying float vA;varying vec3 vC;
 void main(){float age=uPass-aO;vA=0.;
  vec3 p=vec3(uDir*(-${(L / 2 + 2).toFixed(1)}+aO/3.*${(L + 4).toFixed(1)}),${(Y0 + 0.35).toFixed(2)},2.4);
  if(age>0.&&age<13.){p+=vec3(aR.x*.35*age-uDir*.25*age,.22*age+aR.y*.15*age,-.42*age+aR.z*.3*age);
   vA=.065*smoothstep(0.,.3,age)*(1.-smoothstep(2.5,12.,age));}
  vC=mix(vec3(.16,.17,.2),vec3(.6,.63,.68),uDay);
  vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
  gl_PointSize=vA>.002?min(max((.3+age*.2)*uSize*uScale/-mv.z,1.),160.):0.;}`,
    fragmentShader: `varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;gl_FragColor=vec4(vC,pow(1.-d,1.8)*vA);}`,
  }));
  const exhaust = new THREE.Points(exGeo, exMat);
  exhaust.renderOrder = 3; exhaust.frustumCulled = true;
  group.add(exhaust);

  // 點選用的隱形平面（摸柵欄）
  const hitGeo = track(new THREE.PlaneGeometry(K * (FLN + 3), K * (H + 3)));
  const hitMat = track(new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
  const hitPlane = new THREE.Mesh(hitGeo, hitMat);
  hitPlane.position.set(CX, Y0 + K * (H / 2 + 0.5), ZF);
  group.add(hitPlane);

  // ── 狀態 ────────────────────────────────────────────────
  const state = { G: 0, speed: 1, ei: 0, detail: 1, touchA: 0, passT: 0, nextPass: 6 + R() * 6, gust: 0, rattleArm: true };
  // 縮放（放到島上時）：點的大小也跟著縮
  const scale = opts.scale || 1;
  group.scale.setScalar(scale); U.uSize.value = scale;
  // 柵欄座標 → 世界座標（鏡頭位置用）
  const toWorld = (a) => { group.updateMatrixWorld(true); return group.localToWorld(new THREE.Vector3(...a)); };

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
    return best ? { d: Math.sqrt(bd), local: new THREE.Vector3(CX + K * best[0], Y0 + K * best[1], ZF + K * best[2]) } : null;
  }
  const toFence = (local) => [(local.x - CX) / K, (local.y - Y0) / K];
  function setTouch(local, a) { if (local) U.uTouchP.value.copy(local); state.touchA = a; }
  function ring(local) { U.uRing.value.set(local.x, local.y, local.z, 0); }

  function setDetail(f) {
    state.detail = f;
    fence.visible = sparks.visible = exhaust.visible = grassGroup.visible = f > 0;
  }

  // 近看六邊形、遠看三角形的細桿（世界裡依鏡頭到柵欄的距離切換；獨立頁一直是近看）
  let near = null;
  function setNear(v) { if (v === near) return; near = v; barGeo.setDrawRange(v ? 0 : NEAR_N, v ? NEAR_N : FAR_N); U.uFat.value = v ? 0 : 0.16 * R_BAR * KR * K; }
  setNear(true);
  // 鏡頭離柵欄最近的地方多遠（世界單位）
  const cp = new THREE.Vector3();
  function distTo(p) { group.worldToLocal(cp.copy(p)); return scale * Math.hypot(Math.max(0, Math.abs(cp.x - CX) - K * half), Math.max(0, cp.y - Y0 - K * H, Y0 - cp.y), cp.z - ZF); }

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

  // 鏡頭：縮小的柵欄（一層樓高）從斜前方低低地看過去
  let views = opts.island ? { side: ISLAND_SIDE, front: ISLAND_FRONT } : { side: SIDE, front: FRONT }, aim = AIM;
  if (K < 1) {
    aim = [CX + 3, Y0 + K * H * 0.55, ZF];
    views = { side: [CX + 11, Y0 + 3.6, ZF + 9], front: [CX + 3, Y0 + 3.2, ZF + 11] };
    if (opts.view) { views.side = opts.view.from; aim = opts.view.at; }
  }
  // scale：給介面算「摸」的容許距離與聲音的遠近，用柵欄座標（含 k）
  return { views, aim, group, U, state, update, regrow, setGrown, setDetail, setNear, distTo, nearBar, toFence, setTouch, ring, hitPlane, events, doneT, reduce, dispose, scale: scale * K, toWorld, SOIL, Y0, L };
}
