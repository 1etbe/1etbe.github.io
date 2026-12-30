// 害怕別人嫉妒的心情 · 不會變形的幾何：輪子、拱、小摩天樓一樣的燈塔、像眼睛的探照燈、玻璃碎片、榔頭
//   每個頂點帶 aM =（材質、會不會跟著輪子轉、第幾座燈塔）；材質的編號看 core.js 的 solidM
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RM, RO, HZ, SLAB, STEP, CY } from './glsl.js?v=__BUILD__';

const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t;
// 五盞燈（眼睛）的位置：左右對稱，中間那盞在輪子頂上；前後都在玻璃前面，光一定會穿過玻璃
export const LAMPS = [[-4.75, 2.6, 2.6], [-3.45, 4.7, 1.9], [0, 6.12, 1.5], [3.45, 4.7, 1.9], [4.75, 2.6, 2.6]];
export const SLAB_C = 1.0, SLAB_X = 5.5, SLAB_Z = 2.9;            // 地台：中心往前多少、半寬、半深（超橢圓）
export const NBULB = 20;

function kit(THREE) {
  const list = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), V = THREE.Vector3;
  const put = (g, m, rot = 0, lamp = 0, p, r, s) => {
    if (p) g.applyMatrix4(m4.compose(new V(...p), q.setFromEuler(e.set(...(r || [0, 0, 0]))), new V(...(s || [1, 1, 1]))));
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); g.deleteAttribute('uv'); g.deleteAttribute('uv1');
    const n = g.attributes.position.count, A = new Float32Array(n * 3); for (let i = 0; i < n; i++) A.set([m, rot, lamp], i * 3); g.setAttribute('aM', new THREE.BufferAttribute(A, 3)); list.push(g); return g;
  };
  const box = (m, w, h, d, p, lamp = 0) => put(new THREE.BoxGeometry(w, h, d), m, 0, lamp, p);
  // 繞著輪子中心的一段環（方的截面）；faces：f 前、b 後、o 外、i 內、e 兩端
  const band = (m, r0, r1, z0, z1, n, faces, rot = 0, a0 = 0, a1 = TAU) => {
    const P = [], N = [], I = [], quad = (A, B, C, D, nn) => { const k = P.length / 3; P.push(...A, ...B, ...C, ...D); for (let i = 0; i < 4; i++) N.push(...nn[i % nn.length]); I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), pt = (r, c, s, z) => [r * c, CY + r * s, z];
      if (faces.includes('f')) quad(pt(r0, ca, sa, z1), pt(r1, ca, sa, z1), pt(r1, cb, sb, z1), pt(r0, cb, sb, z1), [[0, 0, 1]]);
      if (faces.includes('b')) quad(pt(r0, cb, sb, z0), pt(r1, cb, sb, z0), pt(r1, ca, sa, z0), pt(r0, ca, sa, z0), [[0, 0, -1]]);
      if (faces.includes('o')) quad(pt(r1, ca, sa, z1), pt(r1, ca, sa, z0), pt(r1, cb, sb, z0), pt(r1, cb, sb, z1), [[ca, sa, 0], [ca, sa, 0], [cb, sb, 0], [cb, sb, 0]]);
      if (faces.includes('i')) quad(pt(r0, ca, sa, z0), pt(r0, ca, sa, z1), pt(r0, cb, sb, z1), pt(r0, cb, sb, z0), [[-ca, -sa, 0], [-ca, -sa, 0], [-cb, -sb, 0], [-cb, -sb, 0]]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return put(g, m, rot);
  };
  const done = () => { const g = mergeGeometries(list); list.forEach((x) => x.dispose()); return g; };
  return { put, box, band, done, count: () => list.reduce((n, g) => n + g.index.count, 0) };
}

