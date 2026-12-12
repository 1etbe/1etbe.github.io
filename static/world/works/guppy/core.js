// 莫斯科藍孔雀魚 · 本體（不碰 DOM 介面）：魚缸、底沙、粒子水草、流木（低解析度像素）、三公三母的孔雀魚、水中的小點、飼料
//   const g = createGuppy(THREE, { scale, stand })（只在世界裡用，這件沒有獨立頁）
//   g.group：放進場景；每幀 g.update(dt, camera, pointScale)；世界裡 g.setLight(0–1) 跟著天色
//   作品座標是公尺：魚缸內寬 60 × 深 30 × 高 36 公分，水位 33；stand＝魚缸放在一個木櫃上（世界裡用）
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// 網站主人在測試頁調好的數值（2026-12）
export const DEF = { count: 6, size: 0.55, speed: 1.1, sway: 1, fan: 60, irid: 0.8, body: '#0b1228', tail: '#2c43d6', fbody: '#59606b', ftail: '#24306e', specks: 300, food: 0.7, plants: 0.9, tint: 0.01, pfloat: 1, psize: 1, woodmm: 3.5, woodgrid: 0.2 };
export const TW = 0.6, TD = 0.3, TH = 0.36, WY = 0.33, STAND_H = 0.62;
export const sandY = (x, z) => 0.022 + ((0.15 - z) / 0.3) * 0.035 + 0.004 * Math.sin(x * 23 + z * 7) * Math.cos(z * 19) + 0.012 * Math.exp(-((x + 0.04) ** 2 + (z + 0.05) ** 2) / 0.006);
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 鏡頭（魚缸座標）：看全缸（正面）、俯看（從水面上往下看，魚像一隻隻耳環）；近看魚在 ui.js 跟著一條魚
export const VIEWS = {
  all: (portrait) => ({ t: [0, 0.19, 0], p: portrait ? [0.12, 0.3, 1.9] : [0.16, 0.3, 1.02] }),
  top: (portrait) => ({ t: [0, 0.12, 0], p: portrait ? [0.001, 1.25, 0.12] : [0.001, 0.82, 0.1] }),
};

