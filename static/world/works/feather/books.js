// 自由落體 鵝毛 · 古書城：舊書疊成塔與房子，攤開倒扣的書是屋頂。最高的那座塔剛好 20 公尺，鵝毛從塔頂落下
//   book(THREE, lo)、roof(THREE) 是單位大小的書（x 書背的長、y 厚度、z 深；書背朝 +z），layout() 排出整座城
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const TOWER = [-2.7, -5.7], TOP = 20, FREE = 4.7;   // 塔的位置、高度；中間留給鵝毛落地的半徑

const geo = (THREE, P, N, K, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g; };
const maker = () => {
  const P = [], N = [], K = [], I = [];
  const quad = (a, b, c, d, n, k) => { const o = P.length / 3; for (const v of [a, b, c, d]) { P.push(...v); N.push(...n); K.push(k); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  // 方塊：faces 可以少畫幾面（+x −x +y −y +z −z）；k 是材質：0 封面、1 書頁、2 書背
  const box = (x0, x1, y0, y1, z0, z1, k, skip = '') => {
    if (!skip.includes('R')) quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], k); if (!skip.includes('L')) quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], k);
    if (!skip.includes('T')) quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], k); if (!skip.includes('B')) quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], k);
    if (!skip.includes('F')) quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], k); if (!skip.includes('K')) quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], k);
  };
  return { P, N, K, I, quad, box };
};
export function book(THREE, lo) {
  const m = maker(), h = 0.5; if (lo) { m.box(-h, h, -h, h, -h, h, 0, 'RLFK'); m.box(-h, h, -h, h, -h, h, 1, 'TBF'); m.box(-h, h, -h, h, -h, h, 2, 'RLTBK'); return geo(THREE, m.P, m.N, m.K, m.I); }
  const c = 0.075; m.box(-h, h, h - c, h, -h, 0.44, 0, 'F'); m.box(-h, h, -h, c - h, -h, 0.44, 0, 'F'); m.box(-0.475, 0.475, c - h, h - c, -0.462, 0.44, 1, 'TBF');
  // 書背：往外鼓的半個橢圓
  const n = 6, at = (i) => { const a = (i / n - 0.5) * Math.PI; return [Math.sin(a) * 0.5, 0.42 + Math.cos(a) * 0.08, a]; };
  for (let i = 0; i < n; i++) { const [y0, z0, a0] = at(i), [y1, z1, a1] = at(i + 1), o = m.P.length / 3; for (const [x, y, z, a] of [[-h, y0, z0, a0], [h, y0, z0, a0], [h, y1, z1, a1], [-h, y1, z1, a1]]) { m.P.push(x, y, z); m.N.push(0, Math.sin(a), Math.cos(a)); m.K.push(2); } m.I.push(o, o + 1, o + 2, o, o + 2, o + 3); for (const s of [-1, 1]) { const q = m.P.length / 3; m.P.push(s * h, 0, 0.42, s * h, y0, z0, s * h, y1, z1); m.N.push(s, 0, 0, s, 0, 0, s, 0, 0); m.K.push(0, 0, 0); m.I.push(...(s > 0 ? [q, q + 1, q + 2] : [q, q + 2, q + 1])); } }
  return geo(THREE, m.P, m.N, m.K, m.I);
}
// 倒扣的書：屋脊是書背（沿 x），兩片封面往兩邊斜下來，下面是鼓起來的書頁
export function roof(THREE) {
  const m = maker(), h = 0.5, t = 0.07;
  for (const s of [1, -1]) {
    const q = (a, b, c, d, n, k) => (s > 0 ? m.quad(a, b, c, d, n, k) : m.quad(d, c, b, a, n, k)), L = Math.hypot(1, 0.5), n = [0, 0.5 / L, s / L];
    q([-h, 0, s * h], [h, 0, s * h], [h, 1, 0], [-h, 1, 0], n, 0); q([-h, 0, s * (h - t)], [-h, 1 - t * 2, 0], [h, 1 - t * 2, 0], [h, 0, s * (h - t)], [0, -n[1], -n[2]], 0); q([-h, 0, s * (h - t)], [h, 0, s * (h - t)], [h, 0, s * h], [-h, 0, s * h], [0, -1, 0], 0);
    for (const x of [h, -h]) { const f = (a, b, c, d) => (x * s > 0 ? m.quad(a, b, c, d, [Math.sign(x), 0, 0], 0) : m.quad(d, c, b, a, [Math.sign(x), 0, 0], 0)); f([x, 0, s * (h - t)], [x, 0, s * h], [x, 1, 0], [x, 1 - t * 2, 0].map((v) => v)); }
  }
  // 山牆：書頁
  for (const x of [0.46, -0.46]) { const o = m.P.length / 3; m.P.push(x, 0, h - t, x, 1 - t * 2, 0, x, 0, t - h); for (let i = 0; i < 3; i++) { m.N.push(Math.sign(x), 0, 0); m.K.push(1); } m.I.push(...(x > 0 ? [o, o + 2, o + 1] : [o, o + 1, o + 2])); }
  return geo(THREE, m.P, m.N, m.K, m.I);
}