// 燈塔上的徽章（原文的五件事：吸引力、能力、音樂才華、我的形象、我跟他人的關係）：磁鐵、星、音符、手鏡、扣在一起的兩個環
function emblems(THREE) {
  const S = THREE.Shape, P = THREE.Path, circle = (x, y, r, C = S) => { const s = new C(); s.absarc(x, y, r, 0, TAU, false); return s; }, ringS = (x, y, r, t) => { const s = circle(x, y, r); s.holes.push(circle(x, y, r - t, P)); return s; };
  const poly = (pts) => { const s = new S(); pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); s.closePath(); return s; };
  const mag = new S(); mag.moveTo(-0.17, 0.2); mag.lineTo(-0.17, -0.02); mag.absarc(0, -0.02, 0.17, Math.PI, 0, false); mag.lineTo(0.17, 0.2); mag.lineTo(0.075, 0.2); mag.lineTo(0.075, -0.02); mag.absarc(0, -0.02, 0.075, 0, Math.PI, true); mag.lineTo(-0.075, 0.2); mag.closePath();
  return [[mag], [poly(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? 0.085 : 0.21; return [Math.cos(a) * r, Math.sin(a) * r]; }))],
    [circle(-0.075, -0.12, 0.078), poly([[-0.022, -0.12], [0.004, -0.12], [0.004, 0.12], [0.14, 0.03], [0.14, 0.1], [0.004, 0.21], [-0.022, 0.21]])],
    [ringS(0, 0.055, 0.145, 0.035), poly([[-0.022, -0.088], [0.022, -0.088], [0.03, -0.22], [-0.03, -0.22]])], [ringS(-0.075, 0, 0.13, 0.036), ringS(0.075, 0, 0.13, 0.036)]];
}