export function createGuppy(THREE, opts = {}) {
  const P = { ...DEF }, V3 = THREE.Vector3, scale = opts.scale ?? 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const U = { uT: { value: 0 } };
  const ENVK = 0.3, envMats = [], woodGeos = [];   // 世界沒有環境反射：第一次畫的時候自己做一張（玻璃、水面、魚的反光）
  const group = new THREE.Group(); group.scale.setScalar(scale);
  const tank = new THREE.Group(); tank.position.y = opts.stand ? STAND_H : 0; group.add(tank);

  // ── 木櫃（世界裡魚缸放在上面）──
  if (opts.stand) {
    const wood = new THREE.MeshStandardMaterial({ color: 0x3b2a1f, roughness: 0.75 }), dark = new THREE.MeshStandardMaterial({ color: 0x1c140e, roughness: 0.8 }), metal = new THREE.MeshStandardMaterial({ color: 0x9a9286, roughness: 0.35, metalness: 0.8 });
    const add = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; group.add(o); return o; };
    add(0.64, 0.58, 0.34, wood, 0, 0.31, 0);                 // 櫃身
    add(0.66, 0.025, 0.36, wood, 0, STAND_H - 0.0125, 0);    // 檯面
    add(0.6, 0.03, 0.3, dark, 0, 0.015, 0);                  // 踢腳
    add(0.003, 0.5, 0.004, dark, 0, 0.32, 0.171);            // 兩扇門的縫
    for (const sx of [-1, 1]) add(0.012, 0.06, 0.01, metal, sx * 0.03, 0.4, 0.175);   // 把手
  }

  // ── 魚缸：玻璃、邊緣的綠、黑色上框、燈架；水面、水的顏色 ──
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xeefcf8, transparent: true, opacity: 0.1, roughness: 0.03, metalness: 0, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4 * ENVK });
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x8fd6c8, transparent: true, opacity: 0.55, roughness: 0.1 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.4 });
  const gT = 0.006;
  for (const [w, h, x, y, z, ry] of [[TW, TH, 0, TH / 2, TD / 2 + gT / 2, 0], [TW, TH, 0, TH / 2, -TD / 2 - gT / 2, 0], [TD, TH, -TW / 2 - gT / 2, TH / 2, 0, Math.PI / 2], [TD, TH, TW / 2 + gT / 2, TH / 2, 0, Math.PI / 2]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 3; tank.add(m);
  }
  const box = (w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); tank.add(m); return m; };
  box(TW + 2 * gT, gT, TD + 2 * gT, edgeMat, 0, -gT / 2, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(gT, TH, gT, edgeMat, sx * (TW / 2 + gT / 2), TH / 2, sz * (TD / 2 + gT / 2));
  for (const sz of [-1, 1]) box(TW + 2 * gT, 0.008, 0.012, blackMat, 0, TH + 0.004, sz * (TD / 2 + 0.003));
  for (const sx of [-1, 1]) box(0.012, 0.008, TD, blackMat, sx * (TW / 2 + 0.003), TH + 0.004, 0);
  for (const sx of [-1, 1]) { box(0.006, 0.1, 0.006, blackMat, sx * 0.28, TH + 0.05, -0.12); box(0.006, 0.006, 0.05, blackMat, sx * 0.28, TH + 0.1, -0.1); }
  box(0.58, 0.006, 0.03, blackMat, 0, TH + 0.1, -0.075);
  const led = box(0.55, 0.002, 0.022, new THREE.MeshBasicMaterial({ color: 0xf4fbff }), 0, TH + 0.0965, -0.075); led.castShadow = false;
  // 水面（淺淺的波）與水的顏色（從玻璃外看進去有一點青綠）
  const surf = new THREE.Mesh(new THREE.PlaneGeometry(TW, TD, 48, 24).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xcfeeee, transparent: true, opacity: 0.35, roughness: 0.04, metalness: 0, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2 * ENVK }));
  envMats.push(glassMat, surf.material);
  surf.position.y = WY; surf.renderOrder = 2;
  surf.material.onBeforeCompile = (sh) => { sh.uniforms.uT = U.uT; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += .0012*sin(position.x*60.+uT*1.7)+.0008*sin(position.z*80.-uT*2.3);').replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(-.072*cos(position.x*60.+uT*1.7),1.,-.064*cos(position.z*80.-uT*2.3)));\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif'); };
  tank.add(surf);
  const tintMat = (side, k) => new THREE.MeshBasicMaterial({ color: 0x2f7f86, transparent: true, opacity: P.tint * k, depthWrite: false, side });
  const waterBox = new THREE.BoxGeometry(TW - 0.002, WY, TD - 0.002).translate(0, WY / 2, 0);
  const tintBack = new THREE.Mesh(waterBox, tintMat(THREE.BackSide, 1.6)), tintFront = new THREE.Mesh(waterBox, tintMat(THREE.FrontSide, 0.6));
  tintBack.renderOrder = 1; tintFront.renderOrder = 2; tank.add(tintBack, tintFront);
  // ── 底沙（高低起伏、細砂顆粒、水面的光紋）──
  {
    const g = new THREE.PlaneGeometry(TW, TD, 90, 45).rotateX(-Math.PI / 2), p = g.attributes.position, col = new Float32Array(p.count * 3), rnd = mulberry(5);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, sandY(x, z)); const b = 0.85 + rnd() * 0.25; col.set([0.42 * b, 0.33 * b, 0.21 * b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = U.uT;
      sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vW=transformed;');
      sh.fragmentShader = `uniform float uT;varying vec3 vW;
float caust(vec2 p){p*=46.;float t=uT;float a=sin(p.x+sin(p.y*.8+t*.9)*1.3+t*.5),b=sin(p.y*1.1+sin(p.x*.9-t*.7)*1.2-t*.4),c=sin((p.x+p.y)*.7+sin(p.x*.5+t)*1.1);return pow(max(0.,1.-abs(a+b+c)/1.1),3.);}
float grain(vec2 p){return fract(sin(dot(floor(p*900.),vec2(12.9898,78.233)))*43758.5453);}
` + sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb*=.86+.22*grain(vW.xz);\n diffuseColor.rgb*=1.+.55*caust(vW.xz);');
    };
    const sand = new THREE.Mesh(g, m); sand.receiveShadow = true; tank.add(sand);
  }

  // ── 沙層的側面與底板：貼著四面玻璃內側，上緣跟著沙面起伏、往下越來越深；擋住沙面底下（流木的根、空的部分） ──
  {
    const grainTex = (() => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'), r = mulberry(9);
      c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2600; i++) { const v = 150 + r() * 105 | 0, s = 1 + r() * 2.6; c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.arc(r() * 256, r() * 256, s, 0, 6.283); c.fill(); }
      for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(40,30,20,${0.25 + r() * 0.35})`; c.beginPath(); c.arc(r() * 256, r() * 256, 0.8 + r() * 1.6, 0, 6.283); c.fill(); }
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
    })();
    const sideMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: grainTex, roughness: 0.95, side: THREE.DoubleSide });
    const top = new THREE.Color(0x8d7550), mid = new THREE.Color(0x5e4a33), low = new THREE.Color(0x2e241a), c = new THREE.Color(), rnd = mulberry(12), e = 0.0008;
    // 一面側壁：沿著邊 (x0,z0)→(x1,z1)，上緣 = 該處沙面高度
    const wall = (x0, z0, x1, z1) => {
      const N = 90, M = 8, pos = [], col = [], uv = [], idx = [], len = Math.hypot(x1 - x0, z1 - z0);
      for (let i = 0; i <= N; i++) {
        const t = i / N, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, h = sandY(x, z);
        for (let j = 0; j <= M; j++) {
          const v = j / M, y = h * v;   // v=1 在沙面，v=0 在缸底
          pos.push(x, y, z); uv.push(t * len * 16, y * 16);
          const k = 1 - v; c.copy(top).lerp(mid, THREE.MathUtils.smoothstep(k, 0.08, 0.45)).lerp(low, THREE.MathUtils.smoothstep(k, 0.5, 1)); c.multiplyScalar(0.88 + rnd() * 0.22);
          col.push(c.r, c.g, c.b);
        }
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, sideMat); m.receiveShadow = true; tank.add(m);
    };
    const hx = TW / 2 - e, hz = TD / 2 - e;
    wall(-hx, hz, hx, hz); wall(-hx, -hz, hx, -hz); wall(-hx, -hz, -hx, hz); wall(hx, -hz, hx, hz);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(TW - 2 * e, TD - 2 * e).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1, side: THREE.DoubleSide }));
    floor.position.y = 0.0006; tank.add(floor);
  }

  // ── 水草造景：有莖水草（三叢）、細長的草、前景的苔（都是飄動的粒子）、流木、三顆石頭 ──
  const swayU = { uSway: { value: 0.012 * P.sway } };
  const swayPatch = (m) => { m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = U.uT; sh.uniforms.uSway = swayU.uSway;
    sh.vertexShader = 'uniform float uT,uSway;\n' + sh.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition=vec4(transformed,1.);
#ifdef USE_INSTANCING
mvPosition=instanceMatrix*mvPosition;
#endif
{float hh=max(mvPosition.y-.03,0.)*8.;mvPosition.x+=sin(uT*1.3+mvPosition.x*20.+mvPosition.z*13.)*uSway*hh*hh;mvPosition.z+=cos(uT*1.05+mvPosition.x*17.)*uSway*.7*hh*hh;}
mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);
  }; return m; };
  // 粒子水草共用的 uniform（重建時沿用；uPx 在 resize 時更新）
  const PU = { uFloat: { value: P.pfloat }, uSize: { value: P.psize }, uGain: { value: 1.1 }, uPx: { value: 400 } };   // uPx＝pointScale × 縮放（每幀更新）
  let plants = null;
  function buildPlants() {
    plants = new THREE.Group(); tank.add(plants);   // 流木和石頭的網格也在這裡
    const rnd = mulberry(31), k = P.plants, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new V3(), p = new V3(), col = new THREE.Color();
    buildWood();
    // 石頭
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6e7174, roughness: 0.85, flatShading: true });
    for (const [x, z, s] of [[-0.05, -0.04, 0.045], [0.1, 0.02, 0.03], [-0.17, 0.04, 0.022]]) {
      const g = new THREE.IcosahedronGeometry(s, 1), pp = g.attributes.position;
      for (let i = 0; i < pp.count; i++) { const v = new V3(pp.getX(i), pp.getY(i), pp.getZ(i)), n = 0.75 + 0.35 * Math.sin(v.x * 90 + v.z * 40) * Math.cos(v.y * 70); v.multiplyScalar(n); v.y *= 0.8; pp.setXYZ(i, v.x, v.y, v.z); }
      g.computeVertexNormals(); const r = new THREE.Mesh(g, rockMat); r.position.set(x, sandY(x, z) + s * 0.25, z); r.rotation.y = rnd() * 6; r.castShadow = r.receiveShadow = true; plants.add(r);
    }
    buildPlantDots(rnd, k);
  }
  // ── 流木：一根扭轉的主幹＋從不同高度分出來的枝＋鑽進沙裡的根；表面是順著纖維旋轉的深溝（網格只收集起來，畫法見下方「流木低解析度」）──
  function buildWood() {
    const rnd = mulberry(91), NC = 28;
    const dark = new THREE.Color(0x1a0d06), light = new THREE.Color(0x9a5c33), bleach = new THREE.Color(0xa98260), c = new THREE.Color();
    const tint = (f, n, tip) => { c.copy(dark).lerp(light, Math.pow(THREE.MathUtils.smoothstep(f, -0.55, 0.9), 1.4)); c.multiplyScalar(0.7 + n * 0.5); if (tip > 0) c.lerp(bleach, tip * 0.45 * THREE.MathUtils.smoothstep(f, -0.2, 1)); return c; };
    const rel = ([x, h, z]) => new V3(x, sandY(x, z) + h, z);
    // 一根枝：from＝起點（絕對座標，可以是母枝上的一點），pts＝其餘的點 [x, 離沙高度, z]
    function branch(from, pts, r0, tw, seed, flare) {
      const ap = [from.clone(), ...pts.map(rel)];
      for (let q = 2; q < ap.length; q++) ap[q].add(new V3((rnd() - 0.5) * 0.008, (rnd() - 0.5) * 0.006, (rnd() - 0.5) * 0.008));
      const curve = new THREE.CatmullRomCurve3(ap, false, 'centripetal'), len = curve.getLength();
      const NS = THREE.MathUtils.clamp(Math.round(len / 0.0036), 12, 90), fr = curve.computeFrenetFrames(NS, false);
      const knots = [0, 1, 2].map(() => [0.15 + rnd() * 0.7, rnd() * 6.283, 0.1 + rnd() * 0.25]);
      const streak = Array.from({ length: NC }, () => rnd()), flat = 0.15 + rnd() * 0.2;
      const rAt = (t) => r0 * (Math.pow(1 - t, 0.55) * (1 + flare * Math.pow(1 - t, 5))) + 0.0006;
      const pos = [], col = [], idx = [], P0 = new V3(), d = new V3();
      for (let i = 0; i <= NS; i++) {
        const t = i / NS, base = rAt(t); curve.getPointAt(t, P0);
        for (let j = 0; j < NC; j++) {
          const a = (j / NC) * 6.2832;
          const f = 0.6 * Math.sin(a * 7 + t * tw + seed) + 0.4 * Math.sin(a * 4 - t * tw * 1.3 + seed * 2);
          let k = 1 + 0.18 * f + flat * Math.cos(2 * a + seed + t * 2);
          for (const [tk, ak, amp] of knots) k += amp * Math.exp(-(((t - tk) / 0.05) ** 2)) * Math.max(0, Math.cos(a - ak));
          d.copy(fr.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a));
          pos.push(P0.x + d.x * base * k, P0.y + d.y * base * k, P0.z + d.z * base * k);
          const sj = streak[(j + Math.round(t * tw * NC / 6.283)) % NC]; tint(f, sj * 0.75 + rnd() * 0.25, Math.max(0, t - 0.55) / 0.45); col.push(c.r, c.g, c.b);
        }
      }
      for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) { const a = i * NC + j, b = a + NC, a1 = i * NC + ((j + 1) % NC), b1 = a1 + NC; idx.push(a, b, a1, b, b1, a1); }
      const v0 = pos.length / 3; curve.getPointAt(0, P0); pos.push(P0.x, P0.y, P0.z); tint(-0.2, 0.4, 0); col.push(c.r, c.g, c.b);   // 起點封口（斷面）
      for (let j = 0; j < NC; j++) idx.push(j, (j + 1) % NC, v0);
      const v1 = v0 + 1; curve.getPointAt(1, P0); pos.push(P0.x, P0.y, P0.z); tint(0.6, 0.5, 1); col.push(c.r, c.g, c.b);              // 尖端
      for (let j = 0; j < NC; j++) idx.push(NS * NC + j, v1, NS * NC + ((j + 1) % NC));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      woodGeos.push(g);
      return { at: (t) => curve.getPointAt(t), r: (t) => rAt(t) };
    }
    // 主幹：根部在左前、貼著沙，一路扭著斜斜往右後方長上去，頂端收成一根尖刺
    const T = branch(rel([-0.15, 0.006, -0.02]), [[-0.1, 0.02, -0.05], [-0.045, 0.05, -0.075], [0.005, 0.1, -0.09], [0.03, 0.16, -0.098], [0.025, 0.215, -0.1], [0.045, 0.255, -0.1]], 0.022, 7, 0.4, 0.7);
    // 從主幹不同高度分出來的枝（起點埋在主幹裡）
    const A = branch(T.at(0.46), [[0.08, 0.12, -0.08], [0.14, 0.14, -0.07], [0.2, 0.14, -0.08], [0.245, 0.165, -0.09]], T.r(0.46) * 0.75, 6, 1.6, 0.2);   // 往右的長臂
    branch(T.at(0.68), [[-0.02, 0.2, -0.085], [-0.06, 0.225, -0.08], [-0.085, 0.265, -0.085]], T.r(0.68) * 0.7, 4, 2.8, 0.2);                              // 往左上的枝
    branch(T.at(0.3), [[0.0, 0.1, -0.05], [0.018, 0.125, -0.032]], T.r(0.3) * 0.5, 3, 3.9, 0.15);                                                        // 往前的短刺
    branch(A.at(0.55), [[0.16, 0.185, -0.068], [0.168, 0.215, -0.074]], A.r(0.55) * 0.6, 3, 4.7, 0.15);                                                  // 長臂上翹起的小刺
    branch(T.at(0.24), [[0.03, 0.028, -0.055], [0.085, 0.022, -0.035], [0.13, 0.03, -0.025]], T.r(0.24) * 0.6, 4, 5.5, 0.2);                            // 貼著沙往右前伸的低臂
    // 根：從主幹底部散開，尾端鑽進沙裡
    branch(T.at(0.04), [[-0.19, 0.006, -0.05], [-0.22, -0.006, -0.07]], T.r(0.04) * 0.55, 3, 0.9, 0.1);
    branch(T.at(0.06), [[-0.16, 0.004, 0.02], [-0.18, -0.006, 0.045]], T.r(0.06) * 0.5, 3, 2.2, 0.1);
    branch(T.at(0.12), [[-0.09, 0.004, -0.0], [-0.075, -0.006, 0.02]], T.r(0.12) * 0.45, 3, 3.3, 0.1);
  }
  // ── 粒子水草：同樣的三叢有莖水草、細長的草、前景的苔，全部拆成一顆顆小點 ──
  //   每顆點：跟著水流擺（和實體水草同一個波）＋各自小幅漂動；少數葉尖的點會脫離，慢慢往上漂、變小、消失，再從原處長回來
  const dotMat = () => new THREE.ShaderMaterial({
    uniforms: { uT: U.uT, uSway: swayU.uSway, ...PU },
    vertexShader: `uniform float uT,uSway,uFloat,uPx,uSize,uGain;
attribute vec3 aCol;attribute float aSize,aPh,aFree;varying vec3 vC;varying float vR;
void main(){
 vec3 b=position,p=b;
 float hh=max(b.y-.03,0.)*8.;
 p.x+=sin(uT*1.3+b.x*20.+b.z*13.)*uSway*hh*hh;
 p.z+=cos(uT*1.05+b.x*17.)*uSway*.7*hh*hh;
 float h=clamp((b.y-.03)/.25,0.,1.),sp=.6+fract(aPh*3.7)*.8;
 p+=vec3(sin(uT*.7*sp+aPh),.6*sin(uT*.5*sp+aPh*1.3),cos(uT*.6*sp+aPh*.7))*.0012*uFloat*(.15+h);
 float s=aSize*uSize;
 if(aFree>.5){
  float life=fract(uT*.045*sp+aPh*.159);
  p.y=min(p.y+life*.07,${(WY - 0.006).toFixed(3)});
  p.x+=sin(life*9.+aPh)*.006*life*uFloat;p.z+=cos(life*7.+aPh)*.004*life*uFloat;
  s*=sin(life*3.14159)*1.15;
 }
 vec4 mv=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*mv;
 gl_PointSize=clamp(s*uPx/-mv.z,0.,48.);
 if(s<.00015)gl_Position=vec4(2.,2.,2.,1.);
 vC=aCol*uGain*(.55+.75*h)*(1.+.22*h*sin(uT*1.7+aPh*3.));
}`,
    fragmentShader: `varying vec3 vC;
void main(){vec2 d=gl_PointCoord-.5;float r=dot(d,d);if(r>.25)discard;gl_FragColor=vec4(vC*(1.05-r*1.4),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  function buildPlantDots(rnd, k) {
    const pos = [], col = [], siz = [], ph = [], fr = [], q = new THREE.Quaternion(), e = new THREE.Euler(), d = new V3(), c = new THREE.Color();
    const add = (x, y, z, cc, s, free) => { pos.push(x, y, z); col.push(cc.r, cc.g, cc.b); siz.push(s); ph.push(rnd() * 6.283); fr.push(free ? 1 : 0); };
    const stemC = new THREE.Color(0x5a7a2c);
    // 有莖水草：每一節一顆莖的點，兩片對生的葉各三顆點（葉基到葉尖），頂端偏紅
    for (const [cx, cz, n, hMax] of [[-0.2, -0.1, 16, 0.26], [0.18, -0.105, 18, 0.27], [-0.1, -0.075, 10, 0.18], [0.23, 0.0, 7, 0.14]]) {
      for (let s = 0; s < Math.round(n * k); s++) {
        const x0 = cx + (rnd() - 0.5) * 0.07, z0 = cz + (rnd() - 0.5) * 0.04, y0 = sandY(x0, z0), h = hMax * (0.55 + rnd() * 0.45), lean = (rnd() - 0.5) * 0.4, lz = (rnd() - 0.5) * 0.2;
        const N = Math.floor(h / 0.007);
        for (let i = 0; i < N; i++) {
          const t = i / N, y = y0 + t * h, x = x0 + lean * t * t * h, z = z0 + lz * t * t * h;
          add(x, y, z, stemC, 0.0015, false);
          for (const side of [0, Math.PI]) {
            const yaw = i * 1.571 + side + rnd() * 0.3, Lf = 0.011 + 0.006 * Math.sin(t * 3) + rnd() * 0.003;
            e.set(-0.9 - rnd() * 0.3, yaw, 0, 'YXZ'); q.setFromEuler(e); d.set(0, 1, 0).applyQuaternion(q);
            const red = Math.max(0, t - 0.7) * 2.4;
            c.setRGB(0.04 + 0.32 * red + rnd() * 0.02, 0.15 + 0.12 * t - 0.1 * red + rnd() * 0.05, 0.025 + rnd() * 0.02);
            for (const [f, s2] of [[0.3, 0.0026], [0.62, 0.0029], [0.92, 0.0021]]) add(x + d.x * Lf * f, y + d.y * Lf * f, z + d.z * Lf * f, c, s2 * (0.85 + rnd() * 0.3), f > 0.9 && rnd() < 0.05);
          }
        }
      }
    }
    // 細長的草：沿著草葉往上、越往上越細
    for (let i = 0, NB = Math.round(240 * k); i < NB; i++) {
      const cl = rnd() < 0.5 ? [0.06, -0.01] : rnd() < 0.5 ? [-0.22, -0.02] : [0.16, -0.05];
      const x = cl[0] + (rnd() - 0.5) * 0.12, z = cl[1] + (rnd() - 0.5) * 0.08, h = 0.04 + rnd() * rnd() * 0.12, y0 = sandY(x, z);
      e.set(0, rnd() * 6.28, (rnd() - 0.5) * 0.25); q.setFromEuler(e);
      c.setRGB(0.05 + rnd() * 0.04, 0.2 + rnd() * 0.1, 0.03 + rnd() * 0.02);
      const M = Math.max(4, Math.round(h / 0.012));
      for (let j = 1; j <= M; j++) { const v = j / M; d.set(0, v * h, v * v * 0.18 * h).applyQuaternion(q); add(x + d.x, y0 + d.y, z + d.z, c, 0.0022 * (1 - v * 0.55), j === M && rnd() < 0.06); }
    }
    // 前景的苔：貼著沙的一層點
    for (let i = 0, NC = Math.round(3200 * k); i < NC; i++) {
      let x, z; do { x = (rnd() - 0.5) * (TW - 0.02); z = -0.02 + rnd() * 0.16; } while (z < 0.03 && Math.abs(x + 0.05) < 0.08);
      const s = 0.0012 + rnd() * 0.0016; c.setRGB(0.05 + rnd() * 0.05, 0.2 + rnd() * 0.12, 0.03);
      add(x, sandY(x, z) + s * 0.5, z, c, s * 2.2, false);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(siz, 1)); g.setAttribute('aPh', new THREE.Float32BufferAttribute(ph, 1)); g.setAttribute('aFree', new THREE.Float32BufferAttribute(fr, 1));
    const pts = new THREE.Points(g, dotMat()); pts.frustumCulled = false; plants.add(pts);
  }
  buildPlants();
  // ═══ 孔雀魚：身體（黑鐵的鱗＋虹彩＋一層黏液的清漆）、60 度開扇的尾鰭、背鰭、眼睛 ═══
  const L = 0.03;   // 頭到尾柄 3 公分，加上尾鰭約 5 公分（和茶包差不多）
  const scaleTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const c = cv.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 128);
    for (let r = 0; r < 10; r++) for (let k = 0; k < 34; k++) { const x = k * 15 + (r % 2) * 7.5, y = r * 13 + 6; c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 8, -1.2, 1.2); c.stroke(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(x - 2, y, 5, -1, 1); c.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const finTex = (() => {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 256, 0, 0); g.addColorStop(0, 'rgba(60,50,170,.92)'); g.addColorStop(0.35, 'rgba(90,115,255,.78)'); g.addColorStop(0.8, 'rgba(55,80,220,.62)'); g.addColorStop(1, 'rgba(8,10,34,.85)');
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(8,10,40,.55)'; c.lineWidth = 1.5; for (let i = 0; i <= 24; i++) { c.beginPath(); c.moveTo((i / 24) * 256, 256); c.lineTo((i / 24) * 256, 0); c.stroke(); }
    c.fillStyle = 'rgba(120,255,200,.25)'; c.fillRect(0, 230, 256, 26);   // 尾柄附近一點綠（參考圖）
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  function bodyGeo(fem) {   // 母魚：身體較高、肚子圓，肚子後段有一塊深色的孕斑
    const NS = 30, NC = 18, pos = [], uv = [], at = [], col = [], idx = [];
    for (let i = 0; i <= NS; i++) {
      const t = i / NS, x = L * (0.35 - t);
      let h = t < 0.3 ? 0.0012 + 0.0083 * Math.sin((t / 0.3) * Math.PI / 2) ** 0.7 : 0.0095 - ((t - 0.3) / 0.7) * 0.006;
      if (fem) h *= 1 + 0.28 * Math.sin(Math.min(1, t / 0.75) * Math.PI);
      const w = h * (fem ? 0.68 : 0.6), yc = -0.0007 * Math.sin(Math.PI * t) - (fem ? 0.0012 * Math.sin(Math.min(1, t / 0.75) * Math.PI) : 0);
      for (let j = 0; j <= NC; j++) {
        const a = (j / NC) * Math.PI * 2, ca = Math.cos(a);
        pos.push(x, yc + ca * (h / 2) * (ca < 0 ? (fem ? 1.3 : 1.08) : 1), Math.sin(a) * (w / 2)); uv.push(t * 2.2, j / NC); at.push(t);
        const head = t < 0.27 ? 0.35 + t * 1.5 : 1, belly = ca < -0.3 ? 1.35 : 1, spot = fem && t > 0.36 && t < 0.56 && ca < -0.35 ? 0.3 : 1, v = head * belly * spot; col.push(v, v, v);
      }
    }
    for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) { const a = i * (NC + 1) + j, b = a + NC + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function tailGeo(fem) {   // 公魚：開扇，開角 = P.fan 度；母魚：小而圓的尾鰭
    const NR = 8, NJ = 18, R = fem ? 0.011 : 0.022, fan = THREE.MathUtils.degToRad(fem ? Math.min(P.fan, 45) : P.fan), x0 = -0.65 * L, pos = [], uv = [], at = [], idx = [];
    for (let i = 0; i <= NR; i++) for (let j = 0; j <= NJ; j++) {
      const r = (i / NR) * R, a = Math.PI + (j / NJ - 0.5) * fan, y0 = (j / NJ - 0.5) * 0.0032 * (1 - i / NR);
      pos.push(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r, 0); uv.push(j / NJ, i / NR); at.push(1 + (r / R) * 0.9);
    }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NJ; j++) { const a = i * (NJ + 1) + j, b = a + NJ + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function dorsalGeo() {
    const pos = [], uv = [], at = [], idx = [], N = 6;
    for (let i = 0; i <= N; i++) { const t = 0.42 + (i / N) * 0.36, x = L * (0.35 - t), h = t < 0.3 ? 0.009 : 0.0095 - ((t - 0.3) / 0.7) * 0.006; pos.push(x, h / 2 - 0.0005, 0, x - 0.006 - (i / N) * 0.004, h / 2 + 0.004 + (i / N) * 0.0045, 0); uv.push(i / N, 0, i / N, 1); at.push(t, t + 0.15); }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const BODY = bodyGeo(false), BODY_F = bodyGeo(true), DORSAL = dorsalGeo(); let TAIL = tailGeo(false), TAIL_F = tailGeo(true);
  // 眼睛：像日晷那隻鳥，只是一顆貼在頭側的小圓黑點（沒有眼白、沒有反光）
  const EYE = new THREE.SphereGeometry(0.00085, 12, 8);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x040405, roughness: 0.65, metalness: 0 });
  // 擺尾：身體從頭到尾越擺越大，尾鰭接著同一個波，再加一點旗子般的波紋
  const bend = (m, u, fin) => { m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u, U);
    sh.vertexShader = 'uniform float uPh,uAmp,uT;attribute float aT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
 float wv=sin(uPh-aT*4.6)*uAmp*(.12+aT*aT*1.25);transformed.z+=wv;` + (fin ? `
 transformed.z+=sin(uT*7.+aT*9.+position.y*600.)*.0007*max(aT-1.,0.)*uAmp/.0015;` : ''));
  }; return m; };
  const fish = [];
  function makeFish(i) {
    const rnd = mulberry(100 + i * 13), fem = i % 2 === 1;
    const u = { uPh: { value: rnd() * 6 }, uAmp: { value: 0.0012 } };
    const bodyMat = bend(new THREE.MeshPhysicalMaterial({ color: fem ? P.fbody : P.body, vertexColors: true, map: scaleTex, metalness: fem ? 0.35 : 0.55, roughness: fem ? 0.4 : 0.32, iridescence: P.irid * (fem ? 0.4 : 1), iridescenceIOR: 1.6, iridescenceThicknessRange: [380, 480], sheen: 1, sheenColor: new THREE.Color(0x2a4dff), sheenRoughness: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.12, envMapIntensity: ENVK }), u, false);
    const finMat = bend(new THREE.MeshPhysicalMaterial({ color: fem ? P.ftail : P.tail, map: finTex, transparent: true, opacity: fem ? 0.8 : 1, side: THREE.DoubleSide, roughness: 0.35, metalness: 0.1, iridescence: P.irid * (fem ? 0.25 : 0.6), iridescenceIOR: 1.5, depthWrite: false, envMapIntensity: ENVK }), u, true);
    const g = new THREE.Group(); g.rotation.order = 'YZX';
    const body = new THREE.Mesh(fem ? BODY_F : BODY, bodyMat); body.castShadow = true;
    const tail = new THREE.Mesh(fem ? TAIL_F : TAIL, finMat), dors = new THREE.Mesh(DORSAL, finMat);
    if (fem) dors.scale.set(0.75, 0.6, 1); tail.renderOrder = dors.renderOrder = 1;
    g.add(body, tail, dors);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(EYE, eyeMat); e.position.set(L * 0.262, 0.001, s * (fem ? 0.002 : 0.00165)); e.scale.set(1, 1, 0.45); g.add(e); }
    const F = { i, fem, k: fem ? 1.25 : 1, g, u, bodyMat, finMat, tail, pos: new V3((rnd() - 0.5) * 0.4, 0.12 + rnd() * 0.15, (rnd() - 0.5) * 0.16), dir: new V3(rnd() - 0.5, 0, rnd() - 0.5).normalize(), sp: 0.03, target: new V3(), tT: 0, mode: 'wander', mT: 2 + rnd() * 4, panic: 0, roll: 0, food: null, rnd };
    pickT(F); tank.add(g); fish.push(F); envMats.push(bodyMat, finMat); return F;
  }
  const BOUND = { x: TW / 2 - 0.035, z: TD / 2 - 0.03, top: WY - 0.02 };
  function pickT(F) { const x = (F.rnd() - 0.5) * 2 * BOUND.x, z = (F.rnd() - 0.5) * 2 * BOUND.z, lo = sandY(x, z) + 0.03; F.target.set(x, lo + F.rnd() * (BOUND.top - lo), z); F.tT = 3 + F.rnd() * 5; }
  for (let i = 0; i < P.count; i++) makeFish(i);
  // ── 水中的小點：碰到魚的頭會黏著，魚停下來時慢慢掉到底 ──
  const dotTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.beginPath(); c.arc(16, 16, 15, 0, 6.283); c.fill(); return new THREE.CanvasTexture(cv); })();
  let specks = null, sp = [];
  function buildSpecks() {
    const N = Math.round(P.specks); sp = [];
    const pos = new Float32Array(Math.max(1, N) * 3);
    for (let i = 0; i < N; i++) sp.push({ p: new V3((Math.random() - 0.5) * (TW - 0.02), 0, (Math.random() - 0.5) * (TD - 0.02)), s: 0, f: null, off: new V3(), t: Math.random() * 10 }), sp[i].p.y = sandY(sp[i].p.x, sp[i].p.z) + 0.01 + Math.random() * (WY - 0.06);
    specks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ size: 0.0011, map: dotTex, alphaTest: 0.5, color: 0xe8efe8, transparent: true, opacity: 0.8 }));
    specks.frustumCulled = false; tank.add(specks);
  }
  buildSpecks();
  // ── 飼料：從水面上方撒下，進水後散開、慢慢沉，魚會游過去吃 ──
  const FOODMAX = 500, foodPos = new Float32Array(FOODMAX * 3), food = [];
  const foodPts = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(foodPos, 3)), new THREE.PointsMaterial({ size: 0.0024, map: dotTex, alphaTest: 0.5, color: 0xc8742e }));
  foodPts.frustumCulled = false; tank.add(foodPts);
  // 一次最多 3 把：水裡還有飼料的那幾把都算，吃完或沉底消失後才能再撒
  const HANDMAX = 3; let handId = 0;
  const handsInWater = () => new Set(food.map((f) => f.b)).size;
  function sprinkle(x, z) {
    if (handsInWater() >= HANDMAX) return false;
    const n = Math.round(36 * P.food), b = ++handId;
    for (let i = 0; i < n && food.length < FOODMAX; i++) { const a = Math.random() * 6.283, r = Math.random() * 0.025; food.push({ b, p: new V3(x + Math.cos(a) * r, WY + 0.05 + Math.random() * 0.04, z + Math.sin(a) * r), v: new V3(0, -0.05 - Math.random() * 0.05, 0), ph: 0, life: 50 }); }
    return true;
  }

  const tmp = new V3(), tmp2 = new V3(), up = new V3(0, 1, 0);
  function updateFish(dt) {
    const sz = P.size;
    for (const F of fish) {
      F.mT -= dt; F.tT -= dt; F.panic = Math.max(0, F.panic - dt);
      // 有飼料就去吃（最近的一顆）
      F.food = null; let best = 0.5;
      for (const f of food) if (f.ph > 0) { const d = f.p.distanceTo(F.pos); if (d < best) { best = d; F.food = f; } }
      const sx = F.fem ? 0.85 : 1; let want = 0.035 * P.speed * sx;
      if (F.panic > 0) { want = 0.16 * P.speed; }
      else if (F.food) { F.target.copy(F.food.p); want = 0.07 * P.speed; F.mode = 'food'; }
      else {
        if (F.mT < 0) {   // 換個心情：閒晃／停住／去找配對的那一隻
          const r = F.rnd(); F.mode = r < 0.25 ? 'pause' : r < (F.fem ? 0.4 : 0.7) ? 'pair' : 'wander'; F.mT = F.mode === 'pause' ? 1.5 + F.rnd() * 2 : 3 + F.rnd() * 5; if (F.mode === 'wander') pickT(F);
        }
        if (F.mode === 'food') { F.mode = 'wander'; pickT(F); }
        if (F.mode === 'pause') want = 0.004;
        else if (F.mode === 'pair') { const mate = fish[F.i ^ 1]; if (mate) { tmp.set(0, 0, 0.014 * sz * (F.i % 2 ? 1 : -1)).applyAxisAngle(up, mate.g.rotation.y); F.target.copy(mate.pos).add(tmp); want = 0.05 * P.speed * sx; } }
        else if (F.tT < 0 || F.pos.distanceTo(F.target) < 0.03) pickT(F);
      }
      // 方向：朝目標＋避開彼此＋避開玻璃、沙、水面
      const des = tmp.subVectors(F.target, F.pos);
      if (des.lengthSq() > 1e-8) des.normalize(); else des.copy(F.dir);
      for (const o of fish) if (o !== F) { tmp2.subVectors(F.pos, o.pos); const d = tmp2.length(); if (d < 0.025 * sz && d > 1e-5) des.addScaledVector(tmp2.normalize(), (0.025 * sz - d) * 40); }
      const ny = sandY(F.pos.x, F.pos.z);
      if (F.pos.x > BOUND.x - 0.02) des.x -= (F.pos.x - BOUND.x + 0.02) * 60; if (F.pos.x < -BOUND.x + 0.02) des.x += (-BOUND.x + 0.02 - F.pos.x) * 60;
      if (F.pos.z > BOUND.z - 0.02) des.z -= (F.pos.z - BOUND.z + 0.02) * 60; if (F.pos.z < -BOUND.z + 0.02) des.z += (-BOUND.z + 0.02 - F.pos.z) * 60;
      if (F.pos.y < ny + 0.03) des.y += (ny + 0.03 - F.pos.y) * 60; if (F.pos.y > BOUND.top) des.y -= (F.pos.y - BOUND.top) * 60;
      des.y *= 0.6; if (des.lengthSq() > 1e-8) des.normalize();
      const turn = (F.panic > 0 ? 7 : 2.6) * dt;
      const yaw0 = Math.atan2(-F.dir.z, F.dir.x);
      F.dir.lerp(des, Math.min(1, turn)).normalize();
      if (want > 0.01 && Math.abs(F.dir.y) > 0.6) { F.dir.y *= 0.9; F.dir.normalize(); }
      F.sp += (want - F.sp) * Math.min(1, dt * (F.panic > 0 ? 6 : 1.5));
      F.pos.addScaledVector(F.dir, F.sp * dt);
      F.pos.x = THREE.MathUtils.clamp(F.pos.x, -BOUND.x, BOUND.x); F.pos.z = THREE.MathUtils.clamp(F.pos.z, -BOUND.z, BOUND.z); F.pos.y = THREE.MathUtils.clamp(F.pos.y, ny + 0.015, BOUND.top);
      // 吃
      if (F.food) { tmp2.set(L * 0.35 * sz, 0, 0).applyEuler(F.g.rotation).add(F.pos); if (tmp2.distanceTo(F.food.p) < 0.008 * sz) { F.food.life = 0; F.u.uPh.value += 2; } }
      // 擺尾與姿勢
      F.u.uPh.value += dt * (7 + F.sp * 160); F.u.uAmp.value = Math.min(0.0035, 0.0007 + F.sp * 0.024);
      const yaw = Math.atan2(-F.dir.z, F.dir.x); let dy = yaw - yaw0; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      F.roll += (THREE.MathUtils.clamp(-dy / Math.max(dt, 1e-3) * 0.08, -0.5, 0.5) - F.roll) * Math.min(1, dt * 5);
      F.g.position.copy(F.pos); F.g.rotation.set(F.roll, yaw, Math.asin(THREE.MathUtils.clamp(F.dir.y, -1, 1)) * 0.8); F.g.scale.setScalar(sz * F.k);
    }
  }
  function updateSpecks(dt, T) {
    const a = specks.geometry.attributes.position.array;
    sp.forEach((s, i) => {
      if (s.s === 0) {   // 飄著
        s.p.x += Math.sin(T * 0.21 + i) * 0.0009 * dt; s.p.z += Math.cos(T * 0.17 + i * 1.7) * 0.0009 * dt; s.p.y += Math.sin(T * 0.13 + i * 2.3) * 0.0006 * dt;
        for (const F of fish) { tmp.set(L * 0.3 * P.size, 0, 0).applyEuler(F.g.rotation).add(F.pos); if (tmp.distanceToSquared(s.p) < (0.0045 * P.size) ** 2) { s.s = 1; s.f = F; s.off.subVectors(s.p, F.pos); s.t = 0; break; } }
      } else if (s.s === 1) {   // 黏在黑鐵的頭上，魚停下來就掉
        s.p.copy(s.f.pos).add(s.off); s.t += dt; if (s.f.sp < 0.012 || s.t > 6) { s.s = 2; s.t = 0; }
      } else if (s.s === 2) {   // 緩緩掉到底部
        s.p.y -= dt * 0.012; s.p.x += Math.sin(T + i) * 0.001 * dt; const fl = sandY(s.p.x, s.p.z) + 0.001; if (s.p.y <= fl) { s.p.y = fl; s.s = 3; s.t = 8 + Math.random() * 10; }
      } else { s.t -= dt; if (s.t < 0) { s.p.set((Math.random() - 0.5) * (TW - 0.02), 0, (Math.random() - 0.5) * (TD - 0.02)); s.p.y = sandY(s.p.x, s.p.z) + 0.03 + Math.random() * (WY - 0.08); s.s = 0; } }
      a[i * 3] = s.p.x; a[i * 3 + 1] = s.p.y; a[i * 3 + 2] = s.p.z;
    });
    specks.geometry.attributes.position.needsUpdate = true;
  }
  function updateFood(dt, T) {
    for (let i = food.length - 1; i >= 0; i--) {
      const f = food[i];
      if (f.ph === 0) { f.v.y -= 9.8 * dt * 0.3; f.p.addScaledVector(f.v, dt); if (f.p.y < WY) { f.ph = 1; f.v.set((Math.random() - 0.5) * 0.05, -0.004, (Math.random() - 0.5) * 0.05); } }
      else if (f.ph === 1) { f.v.x *= 1 - dt * 0.8; f.v.z *= 1 - dt * 0.8; f.v.y += (-0.006 - f.v.y) * dt * 2; f.p.addScaledVector(f.v, dt); f.p.x += Math.sin(T * 1.3 + i) * 0.002 * dt; f.p.x = THREE.MathUtils.clamp(f.p.x, -TW / 2 + 0.004, TW / 2 - 0.004); f.p.z = THREE.MathUtils.clamp(f.p.z, -TD / 2 + 0.004, TD / 2 - 0.004); const fl = sandY(f.p.x, f.p.z) + 0.0015; if (f.p.y < fl) { f.p.y = fl; f.ph = 2; } }
      f.life -= dt; if (f.life <= 0) food.splice(i, 1);
    }
    food.forEach((f, i) => foodPos.set([f.p.x, f.p.y, f.p.z], i * 3));
    foodPts.geometry.setDrawRange(0, food.length); foodPts.geometry.attributes.position.needsUpdate = true;
  }

  // ── 流木低解析度：流木單獨畫成一張小圖（每格固定約 woodmm 公釐、跟著木頭，不隨鏡頭遠近改變），再放大貼回來 ──
  //   作品群組裡留一份同樣的流木網格：近看時只投影、能被點到（不畫顏色）；遠到一格小於 2 個像素時直接畫它，不做像素
  //   小圖在一片面的 onBeforeRender 裡畫（和 three 的 Reflector 同一種做法），流木的燈照「抄」場景裡的燈，所以世界和獨立頁都能用
  const woodMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const ghostMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const woodMain = woodGeos.map((g) => { const m = new THREE.Mesh(g, woodMat);   // 一開始直接畫（和 woodQ.visible = false 一致）
    m.castShadow = m.receiveShadow = true; plants.add(m); return m; });
  const woodScene = new THREE.Scene(), woodRoot = new THREE.Group(); woodRoot.matrixAutoUpdate = false; woodScene.add(woodRoot);
  for (const g of woodGeos) woodRoot.add(new THREE.Mesh(g, woodMat));
  const woodBox = new THREE.Box3(); for (const g of woodGeos) { g.computeBoundingBox(); woodBox.union(g.boundingBox); }
  const WOOD_C = woodBox.getCenter(new V3()), WOOD_MINPX = 2;
  const woodRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false });
  woodRT.depthTexture = new THREE.DepthTexture(2, 2);
  const QU = { tC: { value: woodRT.texture }, tD: { value: woodRT.depthTexture }, uRes: { value: new THREE.Vector2(1, 1) }, uLow: { value: new THREE.Vector2(1, 1) }, uTex: { value: new THREE.Vector2(1, 1) }, uGrid: { value: P.woodgrid }, uRect: { value: new THREE.Vector4(-1, -1, 1, 1) } };
  const woodQ = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: QU,
    // 只畫流木在螢幕上的那一塊（uRect），不用整個畫面都跑一次
    vertexShader: 'uniform vec4 uRect;void main(){gl_Position=vec4(mix(uRect.xy,uRect.zw,position.xy*.5+.5),0.,1.);}',
    fragmentShader: `uniform sampler2D tC,tD;uniform vec2 uRes,uLow,uTex;uniform float uGrid;
void main(){
 vec2 q=gl_FragCoord.xy/uRes*uLow,tx=1./uTex,uv=(floor(q)+.5)*tx;
 vec4 c=texture2D(tC,uv);if(c.a<.5)discard;
 vec2 cell=fract(q),e=fwidth(q);float edge=1.-min(step(e.x,cell.x),step(e.y,cell.y));
 gl_FragColor=vec4(c.rgb/max(c.a,.001)*(1.-uGrid*edge),1.);
 gl_FragDepth=texture2D(tD,uv).x;
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  }));
  woodQ.frustumCulled = false; woodQ.renderOrder = -1; woodQ.raycast = () => {}; woodQ.visible = false; group.add(woodQ);
  let woodPx = 0, proxies = null, envTex = null;
  const dbs = new THREE.Vector2(), cc = new THREE.Color(), corner = new V3(), m4 = new THREE.Matrix4();
  function setWoodPx(px) {   // px < 2：直接畫網格
    const pix = px >= WOOD_MINPX;
    if (pix !== woodQ.visible) { woodQ.visible = pix; for (const m of woodMain) m.material = pix ? ghostMat : woodMat; }
    woodPx = px;
  }
  function syncLights(scene) {
    if (!proxies) {
      proxies = [];
      scene.traverse((o) => {
        if (!o.isLight) return;
        for (let p = o; p; p = p.parent) if (p === group) return;
        const c = o.isDirectionalLight ? new THREE.DirectionalLight() : o.isHemisphereLight ? new THREE.HemisphereLight() : o.isAmbientLight ? new THREE.AmbientLight() : null;
        if (!c) return;
        woodScene.add(c); if (c.target) woodScene.add(c.target); proxies.push([o, c]);
      });
    }
    for (const [o, c] of proxies) {
      c.visible = o.visible; c.intensity = o.intensity; c.color.copy(o.color); if (c.groundColor) c.groundColor.copy(o.groundColor);
      c.position.setFromMatrixPosition(o.matrixWorld); if (c.target) { c.target.position.setFromMatrixPosition(o.target.matrixWorld); c.target.updateMatrixWorld(); }
    }
    woodScene.environment = scene.environment; woodScene.environmentIntensity = scene.environmentIntensity ?? 1;
  }
  woodQ.onBeforeRender = (renderer, scene, camera) => {
    const rt0 = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), xr = renderer.xr.enabled, sa = renderer.shadowMap.autoUpdate;
    renderer.getClearColor(cc); renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false;
    // 世界沒有環境反射：做一張小房間的反射給玻璃、水面、魚（只做一次）
    if (!scene.environment && !envTex) {
      const pm = new THREE.PMREMGenerator(renderer); envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
      for (const m of envMats) { m.envMap = envTex; m.needsUpdate = true; }
    }
    syncLights(scene);
    woodRoot.matrix.copy(plants.matrixWorld); woodRoot.matrixWorldNeedsUpdate = true;
    renderer.getDrawingBufferSize(dbs);
    const w0 = Math.ceil(dbs.x / WOOD_MINPX), h0 = Math.ceil(dbs.y / WOOD_MINPX);
    if (woodRT.width !== w0 || woodRT.height !== h0) { woodRT.setSize(w0, h0); QU.uTex.value.set(w0, h0); }
    const w = Math.ceil(dbs.x / woodPx), h = Math.ceil(dbs.y / woodPx);
    woodRT.viewport.set(0, 0, w, h); woodRT.scissor.set(0, 0, w, h); QU.uLow.value.set(w, h); QU.uRes.value.copy(dbs);
    // 流木在螢幕上的範圍（多留一格）；有角落跑到鏡頭後面就整個畫面
    m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(plants.matrixWorld);
    let x0 = 1, y0 = 1, x1 = -1, y1 = -1, behind = false;
    for (let k = 0; k < 8; k++) {
      corner.set(k & 1 ? woodBox.max.x : woodBox.min.x, k & 2 ? woodBox.max.y : woodBox.min.y, k & 4 ? woodBox.max.z : woodBox.min.z);
      const e = m4.elements, cw = e[3] * corner.x + e[7] * corner.y + e[11] * corner.z + e[15];
      if (cw <= 0.0001) { behind = true; break; }
      corner.applyMatrix4(m4); x0 = Math.min(x0, corner.x); y0 = Math.min(y0, corner.y); x1 = Math.max(x1, corner.x); y1 = Math.max(y1, corner.y);
    }
    const mx = (4 * woodPx) / dbs.x, my = (4 * woodPx) / dbs.y;
    if (behind) QU.uRect.value.set(-1, -1, 1, 1);
    else QU.uRect.value.set(Math.max(-1, x0 - mx), Math.max(-1, y0 - my), Math.min(1, x1 + mx), Math.min(1, y1 + my));
    renderer.setRenderTarget(woodRT); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, false);
    renderer.render(woodScene, camera);
    renderer.setRenderTarget(rt0); renderer.setClearColor(cc, ca); renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = sa;
  };

  // ── 每幀 ──
  let T = 0;
  const wc = new V3();
  function update(dt, camera, pointScale) {
    T += dt; U.uT.value = reduce ? 0 : T;
    PU.uPx.value = pointScale * scale;
    const ps = scale / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));   // PointsMaterial 的 size 換成世界大小
    specks.material.size = 0.0011 * ps; foodPts.material.size = 0.0024 * ps;
    updateFish(dt); updateSpecks(dt, T); updateFood(dt, T);
    // 一格木頭在螢幕上是幾個像素
    const d = camera.position.distanceTo(plants.localToWorld(wc.copy(WOOD_C)));
    setWoodPx(THREE.MathUtils.clamp(Math.round((P.woodmm / 1000) * scale * pointScale / Math.max(d, 1e-4)), 0, 96));
  }
  // 天色（世界裡）：粒子水草、小點、飼料不受燈照，跟著亮暗
  const speckCol = new THREE.Color(0xe8efe8), foodCol = new THREE.Color(0xc8742e);
  function setLight(k) { PU.uGain.value = 1.1 * k; specks.material.color.copy(speckCol).multiplyScalar(k); foodPts.material.color.copy(foodCol).multiplyScalar(k); }
  // 點魚缸：魚從那條視線往外逃（ray 是魚缸座標）
  function scatter(ray) {
    const c = new V3();
    for (const F of fish) { ray.closestPointToPoint(F.pos, c); tmp.subVectors(F.pos, c); const d = tmp.length(); if (d < 0.18) { F.panic = 1.0 + Math.random() * 0.6; F.dir.copy(tmp.normalize()).add(new V3((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6)).normalize(); F.mode = 'wander'; pickT(F); } }
  }
  const tankBox = new THREE.Box3(new V3(-TW / 2, 0, -TD / 2), new V3(TW / 2, TH, TD / 2));
  function dispose() {
    group.traverse((o) => { if (o.geometry) o.geometry.dispose(); const ms = o.material ? [].concat(o.material) : []; for (const m of ms) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } });
    woodMat.dispose(); woodRT.dispose(); woodRT.depthTexture.dispose(); if (envTex) envTex.dispose();
  }
  return {
    group, tank, U, P, fish, scale, reduce, tankBox, HANDMAX, update, setLight, sprinkle, scatter, handsInWater, dispose,
    toWorld: (a) => tank.localToWorld(new V3(...a)),
    info: () => ({ woodPx, fish: fish.length, female: fish.filter((F) => F.fem).length, food: food.length, hands: handsInWater() }),
  };
}
