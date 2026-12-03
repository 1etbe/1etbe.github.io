// 窗台上的盆栽 · 核心（破損大樓、頂樓陽台、白鐵窗、黃金葛、清晨的光與淺影）
// 不碰相機、不出聲音，所以獨立頁和世界都能用同一份。
//   大樓、陽台、鐵窗、瓦礫：實體的網格（MeshStandardMaterial，受世界的光照）
//   黃金葛、盆、土、浮塵：程式產生的點（粒子）
//   葉影、盆影、鐵窗的格子影：建置時用 CPU 算好，烘進葉子的點與地磚、牆的貼圖（光的方向固定）
//
//   const po = createPothos(THREE, { world, scale });
//   scene.add(po.group);   每幀 po.update(dt)；點的光跟世界時間：po.setLight(day, dusk)
//
// world：放在島上（不鋪地面、浮塵範圍小一點）
// scale：整件作品的縮放（點的大小會跟著換算，見 update 前設定 U.uScale）
//
// 自己的座標：大樓底面中心在原點，陽台在頂樓的 +z 面（前面開放、左右兩側是鐵窗），盆栽放在陽台前緣。
export const BW = 4.5, BD = 3, FL = 7, FH = 1.55, BH = FL * FH, WT = 0.11;   // WT：牆厚的一半
export const Y0 = (FL - 1) * FH, BX0 = -4, BX1 = 0, BZ0 = BD + WT, BZ1 = BD + 1.6;
export const PX = -1.75, PZ = BZ1 - 0.32, PRAD = 0.17, PH = 0.22;
// 兩種鏡頭（自己的座標）：
//   near：站在陽台上、盆栽後面，越過盆栽往外看（陽台朝外的方向就是遠處的颱風）；只在牆這一側擺動，不會穿牆
//   far ：看整棟
export const VIEWS = {
  near: { t: [PX, Y0 + 0.35, BZ1 + 0.5], p: [PX - 0.15, Y0 + 0.7, BZ0 + 0.12], min: 0.8, max: 2, az: 0.9, back: true, minPol: 1.0, spd: 0.3 },
  far: { t: [-1, 6, 1], p: [19, 10, 22], min: 5, max: 48, az: Infinity, minPol: 0, spd: 0.35 },
};