export function solidGeometry(THREE, phone) {
  const { put, box, band, done, count } = kit(THREE), SEG = phone ? 56 : 80, E = emblems(THREE);
  // ── 地台：兩層，超橢圓；上面的花紋在 shader 裡 ──
  const slab = (sx, sz, y0, y1, zc, n, ex) => { const P = [0, y1, zc], N = [0, 1, 0], I = [], at = (i) => { const a = i / n * TAU, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** ex + Math.abs(s) ** ex) ** (-1 / ex); return [c * k * sx, s * k * sz + zc]; };
    for (let i = 0; i <= n; i++) { const [x, z] = at(i); P.push(x, y1, z); N.push(0, 1, 0); } for (let i = 0; i <= n; i++) { const [x, z] = at(i), [xa, za] = at(i - 0.5), [xb, zb] = at(i + 0.5), l = Math.hypot(xb - xa, zb - za), nx = (zb - za) / l, nz = -(xb - xa) / l; P.push(x, y1, z, x, y0, z); N.push(nx, 0, nz, nx, 0, nz); }
    for (let i = 0; i < n; i++) { I.push(0, i + 2, i + 1); const k = n + 2 + i * 2; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); put(g, 6); };
  slab(SLAB_X, SLAB_Z, -0.05, SLAB, SLAB_C, phone ? 40 : 64, 3); slab(3.1, 1.75, SLAB, (SLAB + STEP) / 2, 0.55, phone ? 32 : 52, 4); slab(2.95, 1.6, (SLAB + STEP) / 2, STEP, 0.55, phone ? 32 : 52, 4);

  // ── 輪子（會轉）：內壁、前後的框、外圈 ──
  band(5, RM, RM, -HZ, HZ, SEG, 'i', 1); band(1, RM, RM + 0.1, HZ - 0.02, HZ + 0.1, SEG, 'foi', 1); band(9, RM + 0.1, RM + 0.25, 0.6, HZ + 0.02, SEG, 'fo', 1); band(1, RM + 0.25, RO, 0.5, 0.68, SEG, 'fo', 1);
  band(0, RM + 0.24, RO - 0.02, -0.55, 0.55, SEG, 'o', 1); band(1, RM + 0.25, RO, -0.68, -0.5, SEG, 'bo', 1); band(0, RM + 0.1, RM + 0.25, -HZ - 0.02, -0.6, SEG, 'bo', 1); band(1, RM - 0.02, RM + 0.1, -HZ - 0.1, -HZ + 0.02, SEG, 'bo', 1);
  { const g = new THREE.CircleGeometry(RM, SEG); put(g, 8, 0, 0, [0, CY, -HZ - 0.06], [0, Math.PI, 0]); }

  // ── 拱：輪子在裡面轉；上面一排放射的金屬片 ──
  const AS = phone ? 32 : 56; band(1, 2.5, 2.61, -0.42, 0.46, AS, 'fboi', 0, 0, Math.PI); band(11, 2.61, 2.93, -0.36, 0.38, AS, 'fbo', 0, 0, Math.PI); band(1, 2.93, 3.0, -0.3, 0.31, AS, 'fbo', 0, 0, Math.PI);
  for (const s of [1, -1]) { const h = CY - SLAB, y = SLAB + h / 2; box(1, 0.11, h, 0.88, [s * 2.555, y, 0.02]); box(7, 0.32, h, 0.74, [s * 2.77, y, 0.01]); box(1, 0.07, h, 0.61, [s * 2.965, y, 0.005]); box(0, 0.62, 0.42, 1.02, [s * 2.76, SLAB + 0.21, 0.02]); box(1, 0.66, 0.045, 1.06, [s * 2.76, SLAB + 0.44, 0.02]); }
  const FL = [4.05, 3.55, 3.9, 3.45, 3.72, 3.36, 3.54, 3.26];
  for (let i = -7; i <= 7; i++) { const a = Math.PI / 2 - i * 0.196, r0 = 2.98, r1 = FL[Math.abs(i)], g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const top = p.getY(j) > 0; p.setXYZ(j, p.getX(j) * (top ? 0.03 : 0.2), top ? r1 : r0, p.getZ(j) * (top ? 0.03 : 0.16) - 0.08); } g.computeVertexNormals(); put(g, i % 2 ? 0 : 1, 0, 0, [0, CY, 0], [0, 0, a - Math.PI / 2]); }
  for (const s of [1, -1]) { box(7, 0.5, 0.3, 1.5, [s * 1.62, STEP + 0.13, 0]); box(1, 0.54, 0.035, 1.54, [s * 1.62, STEP + 0.295, 0]); }

  // ── 燈塔：退縮的小摩天樓（他人的城市）；正面一個徽章 ──
  const marks = [], emb = (k, x, y, z) => put(new THREE.ExtrudeGeometry(E[k], { depth: 0.05, bevelEnabled: false, curveSegments: phone ? 8 : 14 }), 10, 0, k, [x, y, z]);
  LAMPS.forEach(([x, ly, z], k) => {
    if (k === 2) {   // 頂上那盞：從拱的正中央伸出來
      box(7, 0.62, 0.86, 0.5, [0, CY + 2.95, 0.12]); box(1, 0.68, 0.05, 0.56, [0, CY + 3.4, 0.12]); box(7, 0.4, 0.3, 0.4, [0, CY + 3.57, 0.1]); box(1, 0.46, 0.045, 0.46, [0, CY + 3.74, 0.1]);
      box(0, 0.34, 0.16, 1.5, [0, 5.38, 1.0]); box(1, 0.38, 0.035, 1.54, [0, 5.475, 1.0]); box(1, 0.2, 0.14, 1.0, [0, 5.25, 0.75]); put(new THREE.CylinderGeometry(0.09, 0.13, 0.12, 12), 1, 0, 0, [0, 5.53, z]); box(0, 0.5, 0.5, 0.05, [0, 5.3, 1.77]); marks.push(() => emb(k, 0.01, 5.3, 1.795)); return; }
    const H = ly - 0.5, y0 = SLAB, st = [[0.94, 0, 0.09, 0], [0.8, 0.09, 0.47, 7], [0.63, 0.47, 0.75, 7], [0.46, 0.75, 0.93, 7]], Y = (t) => lerp(y0, H, t);
    for (const [w, a, b, m] of st) { box(m, w, Y(b) - Y(a), w, [x, (Y(a) + Y(b)) / 2, z]); box(1, w + 0.05, 0.035, w + 0.05, [x, Y(b), z]); }
    put(new THREE.CylinderGeometry(0.1, 0.17, H - Y(0.93) + 0.02, 12), 1, 0, 0, [x, (H + Y(0.93)) / 2, z]);
    const ey = Y(0.28), ez = z + 0.4; box(0, 0.54, 0.54, 0.04, [x, ey, ez + 0.012]); marks.push(() => emb(k, x, ey, ez + 0.03));
  });
  // 遠看不畫的小零件放最後（farCount 之前的才是遠看要畫的）：徽章、橫桿、燈泡（內壁的圖樣裡本來就有畫）、釘子、滾輪
  const far = count(); marks.forEach((f) => f());
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = RM - 0.014; put(new THREE.BoxGeometry(0.03, 0.05, 1.5), 1, 1, 0, [Math.cos(a) * r, CY + Math.sin(a) * r, 0], [0, 0, a]); }
  for (let i = 0; i < NBULB; i++) for (const z of [-0.56, 0.56]) { const a = (i + 0.25) / NBULB * TAU, r = RM - 0.035; put(new THREE.SphereGeometry(0.056, phone ? 5 : 7, phone ? 4 : 5), 4, 1, 0, [Math.cos(a) * r, CY + Math.sin(a) * r, z]); }
  for (const s of [1, -1]) { put(new THREE.CylinderGeometry(0.15, 0.15, 1.9, 16).rotateX(Math.PI / 2), 0, 0, 0, [s * 1.35, 0.595, 0]); put(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 16).rotateX(Math.PI / 2), 1, 0, 0, [s * 1.35, 0.595, 0.98]); }
  for (const [x, y] of ANCHORS) put(new THREE.CylinderGeometry(0.075, 0.1, 0.07, 12).rotateX(Math.PI / 2), 1, 0, 0, [x, y, -HZ + 0.035]);   // 牽鎖釘在後面鏡子上的地方
  const g = done(); g.userData.farCount = far; return g;
}
export const ANCHORS = [[1.35, CY + 0.85], [-1.35, CY + 0.85], [-1.62, CY - 0.62], [-1.42, CY - 1.0]];   // 左手（裡側）、右手（靠玻璃這側，從背後繞過來，鏈子才不會穿過身體）、左腳、右腳

