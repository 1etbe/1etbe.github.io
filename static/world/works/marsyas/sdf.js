// 瑪西亞斯 · 雕像的「石匠」：用一堆會互相融合的圓錐、橢球（有號距離場 SDF）捏出人形，再切成網格
//   const m = model([...prims])            // prims 由下面的 cone／ell／box／fn 產生
//   for (const _ of carve(m, box, h, out)) // 產生器：每次 yield 就可以先讓一幀過去，不會卡住畫面
//   out → { pos, nor, w, idx }（w＝每個頂點四個 0–1：黑石、金、毛、明暗（AO））
// h 是格子大小：遠看用粗的（幾毫秒），走近才切細的。沒有任何模型檔。

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const eul = (r) => { // 旋轉（弧度 xyz）→ 反矩陣（把點轉回圖元自己的座標）
  const [a, b, c] = r, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [cb * cc, ca * sc + sa * sb * cc, sa * sc - ca * sb * cc, -cb * sc, ca * cc - sa * sb * sc, sa * cc + ca * sb * sc, sb, -sa * cb, ca * cb];
};
// m：0 白石、1 黑石、2 金、3 毛；k：和前面的形狀融合的寬度；cut：從前面的形狀挖掉
export const cone = (a, b, r1, r2, o = {}) => { const d = sub(b, a); return { t: 0, a, d, dd: 1 / Math.max(1e-9, d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), r1, r2, k: 0.03, m: 0, ...o, c: [a[0] + d[0] / 2, a[1] + d[1] / 2, a[2] + d[2] / 2], R: Math.hypot(...d) / 2 + Math.max(r1, r2) }; };
export const ell = (c, r, o = {}) => { if (typeof r === 'number') r = [r, r, r]; return { t: 1, c, r, k: 0.03, m: 0, ...o, q: o.rot ? eul(o.rot) : null, R: Math.max(...r) }; };
export const box = (c, r, rd, o = {}) => ({ t: 2, c, r: [r[0] - rd, r[1] - rd, r[2] - rd], rd, k: 0.01, m: 0, ...o, q: o.rot ? eul(o.rot) : null, R: Math.hypot(...r) });
export const fn = (c, R, f, o = {}) => ({ t: 3, c, R, f, k: 0.03, m: 0, ...o });
// 一串圓錐（犄角、髮束、衣褶）：pts [[x,y,z]…]，半徑從 r1 漸變到 r2
export const chain = (pts, r1, r2, o = {}) => pts.slice(1).map((p, i) => { const n = pts.length - 1; return cone(pts[i], p, r1 + (r2 - r1) * i / n, r1 + (r2 - r1) * (i + 1) / n, o); });
export const mirror = (f) => [...f(1), ...f(-1)];

function dist(p, x, y, z) {
  if (p.t === 0) {
    const ax = x - p.a[0], ay = y - p.a[1], az = z - p.a[2];
    let t = (ax * p.d[0] + ay * p.d[1] + az * p.d[2]) * p.dd; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const bx = ax - p.d[0] * t, by = ay - p.d[1] * t, bz = az - p.d[2] * t;
    return Math.sqrt(bx * bx + by * by + bz * bz) - (p.r1 + (p.r2 - p.r1) * t);
  }
  let X = x - p.c[0], Y = y - p.c[1], Z = z - p.c[2];
  if (p.t === 3) return p.f(x, y, z);
  if (p.q) { const q = p.q, a = X, b = Y, c = Z; X = q[0] * a + q[1] * b + q[2] * c; Y = q[3] * a + q[4] * b + q[5] * c; Z = q[6] * a + q[7] * b + q[8] * c; }
  const r = p.r;
  if (p.t === 1) {
    const u = X / r[0], v = Y / r[1], w = Z / r[2], k0 = Math.sqrt(u * u + v * v + w * w);
    const u2 = u / r[0], v2 = v / r[1], w2 = w / r[2], k1 = Math.sqrt(u2 * u2 + v2 * v2 + w2 * w2);
    return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
  }
  const qx = Math.abs(X) - r[0], qy = Math.abs(Y) - r[1], qz = Math.abs(Z) - r[2];
  const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0, oz = qz > 0 ? qz : 0;
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(0, Math.max(qx, qy, qz)) - p.rd;
}

