// 憤怒的聲音 · 壺的形狀：一塊清水混凝土的方壺，壺嘴是一張嘴、壺耳是一隻耳朵，正面開一扇窗，繃著一片透膜
//   座標和 core.js 一樣：地面 y = 0、正面朝 +z。全部合成一個網格，每個頂點多帶兩樣東西：
//   aOff：粗獷的凸出部分「變成鐵牆」時要往哪裡縮（完全是平的）；嘴唇、牙齒的 aOff 是「張開」要往哪裡動
//   aI：[種類（0 外面、1 房間裡面、2 黑洞、3 牙齒、4 本來就是鐵）, 明暗 AO, 部位（0 不動、1 壺蓋、2 嘴、3 耳朵）, 是不是平的牆]
export const BX = 2.5, BZ = 1.8, Y0 = 1.25, Y1 = 5.25, YC = 3.25, HH = 2, TH = 0.22;   // 壺身：半寬、半深、底、頂、中心高、半高、牆厚
export const AX = 1.95, AY = 1.56, ZM = 1.7;                                           // 正面那扇窗（透膜）的半寬、半高、深度
export const FLOOR = Y0 + TH;
export const LIP = { c: [-4.42, 4.92, 1.2], d: [-0.42, 0.3, 0.857] };                  // 嘴：中心、朝向
export const EAR = { x: 3.13, y: 3.35, z: 0.35, s: 2.75, yaw: -0.2 };                  // 耳朵：中心、大小（高）、往後轉一點
// 壺身下寬上窄（像堡壘，也比較像壺）：形狀都照直的做，最後在 shader 的 wob() 裡收；JS 這邊要對位置時用同一條
export const taper = ([x, y, z]) => { const k = 1.07 - 0.2 * Math.max(0, Math.min(1, (y - Y0) / (Y1 - Y0))); return [x * k, y, z * k]; };
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// 窗的輪廓（方的；長寬比和牆一樣，四個角才對得齊）：從中心往角度 a 走多遠
const winR = (a) => 1 / Math.max(Math.abs(Math.cos(a)) / AX, Math.abs(Math.sin(a)) / AY);
// 繞著正面的長方形走一圈（四個角一定取到），回傳 [角度…]
function around(nx, ny) {
  const P = [], e = (x0, y0, x1, y1, n) => { for (let i = 0; i < n; i++) P.push([lerp(x0, x1, i / n), lerp(y0, y1, i / n)]); };
  e(BX, -HH, BX, HH, ny); e(BX, HH, -BX, HH, nx); e(-BX, HH, -BX, -HH, ny); e(-BX, -HH, BX, -HH, nx); return P;
}
// 透膜：一圈一圈往外的盤子；aR＝離中心幾成
export function membrane(THREE, lo) {
  const C = lo ? around(12, 10) : around(20, 16), N = C.length, M = lo ? 9 : 16, P = [0, YC, ZM], R = [0], I = [];
  for (let k = 1; k <= M; k++) for (let i = 0; i < N; i++) { const a = Math.atan2(C[i][1], C[i][0]), r = winR(a) * (k / M) * (k === M ? 1.01 : 1); P.push(Math.cos(a) * r, YC + Math.sin(a) * r, ZM); R.push(k / M); }
  const id = (k, i) => (k ? 1 + (k - 1) * N + (i % N) : 0);
  for (let i = 0; i < N; i++) { I.push(0, id(1, i), id(1, i + 1)); for (let k = 1; k < M; k++) I.push(id(k, i), id(k + 1, i), id(k + 1, i + 1), id(k, i), id(k + 1, i + 1), id(k, i + 1)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 1)); g.setIndex(I); return g;
}

