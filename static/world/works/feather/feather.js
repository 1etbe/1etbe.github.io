// 自由落體 鵝毛 · 鵝毛的形狀：羽枝一根一根長出來（不是一整片貼圖），所以邊緣真的是一排刀齒，風大時會各自抖
//   vanes(THREE, 每邊幾根, 每根幾節)、stem(THREE, 幾圈, 幾邊)、down(THREE, 幾根, 幾節)
//   頂點只寫「在羽毛的哪裡」，真正的位置在 shader 裡算（glsl.js 的 FEA），所以整根可以彎、扭、抖
export const LF = 5, UC = 0.46, TIP = LF * (1 - UC), QUILL = LF * UC;
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const spineAt = (u, bend) => { const c = u - UC; return [c * LF, bend * c * c, 0.9 * c * c - 0.12]; };
export const vaneW = (u, sd) => ss(0.17, 0.4, u) * Math.sqrt(Math.max(1 - Math.pow(Math.max(u - 0.42, 0) / 0.585, 2.6), 0)) * (sd > 0 ? 0.66 : 0.36) + 0.01;

const buffers = (THREE, P, A, I, extra) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(A, 4)); if (extra) g.setAttribute('aE', new THREE.Float32BufferAttribute(extra, 2)); g.setIndex(I); return g; };

// 羽片：position = (u, 離羽軸多遠, 疊瓦的高低)；aB = (沿羽枝 0–1, 橫過羽枝 −1–1, 哪一片 ±1, 亂數)；aE = (根部的 u, 長度)
export function vanes(THREE, n, seg) {
  const P = [], A = [], E = [], I = [], r = mulberry(65);
  for (const sd of [1, -1]) {
    // 羽片上幾道自然裂開的縫：縫的兩邊，羽枝的角度差一點，就會張開成一個尖角
    const cuts = sd > 0 ? [0.37, 0.56, 0.79] : [0.47, 0.70], du = 0.83 / n;
    for (let i = 0; i < n; i++) {
      const u0 = 0.165 + 0.83 * (i + 0.5) / n, a0 = (sd > 0 ? 0.78 : 0.60) * (1 - 0.50 * ss(0.55, 1, u0)) + 0.18 * (1 - ss(0.16, 0.34, u0)), rn = r();
      let da = (rn - 0.5) * 0.006, sc = 1; for (const c of cuts) { const d = u0 - c; if (d < 0 && d > -0.075) da -= 0.20 * (1 + d / 0.075) ** 1.5; else if (d >= 0 && d < 0.05) { da += 0.13 * (1 - d / 0.05) ** 1.5; sc = Math.min(sc, 0.93 + 0.07 * d / 0.05); } }
      // 往外走到羽片的邊
      const ds = 0.012, pts = [[u0, 0, a0]]; let x = u0, w = 0, l = 0; while (l < 2.2) { const a = a0 + da - 0.30 * Math.min(1, w / 0.6); x += Math.cos(a) * ds / LF; w += Math.sin(a) * ds; l += ds; if (x > 1.004 || w > vaneW(x, sd) * sc * (0.985 + 0.03 * rn)) break; pts.push([x, w, a]); }
      const b = P.length / 3, hw = Math.max(0.006, 0.5 * du * LF * Math.sin(a0) * 1.45);
      for (let k = 0; k <= seg; k++) { const s = k / seg, q = s * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(q)), t = q - j, [xa, wa, aa] = pts[Math.max(0, j)], [xb, wb] = pts[Math.max(0, j + 1)] || pts[0], X = xa + (xb - xa) * t, W = wa + (wb - wa) * t, h = hw * (1 - 0.8 * ss(0.84, 1, s));
        for (const e of [-1, 1]) { P.push(X - e * Math.sin(aa) * h / LF, sd * Math.max(0, W + e * Math.cos(aa) * h * 0.9), e * 0.004 + 0.002 * rn); A.push(s, e, sd, rn); E.push(u0, l); } }
      for (let k = 0; k < seg; k++) { const a = b + k * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  return buffers(THREE, P, A, I, E);
}

// 羽軸與羽根：position = (u, 角度, 半徑)。羽根（u < 0.17）是空心透明的管，往羽尖越來越細；頭削成斜的
export const stemR = (u) => 0.010 + 0.064 * Math.pow(1 - Math.min(1, u / 1.02), 1.25);
export function stem(THREE, rings, sides) {
  const P = [], A = [], I = [];
  for (let i = 0; i <= rings; i++) { const u = Math.pow(i / rings, 1.5), cut = Math.max(0, 1 - i / 3); for (let j = 0; j <= sides; j++) { const a = (j / sides) * Math.PI * 2; P.push(u * 0.995 + cut * 0.016 * (1 + Math.cos(a)), a, stemR(u)); A.push(u, 0, 0, 0); } }
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j; I.push(a, a + 1, a + sides + 2, a, a + sides + 2, a + sides + 1); }
  return buffers(THREE, P, A, I);
}

// 羽絮：靠近羽根那百來根白光透細毛。position = (根部的 u, 沿長度 0–1, 左右 ±1)；aB = (往哪個方向, 長度, 亂數, 亂數)
export function down(THREE, n, seg) {
  const P = [], A = [], I = [], r = mulberry(7);
  for (let i = 0; i < n; i++) {
    const k = i / n, u0 = 0.125 + 0.155 * k + 0.01 * r(), side = i % 2 ? 1 : -1, th = (side > 0 ? 0 : Math.PI) + (r() - 0.5) * 2.6, l = 0.34 + 0.46 * r() * (1 - 0.3 * k), b = P.length / 3, q = [th, l, r(), r()];
    for (let j = 0; j <= seg; j++) for (const e of [-1, 1]) { P.push(u0, j / seg, e); A.push(...q); }
    for (let j = 0; j < seg; j++) { const a = b + j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  return buffers(THREE, P, A, I);
}
