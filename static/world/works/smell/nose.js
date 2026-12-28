// 憤怒的氣味 · 鼻子的形狀：幾個會互相融合的圓錐、橢球（有號距離場 SDF），再挖出兩個鼻孔，切成網格。沒有任何模型檔。
//   座標和 core.js 一樣：地面 y = 0，鼻孔朝 +z，鼻梁往 −z 沒入地裡；左右對稱（x 取絕對值）
//   for (const _ of carve(h, box)) …；最後一次的 return 是 { pos, nor, inf, idx }（inf＝每個頂點 [明暗 AO, 鼻腔裡面 0–1]，0–255）
const ell = (x, y, z, cx, cy, cz, a, b, c) => { const X = x - cx, Y = y - cy, Z = z - cz, u = X / a, v = Y / b, w = Z / c, k0 = Math.sqrt(u * u + v * v + w * w), k1 = Math.sqrt((u / a) ** 2 + (v / b) ** 2 + (w / c) ** 2); return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1; };
function cone(x, y, z, ax, ay, az, bx, by, bz, r1, r2) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, px = x - ax, py = y - ay, pz = z - az;
  let t = (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz); t = t < 0 ? 0 : t > 1 ? 1 : t;
  const X = px - dx * t, Y = py - dy * t, Z = pz - dz * t; return Math.sqrt(X * X + Y * Y + Z * Z) - (r1 + (r2 - r1) * t);
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);

// 鼻腔（要挖掉的部分）；裡面是負的
export function cavity(X, y, z) {
  X = Math.abs(X);
  let c = cone(X, y, z, 1.06, 0.88, 3.4, 0.98, 0.95, 2.0, 0.56, 0.55);
  c = smin(c, cone(X, y, z, 0.62, 1.42, 3.2, 0.68, 1.38, 1.6, 0.26, 0.4), 0.35);
  c = smin(c, cone(X, y, z, 0.98, 0.95, 2.0, 0.9, 1.08, 0.9, 0.55, 0.7), 0.25);
  return smin(c, cone(X, y, z, 0.9, 1.08, 0.9, 0.55, 0.95, -1.6, 0.7, 0.36), 0.3);
}
export function nose(x, y, z) {
  const X = Math.abs(x);
  let d = cone(X, y, z, 0, 0.05, -4.9, 0, 2.0, 0.5, 0.78, 0.92);                                    // 鼻梁
  d = smin(d, ell(X, y, z, 0, 1.45, -1.9, 0.8, 0.6, 1.0), 0.6);                                     // 鼻骨微微隆起
  d = smin(d, cone(X, y, z, 0.6, -0.25, -4.0, 1.3, 0.1, 0.4, 0.75, 1.15), 0.9);                     // 兩側
  d = smin(d, ell(X, y, z, 0, 2.12, 1.28, 1.02, 0.94, 1.1), 0.7);                                   // 鼻頭
  d = smin(d, ell(X, y, z, 0, -0.35, 0.7, 2.75, 0.95, 2.4), 0.5);                                   // 往臉頰接過去的底
  d = smin(d, ell(X, y, z, 1.48, 0.95, 1.08, 0.98, 1.05, 1.24), 0.42);                              // 鼻翼
  d = smin(d, ell(X, y, z, 0.95, 1.2, -0.35, 0.82, 0.86, 1.35), 0.5);                               // 鼻翼後面到鼻梁之間（鼻腔的牆要夠厚）
  d = smin(d, cone(X, y, z, 0, -0.1, 2.1, 0, 1.75, 2.28, 0.36, 0.44), 0.35);                        // 鼻中隔
  d = smax(d, -cavity(X, y, z), 0.2);
  // 一點點不對稱、不平整：它是石頭，也是肉
  if (d < 0.35) d += 0.05 * Math.sin(x * 1.7 + 0.6) * Math.sin(y * 2.1 - z * 0.8 + 1) + 0.022 * Math.sin(x * 4.3 + z * 2.2) * Math.sin(y * 4.9 + z * 3.4);
  return d;
}