// disp(x, y, z, d)：表面的起伏（毛、布紋），只在靠近表面時算
// 圖元有一兩百個，所以每個小方塊先挑出「碰得到這一塊」的圖元（near），只算那些，快很多
export function model(prims, disp) {
  prims = prims.flat(4);
  const f = (x, y, z, L = prims) => {
    let d = 1e3;
    for (let i = 0; i < L.length; i++) {
      const p = L[i], bx = x - p.c[0], by = y - p.c[1], bz = z - p.c[2];
      const lim = p.R + p.k + (p.cut ? 0.05 : d), b2 = bx * bx + by * by + bz * bz;
      if (lim < 0 || b2 > lim * lim) continue;   // 太遠，不影響
      const e = dist(p, x, y, z);
      if (p.cut) { const h = Math.max(p.k - Math.abs(-e - d), 0) / p.k; d = Math.max(d, -e) + h * h * p.k * 0.25; }
      else { const h = Math.max(p.k - Math.abs(e - d), 0) / p.k; d = Math.min(d, e) - h * h * p.k * 0.25; }
    }
    if (disp && d < 0.09 && d > -0.09) d += disp(x, y, z, d);
    return d;
  };
  const near = (x, y, z, r) => prims.filter((p) => Math.hypot(x - p.c[0], y - p.c[1], z - p.c[2]) < p.R + p.k + r + (p.cut ? 0.05 : 0));
  const mats = (x, y, z, L) => { // 這一點是什麼材質：離得最近的幾個圖元依距離混合
    let mn = 1e3; const ds = [];
    for (const p of L) {
      if (p.cut || Math.hypot(x - p.c[0], y - p.c[1], z - p.c[2]) - p.R > Math.min(mn, 0.05) + 0.01) continue;
      const e = dist(p, x, y, z); ds.push(e, p.m); if (e < mn) mn = e;
    }
    const w = [0, 0, 0, 0]; let s = 0;
    for (let i = 0; i < ds.length; i += 2) { const v = Math.exp(-(ds[i] - mn) / 0.0016); if (v > 0.01) { w[ds[i + 1]] += v; s += v; } }
    return s ? [w[1] / s, w[2] / s, w[3] / s] : [0, 0, 0];
  };
  return { f, mats, near };
}

