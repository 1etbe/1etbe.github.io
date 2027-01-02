// 火柴人（公版）：1etbe 世界裡的人都用這一個（網站主人 2026-12 定的：簡單、統一、Y2K 年代火柴人動畫的樣子）
//   圓球頭（和身體分開一點點）、膠囊身體、兩節的手腳，沒有臉、沒有手掌腳掌，橘色、亮亮的塑膠。
//   比例照網站主人的「角色測試台」公版（head 0.165、torso 0.095、torsoLen 0.63、arm 0.07、armLen 0.6、leg 0.07、legLen 0.87、spread 0.095），整個乘 0.9，身高約 1.65。
//   衣服＝比身體大一點點的簡單形狀（膠囊、圓筒、圓錐）；領子、領帶、細線、扣子用畫的（在作品的 shader 裡），不增加面數。
//
//   const g = figure(THREE, 'suit', 0)   // 穿好衣服的一個人（站直、手臂垂下、面向 +z、腳底 y = 0）；第三個參數 0 細、1 粗
//   屬性：position、normal、aM（材質 0–7）、aBo（骨頭 a、骨頭 b、b 的權重 0–255、明暗 0–255）
//   材質：0 身體、1 內搭、2 外衣、3 襯衫、4 褲裙、5 鞋與深色件、6 包帽圍巾、7 點綴（領帶、耳機）
//   骨頭：0 骨盆、1 身體、2 頭、3/4 上臂（左/右，左是 +x）、5/6 前臂、7/8 大腿、9/10 小腿；joints(sx) 是各關節的位置（11/12 腳尖、13/14 手）
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const K = 0.9;
export const BODY_COLOR = '#fba818';
export const S = { head: 0.165 * K, gap: 0.02 * K, torso: 0.095 * K, arm: 0.07 * K, armLen: 0.6 * K, leg: 0.07 * K, legLen: 0.87 * K, spread: 0.095 * K };
const HIP = S.legLen, BASE = HIP - 0.06 * K, T0 = BASE + 0.04 * K, TOP = T0 + 0.63 * K;            // 髖、身體最下面、身體最上面
export const HEAD_Y = TOP + S.gap + S.head, HEIGHT = HEAD_Y + S.head, SHY = TOP - S.torso * 0.75;    // 頭的中心、身高、肩膀
const SX = S.torso * 1.12 - S.arm * 0.4, UA = S.armLen / 2, FA = S.armLen / 2;                       // 肩膀離中線、上臂長、前臂長（到指尖那一端）
export const joints = (sx = SX) => {
  const j = [[0, HIP, 0], [0, T0 + 0.05, 0], [0, TOP, 0]], both = (f) => { for (const s of [1, -1]) j.push(f(s)); };
  both((s) => [s * sx, SHY, 0]); both((s) => [s * sx, SHY - UA, 0]); both((s) => [s * S.spread, HIP, 0]); both((s) => [s * S.spread, HIP - S.legLen / 2, 0]);
  both((s) => [s * S.spread, S.leg, 0]); both((s) => [s * sx, SHY - UA - FA + S.arm, 0]); return j;
};