// 表面網（surface nets）：先用 8 格的大方塊跳過空的地方，只算表面附近；每次 yield 可以先讓一幀過去
export function* carve(h, [lo, hi], B = 8) {
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h / B) * B + 1), sy = n[0], sz = n[0] * n[1];
  const V = new Float32Array(sz * n[2]).fill(NaN), id = new Int32Array(sz * n[2]).fill(-1), act = [], lim = B * h * 1.05; let c = 0;
  for (let k = 0; k < n[2] - 1; k += B) for (let j = 0; j < n[1] - 1; j += B) for (let i = 0; i < n[0] - 1; i += B) {
    if (Math.abs(nose(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h)) > lim) continue;
    act.push(i, j, k);
    for (let r = 0; r <= B; r++) for (let q = 0; q <= B; q++) for (let p = 0; p <= B; p++) { const o = i + p + (j + q) * sy + (k + r) * sz; if (V[o] !== V[o]) V[o] = nose(lo[0] + (i + p) * h, lo[1] + (j + q) * h, lo[2] + (k + r) * h); }
    if (++c % 14 === 0) yield;
  }
  const P = [], I = [], C = [0, 1, sy, 1 + sy, sz, 1 + sz, sy + sz, 1 + sy + sz], E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  const each = (f) => { for (let a = 0; a < act.length; a += 3) for (let r = 0; r < B; r++) for (let q = 0; q < B; q++) for (let p = 0; p < B; p++) f(act[a] + p, act[a + 1] + q, act[a + 2] + r); };
  each((i, j, k) => {
    const o = i + j * sy + k * sz; let m = 0; for (let e = 0; e < 8; e++) if (V[o + C[e]] < 0) m |= 1 << e; if (m === 0 || m === 255) return;
    let X = 0, Y = 0, Z = 0, N = 0;
    for (let e = 0; e < 24; e += 2) { const u = E[e], w = E[e + 1]; if (((m >> u) & 1) === ((m >> w) & 1)) continue; const g = V[o + C[u]], t = g / (g - V[o + C[w]]); X += (u & 1) + ((w & 1) - (u & 1)) * t; Y += ((u >> 1) & 1) + (((w >> 1) & 1) - ((u >> 1) & 1)) * t; Z += (u >> 2) + ((w >> 2) - (u >> 2)) * t; N++; }
    id[o] = P.length / 3; P.push(lo[0] + (i + X / N) * h, lo[1] + (j + Y / N) * h, lo[2] + (k + Z / N) * h);
  });
  yield;
  const quad = (a, b, d, e, fl) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; if (fl) I.push(a, d, b, a, e, d); else I.push(a, b, d, a, d, e); };
  each((i, j, k) => {
    const o = i + j * sy + k * sz, s = V[o] < 0;
    if (j && k && s !== V[o + 1] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], !s);
    if (i && k && s !== V[o + sy] < 0) quad(id[o - 1 - sz], id[o - 1], id[o], id[o - sz], !s);
    if (i && j && s !== V[o + sz] < 0) quad(id[o - 1 - sy], id[o - sy], id[o], id[o - 1], !s);
  });
  yield;
  // 把頂點推到真正的表面、算法線；明暗（AO）＝往外走幾步，看被多少東西擋住
  const vn = P.length / 3, N = new Float32Array(P.length), W = new Uint8Array(vn * 4), e = h * 0.5;
  for (let v = 0; v < vn; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx, ny, nz;
    for (let it = 0; it < 2; it++) {
      const a = nose(x + e, y - e, z - e), b = nose(x - e, y - e, z + e), g = nose(x - e, y + e, z - e), d = nose(x + e, y + e, z + e);
      nx = a - b - g + d; ny = -a - b + g + d; nz = -a + b - g + d; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (it) break; const s = Math.max(-h, Math.min(h, (a + b + g + d) / 4)) * 0.9; x -= nx * s; y -= ny * s; z -= nz * s;
    }
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; N[v * 3] = nx; N[v * 3 + 1] = ny; N[v * 3 + 2] = nz;
    let ao = 0; for (const [s, g] of [[0.16, 0.4], [0.45, 0.35], [1.0, 0.25]]) ao += g * Math.min(1, Math.max(0, Math.min(nose(x + nx * s, y + ny * s, z + nz * s), y + ny * s + 0.12) / s));
    W[v * 4] = 255 * Math.min(1, Math.max(0, ao)); W[v * 4 + 1] = 255 * Math.min(1, Math.max(0, 1 - (cavity(x, y, z) - 0.02) / 0.14)) * (z < 2.75 ? 1 : 0);
    if (v % 500 === 0) yield;
  }
  return { pos: new Float32Array(P), nor: N, inf: W, idx: new Uint32Array(I) };
}
