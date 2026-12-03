// 窗台上的盆栽 · 核心（破損大樓、三樓陽台、白鐵窗、黃金葛、清晨的光與淺影）
// 不碰 DOM、不管相機，所以獨立頁和世界都能用同一份。全部是程式產生的點（粒子）。
//
//   const po = createPothos(THREE, { world, scale });
//   scene.add(po.group);   每幀 po.update(dt)；光跟世界時間：po.setLight(day, dusk)
//
// world：放在島上（不鋪大片地面、浮塵範圍小一點、建築點數少一點）
// scale：整件作品的縮放（點的大小會跟著換算，見 update 前設定 U.uScale）
//
// 自己的座標：大樓底面中心在原點，陽台在三樓的 +z 面，盆栽在陽台上。
export const BW = 4.5, BD = 3, FL = 7, FH = 1.55, BH = FL * FH;
export const Y0 = 3 * FH, BX0 = -4, BX1 = 0, BZ0 = BD, BZ1 = BD + 1.6;
export const PX = -1.75, PZ = BD + 1.05, PRAD = 0.17, PH = 0.22;
// 兩種鏡頭（自己的座標）：近看盆栽（只在陽台正面這半邊擺動）、看整棟
export const VIEWS = {
  near: { t: [PX + 0.05, Y0 + 0.22, PZ + 0.05], p: [PX + 1.35, Y0 + 1.55, PZ + 2.5], min: 1.1, max: 14, az: 1.25, minPol: 0.75, spd: 0.45 },
  far: { t: [0, 4.5, 0], p: [19, 8.5, 21], min: 5, max: 48, az: Infinity, minPol: 0, spd: 0.35 },
};