// 各種衣服。sx 肩寬；paint 是 shader 要畫在身體正面的圖樣（1 西裝＋領帶、2 西裝外套、3 襯衫、4 敞開的西裝、5 雙排扣大衣、6 風衣、7 連帽衣、8 背心、9 針織外套、10 長袍＋圍裙、11 晚宴短外套）
export const OUTFITS = {
  suit:   { paint: 1, make: (b) => { b.torso([[0.655, 0.122], [0.74, 0.112], [0.93, 0.1], [1.12, 0.113]], 2); b.sleeves(2, 0.86, 3); b.trousers(4); b.collar(); b.briefcase(1); } },
  blazer: { paint: 2, make: (b) => { b.torso([[0.7, 0.118], [0.8, 0.108], [0.94, 0.093], [1.12, 0.109]], 2); b.sleeves(2, 0.86, 3); b.skirt([[0.42, 0.142], [0.56, 0.147], [0.72, 0.133], [0.84, 0.098]]); b.legs(0, 0); b.collar(); b.tote(1); } },
  shirt:  { paint: 3, make: (b) => { b.torso([[0.785, 0.104], [0.95, 0.1], [1.12, 0.109]], 3); b.sleeves(3, 0.12); b.trousers(4); b.belt(); b.collar(); b.badge(); } },
  shirtW: { paint: 3, make: (b) => { b.torso([[0.785, 0.1], [0.95, 0.095], [1.12, 0.105]], 3); b.sleeves(3, 0.84); b.trousers(4, 1); b.belt(); b.collar(); b.sling(); } },
  big:    { paint: 4, sx: 0.125, make: (b) => { b.torso([[0.655, 0.165], [0.76, 0.18], [0.92, 0.19], [1.08, 0.17], [1.17, 0.145]], 2, 0.94); b.sleeves(2, 0.86, 3, 1.12); b.trousers(4, 0, 1.12); b.collar(1.25); } },
  coat:   { paint: 5, make: (b) => { b.torso([[0.34, 0.186], [0.6, 0.16], [0.8, 0.123], [0.95, 0.107], [1.12, 0.118]], 2); b.sleeves(2, 0.92); b.legs(5, 0.46); b.scarf(); b.beanie(); } },
  trench: { paint: 6, make: (b) => { b.torso([[0.38, 0.19], [0.6, 0.165], [0.8, 0.128], [0.95, 0.11], [1.12, 0.121]], 2); b.sleeves(2, 0.9); b.trousers(4, 0, 1, 0.5); b.collar(1.3, 2); b.phones(); } },
  hoodie: { paint: 7, make: (b) => { b.torso([[0.705, 0.16], [0.75, 0.164], [0.92, 0.137], [1.12, 0.121]], 2, 0.92); b.sleeves(2, 0.9, 2, 1.06); b.trousers(4); b.hood(); b.backpack(); b.cap(); } },
  vest:   { paint: 8, make: (b) => { b.torso([[0.74, 0.111], [0.95, 0.102], [1.12, 0.109]], 2); b.sleeves(3, 0.86); b.trousers(4); b.collar(); b.fedora(); } },
  // 鍊金師：長袍（到小腿）、寬袖、護目鏡推在額頭上；圍裙由作品的 shader 畫（paint 10，憤怒 works/iceberg 用）
  alchemist: { paint: 10, make: (b) => { b.torso([[0.3, 0.198], [0.6, 0.168], [0.8, 0.13], [0.95, 0.112], [1.12, 0.12]], 2); b.sleeves(2, 0.86, 3); b.legs(5, 0.46); b.collar(1.25, 3); b.goggles(); } },
  // 表演者：到腰的晚宴短外套、寬腰封、領結（跑步時沒有會飄起來穿模的下襬；翻領由作品的 shader 畫，害怕別人嫉妒的心情 works/envy 用）
  dinner: { paint: 11, make: (b) => { b.torso([[0.79, 0.115], [0.93, 0.105], [1.12, 0.114]], 2); b.sleeves(2, 0.86, 3); b.trousers(4); b.sash(); b.collar(1, 3); b.bow(); } },
  // 戴著紅色耳機的短袖襯衫（憤怒的聲音 works/kettle 用：手按在耳機上）
  listener: { paint: 3, make: (b) => { b.torso([[0.785, 0.104], [0.95, 0.1], [1.12, 0.109]], 3); b.sleeves(3, 0.12); b.trousers(4); b.belt(); b.collar(); b.phones(); } },
  // 短袖＋太陽眼鏡（日晷 夕 works/sundial 用：坐在草地上看夕陽的人）
  dusk: { paint: 0, make: (b) => { b.torso([[0.77, 0.108], [0.95, 0.101], [1.12, 0.11]], 3); b.sleeves(3, 0.1); b.trousers(4); b.shades(); } },
  // 公版本人，沒有衣服：圓球頭、膠囊身體、兩節手腳（自由落體 鵝毛 works/feather 用，畫成空氣做的人）
  bare: { paint: 0, make: (b) => { b.torso([[0.69, 0.001], [0.706, 0.052], [0.745, 0.082], [0.8, 0.094], [0.95, 0.092], [1.12, 0.1]], 0); b.sleeves(0, 0.04, 0, 0.885); b.legs(0, 0.79); } },
  knit:   { paint: 9, make: (b) => { b.torso([[0.68, 0.146], [0.8, 0.124], [0.94, 0.103], [1.12, 0.111]], 2, 0.95); b.sleeves(2, 0.9, 2); b.skirt([[0.2, 0.19], [0.42, 0.168], [0.68, 0.13], [0.84, 0.095]]); b.legs(0, 0); } },
};

