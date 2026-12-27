// 「石匠」：用會互相融合的圓錐、橢球、方塊（有號距離場 SDF）捏出形狀，切成網格（surface nets）。
// 只在電腦上先算好（bake.mjs），網站上只放結果，手機不用現場捏。
// 改自瑪西亞斯的 sdf.js（git show 80e9072:static/world/works/marsyas/sdf.js）
const eul = (r) => {
  const [a, b, c] = r, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [cb * cc, ca * sc + sa * sb * cc, sa * sc - ca * sb * cc, -cb * sc, ca * cc - sa * sb * sc, sa * cc + ca * sb * sc, sb, -sa * cb, ca * cb];
};
// 選項：m 材質（0–7）、b 骨頭（數字，或 (x,y,z) → [骨, 骨, 第二根的權重]）、k 和前面形狀融合的寬度、cut 挖掉
export const cone = (a, b, r1, r2, o = {}) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; return { t: 0, a, d, dd: 1 / Math.max(1e-9, d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), r1, r2, k: 0.03, m: 0, b: 0, ...o, c: [a[0] + d[0] / 2, a[1] + d[1] / 2, a[2] + d[2] / 2], R: Math.hypot(...d) / 2 + Math.max(r1, r2) }; };
export const ell = (c, r, o = {}) => { if (typeof r === 'number') r = [r, r, r]; return { t: 1, c, r, k: 0.03, m: 0, b: 0, ...o, q: o.rot ? eul(o.rot) : null, R: Math.max(...r) }; };
export const box = (c, r, rd, o = {}) => ({ t: 2, c, r: [r[0] - rd, r[1] - rd, r[2] - rd], rd, k: 0.01, m: 0, b: 0, ...o, q: o.rot ? eul(o.rot) : null, R: Math.hypot(...r) });
export const fn = (c, R, f, o = {}) => ({ t: 3, c, R, f, k: 0.03, m: 0, b: 0, ...o });
export const chain = (pts, r1, r2, o = {}) => pts.slice(1).map((p, i) => { const n = pts.length - 1; return cone(pts[i], p, r1 + (r2 - r1) * i / n, r1 + (r2 - r1) * (i + 1) / n, o); });
export const mirror = (f) => [f(1), f(-1)];

export function dist(p, x, y, z) {
  if (p.t === 3) return p.f(x, y, z);
  if (p.t === 0) {
    const ax = x - p.a[0], ay = y - p.a[1], az = z - p.a[2];
    let t = (ax * p.d[0] + ay * p.d[1] + az * p.d[2]) * p.dd; t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(ax - p.d[0] * t, ay - p.d[1] * t, az - p.d[2] * t) - (p.r1 + (p.r2 - p.r1) * t);
  }
  let X = x - p.c[0], Y = y - p.c[1], Z = z - p.c[2];
  if (p.q) { const q = p.q, a = X, b = Y, c = Z; X = q[0] * a + q[1] * b + q[2] * c; Y = q[3] * a + q[4] * b + q[5] * c; Z = q[6] * a + q[7] * b + q[8] * c; }
  const r = p.r;
  if (p.t === 1) {
    const u = X / r[0], v = Y / r[1], w = Z / r[2], k0 = Math.sqrt(u * u + v * v + w * w);
    const k1 = Math.sqrt((u / r[0]) ** 2 + (v / r[1]) ** 2 + (w / r[2]) ** 2);
    return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
  }
  const qx = Math.abs(X) - r[0], qy = Math.abs(Y) - r[1], qz = Math.abs(Z) - r[2];
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(0, Math.max(qx, qy, qz)) - p.rd;
}

export function model(prims, disp) {
  prims = prims.flat(Infinity).filter(Boolean);
  const f = (x, y, z, L = prims) => {
    let d = 1e3;
    for (let i = 0; i < L.length; i++) {
      const p = L[i], bx = x - p.c[0], by = y - p.c[1], bz = z - p.c[2];
      const lim = p.R + p.k + (p.cut ? 0.05 : d), b2 = bx * bx + by * by + bz * bz;
      if (lim < 0 || b2 > lim * lim) continue;
      const e = dist(p, x, y, z);
      if (p.cut) { const h = Math.max(p.k - Math.abs(-e - d), 0) / p.k; d = Math.max(d, -e) + h * h * p.k * 0.25; }
      else { const h = Math.max(p.k - Math.abs(e - d), 0) / p.k; d = Math.min(d, e) - h * h * p.k * 0.25; }
    }
    if (disp && d < 0.09 && d > -0.09) d += disp(x, y, z);
    return d;
  };
  const near = (x, y, z, r) => prims.filter((p) => Math.hypot(x - p.c[0], y - p.c[1], z - p.c[2]) < p.R + p.k + r + (p.cut ? 0.05 : 0));
  return { f, near, prims };
}

