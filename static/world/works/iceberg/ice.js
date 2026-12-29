// 憤怒 · 冰山的形狀：每一大塊冰是一個凸多面體（一圈斜面圍成的尖塔，再隨機敲掉幾個角），幾塊互相插在一起。
//   面是用平面互相切出來的（不是把球弄皺），所以每一面都平、稜線都直，整座冰山不到一千個三角形。
//   const g = carveIce(THREE)：position、normal（平的）、aS（圓潤的法線，哭的時候用）、aE（離稜線多遠）、aK（整數：第幾塊，0 是正面有兩道裂縫的那塊；小數 0–0.4：這一面自己的明暗）
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// 每一塊：軸心 [x, z]、底半徑 [x, z]、斜面往內倒的角度（弧度，越大越尖）、頂端的高度（切平）、斜面數、敲角數、額外的平面 [法線…, 離軸心的距離]
// y = 0 是水面，底在 -0.5
const CHUNKS = [
  { at: [-0.45, -0.95], r: [2.15, 1.85], tilt: [0.3, 0.52], top: 4.75, n: 8, chip: 11, face: true },
  { at: [1.45, -1.15], r: [1.5, 1.35], tilt: [0.26, 0.5], top: 3.1, n: 7, chip: 7 },
  { at: [-2.15, -0.75], r: [1.15, 1.2], tilt: [0.16, 0.42], top: 2.1, n: 7, chip: 6 },
  { at: [2.0, 0.35], r: [1.05, 1.0], tilt: [0.3, 0.7], top: 1.15, n: 6, chip: 5 },
  { at: [-1.35, 0.55], r: [1.0, 0.95], tilt: [0.35, 0.75], top: 0.85, n: 6, chip: 4 },
  { at: [0.45, -2.1], r: [1.5, 1.0], tilt: [0.2, 0.45], top: 2.6, n: 6, chip: 5 },
];
const BOTTOM = -0.5;

// 把一個平面的大方塊，用其他平面一刀一刀切成多邊形
function polygons(planes) {
  const out = [];
  planes.forEach(([a, b, c, d], i) => {
    const n = [a, b, c], u = norm(cross(n, Math.abs(b) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(n, u), o = [a * d, b * d, c * d];
    let poly = [[-20, -20], [20, -20], [20, 20], [-20, 20]].map(([s, t]) => [o[0] + u[0] * s + v[0] * t, o[1] + u[1] * s + v[1] * t, o[2] + u[2] * s + v[2] * t]);
    for (let j = 0; j < planes.length && poly.length; j++) {
      if (j === i) continue; const [p, q, r, e] = planes[j], next = [];
      for (let k = 0; k < poly.length; k++) { const A = poly[k], B = poly[(k + 1) % poly.length], da = p * A[0] + q * A[1] + r * A[2] - e, db = p * B[0] + q * B[1] + r * B[2] - e; if (da <= 0) next.push(A); if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); next.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]); } }
      poly = next;
    }
    if (poly.length > 2) out.push({ n, poly });
  });
  return out;
}

export function carveIce(THREE) {
  const P = [], N = [], S = [], E = [], K = [];
  CHUNKS.forEach((c, k) => {
    const r = mulberry(311 + k * 17), planes = [[0, -1, 0, -BOTTOM]], [cx, cz] = c.at;
    const through = (n, p) => planes.push([...n, dot(n, p)]);
    for (let i = 0; i < c.n; i++) {
      let a = (i / c.n) * Math.PI * 2 + (r() - 0.5) * 0.55 + k, t = c.tilt[0] + (c.tilt[1] - c.tilt[0]) * r();
      if (c.face) { a = (i / c.n) * Math.PI * 2 + Math.PI / 2 + (i ? (r() - 0.5) * 0.3 : 0); if (!i) t = 0.3; }   // 第一塊：正前方是一整面平的冰（兩道裂縫開在這裡）
      const s = c.face && !i ? 0.95 : 0.84 + 0.26 * r(); through([Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t)], [cx + Math.cos(a) * c.r[0] * s, 0, cz + Math.sin(a) * c.r[1] * s]);
    }
    through(norm([(r() - 0.5) * 0.7, 1, (r() - 0.5) * 0.5 + 0.12]), [cx, c.top, cz]);
    // 敲掉幾個角：往隨機方向找最凸出來的地方，切掉一點點（正面那一大面不敲）
    for (let i = 0; i < c.chip; i++) {
      const n = norm([r() * 2 - 1, r() * 1.1 - 0.15, r() * 2 - 1.15]); if (c.face && n[2] > 0.72) continue;
      let m = -1e9; for (const f of polygons(planes)) for (const v of f.poly) m = Math.max(m, dot(n, v)); planes.push([...n, m - (0.1 + 0.28 * r())]);
    }
    const mid = [cx, c.top * 0.25, cz];
    for (const { n, poly } of polygons(planes)) { const shade = r() * 0.4;
      const o = poly.reduce((s, v) => [s[0] + v[0] / poly.length, s[1] + v[1] / poly.length, s[2] + v[2] / poly.length], [0, 0, 0]);
      for (let i = 0; i < poly.length; i++) {
        const A = poly[i], B = poly[(i + 1) % poly.length], ab = sub(B, A), L = Math.hypot(...ab); if (L < 1e-4) continue;
        const h = Math.hypot(...cross(ab, sub(o, A))) / L, flip = dot(cross(ab, sub(o, A)), n) < 0;
        for (const [v, e] of flip ? [[B, 0], [A, 0], [o, h]] : [[A, 0], [B, 0], [o, h]]) { P.push(...v); N.push(...n); const q = norm(sub(v, mid)); S.push(...norm([q[0] + n[0] * 0.6, q[1] + n[1] * 0.6, q[2] + n[2] * 0.6])); E.push(e); K.push(k + shade); }
      }
    }
  });
  const g = new THREE.BufferGeometry(), at = (name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
  at('position', P, 3); at('normal', N, 3); at('aS', S, 3); at('aE', E, 1); at('aK', K, 1);
  return g;
}