export function figure(THREE, key, lo = 0) {
  const O = OUTFITS[key], sx = O.sx ?? SX, J = joints(sx), seg = lo ? 7 : 11, cap = lo ? 2 : 3, list = [], m4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), V = THREE.Vector3;
  const side = (b, s) => b + (s > 0 ? 0 : 1), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // 加一個零件：m 材質、b 骨頭（數字，或 (x, y) → [a, b, 權重]）
  function add(g, m, b, p = [0, 0, 0], r = [0, 0, 0], k = [1, 1, 1]) {
    g.applyMatrix4(m4.compose(new V(...p), q.setFromEuler(e.set(...r)), new V(...k))); const P = g.attributes.position, n = P.count, M = new Uint8Array(n).fill(m), B = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), [a, c, w] = typeof b === 'number' ? [b, b, 0] : b(x, y);
      // 明暗：脖子下面、兩腿之間暗一點
      const ao = (y < TOP + 0.01 ? 1 - 0.45 * ss(TOP - 0.13, TOP, y) * ss(0.13, 0.03, Math.hypot(x, P.getZ(i))) : 1) * (y < HIP + 0.02 ? 1 - 0.4 * ss(0.07, 0.0, Math.abs(x)) : 1); B.set([a, c, w * 255, ao * 255], i * 4); }
    g.setAttribute('aM', new THREE.BufferAttribute(M, 1)); g.setAttribute('aBo', new THREE.BufferAttribute(B, 4)); g.deleteAttribute('uv'); if (!g.index) g.setIndex([...Array(n).keys()]); list.push(g);
  }
  // 膠囊（three 內建的一端會切得太細，自己轉一個，面數少一半）
  const capsule = (r, y0, y1) => { const P = []; for (let i = 0; i <= cap; i++) { const a = i / cap * Math.PI / 2; P.push([y0 + r - r * Math.cos(a), r * Math.sin(a) + 0.0003]); } for (let i = cap; i >= 0; i--) { const a = i / cap * Math.PI / 2; P.push([y1 - r + r * Math.cos(a), r * Math.sin(a) + 0.0003]); } return lathe(P); };
  const tip = (r, y0, y1) => { const P = []; for (let i = 0; i <= cap; i++) { const a = i / cap * Math.PI / 2; P.push([y0 + r - r * Math.cos(a), r * Math.sin(a) + 0.0003]); } P.push([y1, r]); return lathe(P); };   // 只有下面那一端（上面被袖子、褲管蓋住）
  const lathe = (P, n = seg) => new THREE.LatheGeometry(P.map(([y, r]) => new THREE.Vector2(r, y)), n);
  const ring = (r, t, n = seg) => new THREE.TorusGeometry(r, t, lo ? 4 : 6, n + 2).rotateX(Math.PI / 2);
  // 削掉稜邊的方塊（粗的就是普通方塊）
  const box = (w, h, d) => { if (lo) return new THREE.BoxGeometry(w, h, d); const c = Math.min(w, h, d) * 0.22, sh = new THREE.Shape(), x = w / 2 - c, y = h / 2 - c; [[-x - c, -y], [-x, -y - c], [x, -y - c], [x + c, -y], [x + c, y], [x, y + c], [-x, y + c], [-x - c, y]].forEach(([X, Y], i) => sh[i ? 'lineTo' : 'moveTo'](X * (1 - c / w), Y * (1 - c / h))); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: d - 2 * c * 0.6, bevelEnabled: true, bevelSize: c * 0.6, bevelThickness: c * 0.6, bevelSegments: 1, steps: 1 }); return g.translate(0, 0, -(d - 2 * c * 0.6) / 2); };
  const ZS = 0.84;                                         // 身體前後比較扁（公版 1.12 : 0.82）
  const skirtBone = (x, y) => (y > 0.7 ? [0, 0, 0] : [0, side(7, x), 0.62 * ss(0.72, 0.42, y) * (0.3 + 0.7 * ss(0, 0.09, Math.abs(x)))]);
  const at = (s) => [s * sx, 0, 0], leg = (s) => [s * S.spread, 0, 0];
  const b = {
    // 身體的衣服：keys 由下到上 [[y, 半徑]…]，最上面自動收成圓的肩膀
    torso(keys, m, zs = ZS) { const [y1, r1] = keys[keys.length - 1], P = [], N = 1, h = TOP + 0.004 - y1, c = lo ? 2 : 4;
      for (let i = 0; i < keys.length - 1; i++) for (let k = 0; k < N; k++) { const t = k / N; P.push([keys[i][0] + (keys[i + 1][0] - keys[i][0]) * t, keys[i][1] + (keys[i + 1][1] - keys[i][1]) * ss(0, 1, t)]); }
      for (let i = 0; i <= c; i++) { const a = i / c * Math.PI / 2; P.push([y1 + Math.sin(a) * h, 0.04 + (r1 - 0.04) * Math.cos(a)]); }
      P.push([TOP + 0.004, 0.0005]); add(lathe(P, lo ? 12 : 15), m, (x, y) => (y > HIP + 0.12 ? [1, 1, 0] : y > 0.7 ? [0, 1, ss(HIP - 0.06, HIP + 0.12, y)] : skirtBone(x, y)), undefined, undefined, [1.1, 1, zs]); },
    // 袖子：end 袖口在前臂的幾成；cuff 袖口露出來的襯衫（材質）；手臂末端露出身體的顏色
    sleeves(m, end, cuff, k = 1.0) { const r = S.arm * 1.13 * k, yE = SHY - UA; for (const s of [1, -1]) {
      add(capsule(r, yE - r * 0.7, SHY + r * 0.9), m, side(3, s), at(s)); const yC = yE - FA * end, p = [];
      add(end > 0.5 ? tip(S.arm * 0.95, yE - FA, yC + 0.004) : capsule(S.arm * 0.95, yE - FA, yE + S.arm * 0.6), 0, side(5, s), at(s));
      if (end > 0.05) { for (let i = 0; i <= 2; i++) { const a = i / 2 * Math.PI / 2; p.push([yE + r * Math.cos(a), r * Math.sin(a) + 0.0005]); } p.push([yC + 0.006, r * 0.98], [yC, r * 0.94], [yC, S.arm * 0.9]); add(lathe(p.reverse()), m, side(5, s), at(s)); }
      if (cuff === 3) add(lathe([[yC - 0.018, S.arm * 0.9], [yC - 0.018, S.arm * 1.04], [yC + 0.01, S.arm * 1.04]]), 3, side(5, s), at(s)); } },
    // 褲子：wide 寬褲；褲腳下面露出一小截鞋（腳就是圓圓的一端）
    trousers(m, wide = 0, k = 1, top = HIP + 0.01) { const r = S.leg * 1.06 * k, yK = HIP - S.legLen / 2; for (const s of [1, -1]) {
      add(capsule(r, yK - r * 0.6, top), m, side(7, s), leg(s)); const p = [[0.062, r * 0.7], [0.062, r + wide * 0.034], [0.09, r + wide * 0.034], [yK, r * 0.99]]; for (let i = 1; i <= 2; i++) { const a = i / 2 * Math.PI / 2; p.push([yK + r * Math.sin(a), r * Math.cos(a) + 0.0005]); } add(lathe(p), m, side(9, s), leg(s));
      add(tip(S.leg * 0.98, 0, 0.12), 5, side(9, s), leg(s)); }
      if (top > HIP) add(lathe([[HIP - 0.075, 0.0005], [HIP - 0.06, 0.07 * k], [HIP - 0.012, 0.099 * k], [HIP + 0.004, 0.092 * k], [HIP + 0.03, 0.08 * k]], lo ? 9 : 15), m, 0, undefined, undefined, [1.1, 1, ZS]); },
    // 光腿或襪子：top 以上被裙子、大衣遮住，不畫
    legs(m = 0, top = 0.5) { const yK = HIP - S.legLen / 2; for (const s of [1, -1]) { if (top > yK + 0.02) add(capsule(S.leg, yK - S.leg * 0.6, top), m, side(7, s), leg(s)); add(capsule(S.leg * 0.92, 0.04, yK + S.leg * 0.7), m, side(9, s), leg(s)); add(tip(S.leg * 1.0, 0, 0.085), 5, side(9, s), leg(s)); } },
    skirt(keys, m = 4) { const P = []; keys.forEach(([y, r], i) => { P.push([y, r]); if (!lo && keys[i + 1]) P.push([(y + keys[i + 1][0]) / 2, (r + keys[i + 1][1]) / 2 + 0.002]); }); add(lathe(P, lo ? 9 : 15), m, skirtBone, undefined, undefined, [1.1, 1, 0.92]); },
    collar(k = 1, m = 3) { add(ring(0.047 * k, 0.014 * k), m, 1, [0, TOP - 0.004, 0.002], [0.12, 0, 0], [1.1, 1, 0.95]); },
    belt() { add(lathe([[0.775, 0.1065], [0.808, 0.1065]], lo ? 9 : 15), 5, 0, undefined, undefined, [1.1, 1, ZS]); add(box(0.034, 0.03, 0.008), 7, 0, [0, 0.792, 0.092]); },
    sash() { add(lathe([[0.752, 0.085], [0.752, 0.1085], [0.826, 0.1085]], lo ? 9 : 15), 7, 0, undefined, undefined, [1.1, 1, ZS]); },
    bow() { for (const s of [1, -1]) add(new THREE.ConeGeometry(0.026, 0.052, lo ? 4 : 6), 7, 1, [s * 0.026, TOP - 0.03, 0.083], [0, 0, s * Math.PI / 2], [1, 1, 0.6]); add(new THREE.SphereGeometry(0.0125, 6, 4), 7, 1, [0, TOP - 0.03, 0.087]); },
    badge() { add(box(0.05, 0.066, 0.008), 3, 1, [0, 0.95, 0.0905]); },
    briefcase(s) { const h = SHY - UA - FA, B = side(5, s); add(box(0.05, 0.185, 0.27), 6, B, [s * sx, h - 0.115, 0]); add(new THREE.TorusGeometry(0.036, 0.0085, lo ? 3 : 5, lo ? 5 : 8, Math.PI), 5, B, [s * sx, h - 0.022, 0], [0, Math.PI / 2, 0]); add(box(0.054, 0.014, 0.274), 7, B, [s * sx, h - 0.075, 0]); },
    tote(s) { add(box(0.055, 0.19, 0.23), 6, 0, [s * 0.185, 0.76, -0.03]); add(new THREE.TorusGeometry(0.2, 0.0085, lo ? 3 : 5, lo ? 7 : 12, Math.PI), 6, 1, [s * 0.128, 0.85, -0.03], [0, 0, s * 0.2], [0.42, 2.18, 1]); },
    sling() { add(new THREE.TorusGeometry(0.2, 0.0075, lo ? 3 : 4, lo ? 12 : 20), 6, 1, [0.03, 1.03, 0], [Math.PI / 2, 0.92, 0], [1.2, 0.63, 1]); add(box(0.045, 0.11, 0.15), 6, 0, [0.165, 0.79, 0.02]); },
    scarf() { add(ring(0.07, 0.034), 6, 1, [0, TOP - 0.012, 0.004], [0.1, 0, 0]); add(box(0.062, 0.26, 0.03), 6, 1, [0.045, 1.16, 0.115], [-0.06, 0, 0.06]); add(box(0.058, 0.17, 0.03), 6, 1, [-0.028, 1.205, 0.112], [-0.06, 0, -0.08]); },
    hood() { add(ring(0.068, 0.034), 2, 1, [0, TOP - 0.016, -0.012], [0.3, 0, 0], [1.05, 1, 1.05]); },
    backpack() { add(box(0.23, 0.34, 0.13), 6, 1, [0, 1.07, -0.17]); add(box(0.17, 0.14, 0.05), 6, 1, [0, 1.0, -0.25]); for (const s of [1, -1]) add(new THREE.TorusGeometry(0.125, 0.0125, lo ? 3 : 5, lo ? 6 : 10, Math.PI), 6, 1, [s * 0.078, 1.12, -0.02], [Math.PI / 2, Math.PI / 2, 0], [1.05, 1.18, 1]); },
    phones() { add(new THREE.TorusGeometry(S.head * 1.07, 0.0105, lo ? 3 : 5, lo ? 9 : 14, Math.PI), 7, 2, [0, HEAD_Y, 0]); for (const s of [1, -1]) add(new THREE.CylinderGeometry(0.052, 0.052, 0.036, lo ? 8 : 16), 7, 2, [s * S.head * 1.05, HEAD_Y - 0.005, 0], [0, 0, Math.PI / 2]); },
    // 護目鏡：一圈皮帶、兩個圓筒鏡框和鏡片，推在額頭上
    goggles() { const r = S.head * (lo ? 1.075 : 1.02), y = HEAD_Y + 0.062; add(lathe([[-0.019, r * 0.9], [-0.019, r * 1.0], [0.017, r * 0.965], [0.017, r * 0.85]], lo ? 14 : 22), 6, 2, [0, y, 0], [-0.12, 0, 0]); for (const s of [1, -1]) { add(new THREE.CylinderGeometry(0.043, 0.047, 0.045, lo ? 9 : 16), 5, 2, [s * 0.05, y + 0.012, S.head * 0.92], [Math.PI / 2 - 0.3, 0, -s * 0.3]); add(new THREE.CylinderGeometry(0.033, 0.033, 0.006, lo ? 9 : 16), 7, 2, [s * 0.0575, y + 0.0195, S.head * 0.92 + 0.0235], [Math.PI / 2 - 0.3, 0, -s * 0.3]); } },
    // 太陽眼鏡：兩片圓鏡片、一圈繞過臉前面、貼在頭外面的細框（鼻橋和鏡腳）
    shades() { const r = S.head, y = HEAD_Y + 0.022; for (const s of [1, -1]) { add(new THREE.CylinderGeometry(0.044, 0.044, 0.012, lo ? 9 : 16), 7, 2, [s * 0.052, y, r * 0.95], [Math.PI / 2, 0, -s * 0.34]); } add(new THREE.TorusGeometry(r * 1.03, 0.0075, lo ? 3 : 5, lo ? 12 : 20, Math.PI), 7, 2, [0, y + 0.012, 0], [Math.PI / 2, 0, 0]); },
    // 帽子是多邊形，每一面的中間會往內縮：粗的（手機）切細一點、再大一點點，頭才不會從帽子裡露出來
    beanie() { const r = S.head * (lo ? 1.1 : 1.045), P = []; for (let i = 0; i <= (lo ? 4 : 6); i++) { const a = 0.14 + i / (lo ? 4 : 6) * (Math.PI / 2 - 0.14); P.push([Math.sin(a) * r * 1.06, Math.cos(a) * r + 0.0005]); } add(lathe(P, 11), 6, 2, [0, HEAD_Y, 0], [-0.16, 0, 0]); add(ring(r * 0.985, 0.019), 6, 2, [0, HEAD_Y + 0.026, 0.004], [-0.16, 0, 0]); add(new THREE.SphereGeometry(0.036, lo ? 6 : 10, lo ? 4 : 7), 6, 2, [0, HEAD_Y + r * 1.13, -0.028]); },
    cap() { const r = S.head * (lo ? 1.1 : 1.05), P = []; for (let i = 0; i <= (lo ? 4 : 6); i++) { const a = 0.1 + i / (lo ? 4 : 6) * (Math.PI / 2 - 0.1); P.push([Math.sin(a) * r, Math.cos(a) * r + 0.0005]); } add(lathe(P, 11), 6, 2, [0, HEAD_Y, 0], [-0.1, 0, 0]); add(new THREE.SphereGeometry(0.1, seg, lo ? 4 : 6), 6, 2, [0, HEAD_Y + 0.03, S.head * 0.98], [0.14, 0, 0], [1.05, 0.09, 1.0]); },
    fedora() { const r = S.head, a = r * 0.92; add(lathe([[0.062, 0.0005], [0.062, a * 1.62], [0.07, a * 1.66], [0.078, a * 1.6], [0.076, a * 1.06], [0.076, a], [0.17, a * 0.84], [0.188, a * 0.7], [0.18, 0.0005]], lo ? 9 : 15), 6, 2, [0, HEAD_Y, 0], [-0.07, 0, 0], [1, 1, 1.1]); add(lathe([[0.076, a * 1.03], [0.108, a * 0.965]], lo ? 9 : 15), 5, 2, [0, HEAD_Y, 0], [-0.07, 0, 0], [1, 1, 1.1]); },
  };
  add(new THREE.SphereGeometry(S.head, lo ? 11 : 20, lo ? 7 : 13), 0, 2, [0, HEAD_Y, 0]);
  O.make(b);
  const g = mergeGeometries(list); list.forEach((x) => x.dispose()); return { geo: g, J };
}