// 切成網格：格子大小 h
export function carve(mod, [lo, hi], h) {
  const { f, near } = mod, B = 8;
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h / B) * B + 1), sy = n[0], sz = n[0] * n[1];
  const V = new Float32Array(sz * n[2]).fill(NaN), id = new Int32Array(sz * n[2]).fill(-1);
  const act = [], lim = B * h * 0.95;
  for (let k = 0; k < n[2] - 1; k += B) for (let j = 0; j < n[1] - 1; j += B) for (let i = 0; i < n[0] - 1; i += B) {
    const cx = lo[0] + (i + B / 2) * h, cy = lo[1] + (j + B / 2) * h, cz = lo[2] + (k + B / 2) * h, L0 = near(cx, cy, cz, lim * 2);
    if (!L0.length || Math.abs(f(cx, cy, cz, L0)) > lim * 1.3) continue;
    act.push(i, j, k);
    const L = near(cx, cy, cz, lim + 0.05);
    for (let r = 0; r <= B; r++) for (let q = 0; q <= B; q++) for (let p = 0; p <= B; p++) {
      const o = i + p + (j + q) * sy + (k + r) * sz;
      if (V[o] !== V[o]) V[o] = f(lo[0] + (i + p) * h, lo[1] + (j + q) * h, lo[2] + (k + r) * h, L);
    }
  }
  const P = [], I = [], C = [0, 1, sy, 1 + sy, sz, 1 + sz, sy + sz, 1 + sy + sz], E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  for (let a = 0; a < act.length; a += 3) for (let r = 0; r < B; r++) for (let q = 0; q < B; q++) for (let p = 0; p < B; p++) {
    const o = act[a] + p + (act[a + 1] + q) * sy + (act[a + 2] + r) * sz;
    let m = 0; for (let e = 0; e < 8; e++) if (V[o + C[e]] < 0) m |= 1 << e;
    if (m === 0 || m === 255) continue;
    let X = 0, Y = 0, Z = 0, N = 0;
    for (let e = 0; e < 24; e += 2) {
      const u = E[e], w = E[e + 1]; if (((m >> u) & 1) === ((m >> w) & 1)) continue;
      const g = V[o + C[u]], t = g / (g - V[o + C[w]]);
      X += (u & 1) + ((w & 1) - (u & 1)) * t; Y += ((u >> 1) & 1) + (((w >> 1) & 1) - ((u >> 1) & 1)) * t; Z += (u >> 2) + ((w >> 2) - (u >> 2)) * t; N++;
    }
    id[o] = P.length / 3;
    P.push(lo[0] + (act[a] + p + X / N) * h, lo[1] + (act[a + 1] + q + Y / N) * h, lo[2] + (act[a + 2] + r + Z / N) * h);
  }
  const quad = (a, b, d, e, fl) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (fl) I.push(a, d, b, a, e, d); else I.push(a, b, d, a, d, e); };
  for (let a = 0; a < act.length; a += 3) for (let r = 0; r < B; r++) for (let q = 0; q < B; q++) for (let p = 0; p < B; p++) {
    const i = act[a] + p, j = act[a + 1] + q, k = act[a + 2] + r, o = i + j * sy + k * sz, s = V[o] < 0;
    if (j && k && s !== V[o + 1] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], !s);
    if (i && k && s !== V[o + sy] < 0) quad(id[o - 1 - sz], id[o - 1], id[o], id[o - sz], !s);
    if (i && j && s !== V[o + sz] < 0) quad(id[o - 1 - sy], id[o - sy], id[o], id[o - 1], !s);
  }
  return { P: new Float32Array(P), I: new Uint32Array(I) };
}