export function createPothos(THREE, opts = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inWorld = !!opts.world, scale = opts.scale || 1;
  // 點的顏色照字面數值用（點的 shader 不做色彩轉換）；網格的顏色用一般的 Color（會經過色彩管理）
  const K = (h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace);
  const KS = (h) => new THREE.Color(h);
  const LD = new THREE.Vector3(0.8, 0.35, 0.55).normalize();
  // 清晨與夜晚的光，跟世界時間混合（day 0–1、dusk 0–1）——只給點用；網格由場景的燈照亮
  const MORNING = { light: K('#ffeccb'), amb: K('#4a5470'), amt: 1, mote: K('#fff1d0'), ms: 1 };
  const NIGHT = { light: K('#8ea6ff'), amb: K('#262f48'), amt: 0.6, mote: K('#d6ff7a'), ms: 1.4 };
  const DUSK = K('#ffb27a');
  const U = {
    uTime: { value: 0 }, uWind: { value: 0.4 }, uScale: { value: 500 }, uMinPx: { value: 1 }, uFog: { value: K('#a9b3bf') },
    uNear: { value: inWorld ? 400 : 18 }, uFar: { value: inWorld ? 2000 : 80 },
    uLight: { value: K('#fff') }, uAmb: { value: K('#444') }, uAmt: { value: 1 }, uMote: { value: K('#fff') }, uMs: { value: 1 },
  };
  const group = new THREE.Group();
  group.scale.setScalar(scale);
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  const pointMat = track(new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec3 aCol;attribute float aSize,aSway,aLit;uniform float uTime,uWind,uScale,uMinPx;varying vec3 vCol;varying float vD,vLit;
 void main(){vec3 p=position;float ph=p.x*.35+p.z*.27;float w=uWind*aSway*aSway;
 p.x+=(sin(uTime*1.7+ph)*.6+sin(uTime*.9+ph*1.7)*.4)*w*.5;p.z+=cos(uTime*1.3+ph*1.3)*w*.25;p.y+=sin(uTime*2.3+ph*2.1)*w*.12;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uScale/-mv.z,uMinPx,48.);
 vCol=aCol;vLit=aLit;vD=-mv.z;}`,
    fragmentShader: `uniform vec3 uFog,uLight,uAmb;uniform float uNear,uFar,uAmt;varying vec3 vCol;varying float vD,vLit;
 void main(){vec2 c=gl_PointCoord-.5;if(dot(c,c)>.25)discard;vec3 col=vCol*(uAmb*1.6+vLit*uAmt*uLight);
 col=mix(col,uFog,smoothstep(uNear,uFar,vD));gl_FragColor=vec4(col,1.);}`,
  }));
  const makeMoteMat = (org, box, sz, spd, amp) => track(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...U, uOrg: { value: org }, uBox: { value: box }, uSz: { value: sz }, uSpd: { value: spd }, uAmp: { value: amp } },
    vertexShader: `attribute float aSeed;uniform float uTime,uScale,uMs,uSz,uSpd,uAmp;uniform vec3 uOrg,uBox;varying float vA,vD;
 void main(){vec3 p=position;p.y=mod(p.y+uTime*(.12+aSeed*.22)*uSpd,uBox.y);p+=uOrg;
 p.x+=sin(uTime*.4*uSpd+aSeed*40.)*uAmp;p.z+=cos(uTime*.33*uSpd+aSeed*31.)*uAmp;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((uSz+aSeed*uSz*.8)*uMs*uScale/-mv.z,1.,18.);
 vA=.5+.5*sin(uTime*(1.+aSeed*2.)+aSeed*60.);vD=-mv.z;}`,
    fragmentShader: `uniform vec3 uMote;uniform float uFar;varying float vA,vD;
 void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);a*=a*max(vA,.15)*(1.-smoothstep(uFar*.45,uFar,vD));gl_FragColor=vec4(uMote*a,a);}`,
  }));
  const M1 = inWorld ? makeMoteMat(new THREE.Vector3(-12, 0.2, -12), new THREE.Vector3(24, 12, 24), 0.09, 1, 0.8)
    : makeMoteMat(new THREE.Vector3(-18, 0.2, -18), new THREE.Vector3(36, 14, 36), 0.09, 1, 0.8);
  const M2 = makeMoteMat(new THREE.Vector3(BX0 + 0.1, Y0 + 0.05, BZ0 + 0.1), new THREE.Vector3(3.8, 1.4, 1.3), 0.011, 0.22, 0.1);
  const concrete = track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  const iron = track(new THREE.MeshStandardMaterial({ color: 0xeeece6, roughness: 0.45, metalness: 0.3 }));
  const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x1d1b22, roughness: 1, side: THREE.BackSide }));

  let SEED = 1, R;
  const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7 + SEED * 1.37) * 43758.5453; return h - Math.floor(h); };
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const fbm = (x, y) => vn(x, y) * 0.6 + vn(x * 2.1, y * 2.1) * 0.3 + vn(x * 4.3, y * 4.3) * 0.1;
  const cl = (v, a, b) => Math.min(b, Math.max(a, v));
  // 大樓殘存的高度：往 +x、+z 的角塌得越多。陽台那一側（西半邊，x < EX）一路完整到屋頂，東半邊塌了
  const EX = BX1 + 0.5;
  const ruinH = (x, z) => { const t = ((x + BW) / (2 * BW)) * 0.6 + ((z + BD) / (2 * BD)) * 0.4, k = cl((t - 0.42) / 0.58, 0, 1); return BH - k * BH * 0.65 + (fbm(x * 0.9 + z * 0.7, 3.3) - 0.5) * 1.6; };
  const maxH = (x, z) => (x < EX ? BH + 1 : ruinH(x, z));

  // 鐵窗：拉長的六角格（只有左右兩側；前面開放）
  const ZG = BZ1 - 0.03, GY0 = Y0 + 0.13, GY1 = Y0 + FH - 0.03, RY = [GY0, Y0 + 1.0, GY1];
  const GS = 0.18, GA = GS * 0.5, GP = 0.27;
  const tri = (t) => { const f = t - Math.floor(t); return Math.abs(4 * f - 2) - 1; };
  const latt = (i, y) => (i % 2 ? 1 : -1) * GA * cl(tri((y - GY0) / GP) * 1.5, -1, 1);
  const panels = [{ u0: BZ0 + 0.03, u1: ZG, pl: BX1 - 0.03 }, { u0: BZ0 + 0.03, u1: ZG, pl: BX0 + 0.03 }];
  panels.forEach((g) => { g.n = Math.floor((g.u1 - g.u0) / GS); g.st = g.u0 + ((g.u1 - g.u0) - g.n * GS) / 2; });
  const gHit = (g, u, y) => { if (y < GY0 - 0.015 || y > GY1 + 0.015) return false; for (const ry of RY) if (Math.abs(y - ry) < 0.016) return true;
    const i = Math.round((u - g.st) / GS); for (let j = i - 1; j <= i + 1; j++) { if (j < 0 || j > g.n) continue; if (Math.abs(u - (g.st + j * GS + latt(j, y))) < 0.012) return true; } return false; };

  const C = { c1: KS('#8f8a84'), c2: KS('#b3aca0'), slab: KS('#77726d'), moss: KS('#4f6b35'), rust: KS('#8a5236'), curb: KS('#bdb7ac'), dark: KS('#1d1b22'),
    dust: KS('#6a6058'), white: KS('#eeece6') };
  const P8 = { wall: K('#a3adb0'), wall2: K('#7d8789'), moss: K('#4f6b35'), rust: K('#8a5236'), tile1: K('#9c6a55'), tile2: K('#86563f'), tile3: K('#a87a62'), grout: K('#5e4134') };
  const CP = { lime: K('#b2d443'), deep: K('#6a982a'), rib: K('#e4ec86'), glow: K('#eef27a'), dead: K('#c59a7f'), stem: K('#a3c645'), root: K('#7a5a3c'),
    soilD: K('#2e231a'), soilL: K('#4a3828'), peb: K('#dcd8cc'), taupe: K('#8b8074'), speck: K('#5c544b'), potw: K('#e7e4dd') };

  // ── 網格的小工具：一個盒子＝6 個面，全部堆進同一份頂點（一次繪製）──
  const mkBuf = () => ({ P: [], N: [], C: [], I: [] });
  const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  function box(m, c, ax, hs, col) {   // ax：三個互相垂直、右手系的單位向量；hs：半長
    for (let k = 0; k < 3; k++) for (const sg of [1, -1]) {
      const i = (k + 1) % 3, j = (k + 2) % 3, n = ax[k].map((v) => v * sg);
      const e1 = sg > 0 ? ax[i] : ax[j], e2 = sg > 0 ? ax[j] : ax[i], h1 = sg > 0 ? hs[i] : hs[j], h2 = sg > 0 ? hs[j] : hs[i];
      const st = [0, 1, 2].map((d) => c[d] + n[d] * hs[k] - e1[d] * h1 - e2[d] * h2), b = m.P.length / 3;
      const cn = [st, st.map((v, d) => v + e1[d] * 2 * h1), st.map((v, d) => v + e1[d] * 2 * h1 + e2[d] * 2 * h2), st.map((v, d) => v + e2[d] * 2 * h2)];
      for (const p of cn) { m.P.push(...p); m.N.push(...n); m.C.push(col.r, col.g, col.b); }
      m.I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const aabb = (m, x0, y0, z0, x1, y1, z1, col) => box(m, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], AX, [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], col);
  function beam(m, p0, p1, w, col) {   // 從 p0 到 p1 的方柱
    const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(...d), a1 = d.map((v) => v / L);
    const up = Math.abs(a1[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], dot = a1[0] * up[0] + a1[1] * up[1] + a1[2] * up[2];
    let a2 = up.map((v, i) => v - a1[i] * dot); const l2 = Math.hypot(...a2); a2 = a2.map((v) => v / l2);
    const a3 = [a1[1] * a2[2] - a1[2] * a2[1], a1[2] * a2[0] - a1[0] * a2[2], a1[0] * a2[1] - a1[1] * a2[0]];
    box(m, [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2], [a1, a2, a3], [L / 2, w / 2, w / 2], col);
  }
  function meshOf(m, mat) {
    const g = track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(m.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(m.C, 3)); g.setIndex(m.I); g.computeBoundingSphere();
    return new THREE.Mesh(g, mat);
  }

  let pts = null, motes = null, motes2 = null, solid = null;
  const state = { detail: 1 };

  function build() {
    R = mulberry(SEED * 9973 + 7);
    disposeBuilt();
    solid = new THREE.Group();
    const col = new THREE.Color();
    const mx = (a, b, t) => col.copy(a).lerp(b, cl(t, 0, 1));
    const B = mkBuf(), G = mkBuf();

    // ── 破損的大樓：牆是一格一格的混凝土塊（0.5 × 樓高的 1/5），塌掉、開窗、破洞的格子不放 ──
    const faces = [{ ax: 'z', v: -BD, a: -BW, b: BW, n: -1 }, { ax: 'z', v: BD, a: -BW, b: BW, n: 1 }, { ax: 'x', v: -BW, a: -BD, b: BD, n: -1 }, { ax: 'x', v: BW, a: -BD, b: BD, n: 1 }];
    const CW = 0.5, CH = FH / 5;
    faces.forEach((f, i) => {
      const cols = Math.round((f.b - f.a) / CW), rows = Math.round(BH / CH);
      for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
        const u = f.a + (c + 0.5) * CW, y = (r + 0.5) * CH, x = f.ax === 'z' ? u : f.v, z = f.ax === 'z' ? f.v : u;
        if (y > maxH(x, z)) continue;
        const fl = Math.floor(y / FH), fy = y - fl * FH, uu = ((u - f.a) % 1.5 + 1.5) % 1.5;
        if (fl > 0 && fy > 0.5 && fy < 1.2 && uu > 0.35 && uu < 1.15) continue;                 // 窗
        if (i === 0 && Math.abs(u) < 0.9 && y < 2) continue;                                     // 一樓的門
        if (i === 1 && u > BX0 && u < BX1 && y > Y0 && y < Y0 + FH) continue;                    // 陽台那一戶的外牆（另外做）
        if (fbm(u * 0.5 + i * 17, y * 0.5 + i * 5) > 0.7) continue;                                // 破洞
        const nz = fbm(u * 1.3 + i * 3, y * 1.3); mx(C.c1, C.c2, nz); const mh = 2.5 + nz * 2.2;
        if (y < mh) col.lerp(C.moss, (1 - y / mh) * 0.6);
        if (fy < 0.5 && uu > 0.4 && uu < 1.1 && R() < 0.5) col.lerp(C.rust, 0.35);
        col.multiplyScalar(0.92 + R() * 0.12);
        const o = (R() - 0.5) * 0.03, th = WT + (R() - 0.5) * 0.02;
        if (f.ax === 'z') aabb(B, u - CW / 2, y - CH / 2, f.v - th + o, u + CW / 2, y + CH / 2, f.v + th + o, col);
        else aabb(B, f.v - th + o, y - CH / 2, u - CW / 2, f.v + th + o, y + CH / 2, u + CW / 2, col);
      }
    });
    // 樓板（塌的地方往下垂、有破洞）
    for (let f = 1; f <= FL; f++) { const y0 = f * FH;
      for (let x = -BW + 0.25; x < BW; x += 0.5) for (let z = -BD + 0.25; z < BD; z += 0.5) {
        const mh = maxH(x, z); if (y0 > mh + 0.15 || fbm(x * 0.6 + f * 9, z * 0.6) > 0.66) continue;
        if (f === FL && x < EX) continue;                                                        // 完整那半邊的屋頂另外做（一整塊）
        const e = mh - y0, y = e < 1.2 ? y0 - (1.2 - e) * 0.35 * R() : y0;
        aabb(B, x - 0.25, y - 0.16, z - 0.25, x + 0.25, y, z + 0.25, mx(C.slab, C.c1, R() * 0.5)); } }
    // 瓦礫：塌下來的角落堆一堆，大樓四周散一些
    const nd = inWorld ? 170 : 260;
    for (let k = 0; k < nd; k++) { let x, z, y, s;
      if (R() < 0.7) { const r = Math.pow(R(), 0.7) * 3.5, a = R() * 6.283; x = 4.2 + Math.cos(a) * r * 1.1; z = 3.4 + Math.sin(a) * r; y = Math.max(0, 2 - r * 0.55) * Math.pow(R(), 0.6); s = 0.12 + R() * 0.35; }
      else { const a = R() * 6.283; x = Math.cos(a) * (BW + 0.4 + R() * 2.5); z = Math.sin(a) * (BD + 0.4 + R() * 2.5); y = 0; s = 0.06 + R() * 0.2; }
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 3, R() * 3, R() * 3));
      const ax = AX.map((a) => new THREE.Vector3(...a).applyQuaternion(q).toArray());
      box(B, [x, y + s * 0.3, z], ax, [s, s * (0.4 + R() * 0.5), s * (0.6 + R() * 0.5)], R() < 0.15 ? C.rust : mx(C.slab, C.c2, R())); }

    // ── 頂樓陽台：樓板、矮牆、屋頂延伸、兩側鐵窗 ──
    aabb(B, BX0, Y0 - 0.18, BZ0, BX1, Y0 - 0.002, BZ1, mx(C.slab, C.c1, 0.4));
    aabb(B, BX0, Y0, BZ1 - 0.08, BX1, Y0 + 0.12, BZ1, C.curb);
    aabb(B, BX0, Y0, BZ0, BX0 + 0.06, Y0 + 0.12, BZ1 - 0.08, C.curb);
    aabb(B, BX1 - 0.06, Y0, BZ0, BX1, Y0 + 0.12, BZ1 - 0.08, C.curb);
    // 完整那半邊的屋頂：一整塊，一路蓋到陽台外緣
    aabb(B, -BW - 0.03, BH, -BD - 0.03, EX + 0.1, BH + 0.18, BZ1 + 0.03, mx(C.slab, C.c1, 0.5));
    // 東側的隔間牆：旁邊塌掉之後露出來的那一段（不然從東邊會直接看進屋裡）
    for (let z = -BD + 0.25; z < BD; z += 0.5) for (let r = 0; r < Math.round(BH / CH); r++) {
      const y = (r + 0.5) * CH; if (y < ruinH(EX + 0.6, z) - 0.2) continue;
      if (y < Y0 && fbm(z * 0.9 + 40, y * 0.6) > 0.72) continue;
      mx(C.c1, C.c2, fbm(z * 1.3 + 50, y * 1.3)).multiplyScalar(0.85 + R() * 0.1);
      aabb(B, EX - 0.08, y - CH / 2, Math.max(z - 0.25, -BD + WT), EX + 0.08, y + CH / 2, Math.min(z + 0.25, BD - WT), col); }
    // 門窗的白框、門窗後面暗暗的屋子
    const fr = (x0, y0, x1, y1) => { const z = BZ0 + 0.012; beam(B, [x0, y0, z], [x1, y0, z], 0.05, C.white); beam(B, [x0, y1, z], [x1, y1, z], 0.05, C.white); beam(B, [x0, y0, z], [x0, y1, z], 0.05, C.white); beam(B, [x1, y0, z], [x1, y1, z], 0.05, C.white); };
    fr(-3.55, Y0, -2.35, Y0 + 1.25); fr(-1.15, Y0 + 0.5, -0.35, Y0 + 1.2);
    // 頂樓的屋子：一個從裡面看的暗盒子，從門窗、牆的破洞看進去都是暗的
    const room = new THREE.Mesh(track(new THREE.BoxGeometry(EX - 0.09 - (-BW + WT + 0.01), BH - 0.17 - (Y0 + 0.005), (BD - WT - 0.01) - (-BD + WT + 0.01))), darkMat);
    room.position.set((EX - 0.09 + (-BW + WT + 0.01)) / 2, (BH - 0.17 + Y0 + 0.005) / 2, 0);
    solid.add(room);
    // 鐵窗：六角格的轉折點正好在 tri 的 1/12、5/12、7/12、11/12 處，照轉折點連成方柱
    const gp = (g, u, y) => [g.pl, y, u];
    for (const g of panels) {
      for (let i = 0; i <= g.n; i++) {
        const ys = [GY0]; for (let p = 0; GY0 + p * GP < GY1; p++) for (const f of [1, 5, 7, 11]) { const y = GY0 + (p + f / 12) * GP; if (y < GY1) ys.push(y); } ys.push(GY1);
        for (let k = 1; k < ys.length; k++) { const ua = cl(g.st + i * GS + latt(i, ys[k - 1]), g.u0, g.u1), ub = cl(g.st + i * GS + latt(i, ys[k]), g.u0, g.u1);
          beam(G, gp(g, ua, ys[k - 1]), gp(g, ub, ys[k]), 0.016, C.white); } }
      for (const ry of RY) beam(G, gp(g, g.u0, ry), gp(g, g.u1, ry), 0.026, C.white);
      for (const pu of [g.u0, g.u1]) beam(G, gp(g, pu, Y0 + 0.12), gp(g, pu, Y0 + FH), 0.032, C.white);
    }
    solid.add(meshOf(B, concrete), meshOf(G, iron));

    // 獨立頁：大樓下面一塊光禿的地
    if (!inWorld) { const gd = new THREE.Mesh(track(new THREE.CircleGeometry(22, 48).rotateX(-Math.PI / 2)), track(new THREE.MeshStandardMaterial({ color: C.dust, roughness: 1 }))); gd.position.y = -0.01; solid.add(gd); }

    // ── 黃金葛（點）──
    const P = [], CO = [], S = [], W = [], L = [], ID = [], lc = new THREE.Color();
    let cur = -1;
    const put = (x, y, z, c, s, w, l) => { P.push(x, y, z); CO.push(c.r, c.g, c.b); S.push(s); W.push(w); L.push(l); ID.push(cur); };
    const V = THREE.Vector3, UP = new V(0, 1, 0), LVS = [], soilY = Y0 + PH - 0.02;
    const leaf = (B, D0, N0, Ls, age, sw, dead) => {
      const Dd = D0.clone().normalize(), N = N0.clone().addScaledVector(Dd, -N0.dot(Dd)).normalize(), Sd = new V().crossVectors(Dd, N);
      const id = LVS.length; LVS.push({ c: B.clone().addScaledVector(Dd, Ls * 0.45), n: N.clone(), r: Ls * 0.33 });
      const nd = N.dot(LD), lit = 0.34 + 0.38 * Math.abs(nd), drp = dead ? 0.5 : 0.06 + R() * 0.16, fo = dead ? 0.6 : 0.05 + R() * 0.1;
      if (dead) lc.copy(CP.dead); else { lc.copy(CP.lime).lerp(CP.deep, age); if (nd < 0) lc.lerp(CP.glow, 0.25 * -nd); }
      const np = Math.max(16, Math.floor(Ls * Ls * 8000));
      cur = id;
      for (let q = 0; q < np; q++) { const u = Math.pow(R(), 0.8), hw = Ls * 0.56 * 1.9 * Math.sqrt(u) * Math.pow(1 - u, 1.05), s = R() * 2 - 1, x = s * hw, off = fo * Math.abs(x) - drp * u * u * Ls;
        col.copy(lc); const as = Math.abs(s); if (as < 0.09) col.lerp(CP.rib, 0.45); else if (as > 0.86) col.lerp(CP.rib, 0.12); col.offsetHSL(0, 0, (R() - 0.5) * 0.05);
        put(B.x + Dd.x * u * Ls + Sd.x * x + N.x * off, B.y + Dd.y * u * Ls + Sd.y * x + N.y * off, B.z + Dd.z * u * Ls + Sd.z * x + N.z * off, col, 0.0145, sw, lit * (0.92 + R() * 0.12)); }
      cur = -1; };
    const curve = (pp, c, s, sw0, sw1, lit) => { const m = pp.length - 1;
      for (let i = 0; i < m; i++) { const a = pp[i], b = pp[i + 1], n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.011));
        for (let j = 0; j < n; j++) { const t = j / n, g = (i + t) / m; put(a.x + (b.x - a.x) * t + (R() - 0.5) * 0.004, a.y + (b.y - a.y) * t + (R() - 0.5) * 0.004, a.z + (b.z - a.z) * t + (R() - 0.5) * 0.004, c, s, sw0 + (sw1 - sw0) * g, lit); } } };
    const bez = (a, b, c, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push(new V(a.x * u * u + 2 * b.x * u * t + c.x * t * t, a.y * u * u + 2 * b.y * u * t + c.y * t * t, a.z * u * u + 2 * b.z * u * t + c.z * t * t)); } return o; };
    // 中間茂密的一叢：從土裡長出的莖，葉子垂向外面
    for (let k = 0; k < 50; k++) { const a = R() * 6.283, r0 = Math.sqrt(R()) * PRAD * 0.7, A = new V(PX + Math.cos(a) * r0, soilY, PZ + Math.sin(a) * r0);
      const a2 = a + (R() - 0.5) * 0.9, h = 0.06 + Math.pow(R(), 0.8) * 0.34, reach = 0.04 + R() * 0.2 * Math.max(0, 1 - h * 1.2) + (h < 0.2 ? 0.12 : 0), o = new V(Math.cos(a2), 0, Math.sin(a2));
      const T = new V(PX + o.x * (r0 + reach + 0.05), soilY + h, PZ + o.z * (r0 + reach + 0.05)), ctrl = new V(A.x + o.x * 0.02, soilY + h * 0.8, A.z + o.z * 0.02), sw = 0.18 + h * 0.4;
      curve(bez(A, ctrl, T, 10), CP.stem, 0.012, 0, sw, 0.55);
      const e = -1.05 + R() * 1.45, Dd = o.clone().multiplyScalar(Math.cos(e)).addScaledVector(UP, Math.sin(e));
      const N0 = UP.clone().addScaledVector(o, 0.3).add(new V(-o.z, 0, o.x).multiplyScalar((R() - 0.5) * 1.3));
      leaf(T, Dd, N0, 0.12 + R() * 0.07, R() * 0.55, sw, k === 7); }
    // 垂下來的藤：越過盆緣、沿盆壁下去、在地磚上往兩邊爬
    const trail = (a, len, side) => { const o = new V(Math.cos(a), 0, Math.sin(a)), at = (r, y) => new V(PX + o.x * r, y, PZ + o.z * r);
      const pp = [at(PRAD * 0.7, soilY + 0.01), at(PRAD + 0.03, soilY + 0.04), at(PRAD + 0.07, Y0 + PH * 0.55), at(PRAD + 0.12, Y0 + 0.05), at(PRAD + 0.2, Y0 + 0.016)];
      let hd = a, x = pp[4].x, z = pp[4].z, d = 0; const tgt = side > 0 ? 0 : Math.PI;
      while (d < len) { let df = tgt - hd; df = Math.atan2(Math.sin(df), Math.cos(df)); hd += df * 0.12 + (R() - 0.5) * 0.35;
        x += Math.cos(hd) * 0.05; z = cl(z + Math.sin(hd) * 0.05, BZ0 + 0.22, BZ1 - 0.13); if (x < BX0 + 0.08 || x > BX1 - 0.1) break;
        pp.push(new V(x, Y0 + 0.016 + R() * 0.012, z)); d += 0.05; }
      curve(pp, CP.stem, 0.013, 0.06, 0.12, 0.6);
      let sg = 1;
      for (let i = 3; i < pp.length - 1; i += 2) { const p = pp[i], hv = pp[i + 1].clone().sub(pp[i - 1]); hv.y = 0; hv.normalize(); sg = -sg;
        const prog = i / pp.length, sd = new V(-hv.z * sg, 0, hv.x * sg), B = p.clone().addScaledVector(sd, 0.03).addScaledVector(UP, 0.02);
        curve([p, B], CP.stem, 0.011, 0.1, 0.12, 0.6);
        const Dd = sd.clone().multiplyScalar(0.55).addScaledVector(hv, 0.45).addScaledVector(UP, 0.35 + R() * 0.5);
        const N0 = UP.clone().addScaledVector(sd, -0.4).addScaledVector(hv, -0.2).add(new V((R() - 0.5) * 0.4, 0, (R() - 0.5) * 0.4));
        leaf(B, Dd, N0, (0.15 - 0.07 * prog) * (0.8 + R() * 0.4), R() * 0.4, 0.12 + 0.05 * R(), false);
        for (let q = 0; q < 2; q++) put(p.x + (R() - 0.5) * 0.012, p.y - 0.004, p.z + (R() - 0.5) * 0.012, CP.root, 0.011, 0, 0.4); }
      const tp = pp[pp.length - 1], tv = tp.clone().sub(pp[pp.length - 2]).normalize();
      leaf(tp, tv.clone().addScaledVector(UP, 0.6), UP, 0.04, 0, 0.14, false); };
    for (let k = 0; k < 8; k++) { const side = k % 2 ? 1 : -1, a = (side > 0 ? 0 : Math.PI) + (R() - 0.5) * 1.4; trail(a, 0.6 + R() * 1.4, side); }
    // 越過陽台邊緣、垂到外面的藤（前面沒有鐵窗了）
    const hangVine = (dx, len) => {
      const pp = [new V(PX + dx * 0.5, soilY + 0.01, PZ + PRAD * 0.6), new V(PX + dx * 0.7, soilY + 0.04, PZ + PRAD + 0.03), new V(PX + dx, Y0 + 0.14, BZ1 - 0.06), new V(PX + dx + 0.01, Y0 + 0.12, BZ1 + 0.03)];
      let x = PX + dx, y = Y0 + 0.08; while (y > Y0 - len) { y -= 0.045; x += (R() - 0.5) * 0.03; pp.push(new V(x, y, BZ1 + 0.05 + (R() - 0.5) * 0.012)); }
      curve(pp, CP.stem, 0.012, 0.1, 0.5, 0.62); let sg = 1;
      for (let i = 3; i < pp.length; i += 2) { const p = pp[i], prog = i / pp.length; sg = -sg;
        const B = p.clone().add(new V(sg * 0.025, -0.005, 0.015));
        curve([p, B], CP.stem, 0.011, 0.3, 0.4, 0.6);
        leaf(B, new V(sg * 0.6, -0.5, 0.35), new V((R() - 0.5) * 0.3, 0.2, 1), (0.13 - 0.05 * prog) * (0.85 + R() * 0.3), R() * 0.35, 0.3 + prog * 0.25, false);
        put(p.x, p.y - 0.006, p.z, CP.root, 0.011, 0, 0.4); } };
    hangVine(0.1, 1.0); hangVine(-0.12, 0.6);
    // 有白色小石子的土，和兩色的盆、盆底的盤子
    cur = -2;
    for (let k = 0; k < 500; k++) { const r = Math.sqrt(R()) * PRAD * 0.93, a = R() * 6.283, peb = R() < 0.2;
      put(PX + Math.cos(a) * r, soilY + R() * 0.012, PZ + Math.sin(a) * r, peb ? CP.peb : mx(CP.soilD, CP.soilL, R()), peb ? 0.017 : 0.013, 0, 0.45); }
    for (let k = 0; k < 1700; k++) { const a = R() * 6.283, h = R() * PH, r = PRAD * (0.95 + 0.05 * h / PH), nx = Math.cos(a), nz = Math.sin(a);
      if (h > PH * 0.42) { col.copy(CP.taupe); if (R() < 0.06) col.lerp(CP.speck, 0.6); } else col.copy(CP.potw);
      if (Math.abs(h - PH * 0.42) < 0.004) col.multiplyScalar(0.85);
      put(PX + nx * r, Y0 + h, PZ + nz * r, col, 0.016, 0, 0.28 + 0.62 * Math.max(0, nx * LD.x + nz * LD.z)); }
    for (let k = 0; k < 260; k++) { const a = R() * 6.283, r = PRAD * (0.86 + R() * 0.14); put(PX + Math.cos(a) * r, Y0 + PH, PZ + Math.sin(a) * r, CP.taupe, 0.015, 0, 0.6); }
    for (let k = 0; k < 320; k++) { const a = R() * 6.283, r = PRAD + 0.012, h = R() * 0.022, nx = Math.cos(a), nz = Math.sin(a);
      put(PX + nx * r, Y0 + h, PZ + nz * r, CP.potw, 0.015, 0, 0.3 + 0.55 * Math.max(0, nx * LD.x + nz * LD.z)); }
    cur = -1;


    // ── 光：葉影很淺（帶一點綠）、盆的影子、右側鐵窗的格子影 ──
    const lx = LD.x, ly = LD.y, lz = LD.z;
    function shadeAt(x, y, z, id) {
      let f = 1, lh = false;
      for (let j = 0; j < LVS.length; j++) { if (j === id) continue; const lv = LVS[j], vx = lv.c.x - x, vy = lv.c.y - y, vz = lv.c.z - z;
        if (vx * lx + vy * ly + vz * lz <= 0 || vx * vx + vy * vy + vz * vz > 4) continue;
        const n = lv.n, dn = lx * n.x + ly * n.y + lz * n.z; if (Math.abs(dn) < 0.08) continue;
        const t = (vx * n.x + vy * n.y + vz * n.z) / dn; if (t < 0.004) continue;
        const qx = x + lx * t - lv.c.x, qy = y + ly * t - lv.c.y, qz = z + lz * t - lv.c.z;
        if (qx * qx + qy * qy + qz * qz < lv.r * lv.r) { lh = true; break; } }
      if (lh) f *= 0.62;
      if (id !== -2 && y < Y0 + PH) { const tm = (Y0 + PH - y) / ly;
        for (let s = 1; s <= 5; s++) { const t = tm * s / 5, qx = x + lx * t - PX, qz = z + lz * t - PZ; if (qx * qx + qz * qz < PRAD * PRAD) { f *= 0.55; break; } } }
      if (x < BX1 - 0.035) { const t = (BX1 - 0.03 - x) / lx, qz = z + lz * t, qy = y + ly * t; if (qz > BZ0 && qz < ZG && gHit(panels[0], qz, qy)) f *= 0.7; }
      return lh ? -f : f;   // 負號＝在葉影裡
    }
    const np = P.length / 3;
    for (let i = 0; i < np; i++) { const v = shadeAt(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], ID[i]); L[i] *= Math.abs(v); if (v < 0) { CO[i * 3] *= 0.92; CO[i * 3 + 2] *= 0.75; } }

    // 烘貼圖：地磚與後面的牆（影子畫進去）
    const tile = new THREE.Color();
    function bake(w, h, at, alpha) {
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const cx = cv.getContext('2d'), img = cx.createImageData(w, h), d = img.data;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        const k = (j * w + i) * 4, [x, y, z, c, a] = at(i, j);
        let r = c.r, gg = c.g, b = c.b;
        if (a) { const v = shadeAt(x, y, z, -1), f = Math.abs(v); r *= f; gg *= f; b *= f; if (v < 0) { r *= 0.92; b *= 0.75; } }
        d[k] = r * 255; d[k + 1] = gg * 255; d[k + 2] = b * 255; d[k + 3] = a ? 255 : 0;
      }
      cx.putImageData(img, 0, 0);
      const t = track(new THREE.CanvasTexture(cv)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
    }
    const FW = BX1 - BX0, FD = BZ1 - 0.08 - BZ0;
    const floorTex = bake(384, Math.round(384 * FD / FW), (i, j) => {
      const x = BX0 + (i + 0.5) / 384 * FW, z = BZ0 + (j + 0.5) / Math.round(384 * FD / FW) * FD;
      const row = Math.floor((z - BZ0) / 0.14), xo = x - BX0 + (row % 2) * 0.16, bi = Math.floor(xo / 0.32), gx = xo - bi * 0.32, gz = (z - BZ0) - row * 0.14;
      if (gx < 0.012 || gz < 0.012) tile.copy(P8.grout); else { tile.copy(P8.tile1).lerp(P8.tile2, hash(bi * 3.1, row * 7.7)); tile.lerp(P8.tile3, hash(x * 41.3, z * 37.1) * 0.25); }
      return [x, Y0, z, tile, 1];
    });
    const flo = new THREE.Mesh(track(new THREE.PlaneGeometry(FW, FD).rotateX(-Math.PI / 2)), track(new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 })));
    flo.position.set((BX0 + BX1) / 2, Y0, BZ0 + FD / 2);
    const WH = Math.round(384 * FH / FW);
    const wallTex = bake(384, WH, (i, j) => {
      const x = BX0 + (i + 0.5) / 384 * FW, y = Y0 + FH - (j + 0.5) / WH * FH;
      const hole = (x > -3.55 && x < -2.35 && y < Y0 + 1.25) || (x > -1.15 && x < -0.35 && y > Y0 + 0.5 && y < Y0 + 1.2);
      tile.copy(P8.wall).lerp(P8.wall2, fbm(x * 2.2, y * 2.2)); if (y < Y0 + 0.25) tile.lerp(P8.moss, (1 - (y - Y0) / 0.25) * 0.35);
      tile.lerp(P8.rust, Math.max(0, fbm(x * 6, y * 1.5) - 0.62) * 1.2);
      return [x, y, BZ0, tile, !hole];
    });
    const wal = new THREE.Mesh(track(new THREE.PlaneGeometry(FW, FH)), track(new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95, alphaTest: 0.5 })));
    wal.position.set((BX0 + BX1) / 2, Y0 + FH / 2, BZ0);
    solid.add(flo, wal);
    group.add(solid);

    const g = track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(CO, 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(S, 1)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(W, 1));
    g.setAttribute('aLit', new THREE.Float32BufferAttribute(L, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(PX, Y0, PZ), 2.5);
    const mk = (n, box) => { const MP = [], MS = []; for (let k = 0; k < n; k++) { MP.push(R() * box.x, R() * box.y, R() * box.z); MS.push(R()); }
      const mg = track(new THREE.BufferGeometry()); mg.setAttribute('position', new THREE.Float32BufferAttribute(MP, 3)); mg.setAttribute('aSeed', new THREE.Float32BufferAttribute(MS, 1));
      mg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 0), 26); return mg; };
    pts = new THREE.Points(g, pointMat);
    motes = new THREE.Points(mk(inWorld ? 420 : 1400, M1.uniforms.uBox.value), M1);
    motes2 = new THREE.Points(mk(90, M2.uniforms.uBox.value), M2);
    group.add(pts, motes, motes2);
    applyDetail();
  }
  // 重新生成時只清掉這次建出來的東西（材質留著）
  const built = [];
  function disposeBuilt() {
    for (const o of [pts, motes, motes2, solid]) if (o) group.remove(o);
    pts = motes = motes2 = solid = null;
    for (const d of disposables.splice(0)) { if (d === pointMat || d === M1 || d === M2 || d === concrete || d === iron || d === darkMat) built.push(d); else d.dispose(); }
    disposables.push(...built.splice(0));
  }
  // 遠近：1 全部；0.5 只畫大樓（盆栽、浮塵不畫）
  function applyDetail() {
    if (!pts) return;
    const f = state.detail;
    pts.visible = motes.visible = motes2.visible = f >= 1;
  }
  function setDetail(f) { state.detail = f; applyDetail(); }

  const tmpC = new THREE.Color();
  function setLight(day, dusk = 0) {
    U.uLight.value.copy(NIGHT.light).lerp(MORNING.light, day).lerp(DUSK, dusk * 0.5);
    U.uAmb.value.copy(NIGHT.amb).lerp(MORNING.amb, day);
    U.uAmt.value = NIGHT.amt + (MORNING.amt - NIGHT.amt) * day;
    U.uMote.value.copy(NIGHT.mote).lerp(MORNING.mote, day);
    U.uMs.value = NIGHT.ms + (MORNING.ms - NIGHT.ms) * day;
    tmpC.setRGB(0.09 + 0.53 * day, 0.12 + 0.6 * day, 0.22 + 0.64 * day); U.uFog.value.copy(tmpC);
  }
  setLight(1, 0);

  function update(dt) { U.uTime.value += dt * (reduce ? 0.25 : 1); }
  function regrow() { SEED++; build(); }
  const toWorld = (a) => { group.updateMatrixWorld(true); return group.localToWorld(new THREE.Vector3(...a)); };
  function dispose() { for (const o of [pts, motes, motes2, solid]) if (o) group.remove(o); for (const d of disposables.splice(0)) d.dispose(); group.removeFromParent(); }

  build();
  return { group, U, state, build, regrow, update, setLight, setDetail, toWorld, dispose, scale, reduce };
}