// ── 耳朵：一片浮雕。輪廓是一圈控制點，起伏是到幾條脊線的距離（耳輪、對耳輪、耳屏、耳垂、耳甲腔、耳道）──
const RIM = [[-0.2, 0.3], [-0.1, 0.44], [0.06, 0.5], [0.21, 0.45], [0.31, 0.32], [0.345, 0.15], [0.33, -0.02], [0.27, -0.17], [0.18, -0.29], [0.08, -0.4], [-0.04, -0.478], [-0.14, -0.445], [-0.19, -0.34], [-0.2, -0.2], [-0.215, -0.05], [-0.215, 0.12]];
const HELIX = [[-0.1, 0.0], [-0.165, 0.09], [-0.178, 0.22], [-0.115, 0.365], [0.03, 0.445], [0.175, 0.41], [0.268, 0.29], [0.297, 0.14], [0.282, -0.02], [0.222, -0.17], [0.13, -0.29]];
const ANTI = [[-0.01, 0.33], [0.085, 0.25], [0.13, 0.12], [0.138, -0.02], [0.1, -0.14], [0.03, -0.222]], ANTI2 = [[-0.075, 0.262], [0.03, 0.235], [0.1, 0.19]];
const OC = [0.035, 0.0], CANAL = [-0.088, -0.05];
const pline = (L, x, y) => { let d = 9, at = 0; for (let i = 1; i < L.length; i++) { const [ax, ay] = L[i - 1], bx = L[i][0] - ax, by = L[i][1] - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by), 0, 1), q = Math.hypot(x - ax - bx * t, y - ay - by * t); if (q < d) { d = q; at = (i - 1 + t) / (L.length - 1); } } return [d, at]; };
const blob = (x, y, cx, cy, r) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r));
function earH(x, y, rho) {   // 正面的高度（耳朵高 = 1）
  const [dh, th] = pline(HELIX, x, y), [da] = pline(ANTI, x, y), [db] = pline(ANTI2, x, y), [dc] = pline([[-0.05, 0.05], [0.03, -0.02], [-0.02, -0.12]], x, y);
  let h = 0.045 + 0.125 * Math.exp(-((dh / 0.043) ** 2)) * ss(0, 0.14, th) * (1 - 0.75 * ss(0.8, 1, th)) + 0.085 * Math.exp(-((da / 0.046) ** 2)) + 0.05 * Math.exp(-((db / 0.032) ** 2));
  h += 0.12 * blob(x, y, -0.172, -0.075, 0.056) + 0.06 * blob(x, y, 0.005, -0.215, 0.046) + 0.075 * blob(x, y, -0.05, -0.375, 0.105);
  h -= 0.11 * Math.exp(-((dc / 0.075) ** 2)); h -= 0.3 * blob(x, y, CANAL[0], CANAL[1], 0.042); h = Math.max(h, -0.075);
  return h * Math.sqrt(Math.max(0, 1 - rho ** 9)) - 0.02 * ss(0.9, 1, rho);
}
export function earPoint(ex, ey, ez = 0) { const c = Math.cos(EAR.yaw), s = Math.sin(EAR.yaw), x = ex * EAR.s, z = ez * EAR.s; return [EAR.x + x * c + z * s, EAR.y + ey * EAR.s, EAR.z - x * s + z * c]; }
export const LOBE = taper(earPoint(-0.05, -0.47, 0.06)), HOLE = taper(earPoint(CANAL[0], CANAL[1], 0.02)), MOUTH = taper(LIP.c);

// 壺嘴的中線
const SP = [[-2.47, 2.75, 0.1], [-3.35, 2.95, 0.15], LIP.c.map((v, i) => v - LIP.d[i] * 1.25), LIP.c];   // 最後一段順著嘴的朝向；根部藏在牆裡（再往裡面會戳進房間）
function spoutAt(t) { const i = 1 - t, a = i * i * i, b = 3 * i * i * t, c = 3 * i * t * t, d = t * t * t; return [0, 1, 2].map((k) => a * SP[0][k] + b * SP[1][k] + c * SP[2][k] + d * SP[3][k]); }