// 整座城：回傳 { books, roofs }，每本 { p: 中心, s: 大小, yaw, up: 是不是立著, c: 哪個顏色, r: 亂數 }
export function layout() {
  const r = mulberry(20), books = [], roofs = [], taken = [], U = (a, b) => a + (b - a) * r();
  const lay = (x, y, z, L, H, D, yaw, c = Math.floor(r() * 7)) => books.push({ p: [x, y + H / 2, z], s: [L, H, D], yaw, up: false, c, r: r() });
  // 一疊書：往上越來越小，每本歪一點；書背大多朝著中間的空地
  const stack = (x, z, h, L, D, face, cap) => {
    let y = 0, k = 1, n = 0; while (y < h - 0.12) { const H = Math.min(U(0.26, 0.62) * (h > 12 ? 1.15 : 1), h - y); const f = face + (r() < 0.24 ? Math.PI : 0) + U(-0.16, 0.16), q = k * U(0.9, 1.08); lay(x + U(-0.1, 0.1) * k, y, z + U(-0.1, 0.1) * k, L * q, H, D * q, f); y += H; n++; k = 1 - 0.34 * (y / Math.max(h, 1)); }
    if (cap) roofs.push({ p: [x, y, z], s: [L * k * U(1.05, 1.2), U(0.6, 0.95), D * k * U(1.25, 1.5)], yaw: face + U(-0.12, 0.12) + (r() < 0.4 ? Math.PI / 2 : 0), up: false, c: Math.floor(r() * 7), r: r() });
  };
  // 一排立著的書：像連棟的房子
  const row = (x, z, n, face) => { let o = 0; const c = Math.cos(face), s = Math.sin(face), W = []; for (let i = 0; i < n; i++) W.push(U(0.42, 0.8)); const all = W.reduce((a, b) => a + b, 0); for (const w of W) { const a = o + w / 2 - all / 2, L = U(1.5, 3.1), D = U(1.1, 1.5); books.push({ p: [x + a * c - 0 * s, L / 2, z - a * s], s: [L, w * 0.97, D], yaw: face, up: true, c: Math.floor(r() * 7), r: r() }); o += w; } return all; };
  const ok = (x, z, q) => taken.every(([a, b, c]) => Math.hypot(a - x, b - z) > q + c) && Math.hypot(x, z) > FREE + q * 0.8 && Math.hypot(x, z) < 10.1;
  // 20 公尺的塔
  stack(...TOWER, TOP, 2.9, 2.2, 0.12, false); taken.push([...TOWER, 1.75]);
  const face = (x, z) => Math.atan2(-x, -z);
  for (const [x, z, h, L] of [[1.5, -7.2, 7.2, 2.0], [-6.4, -4.2, 5.2, 1.9], [5.0, -6.0, 4.4, 1.8]]) { stack(x, z, h, L, L * 0.76, face(x, z) * 0.8, true); taken.push([x, z, L * 0.66]); }
  for (const [a, R, n] of [[1.45, 7.3, 4], [-1.5, 7.2, 3], [2.35, 8.9, 4], [-2.45, 9.0, 3]]) { const x = Math.sin(a) * R, z = Math.cos(a) * R; if (!ok(x, z, 1.15)) continue; row(x, z, n, face(x, z)); taken.push([x, z, 1.35]); }
  for (let i = 0; i < 420 && taken.length < 27; i++) {
    const a = U(-1, 1) * Math.PI, R = U(5.4, 9.6), x = Math.sin(a) * R, z = Math.cos(a) * R, front = Math.abs(a) < 1.15, L = front ? U(0.8, 1.2) : U(1.1, 1.8); if (Math.abs(a) < 0.62 || !ok(x, z, L * 0.62)) continue;
    stack(x, z, front ? U(0.3, 0.9) : U(0.8, 1.2 + 3.4 * r() * (Math.cos(a) < 0 ? 1 : 0.35)), L, L * 0.76, face(x, z), r() < (front ? 0.3 : 0.62)); taken.push([x, z, L * 0.62]);
  }
  return { books, roofs };
}