// 表面網（surface nets）：先用 8 格的大方塊跳過空的地方，只算表面附近
export function* carve(mod, bx, h, out) {
  const { f, mats, near } = mod, [lo, hi] = bx, B = 8;
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h / B) * B + 1), sx = 1, sy = n[0], sz = n[0] * n[1];
  const V = new Float32Array(sz * n[2]).fill(NaN), id = new Int32Array(sz * n[2]).fill(-1);
  const act = [], lists = [], lim = B * h * 0.95; let c = 0;
  for (let k = 0; k < n[2] - 1; k += B) for (let j = 0; j < n[1] - 1; j += B) for (let i = 0; i < n[0] - 1; i += B) {
    const cx = lo[0] + (i + B / 2) * h, cy = lo[1] + (j + B / 2) * h, cz = lo[2] + (k + B / 2) * h, L0 = near(cx, cy, cz, lim * 2);
    if (!L0.length || Math.abs(f(cx, cy, cz, L0)) > lim) continue;
    const L = near(cx, cy, cz, lim + 0.03), La = near(cx, cy, cz, lim + 0.075);
    act.push(i, j, k); lists.push(L, La);
    for (let r = 0; r <= B; r++) for (let q = 0; q <= B; q++) for (let p = 0; p <= B; p++) {
      const o = i + p + (j + q) * sy + (k + r) * sz;
      if (V[o] !== V[o]) V[o] = f(lo[0] + (i + p) * h, lo[1] + (j + q) * h, lo[2] + (k + r) * h, L);
    }
    if (++c % 12 === 0) yield;
  }
  const P = [], I = [], own = [];
  const C = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz], E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  c = 0;
  for (let a = 0; a < act.length; a += 3) {
    for (let r = 0; r < B; r++) for (let q = 0; q < B; q++) for (let p = 0; p < B; p++) {
      const o = act[a] + p + (act[a + 1] + q) * sy + (act[a + 2] + r) * sz;
      let m = 0; for (let e = 0; e < 8; e++) if (V[o + C[e]] < 0) m |= 1 << e;
      if (m === 0 || m === 255) continue;
      let X = 0, Y = 0, Z = 0, N = 0;
      for (let e = 0; e < 24; e += 2) {
        const u = E[e], w = E[e + 1]; if (((m >> u) & 1) === ((m >> w) & 1)) continue;
        const g = V[o + C[u]], t = g / (g - V[o + C[w]]);
        X += (u & 1) + ((w & 1) - (u & 1)) * t; Y += ((u >> 1) & 1) + (((w >> 1) & 1) - ((u >> 1) & 1)) * t; Z += (u >> 2) + ((w >> 2) - (u >> 2)) * t; N++;
      }
      id[o] = P.length / 3; own.push((a / 3) * 2);
      P.push(lo[0] + (act[a] + p + X / N) * h, lo[1] + (act[a + 1] + q + Y / N) * h, lo[2] + (act[a + 2] + r + Z / N) * h);
    }
    if (++c % 40 === 0) yield;
  }
  const quad = (a, b, d, e, fl) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (fl) I.push(a, d, b, a, e, d); else I.push(a, b, d, a, d, e); };
  for (let a = 0; a < act.length; a += 3) for (let r = 0; r < B; r++) for (let q = 0; q < B; q++) for (let p = 0; p < B; p++) {
    const i = act[a] + p, j = act[a + 1] + q, k = act[a + 2] + r, o = i + j * sy + k * sz, s = V[o] < 0;
    if (j && k && s !== V[o + sx] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], !s);
    if (i && k && s !== V[o + sy] < 0) quad(id[o - sx - sz], id[o - sx], id[o], id[o - sz], !s);
    if (i && j && s !== V[o + sz] < 0) quad(id[o - sx - sy], id[o - sy], id[o], id[o - sx], !s);
  }
  yield;
  // 把頂點推到真正的表面上、算法線與明暗（往外走幾步，看被多少東西擋住）
  const vn = P.length / 3, N = new Float32Array(P.length), W = new Uint8Array(vn * 4), e = h * 0.45;
  for (let v = 0; v < vn; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx, ny, nz; const L = lists[own[v]], La = lists[own[v] + 1];
    for (let it = 0; it < 3; it++) {   // 推兩次：粗細兩塊網格的接縫才對得準
      const a = f(x + e, y - e, z - e, L), b = f(x - e, y - e, z + e, L), c2 = f(x - e, y + e, z - e, L), d = f(x + e, y + e, z + e, L);
      nx = a - b - c2 + d; ny = -a - b + c2 + d; nz = -a + b - c2 + d;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (it === 2) break;
      const s = Math.max(-h, Math.min(h, (a + b + c2 + d) / 4)) * 0.9; x -= nx * s; y -= ny * s; z -= nz * s;
    }
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; N[v * 3] = nx; N[v * 3 + 1] = ny; N[v * 3 + 2] = nz;
    let ao = 0; for (const [s, g] of [[0.018, 0.5], [0.07, 0.5]]) ao += g * Math.min(1, Math.max(0, f(x + nx * s, y + ny * s, z + nz * s, La) / s));
    const w = mats(x, y, z, L);
    W[v * 4] = w[0] * 255; W[v * 4 + 1] = w[1] * 255; W[v * 4 + 2] = w[2] * 255; W[v * 4 + 3] = Math.max(0, Math.min(1, ao)) * 255;
    if (v % 260 === 0) yield;
  }
  const base = out.pos.length / 3;
  for (let i = 0; i < P.length; i++) { out.pos.push(P[i]); out.nor.push(N[i]); }
  for (let i = 0; i < W.length; i++) out.w.push(W[i]);
  for (let i = 0; i < I.length; i++) out.idx.push(I[i] + base);
}