export function kettle(THREE, lo = 0) {   // lo：0 細、1 手機、2 遠看
  const P = [], N = [], O = [], A = [], I = [];
  const vert = (p, n, off, k, ao, part, flat) => { P.push(...p); N.push(...n); O.push(...(off || [0, 0, 0])); A.push(k, clamp(ao, 0, 1), part || 0, flat ? 1 : 0); return P.length / 3 - 1; };
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
  // 一片平的牆：o 起點、u v 兩個方向，切成 nu × nv 格；ao(s, t)
  function plane(o, u, v, n, nu, nv, k, ao, part = 0, off = null, flat = 1) {
    const id = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv; id.push(vert([0, 1, 2].map((q) => o[q] + u[q] * s + v[q] * t), n, off, k, typeof ao === 'function' ? ao(s, t) : ao, part, flat)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; quad(id[a], id[a + 1], id[a + nu + 2], id[a + nu + 1]); }
  }
  // 方塊：中心、大小；off 變成鐵牆時凸出來的那一面往哪裡縮（貼著牆的那一面不動，不然會從牆的另一邊戳出去）；skip 不畫哪一面（貼著牆的那面）
  function box(c, s, k = 0, { off = null, part = 0, ao = 1, skip = '', taper = 1, flat = 0 } = {}) {
    const h = s.map((x) => x / 2), F = [['+x', [1, 0, 0]], ['-x', [-1, 0, 0]], ['+y', [0, 1, 0]], ['-y', [0, -1, 0]], ['+z', [0, 0, 1]], ['-z', [0, 0, -1]]];
    for (const [nm, n] of F) { if (skip.includes(nm)) continue; const ax = n.findIndex((x) => x), u = (ax + 1) % 3, v = (ax + 2) % 3, q = [];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = [0, 0, 0]; p[ax] = n[ax] * h[ax]; p[u] = a * h[u]; p[v] = b * h[v]; const w = p[1] < 0 ? taper : 1; p[0] *= w; p[2] *= w; const y = p[1] + c[1]; const o = off && [0, 1, 2].every((i) => !off[i] || p[i] * off[i] < 0) ? off : null; q.push(vert([p[0] + c[0], y, p[2] + c[2]], n, o, k, ao * (n[1] < 0 ? 0.45 : 1), part, flat)); }
      quad(q[0], q[1], q[2], q[3]); }
  }
  const T = lo === 2 ? 1 : lo ? 6 : 10, edge = (s, t, w = 0.16, m = 0.45) => m + (1 - m) * Math.min(1, Math.min(s, 1 - s) / w) * Math.min(1, Math.min(t, 1 - t) / w);

  // ── 外面五面（正面是下面那一圈框）──
  const low = (y) => 0.62 + 0.38 * ss(Y0, Y0 + 1.1, y);
  plane([BX, Y0, BZ], [0, 0, -2 * BZ], [0, 2 * HH, 0], [1, 0, 0], T, T, 0, (s, t) => low(Y0 + t * 2 * HH));
  plane([-BX, Y0, -BZ], [0, 0, 2 * BZ], [0, 2 * HH, 0], [-1, 0, 0], T, T, 0, (s, t) => low(Y0 + t * 2 * HH));
  plane([BX, Y0, -BZ], [-2 * BX, 0, 0], [0, 2 * HH, 0], [0, 0, -1], T, T, 0, (s, t) => low(Y0 + t * 2 * HH));
  plane([-BX, Y1, BZ], [2 * BX, 0, 0], [0, 0, -2 * BZ], [0, 1, 0], T, T, 0, 1);
  plane([-BX, Y0, -BZ], [2 * BX, 0, 0], [0, 0, 2 * BZ], [0, -1, 0], T, T, 0, 0.35);
  // ── 裡面五面 ──
  const ix = BX - TH, iy0 = Y0 + TH, iy1 = Y1 - TH, ih = iy1 - iy0, iz = BZ - TH;
  if (lo === 2) plane([-BX + 0.1, Y0 + 0.1, 0.9], [2 * BX - 0.2, 0, 0], [0, 2 * HH - 0.2, 0], [0, 0, 1], 1, 1, 1, 0.5);   // 遠看：膜後面一塊暗的就好
  else {
    plane([-ix, iy0, -iz], [2 * ix, 0, 0], [0, ih, 0], [0, 0, 1], T, T, 1, (s, t) => edge(s, t));
    plane([-ix, iy0, iz], [0, 0, -2 * iz], [0, ih, 0], [1, 0, 0], T, T, 1, (s, t) => edge(s, t));
    plane([ix, iy0, -iz], [0, 0, 2 * iz], [0, ih, 0], [-1, 0, 0], T, T, 1, (s, t) => edge(s, t));
    plane([-ix, iy0, iz], [2 * ix, 0, 0], [0, 0, -2 * iz], [0, 1, 0], T, T, 1, (s, t) => edge(s, t));
    plane([-ix, iy1, -iz], [2 * ix, 0, 0], [0, 0, 2 * iz], [0, -1, 0], T, T, 1, (s, t) => edge(s, t) * 0.8);
    // 房間裡的壁柱與樑：可以躲在後面；變成鐵牆時全部縮進牆裡（沒有地方可以躲）
    for (const x of [-1.5, -0.1, 1.3]) box([x, iy0 + ih / 2, -iz + 0.27], [0.4, ih, 0.54], 1, { off: [0, 0, -0.64], ao: 0.85, skip: '-z+y-y' });
    for (const z of [-0.35, 0.75]) for (const s of [-1, 1]) box([s * (ix - 0.13), iy0 + ih / 2, z], [0.26, ih, 0.3], 1, { off: [s * 0.36, 0, 0], ao: 0.8, skip: (s > 0 ? '+x' : '-x') + '+y-y' });
    for (const x of [-0.8, 0.6]) box([x, iy1 - 0.14, 0], [0.3, 0.28, 2 * iz], 1, { off: [0, 0.38, 0], ao: 0.7, skip: '+y' });
  }
  // ── 正面的框：從窗往外一階一階凸出來（像粗獷主義建築的窗）；變成鐵牆時全部縮平 ──
  {
    const C = lo === 2 ? around(4, 3) : lo ? around(12, 10) : around(20, 16), n = C.length;
    const at = (i, t) => { const [x, y] = C[i % n], a = Math.atan2(y, x), r = winR(a); return [lerp(Math.cos(a) * r, x, t), YC + lerp(Math.sin(a) * r, y, t)]; };
    // [t, 凸出多少, 縮平後的 z]
    const PR = [[0, BZ - TH - 0.02, BZ - TH - 0.02], [0, 1.84, BZ], [0.2, 1.84, BZ], [0.2, 2.12, BZ], [0.48, 2.12, BZ], [0.48, 2.46, BZ], [0.94, 2.46, BZ], [0.94, BZ, BZ], [1, BZ, BZ]];
    for (let s = 1; s < PR.length; s++) {
      const [t0, z0, f0] = PR[s - 1], [t1, z1, f1] = PR[s], ids = [];
      for (let i = 0; i <= n; i++) { const a = at(i, t0), b = at(i, t1); let nn;
        if (t0 === t1) { const c = norm(sub([...a, 0], [0, YC, 0])); nn = z1 > z0 ? [-c[0], -c[1], 0] : c; } else nn = [0, 0, 1];
        const ao = t0 === t1 ? 0.62 : 1, w = Math.min(1, low(a[1]) + 0.1), k = 0; ids.push(vert([...a, z0], nn, [0, 0, f0 - z0], k, ao * w * (t0 !== t1 ? (t0 < 0.1 ? 0.55 : t0 < 0.4 ? 0.75 : 1) : 1), 0, t0 !== t1), vert([...b, z1], nn, [0, 0, f1 - z1], k, ao * w * (t0 !== t1 ? (t0 < 0.1 ? 0.68 : t0 < 0.4 ? 0.88 : 1) : 1), 0, t0 !== t1)); }
      for (let i = 0; i < n; i++) quad(ids[i * 2], ids[i * 2 + 1], ids[i * 2 + 3], ids[i * 2 + 2]);
    }
  }
  // ── 背面與側面的格柵（井字的深框，縮平時收進牆裡）──
  for (const x of [-2.1, -1.26, -0.42, 0.42, 1.26, 2.1]) box([x, YC, -BZ - 0.17], [0.2, 2 * HH - 0.1, 0.34], 0, { off: [0, 0, 0.46], ao: 0.9, skip: '+z' });
  if (lo < 2) for (const y of [1.75, 2.75, 3.75, 4.75]) box([0, y, -BZ - 0.13], [4.4, 0.18, 0.26], 0, { off: [0, 0, 0.38], ao: 0.8, skip: '+z' });
  for (const s of [-1, 1]) for (const z of [-1.55, -1.0, 1.5]) box([s * (BX + 0.14), YC, z], [0.28, 2 * HH - 0.1, 0.2], 0, { off: [-s * 0.4, 0, 0], ao: 0.9, skip: s > 0 ? '-x' : '+x' });
  // 壺嘴、壺耳底下的厚墊
  box([-BX - 0.1, 2.85, 0.1], [0.2, 1.75, 1.75], 0, { skip: '+x' }); box([BX + 0.05, EAR.y, 0.2], [0.1, 2.3, 1.1], 0, { skip: '-x' });

  // ── 壺蓋：三階，最上面一個方塊鈕 ──
  box([0, Y1 + 0.15, -0.05], [3.5, 0.24, 2.6], 0, { part: 1, flat: 1 }); box([0, Y1 + 0.37, -0.05], [2.5, 0.2, 1.8], 0, { part: 1, flat: 1, skip: '-y' });
  box([0, Y1 + 0.57, -0.05], [0.4, 0.2, 0.4], 0, { part: 1, ao: 0.6, skip: '-y' }); box([0, Y1 + 0.9, -0.05], [0.85, 0.48, 0.85], 0, { part: 1 });
  // ── 四根粗腳、爐台、爐子 ──
  for (const x of [-1, 1]) for (const z of [-1, 1]) box([x * 2.02, 0.75, z * 1.35], [0.66, 1.06, 0.62], 0, { ao: 0.75, skip: '+y-y', taper: 1.18 });
  box([0, 0.12, 0], [5.7, 0.26, 4.3], 0, { ao: 0.8, skip: '-y', flat: 1 });
  if (lo < 2) { const rn = lo ? 20 : 30, tn = 7; for (const [R, r, y] of [[1.2, 0.09, 0.4], [0.6, 0.075, 0.4]]) { const b = P.length / 3; for (let i = 0; i <= rn; i++) for (let j = 0; j <= tn; j++) { const a = (i / rn) * TAU, c = (j / tn) * TAU, n = [Math.cos(a) * Math.cos(c), Math.sin(c), Math.sin(a) * Math.cos(c)]; vert([Math.cos(a) * R + n[0] * r, y + n[1] * r, Math.sin(a) * R + n[2] * r], n, null, 4, 0.7); } for (let i = 0; i < rn; i++) for (let j = 0; j < tn; j++) { const a = b + i * (tn + 1) + j; quad(a, a + 1, a + tn + 2, a + tn + 1); } }
    box([0, 0.36, 0], [2.4, 0.09, 0.12], 4, { ao: 0.6 }); box([0, 0.36, 0], [0.12, 0.09, 2.4], 4, { ao: 0.6 }); }

  // ── 壺嘴：方的管子，越往上越圓，最後是一張嘴 ──
  // 一張網格（列 × 欄），法線自己算；w 欄數（頭尾重複一次）。ref：哪一邊是外面（'row' 離開每一列的中心、'col' 離開每一欄的中心、'-row' 朝著中心、或一個方向）
  const sm = (grid, w, k, ao, part, off, ref = 'row') => { const base = P.length / 3, h = grid.length, mean = (L) => [0, 1, 2].map((q) => L.reduce((a, p) => a + p[q], 0) / L.length);
    grid.forEach((row, j) => row.forEach((p, i) => { const L = row[Math.max(i - 1, 0)], R = row[Math.min(i + 1, w - 1)], a = i === 0 || i === w - 1 ? sub(row[1], row[w - 2]) : sub(R, L), b = sub(grid[Math.min(j + 1, h - 1)][i], grid[Math.max(j - 1, 0)][i]); vert(p, norm(cross(a, b)), off ? off[j][i] : null, k, typeof ao === 'function' ? ao(j, i) : ao, part); }));
    let sum = 0; const rc = grid.map(mean), cc = grid[0].map((_, i) => mean(grid.map((q) => q[i]))); grid.forEach((row, j) => row.forEach((p, i) => { const o = (base + j * w + i) * 3, d = Array.isArray(ref) ? ref : sub(p, ref === 'col' ? cc[i] : rc[j]); sum += (N[o] * d[0] + N[o + 1] * d[1] + N[o + 2] * d[2]) * (ref === '-row' ? -1 : 1); }));
    if (sum < 0) for (let o = base * 3; o < N.length; o++) N[o] = -N[o];
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = base + j * w + i; quad(a, a + 1, a + w + 1, a + w); } };
  const sn = lo === 2 ? 8 : lo ? 24 : 48, sl = lo === 2 ? 5 : lo ? 11 : 20, D = norm(LIP.d);
  const frame = (T) => { const r = norm(cross([0, 1, 0], T)), u = cross(T, r); return [r, u]; }, [er, eu] = frame(D);
  const place = (x, y, z) => [0, 1, 2].map((k) => LIP.c[k] + er[k] * x + eu[k] * y + D[k] * z);
  const G = []; for (let j = 0; j <= sl; j++) { const t = j / sl, c = spoutAt(t), T = norm(sub(spoutAt(Math.min(1, t + 0.02)), spoutAt(Math.max(0, t - 0.02)))), [r, u] = frame(T), e = lerp(9, 2.3, ss(0.35, 1, t)), hw = lerp(0.82, 0.78, ss(0, 0.9, t)), hh = lerp(0.8, 0.7, ss(0, 0.9, t)), row = [];
    for (let i = 0; i <= sn; i++) { const a = (i / sn) * TAU + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a), q = Math.pow(Math.pow(Math.abs(ca), e) + Math.pow(Math.abs(sa), e), -1 / e); row.push([0, 1, 2].map((k) => c[k] + r[k] * ca * q * hw + u[k] * sa * q * hh)); } G.push(row); }
  sm(G, sn + 1, 0, (j) => 0.72 + 0.28 * Math.min(1, j / sl * 3), 0);
  // 嘴唇：閉著（噘起來吹哨）和張開（尖叫）兩個樣子，中間用 aOff 內插
  const lip = (w, h, th, bow, thin = 0.42) => { const L = []; for (let j = 0; j <= (lo ? 6 : 11); j++) { const b = lerp(-0.5, 1.16, j / (lo ? 6 : 11)) * Math.PI, row = []; for (let i = 0; i <= sn; i++) { const a = (i / sn) * TAU + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a), up = Math.max(0, sa), dn = Math.max(0, -sa), cor = Math.pow(Math.abs(ca), 6), r = th * (1 + 0.22 * dn * bow - thin * cor);
      const x = ca * w, y = sa * h + bow * up * Math.max(0, 1 - j / (lo ? 3.6 : 6.6)) * (0.030 * Math.exp(-(((Math.abs(x) - 0.15) / 0.09) ** 2)) - 0.045 * Math.exp(-((x / 0.075) ** 2))), c = Math.cos(b), s = Math.sin(b); row.push(place(x + ca * c * r * (1 - thin * cor), y + sa * c * r, s * r * 1.25 + 0.04)); } L.push(row); } return L; };   // b：−90° 從背後、0° 外緣、90° 最前面、再往裡捲
  const shut = lip(0.235, 0.185, 0.155, 0.3, 0.12), open = lip(0.47, 0.40, 0.145, 1), diff = shut.map((r, j) => r.map((p, i) => sub(open[j][i], p)));
  sm(shut, sn + 1, 0, (j) => (j > shut.length * 0.75 ? 0.6 : 1), 2, diff, 'col');
  // 壺嘴的邊到嘴唇：一圈蓋起來
  { const e = 2.3, rim = [], r2 = []; for (let i = 0; i <= sn; i++) { const a = (i / sn) * TAU + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a), q = Math.pow(Math.pow(Math.abs(ca), e) + Math.pow(Math.abs(sa), e), -1 / e); rim.push(place(ca * q * 0.78, sa * q * 0.70, 0)); r2.push(place(ca * q * 0.74, sa * q * 0.665, 0.07)); } const z = rim.map(() => [0, 0, 0]); sm([rim, r2, shut[1]], sn + 1, 0, (j) => [0.95, 0.85, 0.5][j], 2, [z, z, diff[1]], D); }
  // 嘴裡：往裡面收的黑洞，和上下兩排牙
  { const last = shut.length - 1, mk = (L) => [0, 1, 2].map((j) => L[last].map((p) => { const t = j / 2; return [0, 1, 2].map((k) => lerp(p[k], LIP.c[k] - D[k] * 0.8, t) - D[k] * 0.12 * t * (1 - t)); })), a = mk(shut), b = mk(open); sm(a, sn + 1, 2, (j) => 0.5 - j * 0.2, 2, a.map((r, j) => r.map((p, i) => sub(b[j][i], p))), '-row'); }
  if (lo < 2) for (const s of [1, -1]) { const nT = lo ? 9 : 14, a = [], b = []; for (let j = 0; j <= 1; j++) { const r0 = [], r1 = []; for (let i = 0; i <= nT; i++) { const q = lerp(0.16, 0.84, i / nT) * Math.PI, x = Math.cos(q) * 0.4, y = s * (j ? (s > 0 ? 0.125 : 0.19) + 0.03 * Math.sin(q) : 0.1 + 0.27 * Math.sin(q)); r1.push(place(x, y, 0.02 + 0.05 * Math.sin(q))); r0.push(place(x * 0.2, y * 0.25, -0.3)); } a.push(r0); b.push(r1); } sm(b, nT + 1, 3, 1, 2, null, D); const n = (nT + 1) * 2, o = O.length - n * 3, p = P.length - n * 3; a.flat().forEach((q, i) => { for (let k = 0; k < 3; k++) { O[o + i * 3 + k] = P[p + i * 3 + k] - q[k]; P[p + i * 3 + k] = q[k]; } }); }

  // ── 壺耳 ──
  {
    const an = lo === 2 ? 26 : lo ? 64 : 112, rn = lo === 2 ? 7 : lo ? 20 : 38, m = RIM.length, cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
    const out = []; for (let i = 0; i <= an; i++) { const f = ((i % an) / an) * m, k = Math.floor(f), t = f - k, g = (q) => RIM[(k + q + m) % m]; out.push([0, 1].map((c) => cr(g(-1)[c], g(0)[c], g(1)[c], g(2)[c], t))); }
    const front = [], back = [], gz = [];
    for (let j = 0; j <= rn; j++) { const rho = Math.max(0.004, 1 - (1 - j / rn) ** 1.15), F = [], z = []; for (const [ox, oy] of out) { const x = OC[0] + (ox - OC[0]) * rho, y = OC[1] + (oy - OC[1]) * rho, h = earH(x, y, rho); z.push([x, y]); F.push(earPoint(x, y, h)); } front.push(F); gz.push(z); }
    const ao = (j, i) => { const [x, y] = gz[j][i], q = 1 - 0.55 * Math.exp(-(((x + 0.02) ** 2 + (y + 0.04) ** 2) / 0.012)); const [dh] = pline(HELIX, x, y), [da] = pline(ANTI, x, y); return q * (0.72 + 0.28 * Math.max(Math.exp(-((dh / 0.04) ** 2)), Math.exp(-((da / 0.05) ** 2)), y < -0.28 ? 1 : 0)) * (1 - 0.94 * ss(0.3, 0.75, blob(x, y, CANAL[0], CANAL[1], 0.045))); };
    sm(front, an + 1, 0, ao, 3, null, [0, 0, 1]);
    for (let j = 0; j <= (lo === 2 ? 2 : 5); j++) { const rho = Math.max(0.01, 1 - j / (lo === 2 ? 2 : 5)); back.push(out.map(([ox, oy]) => earPoint(OC[0] + (ox - OC[0]) * rho, OC[1] + (oy - OC[1]) * rho, -0.02 - 0.12 * Math.sqrt(1 - rho * rho)))); }
    sm(back, an + 1, 0, 0.8, 3, null, [0, 0, -1]);
  }
  // 每個三角形的正面都轉到法線那一邊，材質就可以只畫正面（看不到的那一面不算，省一半的填色）
  for (let q = 0; q < I.length; q += 3) { const [a, b, c] = [I[q], I[q + 1], I[q + 2]].map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), n = cross(sub(b, a), sub(c, a)); let d = 0; for (let k = 0; k < 3; k++) d += (n[0] * N[I[q + k] * 3] + n[1] * N[I[q + k] * 3 + 1] + n[2] * N[I[q + k] * 3 + 2]); if (d < 0) { const t = I[q + 1]; I[q + 1] = I[q + 2]; I[q + 2] = t; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aOff', new THREE.Float32BufferAttribute(O, 3)); g.setAttribute('aI', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I); return g;
}