// 探照燈＝眼睛。aL：第幾個零件（0 燈筒、1 上眼皮、2 下眼皮、3 只左右轉的叉架、4 眼球）、材質（0 黑漆、1 黃銅、2 眼球、3 眼皮）
export function lampGeometry(THREE, lv) {   // lv：0 細、1 手機、2 遠看
  const phone = lv > 0, list = [], n = [24, 14, 9][lv], put = (g, part, m) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); g.deleteAttribute('uv'); const c = g.attributes.position.count, A = new Float32Array(c * 2); for (let i = 0; i < c; i++) A.set([part, m], i * 2); g.setAttribute('aL', new THREE.BufferAttribute(A, 2)); list.push(g); };
  const lathe = (P, k = n) => new THREE.LatheGeometry(P.map(([z, r]) => new THREE.Vector2(r, z)), k).rotateX(Math.PI / 2);   // 剖面 [z, 半徑]，軸朝 +z
  put(lathe([[-0.62, 0.0005], [-0.6, 0.16], [-0.5, 0.3], [-0.36, 0.39], [-0.2, 0.42], [-0.02, 0.42]]), 0, 0);
  if (lv < 2) for (const [z, r] of [[-0.1, 0.42], [-0.2, 0.42], [-0.3, 0.405]]) put(lathe([[z - 0.02, r - 0.01], [z - 0.02, r + 0.03], [z + 0.02, r + 0.03], [z + 0.02, r - 0.01]]), 0, 1);
  put(lathe([[-0.04, 0.42], [-0.04, 0.475], [0.03, 0.475], [0.05, 0.45], [0.05, 0.385], [-0.02, 0.385]]), 0, 1); put(lathe([[-0.68, 0.0005], [-0.68, 0.05], [-0.58, 0.07]], 10), 0, 1);
  put(new THREE.SphereGeometry(0.345, n, phone ? 7 : 12, 0, Math.PI), 4, 2);
  put(new THREE.SphereGeometry(0.374, n, phone ? 5 : 8, 0, Math.PI, 0, Math.PI / 2), 1, 3); put(new THREE.SphereGeometry(0.372, n, phone ? 5 : 8, 0, Math.PI, Math.PI / 2, Math.PI / 2), 2, 3);
  const box = (w, h, d, x, y, z, m) => put(new THREE.BoxGeometry(w, h, d).translate(x, y, z), 3, m);
  box(1.16, 0.06, 0.16, 0, -0.5, 0, 1); for (const s of [1, -1]) { box(0.05, 0.56, 0.15, s * 0.555, -0.23, 0, 1); put(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 12).rotateZ(Math.PI / 2).translate(s * 0.53, 0, 0), 3, 1); }
  const g = mergeGeometries(list); list.forEach((x) => x.dispose()); return g;
}