export function createPothos(THREE, opts = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inWorld = !!opts.world, scale = opts.scale || 1;
  // 顏色照字面數值用（世界有色彩管理、獨立頁沒有，兩邊看起來要一樣）
  const K = (h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace);
  const LDV = new THREE.Vector3(0.8, 0.35, 0.55).normalize();
  // 清晨與夜晚的光，跟世界時間混合（day 0–1、dusk 0–1）
  const MORNING = { light: K('#ffeccb'), amb: K('#4a5470'), amt: 1, mote: K('#fff1d0'), ms: 1 };
  const NIGHT = { light: K('#8ea6ff'), amb: K('#262f48'), amt: 0.6, mote: K('#d6ff7a'), ms: 1.4 };
  const DUSK = K('#ffb27a');
  const U = {
    uTime: { value: 0 }, uWind: { value: 0.4 }, uScale: { value: 500 }, uMinPx: { value: inWorld ? 1.7 : 1 }, uFog: { value: K('#a9b3bf') },
    uNear: { value: inWorld ? 400 : 18 }, uFar: { value: inWorld ? 2000 : 80 },
    uLight: { value: K('#fff') }, uAmb: { value: K('#444') }, uAmt: { value: 1 }, uMote: { value: K('#fff') }, uMs: { value: 1 },
  };
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const pointMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec3 aCol;attribute float aSize,aSway,aLit;uniform float uTime,uWind,uScale,uMinPx;varying vec3 vCol;varying float vD,vLit;
 void main(){vec3 p=position;float ph=p.x*.35+p.z*.27;float w=uWind*aSway*aSway;
 p.x+=(sin(uTime*1.7+ph)*.6+sin(uTime*.9+ph*1.7)*.4)*w*.5;p.z+=cos(uTime*1.3+ph*1.3)*w*.25;p.y+=sin(uTime*2.3+ph*2.1)*w*.12;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(aSize*uScale/-mv.z,uMinPx,48.);
 vCol=aCol;vLit=aLit;vD=-mv.z;}`,
    fragmentShader: `uniform vec3 uFog,uLight,uAmb;uniform float uNear,uFar,uAmt;varying vec3 vCol;varying float vD,vLit;
 void main(){vec2 c=gl_PointCoord-.5;if(dot(c,c)>.25)discard;vec3 col=vCol*(uAmb*1.6+vLit*uAmt*uLight);
 col=mix(col,uFog,smoothstep(uNear,uFar,vD));gl_FragColor=vec4(col,1.);}`,
  });
  const makeMoteMat = (org, box, sz, spd, amp) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...U, uOrg: { value: org }, uBox: { value: box }, uSz: { value: sz }, uSpd: { value: spd }, uAmp: { value: amp } },
    vertexShader: `attribute float aSeed;uniform float uTime,uScale,uMs,uSz,uSpd,uAmp;uniform vec3 uOrg,uBox;varying float vA,vD;
 void main(){vec3 p=position;p.y=mod(p.y+uTime*(.12+aSeed*.22)*uSpd,uBox.y);p+=uOrg;
 p.x+=sin(uTime*.4*uSpd+aSeed*40.)*uAmp;p.z+=cos(uTime*.33*uSpd+aSeed*31.)*uAmp;
 vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp((uSz+aSeed*uSz*.8)*uMs*uScale/-mv.z,1.,18.);
 vA=.5+.5*sin(uTime*(1.+aSeed*2.)+aSeed*60.);vD=-mv.z;}`,
    fragmentShader: `uniform vec3 uMote;uniform float uFar;varying float vA,vD;
 void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);a*=a*max(vA,.15)*(1.-smoothstep(uFar*.45,uFar,vD));gl_FragColor=vec4(uMote*a,a);}`,
  });
  const M1 = inWorld ? makeMoteMat(new THREE.Vector3(-12, 0.2, -12), new THREE.Vector3(24, 12, 24), 0.09, 1, 0.8)
    : makeMoteMat(new THREE.Vector3(-18, 0.2, -18), new THREE.Vector3(36, 14, 36), 0.09, 1, 0.8);
  const M2 = makeMoteMat(new THREE.Vector3(BX0 + 0.1, Y0 + 0.05, BZ0 + 0.15), new THREE.Vector3(3.8, 1.4, 1.3), 0.011, 0.22, 0.1);

  let SEED = 1, R;
  const mulberry = (a) => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = (x, y) => { const h = Math.sin(x * 127.1 + y * 311.7 + SEED * 1.37) * 43758.5453; return h - Math.floor(h); };
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  const fbm = (x, y) => vn(x, y) * 0.6 + vn(x * 2.1, y * 2.1) * 0.3 + vn(x * 4.3, y * 4.3) * 0.1;
  const cl = (v, a, b) => Math.min(b, Math.max(a, v));
  const LD = LDV;
  const maxH = (x, z) => { const t = ((x + BW) / (2 * BW)) * 0.6 + ((z + BD) / (2 * BD)) * 0.4, k = cl((t - 0.42) / 0.58, 0, 1); return BH - k * BH * 0.65 + (fbm(x * 0.9 + z * 0.7, 3.3) - 0.5) * 1.6; };
  // 島上時地面是平的（島的草地）；獨立頁時遠處有起伏
  const groundY = (x, z) => { if (inWorld) return 0; const f = Math.max(Math.abs(x) / (BW + 1), Math.abs(z) / (BD + 0.8)); return (fbm(x * 0.12 + 50, z * 0.12 + 50) - 0.5) * 1.5 * cl(f - 1, 0, 1) * 1.2; };

  // 鐵窗：拉長的六角格
  const ZG = BZ1 - 0.03, GY0 = Y0 + 0.13, GY1 = Y0 + FH - 0.03, RY = [GY0, Y0 + 1.0, GY1];
  const GS = 0.18, GA = GS * 0.5, GP = 0.27;
  const tri = (t) => { const f = t - Math.floor(t); return Math.abs(4 * f - 2) - 1; };
  const latt = (i, y) => (i % 2 ? 1 : -1) * GA * cl(tri((y - GY0) / GP) * 1.5, -1, 1);
  const panels = [{ ax: 'x', u0: BX0, u1: BX1, pl: ZG, lit: 0.8 }, { ax: 'z', u0: BZ0 + 0.05, u1: ZG, pl: BX1 - 0.03, lit: 0.85 }, { ax: 'z', u0: BZ0 + 0.05, u1: ZG, pl: BX0 + 0.03, lit: 0.45 }];
  panels.forEach((g) => { g.n = Math.floor((g.u1 - g.u0) / GS); g.st = g.u0 + ((g.u1 - g.u0) - g.n * GS) / 2; });
  const gHit = (g, u, y) => { if (y < GY0 - 0.015 || y > GY1 + 0.015) return false; for (const ry of RY) if (Math.abs(y - ry - 0.006) < 0.014) return true;
    const i = Math.round((u - g.st) / GS); for (let j = i - 1; j <= i + 1; j++) { if (j < 0 || j > g.n) continue; if (Math.abs(u - (g.st + j * GS + latt(j, y))) < 0.01) return true; } return false; };

  const C = { c1: K('#8f8a84'), c2: K('#b3aca0'), slab: K('#6f6a66'), moss: K('#4f6b35'), rust: K('#8a5236'), soil: K('#4a3b2e'), gmoss: K('#55673a'), dust: K('#5b534c'),
    wall: K('#a3adb0'), wall2: K('#7d8789'), dark: K('#26232b'), tile1: K('#9c6a55'), tile2: K('#86563f'), tile3: K('#a87a62'), grout: K('#5e4134'), curb: K('#bdb7ac'), white: K('#eeece6'),
    lime: K('#b2d443'), deep: K('#6a982a'), rib: K('#e4ec86'), glow: K('#eef27a'), dead: K('#c59a7f'), stem: K('#a3c645'), root: K('#7a5a3c'),
    soilD: K('#2e231a'), soilL: K('#4a3828'), peb: K('#dcd8cc'), taupe: K('#8b8074'), speck: K('#5c544b'), potw: K('#e7e4dd') };

  let pts = null, motes = null, motes2 = null, nBuild = 0;
  const state = { detail: 1, dens: inWorld ? 70 : 100 };

  function build(dens = state.dens) {
    state.dens = dens;
    R = mulberry(SEED * 9973 + 7);
    const P = [], CO = [], S = [], W = [], L = [], ID = [], col = new THREE.Color(), lc = new THREE.Color();
    let cur = -1;
    const put = (x, y, z, c, s, w, l) => { P.push(x, y, z); CO.push(c.r, c.g, c.b); S.push(s); W.push(w); L.push(l); ID.push(cur); };
    const mx = (a, b, t) => col.copy(a).lerp(b, cl(t, 0, 1));
    // ── 破損的大樓 ──
    const faces = [{ ax: 'z', v: -BD, a: -BW, b: BW, n: [0, 0, -1] }, { ax: 'z', v: BD, a: -BW, b: BW, n: [0, 0, 1] }, { ax: 'x', v: -BW, a: -BD, b: BD, n: [-1, 0, 0] }, { ax: 'x', v: BW, a: -BD, b: BD, n: [1, 0, 0] }];
    const onFace = (f, u, y, off) => (f.ax === 'z' ? [u, y, f.v + f.n[2] * off] : [f.v + f.n[0] * off, y, u]);
    const fLit = (f) => 0.25 + 0.75 * Math.max(0, f.n[0] * LD.x + f.n[2] * LD.z);
    faces.forEach((f, i) => { const len = f.b - f.a, n = Math.floor(len * BH * dens * 1.25), fl0 = fLit(f);
      for (let k = 0; k < n; k++) { const u = f.a + R() * len, y = R() * BH, [x, , z] = onFace(f, u, y, (R() - 0.5) * 0.14);
        if (y > maxH(x, z)) continue;
        const fl = Math.floor(y / FH), fy = y - fl * FH, uu = ((u - f.a) % 1.5 + 1.5) % 1.5;
        if (fl > 0 && fy > 0.5 && fy < 1.2 && uu > 0.35 && uu < 1.15) continue;
        if (i === 0 && Math.abs(u) < 0.9 && y < 2) continue;
        if (i === 1 && u > BX0 - 0.05 && u < BX1 + 0.05 && y > Y0 - 0.05 && y < Y0 + FH + 0.05) continue;
        if (fbm(u * 0.5 + i * 17, y * 0.5 + i * 5) > 0.7) continue;
        const nz = fbm(u * 1.3 + i * 3, y * 1.3); mx(C.c1, C.c2, nz); const mh = 2.5 + nz * 2.2;
        if (y < mh) col.lerp(C.moss, (1 - y / mh) * 0.75);
        if (fy < 0.5 && uu > 0.4 && uu < 1.1 && R() < 0.4) col.lerp(C.rust, 0.45);
        put(x, y, z, col, 0.075 + R() * 0.03, 0, fl0 * (0.75 + 0.25 * y / BH)); } });
    for (let f = 1; f <= FL; f++) { const y0 = f * FH, n = Math.floor(4 * BW * BD * dens * 0.45);
      for (let k = 0; k < n; k++) { const x = -BW + R() * 2 * BW, z = -BD + R() * 2 * BD, mh = maxH(x, z);
        if (y0 > mh + 0.15 || fbm(x * 0.6 + f * 9, z * 0.6) > 0.66) continue;
        const e = mh - y0; const y = e < 1.2 ? y0 - (1.2 - e) * 0.35 * R() : y0;
        put(x, y + (R() - 0.5) * 0.08, z, mx(C.slab, C.c1, R() * 0.5), 0.08, 0, f === FL ? 0.9 : (mh < BH - 1.5 ? 0.5 : 0.22)); } }
    const db = Math.floor(dens * (inWorld ? 30 : 55)), dr = inWorld ? 3.5 : 6;
    for (let k = 0; k < db; k++) { let x, z, y;
      if (R() < 0.7) { const r = Math.pow(R(), 0.7) * dr, a = R() * 6.283; x = 4.2 + Math.cos(a) * r * 1.1; z = 3.4 + Math.sin(a) * r; y = groundY(x, z) + Math.max(0, 2.4 - r * 0.42 * 6 / dr) * Math.pow(R(), 0.6); }
      else { const a = R() * 6.283; x = Math.cos(a) * (BW + 0.5 + R() * 2.5); z = Math.sin(a) * (BD + 0.5 + R() * 2.5); y = groundY(x, z) + R() * 0.4; }
      const c = R(); put(x, y, z, c < 0.15 ? C.rust : mx(C.slab, C.c2, R()), 0.09 + R() * 0.07, 0, 0.6); }
    // 光禿的地面（島上只鋪大樓周圍一小圈）
    const GR = inWorld ? 7.5 : 20, gn = Math.floor(dens * (inWorld ? 45 : 150));
    for (let k = 0; k < gn; k++) { const r = Math.sqrt(R()) * GR, a = R() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < BW && Math.abs(z) < BD) { const open = maxH(x, z) < BH - 2; put(x, 0.02, z, mx(C.dust, C.soil, R()), 0.08, 0, open ? 0.5 : 0.28); continue; }
      if (inWorld && R() < Math.pow(r / GR, 1.5)) continue;   // 往外越來越稀，混進島的草地
      mx(C.dust, C.soil, fbm(x * 0.25, z * 0.25)); if (R() < 0.08) col.lerp(C.c2, 0.5); if (R() < 0.04) col.lerp(C.gmoss, 0.4);
      put(x, groundY(x, z) + 0.02, z, col, 0.085, 0, 0.58 + R() * 0.1); }
    nBuild = P.length / 3;

    // ── 陽台：磚紅地磚、樓板邊、矮牆、天花板 ──
    const flr = Math.floor(150 * 100 * (dens < 80 ? 0.8 : 1));
    for (let k = 0; k < flr; k++) { const x = BX0 + R() * (BX1 - BX0), z = BZ0 + R() * (BZ1 - BZ0 - 0.08);
      const row = Math.floor((z - BZ0) / 0.14), xo = x - BX0 + (row % 2) * 0.16, bi = Math.floor(xo / 0.32), gx = xo - bi * 0.32, gz = (z - BZ0) - row * 0.14;
      if (gx < 0.012 || gz < 0.012) col.copy(C.grout); else { mx(C.tile1, C.tile2, hash(bi * 3.1, row * 7.7)); col.lerp(C.tile3, R() * 0.25); }
      put(x, Y0 + R() * 0.006, z, col, 0.026, 0, 0.72); }
    const D = 100;
    for (let k = 0; k < D * 12; k++) { const x = BX0 + R() * (BX1 - BX0); put(x, Y0 - R() * 0.18, BZ1 + 0.01, mx(C.slab, C.c1, R() * 0.6), 0.05, 0, 0.6); }
    for (let k = 0; k < D * 10; k++) put(BX0 + R() * (BX1 - BX0), Y0 - 0.18, BZ0 + R() * (BZ1 - BZ0), mx(C.slab, C.c1, R() * 0.5), 0.06, 0, 0.2);
    for (let k = 0; k < D * 16; k++) { const x = BX0 + R() * (BX1 - BX0), t = R(); mx(C.curb, C.c2, R() * 0.4);
      if (t < 0.45) put(x, Y0 + 0.12, BZ1 - R() * 0.08, col, 0.032, 0, 0.75); else if (t < 0.8) put(x, Y0 + R() * 0.12, BZ1, col, 0.032, 0, 0.7); else put(x, Y0 + R() * 0.12, BZ1 - 0.08, col, 0.032, 0, 0.4); }
    for (let k = 0; k < D * 30; k++) { const x = BX0 + R() * (BX1 - BX0), z = BZ0 + R() * (BZ1 - BZ0); put(x, Y0 + FH, z, mx(C.slab, C.c1, R() * 0.5), 0.05, 0, R() < 0.5 ? 0.25 : 0.7); }
    for (let k = 0; k < D * 10; k++) put(BX0 + R() * (BX1 - BX0), Y0 + FH - 0.15 + R() * 0.18, BZ1 + 0.01, mx(C.slab, C.c1, R() * 0.6), 0.05, 0, 0.6);
    // 陽台後面的牆（細一點的點），門與窗後面是暗的屋子
    for (let k = 0; k < D * 110; k++) { const x = BX0 + R() * (BX1 - BX0), y = Y0 + R() * FH;
      if (x > -3.55 && x < -2.35 && y < Y0 + 1.25) continue;
      if (x > -1.15 && x < -0.35 && y > Y0 + 0.5 && y < Y0 + 1.2) continue;
      const nz = fbm(x * 2.2, y * 2.2); mx(C.wall, C.wall2, nz); if (y < Y0 + 0.25) col.lerp(C.moss, (1 - (y - Y0) / 0.25) * 0.35); if (R() < 0.05) col.lerp(C.rust, 0.3);
      put(x, y, BD + (R() - 0.5) * 0.02, col, 0.034, 0, fLit(faces[1]) * (0.9 + R() * 0.1)); }
    for (let k = 0; k < D * 22; k++) { const w = R() < 0.65, x = w ? -3.55 + R() * 1.2 : -1.15 + R() * 0.8, y = w ? Y0 + R() * 1.25 : Y0 + 0.5 + R() * 0.7;
      put(x, y, BD - 0.35 - R() * 0.3, mx(C.dark, C.slab, R() * 0.25), 0.04, 0, 0.12); }
    for (let k = 0; k < D * 6; k++) { const t = R(), y = Y0 + R() * 1.25, yy = Y0 + 0.5 + R() * 0.7; mx(C.white, C.c2, 0.3);
      if (t < 0.25) put(-3.55, y, BD + 0.03, col, 0.03, 0, 0.6); else if (t < 0.5) put(-2.35, y, BD + 0.03, col, 0.03, 0, 0.6);
      else if (t < 0.65) put(-3.55 + R() * 1.2, Y0 + 1.25, BD + 0.03, col, 0.03, 0, 0.6);
      else if (t < 0.8) put(-1.15 + R() * 0.8, R() < 0.5 ? Y0 + 0.5 : Y0 + 1.2, BD + 0.03, col, 0.03, 0, 0.6); else put(R() < 0.5 ? -1.15 : -0.35, yy, BD + 0.03, col, 0.03, 0, 0.6); }

    // ── 白鐵窗 ──
    cur = -3;
    const gpos = (g, u, y) => (g.ax === 'x' ? [u, y, g.pl] : [g.pl, y, u]);
    const wcol = () => col.copy(C.white).offsetHSL(0, 0, (R() - 0.5) * 0.04);
    panels.forEach((g) => {
      for (let i = 0; i <= g.n; i++) { let pu = 1e9, py = -1e9; for (let y = GY0; y < GY1; y += 0.003) { const u = cl(g.st + i * GS + latt(i, y), g.u0, g.u1);
        if ((u - pu) ** 2 + (y - py) ** 2 < 0.00016) continue; pu = u; py = y; const [x, , z] = gpos(g, u, y); put(x, y, z, wcol(), 0.015, 0, g.lit); } }
      for (const ry of RY) for (let u = g.u0; u <= g.u1; u += 0.012) for (let d = 0; d < 2; d++) { const [x, , z] = gpos(g, u, ry + d * 0.013); put(x, ry + d * 0.013, z, wcol(), 0.018, 0, g.lit); }
      const posts = g.ax === 'x' ? [g.u0, (g.u0 + g.u1) / 2, g.u1] : [g.u0, g.u1];
      for (const pu of posts) for (let y = Y0 + 0.12; y < Y0 + FH; y += 0.012) for (let d = 0; d < 2; d++) { const [x, , z] = gpos(g, pu + d * 0.014, y); put(x, y, z, wcol(), 0.02, 0, g.lit); } });
    cur = -1;

    // ── 黃金葛 ──
    const V = THREE.Vector3, UP = new V(0, 1, 0), LVS = [], soilY = Y0 + PH - 0.02;
    const leaf = (B, D0, N0, Ls, age, sw, dead) => {
      const Dd = D0.clone().normalize(), N = N0.clone().addScaledVector(Dd, -N0.dot(Dd)).normalize(), Sd = new V().crossVectors(Dd, N);
      const id = LVS.length; LVS.push({ c: B.clone().addScaledVector(Dd, Ls * 0.45), n: N.clone(), r: Ls * 0.33 });
      const nd = N.dot(LD), lit = 0.34 + 0.38 * Math.abs(nd), drp = dead ? 0.5 : 0.06 + R() * 0.16, fo = dead ? 0.6 : 0.05 + R() * 0.1;
      if (dead) lc.copy(C.dead); else { lc.copy(C.lime).lerp(C.deep, age); if (nd < 0) lc.lerp(C.glow, 0.25 * -nd); }
      const np = Math.max(12, Math.floor(Ls * Ls * 4400));
      cur = id;
      for (let q = 0; q < np; q++) { const u = Math.pow(R(), 0.8), hw = Ls * 0.56 * 1.9 * Math.sqrt(u) * Math.pow(1 - u, 1.05), s = R() * 2 - 1, x = s * hw, off = fo * Math.abs(x) - drp * u * u * Ls;
        col.copy(lc); const as = Math.abs(s); if (as < 0.09) col.lerp(C.rib, 0.45); else if (as > 0.86) col.lerp(C.rib, 0.12); col.offsetHSL(0, 0, (R() - 0.5) * 0.05);
        put(B.x + Dd.x * u * Ls + Sd.x * x + N.x * off, B.y + Dd.y * u * Ls + Sd.y * x + N.y * off, B.z + Dd.z * u * Ls + Sd.z * x + N.z * off, col, 0.019, sw, lit * (0.92 + R() * 0.12)); }
      cur = -1; };
    const curve = (pp, c, s, sw0, sw1, lit) => { const m = pp.length - 1;
      for (let i = 0; i < m; i++) { const a = pp[i], b = pp[i + 1], n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.011));
        for (let j = 0; j < n; j++) { const t = j / n, g = (i + t) / m; put(a.x + (b.x - a.x) * t + (R() - 0.5) * 0.004, a.y + (b.y - a.y) * t + (R() - 0.5) * 0.004, a.z + (b.z - a.z) * t + (R() - 0.5) * 0.004, c, s, sw0 + (sw1 - sw0) * g, lit); } } };
    const bez = (a, b, c, n) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push(new V(a.x * u * u + 2 * b.x * u * t + c.x * t * t, a.y * u * u + 2 * b.y * u * t + c.y * t * t, a.z * u * u + 2 * b.z * u * t + c.z * t * t)); } return o; };
    // 中間茂密的一叢：從土裡長出的莖，葉子垂向外面
    for (let k = 0; k < 50; k++) { const a = R() * 6.283, r0 = Math.sqrt(R()) * PRAD * 0.7, A = new V(PX + Math.cos(a) * r0, soilY, PZ + Math.sin(a) * r0);
      const a2 = a + (R() - 0.5) * 0.9, h = 0.06 + Math.pow(R(), 0.8) * 0.34, reach = 0.04 + R() * 0.2 * Math.max(0, 1 - h * 1.2) + (h < 0.2 ? 0.12 : 0), o = new V(Math.cos(a2), 0, Math.sin(a2));
      const T = new V(PX + o.x * (r0 + reach + 0.05), soilY + h, PZ + o.z * (r0 + reach + 0.05)), ctrl = new V(A.x + o.x * 0.02, soilY + h * 0.8, A.z + o.z * 0.02), sw = 0.18 + h * 0.4;
      curve(bez(A, ctrl, T, 10), C.stem, 0.012, 0, sw, 0.55);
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
      curve(pp, C.stem, 0.013, 0.06, 0.12, 0.6);
      let sg = 1;
      for (let i = 3; i < pp.length - 1; i += 2) { const p = pp[i], hv = pp[i + 1].clone().sub(pp[i - 1]); hv.y = 0; hv.normalize(); sg = -sg;
        const prog = i / pp.length, sd = new V(-hv.z * sg, 0, hv.x * sg), B = p.clone().addScaledVector(sd, 0.03).addScaledVector(UP, 0.02);
        curve([p, B], C.stem, 0.011, 0.1, 0.12, 0.6);
        const Dd = sd.clone().multiplyScalar(0.55).addScaledVector(hv, 0.45).addScaledVector(UP, 0.35 + R() * 0.5);
        const N0 = UP.clone().addScaledVector(sd, -0.4).addScaledVector(hv, -0.2).add(new V((R() - 0.5) * 0.4, 0, (R() - 0.5) * 0.4));
        leaf(B, Dd, N0, (0.15 - 0.07 * prog) * (0.8 + R() * 0.4), R() * 0.4, 0.12 + 0.05 * R(), false);
        for (let q = 0; q < 2; q++) put(p.x + (R() - 0.5) * 0.012, p.y - 0.004, p.z + (R() - 0.5) * 0.012, C.root, 0.011, 0, 0.4); }
      const tp = pp[pp.length - 1], tv = tp.clone().sub(pp[pp.length - 2]).normalize();
      leaf(tp, tv.clone().addScaledVector(UP, 0.6), UP, 0.04, 0, 0.14, false); };
    for (let k = 0; k < 8; k++) { const side = k % 2 ? 1 : -1, a = (side > 0 ? 0 : Math.PI) + (R() - 0.5) * 1.4; trail(a, 0.6 + R() * 1.4, side); }
    // 一條往上爬在鐵窗上
    { const pp = [new V(PX - 0.08, soilY + 0.01, PZ + 0.06), new V(PX - 0.12, soilY + 0.05, PZ + PRAD + 0.02), new V(PX - 0.2, Y0 + 0.12, PZ + PRAD + 0.14), new V(PX - 0.28, Y0 + 0.07, ZG - 0.05)];
      let x = PX - 0.28, y = Y0 + 0.07; while (y < Y0 + 1.32) { y += 0.045; x += (R() - 0.5) * 0.05; pp.push(new V(x, y, ZG - 0.045 + (R() - 0.5) * 0.01)); }
      curve(pp, C.stem, 0.013, 0.08, 0.3, 0.62); let sg = 1;
      for (let i = 4; i < pp.length; i += 2) { const p = pp[i], prog = i / pp.length; sg = -sg; const B = p.clone().add(new V(sg * 0.025, 0.01, -0.01));
        curve([p, B], C.stem, 0.011, 0.2, 0.25, 0.6);
        leaf(B, new V(sg * 0.75, 0.45, -0.12), new V((R() - 0.5) * 0.3, 0.15, 1), (0.125 - 0.05 * prog) * (0.85 + R() * 0.3), R() * 0.35, 0.2 + prog * 0.2, false);
        put(p.x, p.y - 0.006, p.z - 0.004, C.root, 0.011, 0, 0.4); } }
    // 有白色小石子的土，和兩色的盆、盆底的盤子
    cur = -2;
    for (let k = 0; k < 500; k++) { const r = Math.sqrt(R()) * PRAD * 0.93, a = R() * 6.283, peb = R() < 0.2;
      put(PX + Math.cos(a) * r, soilY + R() * 0.012, PZ + Math.sin(a) * r, peb ? C.peb : mx(C.soilD, C.soilL, R()), peb ? 0.017 : 0.013, 0, 0.45); }
    for (let k = 0; k < 1700; k++) { const a = R() * 6.283, h = R() * PH, r = PRAD * (0.95 + 0.05 * h / PH), nx = Math.cos(a), nz = Math.sin(a);
      if (h > PH * 0.42) { col.copy(C.taupe); if (R() < 0.06) col.lerp(C.speck, 0.6); } else col.copy(C.potw);
      if (Math.abs(h - PH * 0.42) < 0.004) col.multiplyScalar(0.85);
      put(PX + nx * r, Y0 + h, PZ + nz * r, col, 0.016, 0, 0.28 + 0.62 * Math.max(0, nx * LD.x + nz * LD.z)); }
    for (let k = 0; k < 260; k++) { const a = R() * 6.283, r = PRAD * (0.86 + R() * 0.14); put(PX + Math.cos(a) * r, Y0 + PH, PZ + Math.sin(a) * r, C.taupe, 0.015, 0, 0.6); }
    for (let k = 0; k < 320; k++) { const a = R() * 6.283, r = PRAD + 0.012, h = R() * 0.022, nx = Math.cos(a), nz = Math.sin(a);
      put(PX + nx * r, Y0 + h, PZ + nz * r, C.potw, 0.015, 0, 0.3 + 0.55 * Math.max(0, nx * LD.x + nz * LD.z)); }
    cur = -1;

    // ── 光：葉影很淺（帶一點綠）、盆的影子、鐵窗的格子影 ──
    const np = P.length / 3, lx = LD.x, ly = LD.y, lz = LD.z;
    for (let i = 0; i < np; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      if (x < BX0 - 0.15 || x > BX1 + 0.15 || z < BZ0 - 0.15 || z > BZ1 + 0.06 || y < Y0 - 0.03 || y > Y0 + FH) continue;
      const id = ID[i]; let f = 1, lh = false;
      for (let j = 0; j < LVS.length; j++) { if (j === id) continue; const lv = LVS[j], vx = lv.c.x - x, vy = lv.c.y - y, vz = lv.c.z - z;
        if (vx * lx + vy * ly + vz * lz <= 0 || vx * vx + vy * vy + vz * vz > 4) continue;
        const n = lv.n, dn = lx * n.x + ly * n.y + lz * n.z; if (Math.abs(dn) < 0.08) continue;
        const t = (vx * n.x + vy * n.y + vz * n.z) / dn; if (t < 0.004) continue;
        const qx = x + lx * t - lv.c.x, qy = y + ly * t - lv.c.y, qz = z + lz * t - lv.c.z;
        if (qx * qx + qy * qy + qz * qz < lv.r * lv.r) { lh = true; break; } }
      if (lh) f *= 0.62;
      if (id !== -2 && y < Y0 + PH) { const tm = (Y0 + PH - y) / ly;
        for (let s = 1; s <= 5; s++) { const t = tm * s / 5, qx = x + lx * t - PX, qz = z + lz * t - PZ; if (qx * qx + qz * qz < PRAD * PRAD) { f *= 0.55; break; } } }
      if (id !== -3) {
        if (z < ZG - 0.005) { const t = (ZG - z) / lz, qx = x + lx * t, qy = y + ly * t; if (qx > BX0 && qx < BX1 && gHit(panels[0], qx, qy)) f *= 0.7; }
        if (x < BX1 - 0.035) { const t = (BX1 - 0.03 - x) / lx, qz = z + lz * t, qy = y + ly * t; if (qz > BZ0 && qz < ZG && gHit(panels[1], qz, qy)) f *= 0.7; } }
      L[i] *= f; if (lh) { CO[i * 3] *= 0.92; CO[i * 3 + 2] *= 0.75; } }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(CO, 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(S, 1)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(W, 1));
    g.setAttribute('aLit', new THREE.Float32BufferAttribute(L, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0.5), 16);
    const mk = (n, box) => { const MP = [], MS = []; for (let k = 0; k < n; k++) { MP.push(R() * box.x, R() * box.y, R() * box.z); MS.push(R()); }
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(MP, 3)); mg.setAttribute('aSeed', new THREE.Float32BufferAttribute(MS, 1));
      mg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 0), 26); return mg; };
    disposeGeo();
    pts = new THREE.Points(g, pointMat);
    motes = new THREE.Points(mk(Math.floor(dens * (inWorld ? 6 : 14)), M1.uniforms.uBox.value), M1);
    motes2 = new THREE.Points(mk(90, M2.uniforms.uBox.value), M2);
    group.add(pts, motes, motes2);
    applyDetail();
  }
  function disposeGeo() {
    for (const o of [pts, motes, motes2]) if (o) { group.remove(o); o.geometry.dispose(); }
    pts = motes = motes2 = null;
  }
  // 遠近：1 全部；0.5 只畫大樓（陽台、盆栽、浮塵不畫）；0 全部不畫
  function applyDetail() {
    if (!pts) return;
    const f = state.detail;
    group.visible = f > 0;
    pts.geometry.setDrawRange(0, f >= 1 ? Infinity : nBuild);
    motes.visible = motes2.visible = f >= 1;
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
  function regrow() { SEED++; build(state.dens); }
  const toWorld = (a) => { group.updateMatrixWorld(true); return group.localToWorld(new THREE.Vector3(...a)); };
  function dispose() { disposeGeo(); pointMat.dispose(); M1.dispose(); M2.dispose(); group.removeFromParent(); }

  build(state.dens);
  return { group, U, state, build, regrow, update, setLight, setDetail, toWorld, dispose, scale, reduce };
}