// 榔頭：黑檀木柄、黃銅頭。柄的尾端在原點，頭在 y = 1，敲的那一面朝 −z（離柄 0.24）
export function hammerGeometry(THREE) {
  const { put, box, done } = kit(THREE); put(new THREE.CylinderGeometry(0.03, 0.042, 1.02, 10), 0, 0, 0, [0, 0.5, 0]); for (const y of [0.05, 0.12, 0.19]) put(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10), 1, 0, 0, [0, y, 0]);
  put(new THREE.CylinderGeometry(0.115, 0.115, 0.3, 18).rotateX(Math.PI / 2), 0, 0, 0, [0, 1, 0]); for (const s of [1, -1]) { put(new THREE.CylinderGeometry(0.14, 0.14, 0.075, 18).rotateX(Math.PI / 2), 1, 0, 0, [0, 1, s * 0.2]); put(new THREE.CylinderGeometry(0.125, 0.125, 0.03, 18).rotateX(Math.PI / 2), 1, 0, 0, [0, 1, s * 0.11]); }
  box(1, 0.1, 0.12, 0.1, [0, 1.09, 0]); return done();
}

// 玻璃碎片：一圈一圈切開，每一片帶自己的中心與兩個亂數（aS）
export function shardGeometry(THREE, r) {
  const R = [0, 0.26, 0.64, 1.1, 1.6, RM], C = [6, 11, 17, 23, 28], P = [], S = [], rad = {}, pt = (i, j, n) => { if (!i) return [0, 0]; const a = ((j % n) + 0.5 * (i % 2)) / n * TAU, k = i + ':' + a.toFixed(3); if (!rad[k]) rad[k] = i === 5 ? RM : R[i] + (r() - 0.5) * 0.2; return [Math.cos(a) * rad[k], Math.sin(a) * rad[k]]; };
  for (let i = 0; i < 5; i++) for (let j = 0, n = C[i]; j < n; j++) {
    const a = pt(i, j, n), b = pt(i, j + 1, n), c = pt(i + 1, j + 1, n), d = pt(i + 1, j, n), tris = i ? [[a, d, c, b]] : [[a, d, c]];
    for (const q of tris) { const cx = q.reduce((s, p) => s + p[0], 0) / q.length, cy = q.reduce((s, p) => s + p[1], 0) / q.length, s = [cx, cy, r(), r()]; for (let t = 1; t + 1 < q.length; t++) for (const p of [q[0], q[t], q[t + 1]]) { P.push(p[0], p[1], 0); S.push(...s); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 4)); return g;
}
