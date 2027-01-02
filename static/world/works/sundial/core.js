// 日晷 · 本體（不碰 DOM 介面；獨立頁和世界共用）
//   const sd = createSundial(THREE, { world, coarse, aniso, sunrise, beamFar });
//   sd.group：整座島（地面、岩壁、日晷、邊樹與鳥、早餐、熱力旗⋯），座標單位是作品自己的（島半徑 R = 90）
//   每幀：const hour = sd.step(dt)（段落的時間軸；回傳這一刻該是幾點）→ 依時間算好太陽 → sd.light(sunDir) → sd.update(dt, camera, hour)
//   sd.setStage(0 閒置 | 1 朝 | 2 朝 2 | 3 朝 3 | 4 午 | 5 午 2 | 6 午 3 | 7 夕 | 8 夕 2 | 9 夕 3)；sd.views[key](寬高比) 回傳各段的鏡頭（作品座標）
//   夕專用的東西（大橘子、雲上的畫、草地上的人、彩蠟球的影子）在 dusk.js
// 原文與配樂在 ui.js。
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sunDir, sunriseHour } from '../../sun.js?v=__BUILD__';
import { createDusk, CUT, CODE, WAX_G, WAX_AT, DUSK_UNI, DUSK_GROUND, LAVA } from './dusk.js?v=__BUILD__';

export const R = 90, DIAL = 40, DRUM = 42, TILE_OUT = 60, STONE_OUT = 74, TOP = 2.4, TILE = 2.4;
export const DONE = Math.PI * 2 + 3;

export function createSundial(THREE, opts = {}) {
  const world = !!opts.world;
  const coarse = opts.coarse ?? (matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const aniso = opts.aniso || 8;
  // 今天的日出時刻與方位（高雄真實的太陽，sun.js）：朝的時間軸都從日出算起，光線從日出的方位射來
  const SR = opts.sunriseHour ?? sunriseHour();
  const sunrise = new THREE.Vector3(...sunDir(SR + .05)).setY(0).normalize();
  // 日落：時刻和日出對稱；f 是日落的方向（水平）。夕的鏡頭坐在島的另一側，所以太陽正對著我
  const SS = 24 - SR, f = new THREE.Vector3(...sunDir(SS - .05)).setY(0).normalize();
  const group = new THREE.Group();
  const P = {
    count: opts.count || (coarse ? 20000 : 30000), // 旗子數量（手機 2 萬）
    flagSize: 2.3, wind: 0.15, windDir: 40, gustSpeed: 0.8, flutter: 0.4, iri: 1.75, alpha: 0.44,
    poleGlow: 0.3, sweepSec: 27, gnomonH: 27, gnomonT: 1.5, sheen: 1.0,
    fluor: 1.0, // 朝 2、朝 3：旗桿發出的黃色螢光
  };
  const U = {
    time: { value: 0 }, sunDir: { value: new THREE.Vector3(1, 0, 0) }, sunCol: { value: new THREE.Color(1, .7, .4) },
    sky: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, day: { value: 0 }, dusk: { value: 0 },
    sweep: { value: 0 }, cold: { value: 1 }, camL: { value: new THREE.Vector3(0, 50, 100) },
    // 午：noon 進入正午的程度、open 旗布轉開的進度（見 NOON_T）、heat 桿子的溫度（0 黃、1 紅、2 白）、over 熱從桿底溢出、snow 陽光像雪落下、fuzz 破音的顆粒
    noon: { value: 0 }, open: { value: 0 }, heat: { value: 0 }, over: { value: 0 }, snow: { value: 0 }, fuzz: { value: 0 }, hide: { value: 0 }, hero: { value: -1 },
    // 夕：eve 進入黃昏的程度、lava 旗桿變成橘子汁、paint 夕 3 的畫；wax 彩蠟球的巨影（見 dusk.js）、sh 影子的方向；seat 坐的地方與面向、clr 那附近不插旗的橢圓；code／head 寫下的 0 與 1
    eve: { value: 0 }, lava: { value: 0 }, paint: { value: 0 }, wax: { value: new THREE.Vector4(-90, 0, 0, 0) }, sh: { value: new THREE.Vector2(-f.x, -f.z) }, tail: { value: -200 },
    seat: { value: new THREE.Vector4(0, 0, f.x, f.z) }, clr: { value: new THREE.Vector4(0, 0, 1, 1) }, code: { value: null }, codeN: { value: new THREE.Vector2(CODE.w, 1) }, head: { value: 0 },
    // 風吹了多遠、旗布擺到哪（累加的；風向、風力會變的時候才不會跳）
    flow: { value: new THREE.Vector2() }, flap: { value: 0 },
  };
  const GRID = 1.6;   // 午的旗子排成正方形的格子，間隔全都一樣；熱烤出的圓半徑是一半，邊剛好相碰

  const GLSL_NOISE = `
  float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
    return mix(mix(h21(i),h21(i+vec2(1,0)),u.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x), u.y); }
  float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=.5; } return s; }
  `;

  // ───────── 島：地面（草地 → 石地縫隙 → 磁磚 → 日晷） ─────────
  function rand(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const rnd = rand(20260228);

  function groundTexture() {
    const N = coarse || world ? 2048 : 4096, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), s = N / (2 * R), C = N / 2;
    const P2 = (x, z) => [C + x * s, C + z * s];
    // 草地底
    g.fillStyle = '#56703a'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 26; i++) { // 枯黃片
      const a = rnd() * Math.PI * 2, r = STONE_OUT + 3 + rnd() * 14, [x, y] = P2(Math.cos(a) * r, Math.sin(a) * r);
      const gr = g.createRadialGradient(x, y, 0, x, y, (3 + rnd() * 7) * s);
      gr.addColorStop(0, 'rgba(160,150,80,.5)'); gr.addColorStop(1, 'rgba(160,150,80,0)'); g.fillStyle = gr; g.fillRect(x - 12 * s, y - 12 * s, 24 * s, 24 * s);
    }
    for (let i = 0; i < N * 40; i++) {
      const x = rnd() * N, y = rnd() * N;
      g.fillStyle = `hsl(${70 + rnd() * 40},${30 + rnd() * 30}%,${22 + rnd() * 26}%)`;
      g.fillRect(x, y, 1 + rnd() * 1.2, 2 + rnd() * 3);
    }
    // 石地（不規則的石板與裂縫）
    g.save(); g.beginPath(); g.arc(C, C, STONE_OUT * s, 0, 7); g.arc(C, C, TILE_OUT * s, 0, 7, true); g.clip();
    g.fillStyle = '#8b8880'; g.fillRect(0, 0, N, N);
    for (let r0 = TILE_OUT; r0 < STONE_OUT; r0 += 4.6) {
      const r1 = Math.min(STONE_OUT + 1, r0 + 4.6), n = Math.floor((2 * Math.PI * r0) / (4 + rnd() * 2));
      let a0 = rnd();
      for (let k = 0; k < n; k++) {
        const a1 = a0 + (Math.PI * 2) / n * (0.7 + rnd() * 0.6);
        g.beginPath();
        g.moveTo(...P2(Math.cos(a0) * r0, Math.sin(a0) * r0)); g.lineTo(...P2(Math.cos(a1) * r0, Math.sin(a1) * r0));
        g.lineTo(...P2(Math.cos(a1) * r1, Math.sin(a1) * r1)); g.lineTo(...P2(Math.cos(a0) * r1, Math.sin(a0) * r1)); g.closePath();
        const l = 46 + rnd() * 14; g.fillStyle = `hsl(${30 + rnd() * 20},${4 + rnd() * 6}%,${l}%)`; g.fill();
        g.strokeStyle = 'rgba(48,46,38,.7)'; g.lineWidth = 0.1 * s; g.stroke();
        a0 = a1;
      }
    }
    for (let i = 0; i < 900; i++) { // 斑點
      const a = rnd() * 7, r = TILE_OUT + rnd() * (STONE_OUT - TILE_OUT), [x, y] = P2(Math.cos(a) * r, Math.sin(a) * r);
      g.fillStyle = `rgba(${rnd() < .5 ? '255,255,240' : '30,30,25'},${.05 + rnd() * .1})`; g.beginPath(); g.arc(x, y, (0.2 + rnd() * 0.8) * s, 0, 7); g.fill();
    }
    for (let i = 0; i < 160; i++) { // 縫隙裡的小草
      let a = rnd() * 7, r = TILE_OUT + rnd() * (STONE_OUT - TILE_OUT);
      g.strokeStyle = 'rgba(25,22,18,.9)'; g.lineWidth = 0.1 * s; g.beginPath(); g.moveTo(...P2(Math.cos(a) * r, Math.sin(a) * r));
      for (let k = 0; k < 6; k++) { a += (rnd() - .5) * 0.04; r += (rnd() - .5) * 1.6; const p = P2(Math.cos(a) * r, Math.sin(a) * r); g.lineTo(...p); if (rnd() < .5) { g.fillStyle = `hsl(${85 + rnd() * 30},45%,${28 + rnd() * 15}%)`; g.fillRect(p[0], p[1], 0.35 * s, 0.35 * s); } }
      g.stroke();
    }
    g.restore();
    // 磁磚
    g.save(); g.beginPath(); g.arc(C, C, TILE_OUT * s, 0, 7); g.clip();
    for (let x = -TILE_OUT; x < TILE_OUT; x += TILE) for (let z = -TILE_OUT; z < TILE_OUT; z += TILE) {
      const v = rnd(), l = 64 + v * 12, [px, py] = P2(x, z);
      g.fillStyle = `hsl(${32 + rnd() * 10},${8 + rnd() * 8}%,${l}%)`; g.fillRect(px, py, TILE * s, TILE * s);
      if (rnd() < .3) { g.fillStyle = 'rgba(60,55,45,.12)'; g.fillRect(px + rnd() * TILE * s * .5, py + rnd() * TILE * s * .5, TILE * s * .4, TILE * s * .3); }
    }
    g.strokeStyle = 'rgba(88,80,68,.65)'; g.lineWidth = 0.08 * s; g.beginPath();
    for (let x = -TILE_OUT; x <= TILE_OUT; x += TILE) { g.moveTo(...P2(x, -TILE_OUT)); g.lineTo(...P2(x, TILE_OUT)); }
    for (let z = -TILE_OUT; z <= TILE_OUT; z += TILE) { g.moveTo(...P2(-TILE_OUT, z)); g.lineTo(...P2(TILE_OUT, z)); }
    g.stroke();
    g.strokeStyle = 'rgba(50,46,40,.9)'; g.lineWidth = 0.5 * s; g.beginPath(); g.arc(C, C, TILE_OUT * s, 0, 7); g.stroke();
    g.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    return t;
  }

  // 遠看：旗子小到看不見時，插了旗的地面連成一片會隨風閃動的珠光（近看就交給真的旗子）
  // 晷針的影子：世界沒有開陰影貼圖，所以直接算——晷針是 x = 0 平面上的三角板，
  // 從地面（或日晷盤、旗子）往太陽打一條線，碰到三角板就是在影子裡；離晷針越遠邊緣越柔。
  // 獨立頁有真的陰影（還有邊樹、鳥的影子），所以只在世界裡打開（opts.fakeShadow）。
  const shadowU = { uGn: { value: new THREE.Vector4(DIAL * .1, -DIAL * .9, P.gnomonH, TOP) }, uShadowOn: { value: opts.fakeShadow ?? world ? 1 : 0 }, uNoon: U.noon };
  const SHADOW_GLSL = `
    uniform vec4 uGn; uniform float uShadowOn, uNoon;
    // 正午：太陽剛好在三角板的平面上，影子是板子的厚度拖出來的一條線（正北、指向 XII）
    float noonShadow(vec3 p, vec3 sd){
      if (uNoon < .01 || p.z > uGn.y || sd.z < .02) return 0.;
      float te = (uGn.y - p.z) / sd.z, y = p.y + sd.y * te, x = p.x + sd.x * te, s = .12 + te * .006;
      return uNoon * smoothstep(.95 + s, .95 - s, abs(x)) * smoothstep(uGn.w + uGn.z + s * 2., uGn.w + uGn.z - s * 2., y);
    }
    float gnShadow(vec3 p, vec3 sd){
      if (uNoon > .01) { float ns = noonShadow(p, sd); if (ns > .01 || abs(sd.x) < 1e-3) return ns; }
      if (uShadowOn < .5 || sd.y < -.02 || abs(sd.x) < 1e-3) return 0.;
      float t = -p.x / sd.x;
      if (t <= 0.) return 0.;
      vec3 q = p + t * sd;
      float z0 = uGn.x, z1 = uGn.y, H = uGn.z, top = uGn.w;
      float lim = top + H * (z0 - q.z) / (z0 - z1);
      float soft = .2 + t * .012;
      float inz = smoothstep(z1 - soft, z1 + soft, q.z) * (1. - smoothstep(z0 - soft, z0 + soft, q.z));
      float iny = smoothstep(top - soft, top + soft, q.y) * (1. - smoothstep(lim - soft, lim + soft, q.y));
      return inz * iny * smoothstep(-.02, .08, sd.y);
    }`;
  const sheenU = { value: P.sheen };
  const SHEEN_GLSL = `
    {
      float dc = length(uCamL - vWp);
      float planted = clamp((uSweep - th) / .5, 0., 1.);
      vec2 wq = vWp.xz * .035 - uFlowS;
      float gu = smoothstep(.2, .85, vnoiseS(wq) * .65 + vnoiseS(wq * 2.3 + 7.1) * .35);
      vec3 Vv = normalize(uCamL - vWp);
      float ph = .4 + gu * .9 + vnoiseS(vWp.xz * .12 + uTime * .05) * .5 + (1. - Vv.y) * .7;
      vec3 film = .5 + .5 * cos(6.28318 * (ph + vec3(0., .33, .67)));
      vec3 pearl = mix(vec3(.93, .94, 1.), film, .22) * (.78 + .3 * gu);
      vec2 cell = floor(vWp.xz * 5.);
      float tw = step(.985, h21S(cell + floor(uTime * 3.5 + 4. * gu + h21S(cell) * 10.)));
      float far = smoothstep(14., 90., dc);
      planted *= 1. - uNoon; float k = planted * far * uSheen * (.35 + .4 * uDayS);
      diffuseColor.rgb = mix(diffuseColor.rgb, pearl, min(k, .85));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .8, .3), planted * uFluorS * .35 * smoothstep(8., 60., dc));
      totalEmissiveRadiance += vec3(1., .75, .15) * planted * uFluorS * (.15 + .3 * gu) * smoothstep(8., 60., dc);
      totalEmissiveRadiance += vec3(1., .95, .85) * tw * planted * far * uSheen * uDayS * 1.5 + pearl * k * .12;
      if (uEve > .001) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.95, .60, .38), uEve * min(k, .85)); // 夕：珠光也增溫
    }`;
  // 午的地面：熱從每一支桿子的底部往外散。中心最燙；像白噪音的細粒；午 3 溢出來時，一圈一圈的圓弧剛好和隔壁相碰
  const NOON_GROUND = `
            vec2 hc = vWp.xz / ${GRID.toFixed(2)}, hf = fract(hc) - .5; float hr = length(hf) * 2., fwg = length(fwidth(hc)), near = 1. - smoothstep(.10, .45, fwg);
            float ht = clamp(uHeat * .5, 0., 1.), stat = h21S(floor(vWp.xz * 26.) + floor(uTime * 18.) * 7.3);
            float glowH = mix(.33, exp(-hr * hr * mix(9., 2.6, uOver)), near) * ht, ringR = mix(.25, 1., uOver), ring = smoothstep(.07 + fwg * 2., .0, abs(hr - ringR)) * step(hr, 1.04) * near * uOver;
            float wave = .5 + .5 * sin(hr * 14. - uTime * 3.2);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .97, .92), uNoon * (.10 + .38 * uOver) * (1. - .8 * gsh));
            vec3 hot = mix(vec3(1., .34, .08), vec3(1., .93, .80), clamp(uHeat - .9 + glowH * .4, 0., 1.));
            totalEmissiveRadiance += uNoon * (1. - .75 * gsh) * (hot * glowH * (.55 + .35 * uOver) * (.75 + .5 * stat * near) + vec3(1., .62, .25) * ring * .75 + hot * wave * uOver * near * .10 * (1. - hr));
            totalEmissiveRadiance += vec3(.30, .075, .02) * gsh * uNoon; // 熱影：盤面上唯一一條比較溫的影子
  `;
  function sheenify(mat) {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uCamL: U.camL, uSweep: U.sweep, uCold: U.cold, uTime: U.time, uFlowS: U.flow, uSheen: sheenU, uDayS: U.day, uFluorS: flagU.uFluor, uSunL: U.sunDir, uHeat: U.heat, uOver: U.over, uWax: U.wax, uSh: U.sh, uTail: U.tail, uEve: U.eve, uPaint: U.paint, uSeat: U.seat, uCode: U.code, uCodeN: U.codeN, uHead: U.head, ...shadowU });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = transformed; // 作品自己的座標（世界裡會縮放、平移）');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWp; uniform vec3 uCamL, uSunL; uniform float uSweep, uCold, uTime, uSheen, uDayS, uFluorS, uHeat, uOver; uniform vec2 uFlowS; ${DUSK_UNI}
        ${SHADOW_GLSL}
        ${WAX_G}
        ${WAX_AT}
        float h21S(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
        float vnoiseS(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
          return mix(mix(h21S(i),h21S(i+vec2(1,0)),u.x), mix(h21S(i+vec2(0,1)),h21S(i+vec2(1,1)),u.x), u.y); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float th = mod(atan(vWp.z, vWp.x), 6.2831853);
          float inT = clamp((uSweep - th) / .5, 0., 1.);
          diffuseColor.rgb *= mix(vec3(1.), vec3(1.07, 1.0, .9), inT);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.82, .9, 1.1), uCold);
          ${SHEEN_GLSL}
          float gsh = gnShadow(vWp, normalize(uSunL));
          diffuseColor.rgb *= 1. - .55 * gsh; // 晷針的影子
          totalEmissiveRadiance *= 1. - .5 * gsh;
          if (uNoon > .001) { ${NOON_GROUND} }
          if (uEve > .001) { ${DUSK_GROUND} }`);
    };
  }
  const groundMat = new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: .95 });
  sheenify(groundMat);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(R, 256).rotateX(-Math.PI / 2), groundMat);
  // CircleGeometry 轉成水平後 uv.v = (-z/R + 1)/2，畫布最上面一列＝北（-z）
  ground.receiveShadow = true;
  group.add(ground);

  // 島的側面：岩壁
  function cliff() {
    const A = 320, J = 10, pos = [], col = [], idx = [];
    const n2 = (a, b) => Math.sin(a * 3.1 + b * 1.7) * .5 + Math.sin(a * 7.3 - b * 2.9) * .3 + Math.sin(a * 17.1 + b * 5.3) * .2;
    for (let j = 0; j <= J; j++) for (let i = 0; i <= A; i++) {
      const t = j / J, a = (i / A) * Math.PI * 2;
      const bump = j === 0 ? 0 : (n2(a * 2, t * 2) * 1.6 + n2(a * 6, t * 4) * .6) * Math.min(1, t * 2.5);
      const r = R + t * t * 9 + t * 1.5 + bump, y = -t * 16 + (j === 0 || j === J ? 0 : n2(a * 5, t * 3) * .7);
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      const moss = Math.max(0, 1 - t * 2.5) * (0.6 + 0.4 * n2(a * 11, 1));
      const k = 0.32 + 0.12 * n2(a * 23, t * 5);
      col.push(k * (1 - moss) + 0.22 * moss, k * .97 * (1 - moss) + 0.3 * moss, k * .9 * (1 - moss) + 0.14 * moss);
    }
    for (let j = 0; j < J; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
    m.receiveShadow = true; return m;
  }
  group.add(cliff());

  // 岩石（散在草地與石地上）
  const rocks = [];
  {
    const g0 = new THREE.IcosahedronGeometry(1, 1), p = g0.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); v.multiplyScalar(0.75 + Math.sin(v.x * 5 + v.y * 3) * .15 + Math.cos(v.z * 4) * .12); v.y *= 0.6; p.setXYZ(i, v.x, v.y, v.z); }
    g0.computeVertexNormals();
    const n = 80, im = new THREE.InstancedMesh(g0, new THREE.MeshStandardMaterial({ color: 0x7b776f, roughness: 1, flatShading: true }), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, r = (i < 50 ? STONE_OUT + 4 + rnd() * (R - STONE_OUT - 6) : TILE_OUT + 1 + rnd() * 12);
      const s = i < 50 ? 0.4 + rnd() * rnd() * 3.2 : 0.25 + rnd() * .6, x = Math.cos(a) * r, z = Math.sin(a) * r;
      rocks.push([x, z, s * 0.9]);
      m.compose(new THREE.Vector3(x, -s * 0.15, z), q.setFromEuler(e.set(rnd() * .4, rnd() * 7, rnd() * .4)), new THREE.Vector3(s, s, s));
      im.setMatrixAt(i, m);
    }
    im.castShadow = im.receiveShadow = true; group.add(im); rocks.mesh = im;
  }

  // ───────── 日晷 ─────────
  function dialTexture() {
    const N = 2048, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), C = N / 2;
    g.fillStyle = '#8e8c85'; g.fillRect(0, 0, N, N);
    for (let i = 0; i < 4200; i++) { // 風化：髒污、苔斑、白色地衣
      const x = rnd() * N, y = rnd() * N, r = 2 + rnd() * rnd() * 60, k = rnd();
      g.fillStyle = k < .45 ? `rgba(40,38,32,${.04 + rnd() * .08})` : k < .8 ? `rgba(230,228,215,${.04 + rnd() * .09})` : `rgba(90,100,60,${.04 + rnd() * .06})`;
      g.beginPath(); g.ellipse(x, y, r, r * (.4 + rnd() * .6), rnd() * 3, 0, 7); g.fill();
    }
    const ring = (r, w, a = .7) => { g.strokeStyle = `rgba(35,33,28,${a})`; g.lineWidth = w; g.beginPath(); g.arc(C, C, r, 0, 7); g.stroke(); g.strokeStyle = 'rgba(240,238,225,.18)'; g.lineWidth = w * .5; g.beginPath(); g.arc(C, C + w * .6, r, 0, 7); g.stroke(); };
    ring(N * .49, 10); ring(N * .455, 5); ring(N * .36, 4); ring(N * .12, 4);
    // 時刻線：照這支晷針真正的影子畫——晷針斜邊從底端 B（日晷中心往南一點）往北升起，
    // 用春分、秋分那天（赤緯 0）的太陽算斜邊頂端的影子落在哪，B 到那點的方向就是那個時刻的線。
    // （晷針斜邊約 34°，不等於緯度 22.6°，所以只有春分秋分最準，其他季節會差一點。）
    const px = N / (2 * DIAL), z0 = DIAL * .1, z1 = -DIAL * .9, H = P.gnomonH;
    const B = [C, C + z0 * px];                              // 畫布上：x 東、y 南
    const dirAt = (h) => { const s = sunDir(Math.min(17.95, Math.max(6.05, h)), 0); const k = H / s[1];
      const qx = 0 - s[0] * k, qz = z1 - s[2] * k; const L = Math.hypot(qx, qz - z0); return [qx / L, (qz - z0) / L]; };
    const hitR = (d, rr) => { const ox = B[0] - C, oy = B[1] - C, b = ox * d[0] + oy * d[1], cc = ox * ox + oy * oy - rr * rr; return -b + Math.sqrt(Math.max(0, b * b - cc)); };
    for (let q = 6 * 4; q <= 18 * 4; q++) {
      const h = q / 4, d = dirAt(h);
      const r0 = q % 4 === 0 ? N * .12 : hitR(d, q % 2 === 0 ? N * .36 : N * .42), r1 = hitR(d, N * .455);
      g.strokeStyle = 'rgba(30,28,24,.75)'; g.lineWidth = q % 4 === 0 ? 7 : 3;
      g.beginPath(); g.moveTo(B[0] + d[0] * r0, B[1] + d[1] * r0); g.lineTo(B[0] + d[0] * r1, B[1] + d[1] * r1); g.stroke();
    }
    const RN = ['VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'I', 'II', 'III', 'IV', 'V', 'VI'];
    g.font = `600 ${N * .045}px "Times New Roman",serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let h = 6; h <= 18; h++) {
      const d = dirAt(h), r = hitR(d, N * .405), a = Math.atan2(d[0], -d[1]);
      g.save(); g.translate(B[0] + d[0] * r, B[1] + d[1] * r); g.rotate(a);
      g.fillStyle = 'rgba(240,238,225,.25)'; g.fillText(RN[h - 6], 0, 3);
      g.fillStyle = 'rgba(28,26,22,.85)'; g.fillText(RN[h - 6], 0, 0); g.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
    return t;
  }
  function stoneSide() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#86837b'; g.fillRect(0, 0, 1024, 64);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '30,28,24' : '235,232,220'},${rnd() * .12})`; g.fillRect(rnd() * 1024, rnd() * 64, 1 + rnd() * 10, 1 + rnd() * 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(8, 1); return t;
  }
  const dial = new THREE.Group(); group.add(dial);
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneSide(), roughness: .95 });
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(DRUM, DRUM + .6, 1.2, 160, 1, true), stoneMat);
  drum.position.y = .6;
  const drumTop = new THREE.Mesh(new THREE.RingGeometry(DIAL, DRUM, 160).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7d7a73, roughness: 1 }));
  drumTop.position.y = 1.2;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(DIAL, DIAL, 1.2, 160, 1, true), stoneMat);
  disc.position.y = 1.8;
  const dialFaceMat = new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: .9 }); sheenify(dialFaceMat);
  const dialFace = new THREE.Mesh(new THREE.CircleGeometry(DIAL, 160).rotateX(-Math.PI / 2), dialFaceMat);
  dialFace.position.y = TOP;
  for (const m of [drum, drumTop, disc, dialFace]) { m.castShadow = m.receiveShadow = true; dial.add(m); }

  const gnomonMat = new THREE.MeshStandardMaterial({ color: 0x6a645b, roughness: .7, metalness: .15 });
  let gnomon;
  function buildGnomon() {
    if (gnomon) { dial.remove(gnomon); gnomon.geometry.dispose(); }
    // 三角板：直角在北端（像照片），斜邊從中心往北升起
    const z0 = DIAL * .1, z1 = -DIAL * .9, s = new THREE.Shape();
    s.moveTo(z0, 0); s.lineTo(z1, 0); s.lineTo(z1, P.gnomonH); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: P.gnomonT, bevelEnabled: true, bevelSize: .35, bevelThickness: .35, bevelSegments: 2 });
    g.translate(0, 0, -P.gnomonT / 2); g.rotateY(-Math.PI / 2); // shape 的 x → 世界 z
    gnomon = new THREE.Mesh(g, gnomonMat); gnomon.position.y = TOP; gnomon.castShadow = gnomon.receiveShadow = true;
    dial.add(gnomon);
  }
  buildGnomon();

  // 晷針的斜面：z 從 z0（高 0）到 z1（高 H）
  const gnomonTopAt = (z) => { const z0 = DIAL * .1, z1 = -DIAL * .9; return P.gnomonH * (z0 - z) / (z0 - z1); };

  // ───────── 邊樹與鳥 ─────────
  const TREE_POS = new THREE.Vector3(48, 0, -66);
  const PICNIC = new THREE.Vector3(Math.cos(2.18) * 84, 0, Math.sin(2.18) * 84);
  // 朝 3 的鏡頭：站在早餐後面（往島外）、稍高，越過旗海看日晷和邊樹；退到餐墊、餅乾、茶杯出現在控制列上方
  const V3 = (() => { const o = PICNIC.clone().normalize(), c = Math.cos(-.14), sn = Math.sin(-.14), vx = -o.x * c + o.z * sn, vz = -o.x * sn - o.z * c;
    const pos = new THREE.Vector3(PICNIC.x + o.x * 9.5, 2.4, PICNIC.z + o.z * 9.5); return { pos, aim: new THREE.Vector3(pos.x + vx * 100, -.6, pos.z + vz * 100) }; })(); // 目標比鏡頭低一點（往下約 1.7°），OrbitControls 才不會把鏡頭往上推
  const TREE_S = 1.7;
  const tree = new THREE.Group(); tree.position.copy(TREE_POS); tree.scale.setScalar(TREE_S); group.add(tree);
  const leafU = { uTime: U.time, uWind: { value: P.wind } };
  let birdPerch = new THREE.Vector3();
  {
    const r2 = rand(7);
    const segs = [], tips = [];
    const up = new THREE.Vector3(0, 1, 0);
    function grow(p, dir, len, rad, depth) {
      const q = p.clone().addScaledVector(dir, len);
      segs.push([p, q, rad, rad * .72, 0x5a4636]);
      if (depth === 0) { tips.push([q, dir]); return; }
      const n = depth > 2 ? 2 + (r2() < .5 ? 1 : 0) : 2;
      for (let i = 0; i < n; i++) {
        const axis = new THREE.Vector3(r2() - .5, 0, r2() - .5).normalize();
        const nd = dir.clone().applyAxisAngle(axis, (0.25 + r2() * .45)).lerp(up, .12).normalize();
        grow(q, nd, len * (0.7 + r2() * .18), rad * .7, depth - 1);
        if (depth <= 2) tips.push([q.clone().lerp(p, r2() * .6), nd]);
      }
    }
    segs.push([new THREE.Vector3(0, -.3, 0), new THREE.Vector3(0, 2.2, 0), .55, .45, 0x5a4636]);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2 + r2() * .5, tilt = .35 + r2() * .45;
      const d = new THREE.Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt));
      grow(new THREE.Vector3(0, 2 + r2() * .4, 0), d, 2.6 + r2(), .26, 4);
    }
    // 樹梢：一根細枝從樹冠頂端往上冒出去，枝頭分成幾根小枝；藍鳥停在頂端旁邊的小枝上（參考照片的感覺）
    let rc = 0, hc = 0; for (const [q] of tips) { rc = Math.max(rc, Math.hypot(q.x, q.z)); hc = Math.max(hc, q.y); }
    const toP = new THREE.Vector3(PICNIC.x - TREE_POS.x, 0, PICNIC.z - TREE_POS.z).normalize();
    const sideP = new THREE.Vector3(-toP.z, 0, toP.x);
    const TW = 0x6e4a3a; // 帶紅的褐色細枝
    let bp = new THREE.Vector3(0, hc * .62, 0).addScaledVector(toP, rc * .12), rr = .07;
    const leadLen = hc * .38 + 1.6, nSeg = 7;
    const leader = [bp.clone()];
    for (let i = 0; i < nSeg; i++) {
      const k = i / nSeg, nd = new THREE.Vector3(0, 1, 0).addScaledVector(sideP, .1 * Math.sin(k * 3 + 1)).addScaledVector(toP, .05).normalize();
      const q = bp.clone().addScaledVector(nd, leadLen / nSeg); segs.push([bp, q, rr, rr * .82, TW]); bp = q; rr *= .82; leader.push(q.clone());
    }
    const tip = bp.clone();
    // 枝頭的小分叉
    for (const [dx, dy] of [[-.45, .5], [.35, .55], [-.15, .7]]) segs.push([tip.clone().add(new THREE.Vector3(0, -.25, 0)), tip.clone().addScaledVector(sideP, dx).add(new THREE.Vector3(0, dy, 0)), .025, .012, TW]);
    // 鳥停的小枝：從頂端下面一點往旁邊斜伸
    const fork = leader[nSeg - 1].clone().lerp(tip, .3);
    const perch = fork.clone().addScaledVector(sideP, .85).add(new THREE.Vector3(0, .35, 0));
    segs.push([fork, perch, .025, .015, TW]);
    segs.push([perch, perch.clone().addScaledVector(sideP, .35).add(new THREE.Vector3(0, .25, 0)), .025, .012, TW]);
    // 兩側往下斜垂的細枝（像照片裡的枝條）
    const sideEnds = [];
    for (let i = 2; i < nSeg; i += 2) { const p0 = leader[i], d = (i % 4 ? 1 : -1); const e = p0.clone().addScaledVector(sideP, d * 1.1).add(new THREE.Vector3(0, -.2, 0)); segs.push([p0, e, .02, .01, TW]); sideEnds.push(e); }
    birdPerch.copy(perch).addScaledVector(sideP, -.12);
    const nearDead = (p) => p.distanceTo(birdPerch) < .75 || p.distanceTo(tip) < .5;
    // 細枝中下段的葉簇（枝頭和鳥那裡空著）
    const sprigs = [];
    for (let i = 1; i < nSeg; i++) for (let k = 0; k < 4; k++) sprigs.push(leader[i].clone().add(new THREE.Vector3((r2() - .5) * .9, (r2() - .5) * .5, (r2() - .5) * .9)));
    for (const e of sideEnds) for (let k = 0; k < 6; k++) sprigs.push(e.clone().add(new THREE.Vector3((r2() - .5) * .8, (r2() - .5) * .6, (r2() - .5) * .8)));
    const geos = [];
    for (const [a, b, r0, r1, col] of segs) {
      const len = a.distanceTo(b), g = new THREE.CylinderGeometry(r1, r0, len, 5, 1);
      g.translate(0, len / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, b.clone().sub(a).normalize()));
      g.translate(a.x, a.y, a.z);
      const c = new THREE.Color(col), n = g.attributes.position.count, cc = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) c.toArray(cc, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      geos.push(g);
    }
    const wood = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }));
    wood.castShadow = wood.receiveShadow = true; tree.add(wood);
    // 葉子（三裂的無花果葉形）
    const s = new THREE.Shape(); s.moveTo(0, 0);
    s.bezierCurveTo(-.35, .1, -.55, .45, -.3, .55); s.bezierCurveTo(-.25, .75, -.1, .95, 0, 1);
    s.bezierCurveTo(.1, .95, .25, .75, .3, .55); s.bezierCurveTo(.55, .45, .35, .1, 0, 0);
    const lg = new THREE.ShapeGeometry(s, 4); lg.scale(.3, .3, .3);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75, side: THREE.DoubleSide });
    leafMat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = leafU.uTime; sh.uniforms.uWind = leafU.uWind;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uWind;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 ip = instanceMatrix[3].xyz;
          transformed += (vec3(sin(uTime*2.3 + ip.x*1.7 + ip.y), sin(uTime*3.1 + ip.z*2.1)*.6, cos(uTime*2.0 + ip.y*1.3)) * .05 * (.4 + uWind)) * position.y * 3.;`);
    };
    const leafList = [];
    for (const [q, d] of tips) for (let k = 0; k < 9; k++) { const p = q.clone().add(new THREE.Vector3(r2() - .5, r2() - .5, r2() - .5).multiplyScalar(1.3)); if (!nearDead(p)) leafList.push(p); }
    for (const p of sprigs) if (!nearDead(p)) leafList.push(p);
    const leaves = new THREE.InstancedMesh(lg, leafMat, leafList.length);
    const m = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    leafList.forEach((p, i) => {
      m.compose(p, qq.setFromEuler(e.set(r2() * 6, r2() * 6, r2() * 6)), new THREE.Vector3(1, 1, 1).multiplyScalar(.7 + r2() * .6));
      leaves.setMatrixAt(i, m); leaves.setColorAt(i, col.setHSL(.24 + r2() * .06, .45 + r2() * .2, .17 + r2() * .14));
    });
    leaves.castShadow = true; leaves.receiveShadow = true; tree.add(leaves);
  }

  // 一隻鳥只有兩個網格：身體（軀幹、翅膀、尾巴、腳）和會低頭啄的頭；顏色寫在頂點上，六隻共用一個材質（以前一隻 11 個網格）
  const birdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 });
  function fuse(meshes) {
    const geos = meshes.map((m) => {
      m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix), n = g.attributes.position.count, c = m.material.color, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
    });
    const out = new THREE.Mesh(mergeGeometries(geos), birdMat);
    geos.forEach((g) => g.dispose()); meshes.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
    return out;
  }
  function makeBird(opt) {
    const b = new THREE.Group(), body = new THREE.Group(); b.add(body);
    const M = (c, r = .6) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
    const back = M(opt.back), belly = M(opt.belly), dark = M(0x15171c, .4);
    const torso = new THREE.Mesh(new THREE.SphereGeometry(.5, 16, 12), back); torso.scale.set(1.15, .82, .78);
    const under = new THREE.Mesh(new THREE.SphereGeometry(.47, 16, 12), belly); under.scale.set(1.05, .74, .72); under.position.set(.06, -.08, 0);
    const head = new THREE.Group(); head.position.set(.5, .34, 0);
    const hs = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 12), back);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(.07, .22, 8), dark); beak.rotation.z = -Math.PI / 2; beak.position.set(.33, -.03, 0);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 6), dark); eyeL.position.set(.2, .06, .2);
    const eyeR = eyeL.clone(); eyeR.position.z = -.2;
    head.add(fuse([hs, beak, eyeL, eyeR]));
    const wingG = new THREE.SphereGeometry(.42, 12, 8); wingG.scale(1.25, .5, .2);
    const wL = new THREE.Mesh(wingG, M(opt.wing)); wL.position.set(-.08, .05, .33); wL.rotation.z = -.18;
    const wR = wL.clone(); wR.position.z = -.33;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, .26), M(opt.wing)); tail.position.set(-.72, -.06, 0); tail.rotation.z = .35;
    const legG = new THREE.CylinderGeometry(.018, .018, .32, 5);
    const lL = new THREE.Mesh(legG, dark); lL.position.set(.05, -.48, .1); const lR = lL.clone(); lR.position.z = -.1;
    body.add(fuse([torso, under, wL, wR, tail, lL, lR]), head);
    b.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    b.userData = { head, body };
    return b;
  }
  // 樹梢上的藍鳥：形狀照網站主人給的小鳥捏——圓滾滾的水滴身體（頭和身體連在一起）、細長的尾巴、短短的尖嘴；
  // 顏色照大琉璃：背和頭頂寶藍、臉和喉近黑的藍、肚子白
  function makeFlycatcher() {
    const b = new THREE.Group(), body = new THREE.Group(); b.add(body);
    const C = { crown: new THREE.Color(0x2f6fe8), back: new THREE.Color(0x1c3fb0), throat: new THREE.Color(0x0b1230), white: new THREE.Color(0xf2f4f6) };
    const ss = THREE.MathUtils.smoothstep;
    const vc = (geo, fn) => { geo.computeVertexNormals(); const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3), col = new THREE.Color(), v = new THREE.Vector3(), nn = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { fn(v.fromBufferAttribute(p, i), nn.fromBufferAttribute(n, i), col); col.toArray(c, i * 3); }
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, flatShading: true });
    // 水滴身體：沿 x 軸，前面（+x，頭）圓胖、往後收尖
    const prof = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12, x = .52 - t * 1.12;                       // 0.52（嘴前）→ -0.6（尾根）
      const r = .4 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05 + .001)), .62) * (1 - .45 * t * t);
      prof.push(new THREE.Vector2(Math.max(r, .001), x));
    }
    prof.reverse(); // 從尾到頭排，法線才會朝外
    const bg = new THREE.LatheGeometry(prof, 14).rotateZ(-Math.PI / 2); // lathe 的 y 軸 → x 軸
    bg.scale(1, .92, .9);
    vc(bg, (v, n, col) => {
      const top = ss(n.y + (v.x > .15 ? .25 : 0), -.02, .28);           // 上半：藍（頭部藍得低一點）
      const face = ss(v.x, .12, .32) * (1 - ss(n.y, .25, .7));          // 前面下半：黑藍的臉與喉
      const belly = (1 - top) * (1 - ss(v.x, .05, .2));                 // 下半後段：白肚
      col.copy(C.white).lerp(C.back, top).lerp(C.crown, top * ss(v.x, .1, .4) * .8).lerp(C.throat, face * (1 - top * .6));
      if (belly > .5) col.lerp(C.white, belly - .2);
    });
    const torso = new THREE.Mesh(bg, mat);
    // 翅膀：側面稍微鼓起的深藍片
    const wg = vc(new THREE.SphereGeometry(.3, 10, 8).scale(1.3, .55, .22), (v, n, col) => col.copy(C.back).lerp(new THREE.Color(0x101c4a), ss(-v.x, 0, .35)));
    const wL = new THREE.Mesh(wg, mat); wL.position.set(-.12, .06, .3); wL.rotation.z = .12;
    const wR = wL.clone(); wR.position.z = -.3;
    // 細長的尾巴：從尾根往後上斜
    const tail = new THREE.Mesh(new THREE.ConeGeometry(.07, .85, 6).scale(1, 1, .45).translate(0, .42, 0), new THREE.MeshStandardMaterial({ color: 0x142a78, roughness: .5, flatShading: true }));
    tail.position.set(-.5, .05, 0); tail.rotation.z = Math.PI / 2 + .28;
    // 頭的部分（嘴、眼睛）放在一個群組，方便抬頭、張嘴
    const head = new THREE.Group(); head.position.set(.38, .1, 0);
    const bm = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: .4, flatShading: true });
    const upper = new THREE.Mesh(new THREE.ConeGeometry(.055, .18, 6).translate(0, .09, 0).rotateZ(-Math.PI / 2), bm);
    const lower = upper.clone(); upper.position.set(.12, .0, 0); lower.position.set(.12, -.035, 0); lower.scale.set(.85, .7, .8);
    // 眼睛：兩個圓圓的黑點貼在頭的兩側（像給的那隻小鳥）
    const eyeM = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: .3 });
    const eyeG = new THREE.SphereGeometry(.042, 12, 10);
    const eyeL = new THREE.Mesh(eyeG, eyeM); eyeL.position.set(-.02, .03, .175);
    const eyeR = new THREE.Mesh(eyeG, eyeM); eyeR.position.set(-.02, .03, -.175);
    head.add(upper, lower, eyeL, eyeR);
    // 小腳
    const legG = new THREE.CylinderGeometry(.018, .018, .16, 5);
    const lL = new THREE.Mesh(legG, bm); lL.position.set(.02, -.38, .08); const lR = lL.clone(); lR.position.z = -.08;
    body.add(torso, wL, wR, tail, head, lL, lR);
    body.position.y = .44; // 腳踩在原點（枝上）
    b.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    b.userData = { head, body, eyes: [eyeL, eyeR], lower };
    return b;
  }
  const bluebird = makeFlycatcher();
  bluebird.scale.setScalar(.34);
  bluebird.position.copy(birdPerch);
  { const sideP = new THREE.Vector3(-(PICNIC.z - TREE_POS.z), 0, PICNIC.x - TREE_POS.x).normalize(); bluebird.rotation.y = Math.atan2(sideP.z, -sideP.x) + Math.PI * .08; } // 從草地那邊看是側面
  tree.add(bluebird);
  const foragers = [];
  for (let i = 0; i < 6; i++) {
    const b = makeBird(i % 3 === 0 ? { back: 0x3a88d6, belly: 0xc8ddea, wing: 0x2a66b0 } : { back: 0x7a6a58, belly: 0xd8ccb8, wing: 0x5e4f40 });
    b.scale.setScalar(.3);
    const a = rnd() * 7, r = 4 + rnd() * 9;
    b.position.set(TREE_POS.x + Math.cos(a) * r, .2, TREE_POS.z + Math.sin(a) * r);
    b.rotation.y = rnd() * 7;
    b.userData.home = b.position.clone(); b.userData.ph = rnd() * 10;
    group.add(b); foragers.push(b);
  }

  // ───────── 草地上的早餐（紅茶剩一半） ─────────
  const picnic = new THREE.Group();
  {
    const g = picnic; g.position.copy(PICNIC); g.rotation.y = -.6; g.scale.setScalar(1.5); group.add(g); // 放大一點，遠一點也看得出餐墊、餅乾、茶杯
    const white = new THREE.MeshStandardMaterial({ color: 0xf2efe8, roughness: .35 });
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd9cdb4, roughness: 1 }));
    cloth.position.y = .02;
    const pts = [[0, 0], [.05, 0], [.055, .01], [.06, .11], [.064, .12], [.058, .12], [.055, .015], [0, .015]].map(([x, y]) => new THREE.Vector2(x, y));
    const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), white); cup.position.set(.2, .03, .1);
    const tea = new THREE.Mesh(new THREE.CircleGeometry(.054, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7a2e0e, roughness: .15 }));
    tea.position.set(.2, .03 + .065, .1); // 紅茶剩一半
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(.11, .08, .012, 24), white); saucer.position.set(.2, .03, .1);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(.16, .12, .012, 24), white); plate.position.set(-.18, .03, -.05);
    g.add(cloth, cup, tea, saucer, plate);
    g.userData.eaten = [tea]; g.userData.mats = [[cloth.material, .62], [white, .5]];   // 夕：餐墊、杯盤也照到一點橘
    for (let i = 0; i < 3; i++) { const ck = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .014, 14), new THREE.MeshStandardMaterial({ color: 0xc08a4a, roughness: .9 })); ck.position.set(-.18 + (i - 1) * .07, .045 + i * .006, -.05 + (i % 2) * .04); g.add(ck); g.userData.eaten.push(ck); }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  }

  // ───────── 光線：從地平射來，連起第一塊磁磚，接著掃動 ─────────
  const gold = new THREE.Color(1.0, .82, .42);
  const lineMat = (o) => new THREE.MeshBasicMaterial({ color: gold, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...o });
  const FIRST = new THREE.Vector3(DRUM + TILE * .5 + .3, 0, -TILE * .5 + .3); // 日晷旁第一塊磁磚的中心（東側）
  // 光線：原點在第一塊磁磚，朝日出的方位延伸到遠方；長的時候從遠方那頭往磁磚長過來
  const beam = new THREE.Group(); group.add(beam);
  const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, 1, 6, 1, true).translate(0, .5, 0).rotateZ(-Math.PI / 2), lineMat({ opacity: 1 }));
  const beamGlow = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 1, 10, 1, true).translate(0, .5, 0).rotateZ(-Math.PI / 2), lineMat({ opacity: .28 }));
  const beamArm = new THREE.Group(); beamArm.add(beamCore, beamGlow); beam.add(beamArm);
  const FAR = opts.beamFar || 3200;
  beam.position.set(FIRST.x, .25, FIRST.z);
  beam.rotation.y = -Math.atan2(sunrise.z, sunrise.x); // 局部 +x 轉向日出的方位
  const firstTile = new THREE.Mesh(new THREE.PlaneGeometry(TILE, TILE).rotateX(-Math.PI / 2), lineMat({ opacity: 0 }));
  firstTile.position.set(FIRST.x, .04, FIRST.z); group.add(firstTile);
  const sweepLine = new THREE.Group(); group.add(sweepLine);
  {
    const gtex = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'); const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64); return new THREE.CanvasTexture(c); })();
    const mk = (r0, r1, y, w, op) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(r1 - r0, w).rotateX(-Math.PI / 2).translate((r0 + r1) / 2, y, 0), lineMat({ opacity: op, map: gtex })); sweepLine.add(m); return m; };
    mk(DIAL * .12, DIAL, TOP + .05, .5, 1); mk(DIAL * .12, DIAL, TOP + .06, 3, .3);
    mk(DRUM, R, .06, .5, 1); mk(DRUM, R, .07, 3, .3);
  }
  const sweepMats = []; sweepLine.traverse((o) => o.isMesh && sweepMats.push([o.material, o.material.opacity]));

  // ───────── 熱力旗 ─────────
  const flagU = {
    uCamL: U.camL, uTime: U.time, uSweep: U.sweep, uSunDir: U.sunDir, uSunCol: U.sunCol, uSky: U.sky, uHor: U.hor, uDay: U.day,
    uWind: { value: P.wind }, uWindDir: { value: new THREE.Vector2(1, 0) }, uGust: { value: P.gustSpeed }, uFlutter: { value: P.flutter },
    uSize: { value: P.flagSize }, uIri: { value: P.iri }, uAlpha: { value: P.alpha }, uGlow: { value: P.poleGlow }, uFluor: { value: 0 }, uHide: U.hide,
    uFlow: U.flow, uFlap: U.flap, uEve: U.eve, uLava: U.lava, uPaint: U.paint, uClr: U.clr, uWax: U.wax, uSh: U.sh, uTail: U.tail,
    ...shadowU,
  };
  const flagMat = new THREE.ShaderMaterial({
    uniforms: flagU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `
    uniform vec3 uCamL; uniform float uTime, uSweep, uWind, uFlutter, uSize, uFluor, uHide, uFlap, uEve, uLava, uPaint; uniform vec2 uWindDir, uFlow; uniform vec4 uClr;
    attribute vec2 aUV; attribute float aPart; attribute vec3 iPos; attribute vec4 iData;
    varying vec2 vUV; varying float vPart, vGust, vRnd, vCurv, vGrow, vWide; varying vec3 vN, vW; varying vec3 vE;   // vE：夕用（旗布的相位、巨影、橘子汁的程度）
    ${GLSL_NOISE}
    ${WAX_G}
    void main(){
      float rnd = iData.x, sc = iData.z * uSize;
      float g = clamp((uSweep - iData.w) / .45 - rnd * .9, 0., 1.);
      if (uHide > 0.) g *= clamp((1. - uHide) * 1.7 - rnd * .7, 0., 1.); // 午：朝的旗子收起來，換成排成格子的
      vGrow = g;
      float gm = g - 1.; float grow = g <= 0. ? 0. : 1. + 2.70158 * gm*gm*gm + 1.70158 * gm*gm;
      vE = vec3(0.);
      if (uEve > 0.) { // 夕：我坐的地方不插旗（餐墊、鏡頭前面、寫 0 與 1 的那塊）
        vec2 cd = iPos.xz - uClr.xy; float ce = length(vec2(dot(cd, uSh.yx * vec2(1., -1.)), dot(cd, uSh)) / uClr.zw); grow *= mix(1., smoothstep(.92, 1.06, ce), uEve); vE.y = uWax.z > .001 ? waxG(iPos.xz) * uWax.z : 0.;
      }
      vec2 wp = iPos.xz * .035 - uFlow;
      float gust = vnoise(wp) * .65 + vnoise(wp * 2.3 + 7.1) * .35;
      gust = smoothstep(.2, .85, gust);
      vGust = gust; vRnd = rnd; vWide = 1.;
      float w = uWind * (.3 + .95 * gust);
      float H = .62 * sc, W = .36 * sc, CH = .24 * sc;
      float ang = atan(uWindDir.y, uWindDir.x) + (vnoise(wp * 3. + rnd * 10.) - .5) * 1.4 * (1.25 - min(w, 1.)) + (rnd - .5) * .35;
      vec3 wd = vec3(uWindDir.x, 0., uWindDir.y);
      vec3 p, n;
      if (aPart < .5) {
        vec3 toCam = uCamL - iPos; toCam.y = 0.;
        vec3 side = normalize(vec3(-toCam.z, 0., toCam.x) + 1e-5);
        // 朝 2 的螢光暈：只有近處的桿子加寬（遠處太細看不出來，交給地面的暖黃光），省填色
        vWide = 1. + 5. * uFluor * (1. - smoothstep(12., 40., length(toCam)));
        if (uLava > 0.) { vE.z = uLava * (1. - smoothstep(16., 52., length(toCam))); vWide = max(vWide, 1. + 5.6 * vE.z); }   // 夕 2：近處的旗桿是一支裝著橘子汁的管子
        p = iPos + vec3(0., aUV.y * H, 0.) + wd * w * .05 * sc * aUV.y * aUV.y + side * (aUV.x * 2. - 1.) * .007 * sc * vWide;
        n = normalize(toCam + vec3(0., 1e-3, 0.));
        vCurv = 0.;
      } else {
        float u = aUV.x, v = aUV.y;
        // 擺動的相位：平均的快慢累加在 uFlap，陣風只讓它快一點點（以前是時間 × 陣風，待越久旗子抖得越快，十分鐘後整片都在閃）
        float t = (uFlap + 8. * uWind * .95 * (gust - .5) * 14.) * uFlutter + rnd * 40.;
        float A = (.07 + .2 * w) * sc, k = 5.5;
        float s1 = sin(u * k - t), c1 = cos(u * k - t);
        float s2 = sin(u * k * 2.1 - t * 1.7 + 1.3), c2 = cos(u * k * 2.1 - t * 1.7 + 1.3);
        float z = A * u * (s1 + .25 * s2);
        float dzdu = A * (s1 + .25 * s2 + u * (k * c1 + .25 * k * 2.1 * c2));
        float droop = (1. - clamp(w * 2.6, 0., 1.)) * .7;
        float L = W * (1. - .3 * droop);
        vec3 lp = vec3(u * L, H - v * CH - droop * u * u * .55 * W, z);
        vec3 ln = normalize(vec3(-dzdu / L, 0., 1.));
        float c = cos(ang), s = sin(ang);
        p = iPos + vec3(c * lp.x - s * lp.z, lp.y, s * lp.x + c * lp.z) + wd * w * .05 * sc;
        n = vec3(c * ln.x - s * ln.z, ln.y, s * ln.x + c * ln.z);
        vCurv = abs(dzdu / L); vE.x = u * k - t;
      }
      if (uPaint > 0.) { // 夕 3：遠方的旗海像波浪一樣分離、結合，縫隙動得很快
        float fs = dot(iPos.xz, uSh), fc = iPos.z * uSh.x - iPos.x * uSh.y, ph = fs * .62 + 1.5 * sin(fc * .17 + uTime * .5) + uTime * 2.3, up = (p.y - iPos.y) / H; p.xz += uSh * (sin(ph) + .5 * sin(ph * 1.7 - fc * .31 - uTime * 3.1)) * .34 * sc * .5 * up * up * uPaint * smoothstep(9., 30., length(uCamL.xz - iPos.xz));
      }
      p = iPos + (p - iPos) * grow;
      vUV = aUV; vPart = aPart; vN = n; vW = p;
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.);
    }`,
    fragmentShader: `
    uniform vec3 uCamL; uniform float uTime, uDay, uIri, uAlpha, uGlow, uFluor, uEve, uLava, uPaint; uniform vec3 uSunDir, uSunCol, uSky, uHor;
    ${SHADOW_GLSL}
    ${LAVA}
    varying vec2 vUV; varying float vPart, vGust, vRnd, vCurv, vGrow, vWide; varying vec3 vN, vW, vE;
    vec3 film(float x){ return .5 + .5 * cos(6.28318 * (x + vec3(0., .33, .67))); }
    void main(){
      if (vGrow <= 0.) discard;
      vec3 V = normalize(uCamL - vW);
      float dist = length(uCamL - vW);
      vec3 col; float a;
      float lit = .18 + .82 * uDay;
      if (vPart < .5) {
        // 旗桿：透明的殼，裡面還有一支桿子（善淡黃）
        // 朝 2：近處的片子加寬（vWide），外面多出來的是黃色螢光暈；遠處不加寬，只讓桿子本身變黃變亮
        float xr = abs(vUV.x * 2. - 1.), x = xr * vWide;
        float inside = 1. - step(1., x);
        float shell = smoothstep(.55, .95, x) * (1. - smoothstep(.95, 1., x)) * inside;
        float core = 1. - smoothstep(.12, .3, x);
        vec3 yel = vec3(.99, .93, .66);
        col = yel * (lit * (.55 + .6 * shell + .5 * core) + uGlow * (.45 + .9 * core));
        a = (.14 * inside + .55 * shell + .5 * core);
        float halo = (vWide > 1.01 ? uFluor * exp(-xr * xr * 5.) * (.7 + .3 * sin(uTime * 2. + vRnd * 30.)) * mix(.5, 1., vUV.y) : 0.) + uFluor * inside * .8;
        col = mix(col, vec3(1., .74, .08) * (1.3 + .9 * core), clamp(halo * 1.4, 0., 1.)) + vec3(1., .8, .2) * core * uFluor * .9;
        a = max(a, halo * .95);
        a *= mix(.55, 1., vUV.y);
        if (uEve > .001) { // 夕：桿子變回透明的殼；夕 2 起裡面是橘子汁，近的看得到彩蠟在飄
          vec3 oj = mix(col * vec3(1.1, .82, .55), vec3(1., .50, .08) * (.85 + .3 * core), uLava); float oa = mix(a, .85 * inside, uLava);
          if (vE.z > .01) { vec4 lv = lavaTube(vUV.x * 2. - 1., vUV.y * .62 / (.007 * vWide), .62 / (.007 * vWide), vRnd, uTime); oj = mix(oj, lv.rgb, smoothstep(.02, .25, vE.z)); oa = mix(oa, lv.a, smoothstep(.02, .25, vE.z)); }
          oj *= mix(1., .62, vE.y); col = mix(col, oj, uEve); a = mix(a, oa, uEve);
        }
      } else {
        vec3 N = normalize(vN); if (dot(N, V) < 0.) N = -N;
        float cv = clamp(dot(N, V), 0., 1.);
        float fr = pow(1. - cv, 3.);
        float tail = 1. - smoothstep(.45, 1., vUV.x); // 虹彩隨旗布消失在旗尾
        float iri = uIri * clamp(.3 + vCurv * 1.1 + fr * .8, 0., 1.2) * tail;
        float th = .4 + vRnd * .9 + vUV.x * .7 + vUV.y * .25 + vGust * .35;
        vec3 f = film(th * (1. + .9 * (1. - cv)) + uTime * .06);   // 時間放在括號外面：以前會跟著角度一起放大，待幾分鐘虹彩就碎成白色的雜訊
        vec3 Rf = reflect(-V, N);
        float sp = pow(max(dot(Rf, uSunDir), 0.), 48.) * smoothstep(-.02, .05, uSunDir.y);
        float tr = pow(max(dot(-V, uSunDir), 0.), 6.) * smoothstep(-.02, .05, uSunDir.y); // 逆光穿透
        vec3 skyR = mix(uHor, uSky, clamp(Rf.y * 1.6, 0., 1.));
        vec3 base = mix(vec3(.93, .94, 1.), f, .35 * min(uIri, 1.5)) * (lit * .55 + .5 * max(dot(N, uSunDir), 0.) * uSunCol);
        col = base + skyR * fr * .7 + f * iri * (.45 * lit + sp * 2.2 * uSunCol + tr * .8 * uSunCol) + uSunCol * sp * .7;
        col = mix(col, col * (.55 + .9 * f), min(iri, 1.) * .65);
        a = uAlpha * (.5 + .5 * fr) * (1. - .55 * smoothstep(.55, 1., vUV.x)) + sp * .45 + iri * .14 + tr * .12;
        if (uEve > .001) { // 夕：虹彩增溫成暖橘。布上的橘分成四階（暗橘、淡橘、亮橘、光橘），光只從曲率最高的那條線透過來
          float c1 = cos(vE.x), back = smoothstep(-.2, .95, dot(-V, normalize(uSunDir * vec3(1., 0., 1.)))), lev = .46 + .40 * c1 + .16 * (vGust - .5) + .14 * (back - .4) + .10 * (vRnd - .5), fw = min(.12, fwidth(lev)) + .012;
          vec3 o = vec3(.30, .050, .006); o = mix(o, vec3(.84, .36, .13), smoothstep(.30 - fw, .30 + fw, lev)); o = mix(o, vec3(1., .235, .012), smoothstep(.50 - fw, .50 + fw, lev)); o = mix(o, vec3(1., .54, .13), smoothstep(.78 - fw, .78 + fw, lev));
          float crest = smoothstep(.20, .03, abs(c1)) * step(0., sin(vE.x)) * smoothstep(.02, .10, vUV.x) * smoothstep(.98, .80, vUV.x);
          vec3 wm = mix(col * vec3(1., .52, .26), vec3(1., .34, .055) * (.38 + .80 * lev) + (f - .5) * vec3(.22, .20, .22), .66) + vec3(.14, .055, .0) * back;
          vec3 ev = mix(wm, o * (.82 + .35 * back), .35 * uLava + .60 * uPaint); ev += vec3(1., .78, .42) * crest * mix(.22, 1., uPaint) * (.45 + .55 * back) * (1. - .55 * vE.y);
          ev = mix(ev, ev * vec3(.20, .19, .30) + vec3(.010, .012, .034), vE.y * .86);
          col = mix(col, ev, uEve); a = mix(a, max(a * .95, mix(.50, .78, uPaint) * (1. - .30 * smoothstep(.55, 1., vUV.x)) + crest * .3 * uPaint) * (1. - .55 * uLava * (1. - uPaint) * smoothstep(26., 8., dist)), uEve);
        }
      }
      // 剛插下時：熱力的溫光
      col += vec3(1., .72, .35) * (1. - vGrow) * 1.6;
      a = max(a, (1. - vGrow) * .7);
      col *= 1. - .45 * gnShadow(vW, normalize(uSunDir)); // 旗子落在晷針的影子裡時暗一點（旗子自己不投影）
      col = mix(col, uHor, (1. - exp(-dist * .0016)) * .8);
      a *= (1. - smoothstep(600., 1100., dist) * .6) * smoothstep(.25, .9, dist);
      if (a < .01) discard;
      gl_FragColor = vec4(col, clamp(a, 0., 1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  let flags, flagNear, flagFar, split = null;
  function buildFlags() {
    if (flags) { group.remove(flags); flagNear.dispose(); flagFar.dispose(); }
    // 一支旗＝一條桿（面向鏡頭的細長片）＋一面布（5×2 格）
    const uv = [], part = [], idx = [];
    const push = (u, v, p) => { uv.push(u, v); part.push(p); return part.length - 1; };
    const a = push(0, 0, 0), b = push(1, 0, 0), c = push(1, 1, 0), d = push(0, 1, 0); idx.push(a, b, c, a, c, d);
    const US = 5, VS = 2, base = part.length;
    for (let j = 0; j <= VS; j++) for (let i = 0; i <= US; i++) push(i / US, j / VS, 1);
    for (let j = 0; j < VS; j++) for (let i = 0; i < US; i++) { const p = base + j * (US + 1) + i, q = p + US + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(part.length * 3), 3));
    geo.setAttribute('aUV', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
    geo.setIndex(idx);
    const n = P.count, pos = new Float32Array(n * 3), dat = new Float32Array(n * 4), r3 = rand(31);
    const gz0 = DIAL * .1, gz1 = -DIAL * .9, Tm = P.gnomonT / 2 + .5;
    const nG = Math.round(n * 0.012); // 晷針斜面上
    let k = 0, tries = 0;
    while (k < n && tries < n * 6) {
      tries++;
      let x, y, z;
      if (k < nG) {
        z = gz1 + r3() * (gz0 - gz1); x = (r3() - .5) * P.gnomonT; y = TOP + gnomonTopAt(z) + .3;
      } else {
        const rr = Math.sqrt(r3()) * (R - 1.2), aa = r3() * Math.PI * 2; x = Math.cos(aa) * rr; z = Math.sin(aa) * rr;
        if (rr < DIAL - .4) { if (Math.abs(x) < Tm && z < gz0 + .5 && z > gz1 - .5) continue; y = TOP; }
        else if (rr < DRUM + .3) { if (rr > DIAL + .1 && rr < DRUM - .2) y = 1.2; else continue; }
        else y = 0;
        if (Math.hypot(x - TREE_POS.x, z - TREE_POS.z) < 1.4) continue;
        if (Math.hypot(x - PICNIC.x * 1.02, z - PICNIC.z * 1.02) < 2.6) continue; // 坐著的草地
        { // 從朝 3 的鏡頭到早餐之間不插旗，才看得到餐墊、餅乾、茶杯
          const ax = V3.pos.x, az = V3.pos.z, bx = PICNIC.x, bz = PICNIC.z, dx = bx - ax, dz = bz - az;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
          if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 1.2 + 1.2 * t) continue;
        }
        let hit = false; for (const [rx, rz, rs] of rocks) if (Math.hypot(x - rx, z - rz) < rs) { hit = true; break; }
        if (hit) continue;
      }
      pos.set([x, y, z], k * 3);
      const th = ((Math.atan2(z, x) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      dat.set([r3(), r3(), .75 + r3() * .5, th], k * 4);
      k++;
    }
    geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos.subarray(0, k * 3), 3));
    geo.setAttribute('iData', new THREE.InstancedBufferAttribute(dat.subarray(0, k * 4), 4));
    geo.instanceCount = k;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), R + 5);
    // 遠看用的旗子：同一批位置，桿一片、布只剩一片（4 個三角形，近看是 22 個）；遠到一面布不到兩三個像素時換上，看不出差別
    const far = new THREE.InstancedBufferGeometry(), fuv = [0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 1, 1, 1];
    far.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(24), 3)); far.setAttribute('aUV', new THREE.Float32BufferAttribute(fuv, 2)); far.setAttribute('aPart', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1], 1)); far.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 6, 7, 5]);
    for (const a of ['iPos', 'iData']) far.setAttribute(a, geo.attributes[a]); far.instanceCount = k; far.boundingSphere = geo.boundingSphere;
    flagNear = geo; flagFar = far; flags = new THREE.Mesh(geo, flagMat); flags.renderOrder = 2; group.add(flags);
  }
  buildFlags();
  // 進入作品以後：離鏡頭 SPLIT 以內的旗子用近看的樣子（22 個三角形），更遠的用遠看的（4 個；那時一面布不到 10 個像素）。鏡頭每移動 5 就重分一次
  const SPLIT = 90;
  function splitFlags(cam) {
    const n = flagNear.attributes.iPos.count, src = [flagNear.attributes.iPos.array, flagNear.attributes.iData.array];
    if (!split) {
      const mk = (base) => { const g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'aUV', 'aPart']) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); g.boundingSphere = base.boundingSphere; g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iData', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); return g; };
      split = { near: mk(flagNear), far: mk(flagFar), at: new THREE.Vector3(1e6, 0, 0) }; split.mesh = new THREE.Mesh(split.far, flagMat); split.mesh.renderOrder = 1.9; group.add(split.mesh);
    }
    if (split.at.distanceToSquared(cam) < 25) return;
    split.at.copy(cam); const [A, B] = [split.near, split.far].map((g) => [g.attributes.iPos, g.attributes.iData, 0]), [P0, D0] = src;
    for (let i = 0; i < n; i++) { const dx = P0[i * 3] - cam.x, dy = P0[i * 3 + 1] - cam.y, dz = P0[i * 3 + 2] - cam.z, T = dx * dx + dy * dy + dz * dz < SPLIT * SPLIT ? A : B, k = T[2]++; for (let j = 0; j < 3; j++) T[0].array[k * 3 + j] = P0[i * 3 + j]; for (let j = 0; j < 4; j++) T[1].array[k * 4 + j] = D0[i * 4 + j]; }
    [[split.near, A], [split.far, B]].forEach(([g, T]) => { g.instanceCount = T[2]; for (const a of [T[0], T[1]]) { a.clearUpdateRanges(); a.addUpdateRange(0, T[2] * a.itemSize); a.needsUpdate = true; } });
  }

  // ───────── 夕：坐的地方 ─────────
  // 太陽從日晷南端（斜邊最低的那一頭）旁邊落下：從日晷中心往南 12 左右拉一條線，沿著日落的反方向走到草地上；挑一個前後左右岩石最少的地方
  const SEAT = (() => {
    let best = null, bd = 1e9;
    for (let z0 = 7; z0 <= 19; z0 += .5) {
      const b = -f.z * z0, t = -b + Math.sqrt(b * b - z0 * z0 + 82.5 * 82.5), p = new THREE.Vector3(-f.x * t, 0, z0 - f.z * t); let bad = Math.abs(z0 - 12) * .05;
      for (const [x, z, r] of rocks) { const dx = x - p.x, dz = z - p.z, u = dz * f.x - dx * f.z, v = dx * f.x + dz * f.z; if (Math.abs(u) < 6.5 + r && v > -9 - r && v < 10 + r) bad += r * (Math.abs(u) < 3 + r && Math.abs(v) < 4 + r ? 4 : 1); }
      if (bad < bd) { bd = bad; best = p; }
    }
    return best;
  })();
  U.seat.value.set(SEAT.x, SEAT.z, f.x, f.z);
  // 剩下還擋在眼前的岩石，夕的時候先收起來（離開夕就放回去）
  const inWay = rocks.map(([x, z, r], i) => { const dx = x - SEAT.x, dz = z - SEAT.z, u = dz * f.x - dx * f.z, v = dx * f.x + dz * f.z, m = new THREE.Matrix4(); rocks.mesh.getMatrixAt(i, m); return Math.abs(u) < 6.5 + r * .4 && v > -11 && v < 9.5 ? [i, m] : null; }).filter(Boolean), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const clearRocks = (on) => { for (const [i, m] of inWay) rocks.mesh.setMatrixAt(i, on ? zero : m); rocks.mesh.instanceMatrix.needsUpdate = true; };
  const seatAt = (u, v, y = 0) => new THREE.Vector3(SEAT.x - f.z * u + f.x * v, y, SEAT.z + f.x * u + f.z * v);   // u 往右、v 往太陽那邊
  const PIC0 = { pos: picnic.position.clone(), ry: picnic.rotation.y };
  let dusk = null;
  function buildDuskOnce() { if (!dusk) dusk = createDusk(THREE, { group, U, coarse, rand, seat: SEAT, f, sunFar: world ? 4000 : 3000, skyR: world ? 1500 : 3500 }); }
  // 存檔用的 0 與 1：ui.js 把 0038 的原文給進來（UTF-8），一列 16 個
  function setCode(bytes) {
    if (U.code.value) U.code.value.dispose(); const n = Math.ceil(bytes.length / 2), a = new Uint8Array(n * 16); for (let i = 0; i < bytes.length * 8; i++) a[i] = (bytes[i >> 3] >> (7 - (i & 7))) & 1 ? 255 : 0;
    const t = new THREE.DataTexture(a, CODE.w, n, THREE.RedFormat); t.needsUpdate = true; U.code.value = t; U.codeN.value.set(CODE.w, n);
  }
  const bitAt = (i) => U.code.value.image.data[i % U.code.value.image.data.length] > 0;
  setCode(new Uint8Array([0xe5, 0xa4, 0x95]));

  // ───────── 午：排成正方形格子的旗子，旗布轉六次、張開成六等分的圓盤 ─────────
  //   U.open 是進度：0–1 旗布從飄著變成完全直平、1–2 上半部變得水平、2–8 往左轉六次 60 度（每轉一次，後面張開一扇軟膜，受熱拉緊變硬）、8–9 圓盤往上翹，像接收信號的衛星圓盤
  const UMB = { near: coarse ? [1, 2] : [2, 2] };   // 每一扇切幾份：[沿角度, 沿半徑]
  const umbU = { uCamL: U.camL, uTime: U.time, uSunDir: U.sunDir, uSunCol: U.sunCol, uSky: U.sky, uHor: U.hor, uDay: U.day, uOpen: U.open, uHeat: U.heat, uNoon: U.noon, uOver: U.over, uHide: U.hide };
  const umbMat = new THREE.ShaderMaterial({
    uniforms: umbU, transparent: true, side: THREE.DoubleSide,
    vertexShader: `
    uniform vec3 uCamL; uniform float uTime, uOpen, uHide, uOver;
    attribute vec4 aV; attribute vec3 iPos; attribute vec2 iData;   // aV：扇（−1 桿子、−2 轉動的旗布）、角度 0–1、半徑 0–1、桿子左右；iData：亂數、晚多久開始
    varying vec3 vN, vW; varying vec4 vV; varying vec3 vS;
    const float PI3 = 1.0471976, HP = 1.46, RD = .66;
    void main(){
      float o = clamp(uOpen - iData.y * step(.001, uOpen) * (1. - smoothstep(8., 9., uOpen)), 0., 9.), g = clamp(uHide * 1.8 - iData.x * .8, 0., 1.), grow = g * (1. + .25 * sin(g * 3.14159)), rnd = iData.x;
      float flat_ = smoothstep(0., 1., o), hor = smoothstep(1., 2., o), turn = clamp(o - 2., 0., 6.), st = floor(turn), fr = turn - st, e = smoothstep(.10, .72, fr), lead = st + e, dish = smoothstep(7.9, 9., o);
      vec3 p, n; vec3 k = vec3(aV.x, 0., 1.);
      if (aV.x > -1.5 && aV.x < -.5) { // 桿子：面向鏡頭的細片；熱的時候外面多一圈光
        vec3 c = uCamL - iPos; c.y = 0.; float wide = 1. + 4. * (1. - smoothstep(10., 34., length(c)));
        p = iPos + vec3(0., aV.z * HP, 0.) + normalize(vec3(-c.z, 0., c.x) + 1e-5) * aV.w * .020 * wide; n = normalize(c + vec3(0., .01, 0.)); k = vec3(-1., aV.w * wide, aV.z);
      } else if (aV.x < -1.5) { // 旗布本身：飄著 → 直平 → 水平 → 帶著軟膜往左轉
        float u = aV.y, v = aV.z, wv = (1. - flat_) * .13 * u * sin(u * 6. - uTime * 5. + rnd * 30.), a0 = -lead * PI3, w = .30 * (1. - .45 * hor);
        vec3 a = vec3(u * RD, HP - .02 - v * .36, wv), b = vec3(u * RD, HP + .012, v * w * u); vec3 q = mix(a, b, hor); q.y += .05 * sin(hor * 3.14159) * u + dish * .17 * u * u;
        float c = cos(a0), s = sin(a0); p = iPos + vec3(c * q.x + s * q.z, q.y, -s * q.x + c * q.z); n = normalize(mix(vec3(s, 0., c), vec3(0., 1., 0.), hor)); k.y = u; k.z = 1.;
      } else { // 六扇膜：在轉動的旗布後面張開；剛張開是軟的、往下垂，拉緊之後變成硬板
        float i = aV.x, a1 = min((i + aV.y), lead), open = step(i + .001, lead), hard = smoothstep(i + .55, i + 1.35, turn + step(7.95, o) * 2.), rr = aV.z * RD, an = -a1 * PI3, y = HP + .012;
        float sag = (1. - hard) * .17 * sin(3.14159 * clamp((a1 - i) / max(min(lead - i, 1.), .05), 0., 1.)) * aV.z * (1. + .25 * sin(uTime * 7. + i * 2. + rnd * 20.)); y -= sag; y += dish * .17 * aV.z * aV.z;
        p = iPos + vec3(cos(an) * rr, y, -sin(an) * rr); n = normalize(vec3(-cos(an) * dish * .5 * aV.z, 1., sin(an) * dish * .5 * aV.z)); k = vec3(i, aV.z, hard); if (open < .5) p = iPos + vec3(0., HP, 0.);
      }
      p = iPos + (p - iPos) * grow; vN = n; vW = p; vV = vec4(aV.xyz, rnd); vS = k;
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.);
    }`,
    fragmentShader: `
    uniform vec3 uCamL, uSunDir, uSunCol, uSky, uHor; uniform float uTime, uDay, uHeat, uOver;
    ${SHADOW_GLSL}
    varying vec3 vN, vW; varying vec4 vV; varying vec3 vS;
    float h1(float n){ return fract(sin(n) * 43758.5453); }
    void main(){
      vec3 V = normalize(uCamL - vW); float dist = length(uCamL - vW), lit = .18 + .82 * uDay; vec3 col; float a;
      // 桿子的溫度：螢光黃 → 紅 → 被烤成白
      vec3 T = uHeat < 1. ? mix(vec3(1., .78, .12), vec3(1.25, .10, .03), smoothstep(0., 1., uHeat)) : mix(vec3(1.25, .10, .03), vec3(1.5, 1.42, 1.28), smoothstep(1., 2., uHeat));
      if (vV.x > -1.5 && vV.x < -.5) {
        float x = abs(vS.y), core = 1. - smoothstep(.55, 1., x), halo = exp(-max(x - 1., 0.) * 1.3) * (1. - smoothstep(3.4, 5., x));
        col = T * (core * 1.25 + halo * .8); a = max(core, halo * (.10 + .26 * clamp(uHeat, 0., 1.) + .18 * uOver) * mix(1.25, .6, vV.z));
      } else {
        vec3 N = normalize(vN); if (dot(N, V) < 0.) N = -N; float cv = clamp(dot(N, V), 0., 1.), fr = pow(1. - cv, 3.), hard = vS.z, r = vV.x < -1.5 ? vV.y : vV.z;
        float th = .4 + vV.w * .6 + r * .9 + (vV.x < 0. ? 0. : vV.y * .4); vec3 f = .5 + .5 * cos(6.28318 * (th * (1. + .9 * (1. - cv)) + uTime * .045 + vec3(0., .33, .67)));
        // 軟膜：透著虹彩的肥皂膜；硬板：不透明的白，中心最熱
        vec3 soft = mix(vec3(.93, .95, 1.), f, .55) * lit * .95, plate = mix(vec3(.84, .81, .76), vec3(.97, .955, .93), clamp(uHeat * .5, 0., 1.)) * (lit * .58 + .40 * abs(dot(N, uSunDir)) * uSunCol) * (vV.x < 0. ? 1. : .93 + .075 * cos(vV.x * 1.0472 * 3. + .6) + .05 * sin(vV.x * 1.0472 + 1.));   // 六扇各差一點，遠看也數得出來
        col = mix(soft, plate, hard); a = mix(.46 + .3 * fr, .97, hard); if (vV.x < -1.5) a = max(a, .82);
        // 扇與扇之間的骨
        float ed = vV.x < 0. ? 1. : min(vV.y, 1. - vV.y) * r * .69, pw = fwidth(ed) + 1e-4; float rib = vV.x < 0. ? 0. : (1. - smoothstep(.007, .007 + pw * 1.4, ed)) * (1. - smoothstep(.03, .14, pw)); col = mix(col, vec3(.50, .43, .36) * lit, rib * .8);
        // 桿子的熱從中心往外傳
        col = mix(col, T * 1.05, clamp(exp(-r * mix(9., 3.2, clamp(uHeat * .5, 0., 1.))) * (.35 + uHeat * .5), 0., 1.)); float sp = pow(max(dot(reflect(-V, N), uSunDir), 0.), 40.); col += uSunCol * sp * .8 * hard + mix(uHor, uSky, .4) * fr * .25;
        // 午 3：陽光像雪，落到盤上化成水滴，往中心流
        if (uOver > .01 && dist < 26. && vV.x >= 0.) { float dr = 0.; for (int j = 0; j < 3; j++) { float q = float(j) * 3.7 + vV.x * 7.1 + vV.w * 50., ph = fract(uTime * (.16 + .10 * h1(q)) + h1(q + 1.)), rr = 1. - ph * ph * .96, an = .18 + .64 * h1(q + floor(uTime * (.16 + .10 * h1(q)) + h1(q + 1.)) * 3.1); vec2 d = vec2((vV.y - an) * r * .69, (r - rr) * .66); float z = .020 + .012 * h1(q + 2.); dr = max(dr, smoothstep(z, z * .35, length(d * vec2(1., d.y > 0. ? .55 : 1.)))); } col = mix(col, vec3(1.25, 1.12, .86) * (.8 + .5 * pow(cv, 2.)), dr * uOver * (1. - smoothstep(14., 26., dist))); }
      }
      col *= 1. - .30 * gnShadow(vW, normalize(uSunDir)) * (1. - .6 * uOver);
      col = mix(col, uHor, (1. - exp(-dist * .0016)) * .8); a *= smoothstep(.12, .6, dist);
      if (a < .01) discard; gl_FragColor = vec4(col, clamp(a, 0., 1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  Object.assign(umbU, shadowU);
  let umb = null;
  // 第一次進入午才建（朝和在世界裡遠看都用不到）
  function buildUmb() {
    if (umb) return;
    const V = [], I = [], [A, B] = UMB.near, v = (...a) => { V.push(...a); return V.length / 4 - 1; };
    { const a = v(-1, 0, 0, -1), b = v(-1, 0, 0, 1), c = v(-1, 0, 1, 1), d = v(-1, 0, 1, -1); I.push(a, b, c, a, c, d); }
    { const n = coarse ? 2 : 4, o = V.length / 4; for (let i = 0; i <= n; i++) { v(-2, i / n, 0, 0); v(-2, i / n, 1, 0); } for (let i = 0; i < n; i++) { const a = o + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    for (let k = 0; k < 6; k++) { const o = V.length / 4; for (let j = 0; j <= B; j++) for (let i = 0; i <= A; i++) v(k, i / A, j / B, 0); for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const a = o + j * (A + 1) + i, b = a + A + 1; if (j) I.push(a, a + 1, b); I.push(a + 1, b + 1, b); } }
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(V.length / 4 * 3), 3)); geo.setAttribute('aV', new THREE.Float32BufferAttribute(V, 4)); geo.setIndex(I);
    const pos = [], dat = [], r5 = rand(1200), n = Math.ceil(R / GRID), gz0 = DIAL * .1, gz1 = -DIAL * .9;
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
      const x = (i + .5) * GRID, z = (j + .5) * GRID, rr = Math.hypot(x, z); if (rr > R - 1.4) continue; let y = 0;
      if (rr < DIAL - .5) {
        y = TOP;
        if (Math.abs(x) < 1.7 && z < gz0 + 1 && z > gz1 - 1) { if (z > gz0 - .8 || z < gz1 - .2) continue; y = TOP + gnomonTopAt(z) + .34; }   // 晷針的斜面也插：剛好是同一個格子的兩排（x = ±0.8），一支一支垂直站著、跟著斜面往上
      } else if (rr < DRUM + .9) continue;
      if (Math.hypot(x - TREE_POS.x, z - TREE_POS.z) < 2.2 || Math.hypot(x - PICNIC.x * 1.02, z - PICNIC.z * 1.02) < 2.8 || rocks.some(([a, b, c]) => Math.hypot(x - a, z - b) < c + .3)) continue;
      pos.push(x, y, z); dat.push(r5(), .25 * r5() + rr * .006);
    }
    geo.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3)); geo.setAttribute('iData', new THREE.InstancedBufferAttribute(new Float32Array(dat), 2)); geo.instanceCount = pos.length / 3; geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3, 0), R + 4);
    umb = new THREE.Mesh(geo, umbMat); umb.renderOrder = 2; umb.visible = false; group.add(umb);
  }

  // 午的粒子：像雪一樣慢慢落下的陽光（跟著鏡頭走）、從日晷往天上飛的破音顆粒（第 0 顆會飛向鏡頭、穿過去）
  const noonDots = (() => {
    const N = coarse ? [420, 90] : [1100, 240], n = N[0] + N[1], A = new Float32Array(n * 4), K = new Float32Array(n), r6 = rand(1215); for (let i = 0; i < n; i++) { A.set([r6(), r6(), r6(), r6()], i * 4); K[i] = i < N[0] ? 0 : i === N[0] ? 2 : 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uCamL: U.camL, uTime: U.time, uSnow: U.snow, uFuzz: U.fuzz, uHero: U.hero, uPx: { value: 800 } },
      vertexShader: `uniform vec3 uCamL; uniform float uTime, uSnow, uFuzz, uHero, uPx; attribute vec4 aA; attribute float aK; varying vec4 vC;
      void main(){ vec3 p = vec3(0.), c; float a = 0., sz = .05;
        if (aK < .5) { vec3 H = vec3(22., 12., 22.), q = aA.xyz * H * 2. + vec3(.5 * sin(uTime * .5 + aA.w * 30.), -uTime * (.55 + .35 * aA.w), .5 * cos(uTime * .43 + aA.w * 50.)) - uCamL; q = mod(q, H * 2.) - H; p = uCamL + q; vec3 e = abs(q) / H; a = uSnow * .85 * (1. - smoothstep(.65, 1., max(e.x, max(e.y, e.z)))) * smoothstep(.15, 1.2, p.y); sz = .035 + .05 * aA.w * aA.w; c = vec3(1.15, 1.05, .82); }
        else if (aK < 1.5) { float t = fract(uTime * (.10 + .09 * aA.y) + aA.x), an = aA.z * 6.2832; vec3 o = vec3(0., 3. + 24. * aA.w, -36. * aA.w); p = o + vec3(cos(an), .55 + .6 * aA.y, sin(an)) * t * (26. + 46. * aA.x) + .25 * sin(uTime * 41. + aA.xyz * 90.) * (1. - t); a = uFuzz * smoothstep(0., .03, t) * (1. - smoothstep(.45, 1., t)); sz = .13 + .26 * aA.w * aA.w; c = mix(vec3(1.5, .70, .22), vec3(1.25, .20, .04), t); }
        else { float t = uHero; vec3 o = vec3(0., 16., -18.); p = mix(o, uCamL, t) + vec3(.06, -.10, .04) * step(t, .999); a = (t < 0. || t > 1.02) ? 0. : .95; sz = .30; c = vec3(1.6, .55, .15); }
        vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; float d = max(-m.z, .02), px = sz * uPx / (d * 4.); if (px < 1.4) { a *= px / 1.4; px = 1.4; } gl_PointSize = min(px, 260.); vC = vec4(c, a); if (a < .004 || -m.z < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `varying vec4 vC; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; gl_FragColor = vec4(vC.rgb * (1. + .8 * exp(-d * 6.)), vC.a * smoothstep(1., .1, d));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
    m.frustumCulled = false; m.renderOrder = 4; m.visible = false; group.add(m); return m;
  })();

  // ───────── 風痕（低空飛滑過旗上的風） ─────────
  const streakN = 40, streaks = [];
  {
    const geo = new THREE.PlaneGeometry(1, 1, 16, 1);
    for (let i = 0; i < streakN; i++) {
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uA: { value: 0 } },
        vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float uA; varying vec2 vU; void main(){ float a = sin(vU.x*3.14159) * (1. - abs(vU.y*2.-1.)); gl_FragColor = vec4(vec3(1.), a*a*uA); }`,
      }));
      m.rotation.x = -Math.PI / 2; m.userData.t = rnd(); m.userData.seed = rnd();
      group.add(m); streaks.push(m);
    }
  }
  // ───────── 初始數值 ─────────
  flagU.uWind.value = P.wind; leafU.uWind.value = P.wind; flagU.uGust.value = P.gustSpeed; flagU.uFlutter.value = P.flutter;
  flagU.uSize.value = P.flagSize; flagU.uIri.value = P.iri; flagU.uAlpha.value = P.alpha; flagU.uGlow.value = P.poleGlow;
  { const a = P.windDir * Math.PI / 180; flagU.uWindDir.value.set(Math.cos(a), Math.sin(a)); }
  const allFlags = flags.geometry.instanceCount;

  // ───────── 段落的時間軸 ─────────
  // stage 0：閒置（在世界裡、還沒進入）：旗子插滿，時間跟世界走
  // stage 1 朝：凌晨 → 光線從地平射來 → 掃一圈插旗；stage 2 朝 2、stage 3 朝 3：旗子插滿、旗桿亮黃色螢光
  // stage 4 午：12 點整，旗子排成格子、變直平、轉水平、往左轉六次 60 度；stage 5 午 2：轉完最後兩次、張成圓盤，桿子黃 → 紅 → 白；stage 6 午 3：12 點 15 分，熱從桿底溢出、破音的顆粒
  // stage 7 夕：日落前一小時，旗子變回軟的；stage 8 夕 2：橘子貼著地平線被一刀一刀切開、旗桿裝滿橘子汁、彩蠟球的巨影；stage 9 夕 3：太陽沉下去，球影到我身邊，寫下 0 與 1
  const S = { stage: 0, t: 0, sweep: DONE, hour: 7, fluor: 0, open: 0, heat: 0, over: 0, snow: 0, fuzz: 0, noon: 0, hide: 0, hero: -1, steps: 0, hits: 0,
    eve: 0, lava: 0, paint: 0, cut: 0, cuts: 0, slice: [0, 0, 0, 0, 0, 0, 0], wind: 1, turn: 0, wax: [-90, 0, 0], tail: -200, head: 0 };
  // 午的時間（秒）：grid 換成格子、straight 直平、level 水平、turn 開始轉、每一次 step 秒
  const NOON_T = { grid: .4, straight: 3.2, level: 5.4, turn: 7.6, step: 3.1, dish: 2.6, heroEvery: 7.5, heroFly: 2.4 };
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const vis = { beam: 0, tile: 0, line: 0 };
  function setStage(n) {
    S.stage = n; S.t = 0;
    if (n === 1) { S.sweep = 0; S.hour = SR - 1.2; } else S.sweep = DONE;
    // 光線、第一塊磁磚、掃動的線只在朝的時間軸裡亮；換段落（包括在世界裡退出＝閒置）時立刻收掉，不會卡在畫面上
    vis.beam = 0; vis.tile = n === 1 ? 0 : 1; vis.line = 0;
    beam.visible = false; sweepLine.visible = false; firstTile.visible = false;
    if (n === 0) S.fluor = 0;
    // 午：直接跳到午 2、午 3 時，旗子已經轉開了一部分
    S.steps = S.hits = 0; S.hero = -1;
    if (n >= 4 && n <= 6) { buildUmb(); S.open = n === 4 ? 0 : n === 5 ? 6 : 9; if (n === 6) S.heat = Math.max(S.heat, 1.6); if (n === 4) S.heat = 0; } else { S.open = S.heat = S.over = S.snow = S.fuzz = 0; if (n === 0) S.noon = S.hide = 0; }
    // 夕
    S.cut = -CUT.first; S.cuts = 0; S.head = 0; if (n === 0) { S.eve = S.lava = S.paint = 0; S.wind = 1; S.turn = 0; S.wax = [-90, 0, 0]; S.tail = -60; flags.geometry = flagNear; }
    if (n >= 7) { buildDuskOnce(); if (n === 8) S.wax[0] = Math.max(S.wax[0], -6); }
    const sit = n >= 7; clearRocks(sit); picnic.position.copy(sit ? dusk.picnicAt.pos : PIC0.pos); picnic.rotation.y = sit ? dusk.picnicAt.ry : PIC0.ry; for (const c of picnic.userData.eaten) c.visible = !sit;   // 餐墊搬到看得到夕陽的那片草地；餅乾和茶早上就吃完了
  }
  // 夕 2：馬上切下一刀
  function cutNow() { if (S.stage === 8) S.cut = S.cut < 0 ? 0 : S.cut >= CUT.every * (CUT.n - 1) ? 0 : (Math.floor(S.cut / CUT.every) + 1) * CUT.every; }
  // 風像爵士樂手：一個調吹一陣子，慢慢走到另一個，再兜轉回來（[風向偏幾度, 幾秒]）；力道照搖擺的節奏一下重一下輕
  const KEYS = [[0, 5], [34, 4], [-22, 5.5], [58, 3.5], [16, 4.5], [-38, 4], [0, 6]], KEYT = KEYS.reduce((a, k) => a + k[1], 0);
  const jazzTurn = (t) => { let u = t % KEYT, i = 0; while (u > KEYS[i][1]) u -= KEYS[i++][1]; const a = KEYS[(i + KEYS.length - 1) % KEYS.length][0], b = KEYS[i][0]; return a + (b - a) * sstep(0, 1.7, u); };
  const jazzWind = (t) => { const b = (t * 1.5) % 4, hit = (x, g) => { const d = (b - x + 4) % 4; return g * Math.exp(-d * 2.4); }; return .56 + .34 * (hit(0, .8) + hit(1, .5) + hit(1.67, .9) + hit(2, .45) + hit(3, .7) + hit(3.67, 1)) * (.5 + .5 * Math.sin(t * .37)); };
  // 朝的時間軸（秒）（網站主人 2026-12：光要快一點，進來 2 秒就射出、接著展開到廣場）
  //   0 → night：凌晨；beamA → beamB：光線從地平線長過來；tileA → tileB：第一塊磁磚亮起；
  //   sweep：線開始掃動、插旗、展開到整個廣場；之後掃完一圈（sweepSec）
  const T = { night: 1.6, beamA: 2, beamB: 4, tileA: 3.6, tileB: 4.8, sweep: 5.4, text3: 16 };
  function step(dt) {
    S.t += dt;
    vis.beam = 0; vis.tile = 1; vis.line = 0;
    if (S.stage === 1) {
      const t = S.t;
      // 時間都從今天的日出（SR）算起：凌晨 → 光線在日出那一刻射來 → 掃一圈插旗
      S.hour = t < T.night ? SR - 1.2 + .8 * (t / T.night) : t < T.sweep ? SR - .4 + .42 * sstep(T.night, T.sweep, t) : SR + .02 + .9 * Math.min(1, S.sweep / (Math.PI * 2));
      vis.beam = sstep(T.beamA, T.beamB, t); vis.tile = sstep(T.tileA, T.tileB, t);
      if (t > T.sweep && S.sweep < DONE) S.sweep = Math.min(DONE, S.sweep + dt * Math.PI * 2 / P.sweepSec);
      vis.line = t > T.sweep - .3 ? sstep(T.sweep - .3, T.sweep + .4, t) * (1 - sstep(Math.PI * 2, Math.PI * 2 + 1.2, S.sweep)) : 0;
      vis.beam *= 1 - sstep(.3, 2.0, S.sweep);
    } else if (S.stage >= 7) {
      const t = S.t, k = (a, b, x) => a + (b - a) * x, target = S.stage === 7 ? k(SS - 1.02, SS - .70, Math.min(1, t / 70)) : S.stage === 8 ? k(SS - .47, SS - .35, Math.min(1, t / 45)) : k(SS - .24, SS - .075, sstep(0, 50, t)), d = target - S.hour;
      S.hour += Math.sign(d) * Math.min(Math.abs(d), Math.max(Math.abs(d) * 1.6, .02) * dt);
      if (S.stage === 8) { S.cut += dt; if (S.cut > CUT.every * CUT.n + CUT.close) S.cut = 0; const n = S.cut < 0 ? 0 : Math.min(CUT.n, Math.floor(S.cut / CUT.every) + 1); if (n !== S.cuts) S.cuts = n; }
      if (S.stage === 9) S.head += dt * 15;
      S.tail += ((S.stage === 9 ? 46 + 5 * Math.sin(t * .23) : -60) - S.tail) * Math.min(1, dt * .9);
      // 巨影：夕 2 從日晷那邊慢慢長過來，越來越大、越靠近；夕 3 已經到我身邊
      const wf = S.stage === 7 ? -90 : S.stage === 8 ? k(-6, 74, sstep(0, 48, t)) + 4 * Math.sin(t * .42) : 101 + 4 * Math.sin(t * .31), ws = S.stage === 8 ? sstep(8, 14, t) * (.35 + .65 * Math.max(0, Math.sin(t * .50))) : S.stage === 9 ? 1.5 + .5 * Math.sin(t * .43) : 0, wz = S.stage === 7 ? 0 : S.stage === 8 ? .95 : .95 - .30 * sstep(25, 60, t);
      [wf, ws, wz].forEach((v, i) => (S.wax[i] += (v - S.wax[i]) * Math.min(1, dt * (i ? 1.6 : 1.1))));
    } else if (S.stage >= 4) {
      // 正午 12:00；午 3 是 12:15。往前走得快、最後慢慢停準
      const target = S.stage === 6 ? 12.25 : 12, d = target - S.hour; S.hour += Math.sign(d) * Math.min(Math.abs(d), Math.max(Math.abs(d) * 1.6, .02) * dt);
      const t = S.t, N = NOON_T; if (S.stage === 4) S.open = t < N.straight ? sstep(N.grid + .9, N.straight, t) : t < N.level ? 1 : t < N.turn ? 1 + (t - N.level) / (N.turn - N.level) : Math.min(8, 2 + (t - N.turn) / N.step) + (t > N.turn + 6 * N.step ? Math.min(1, (t - N.turn - 6 * N.step) / N.dish) : 0);
      else if (S.stage === 5) S.open = t < 1 ? 6 : Math.min(8, 6 + (t - 1) / N.step) + (t > 1 + 2 * N.step ? Math.min(1, (t - 1 - 2 * N.step) / N.dish) : 0); else S.open = 9;
      const ht = S.stage === 4 ? .25 * sstep(N.turn, N.turn + 18, t) : S.stage === 5 ? .25 + .75 * sstep(4, 11, t) + sstep(12, 20, t) : 2; S.heat += (ht - S.heat) * Math.min(1, dt * 1.5);
      if (S.stage === 6) { const c = t % N.heroEvery - 2; S.hero = t > 4 && c >= 0 && c < N.heroFly ? Math.pow(c / N.heroFly, 2.2) * 1.05 : -1; if (S.hero > .97 && S.hits < Math.floor(t / N.heroEvery) + 1) S.hits = Math.floor(t / N.heroEvery) + 1; }
      S.steps = Math.floor(Math.max(0, Math.min(6, S.open - 2)) + .28);   // 轉好第幾次（聲音用：拉緊、硬化）
    } else if (S.stage >= 2) {
      const target = SR + (S.stage === 2 ? 1.3 : 2.4);
      S.hour += (target - S.hour) * Math.min(1, dt * .8);
    }
    const nn = S.stage >= 4 && S.stage <= 6 ? 1 : 0, ev = S.stage >= 7 ? 1 : 0, go = (k, v, q) => { S[k] += (v - S[k]) * Math.min(1, dt * q); if (Math.abs(S[k] - v) < .002) S[k] = v; };
    go('noon', nn, 1.4); go('hide', nn, 1.8); go('snow', S.stage === 5 ? .55 : S.stage === 6 ? 1 : 0, .9); go('over', S.stage === 6 ? sstep(.5, 7, S.t) : 0, 1.5); go('fuzz', S.stage === 6 ? sstep(3, 9, S.t) : 0, 1.2);
    go('eve', ev, 1.5); go('lava', S.stage >= 8 ? 1 : 0, 1.3); go('paint', S.stage === 9 ? 1 : 0, 1.1); if (!ev) S.wax[2] += (0 - S.wax[2]) * Math.min(1, dt * 3);
    // 夕的風：沒有早上那麼大、那麼順
    S.wind += ((ev ? jazzWind(S.t) : 1) - S.wind) * Math.min(1, dt * 3.5); S.turn += ((ev ? jazzTurn(S.t) : 0) - S.turn) * Math.min(1, dt * 1.6);
    S.fluor += ((S.stage === 2 || S.stage === 3 ? P.fluor : 0) - S.fluor) * Math.min(1, dt * .8); // 朝 2 開始亮起，朝 3 沿用
    return S.hour;
  }

  // ───────── 光與天色（太陽方向用作品座標；世界裡只有平移、縮放，所以和世界的方向一樣） ─────────
  const tmpC = new THREE.Color();
  function light(sunDir) {
    U.sunDir.value.copy(sunDir);
    const e = sunDir.y, day = sstep(-.06, .32, e); U.day.value = day;
    const low = 1 - sstep(.02, .45, e);
    U.sunCol.value.setRGB(1, .9 - .38 * low, .8 - .55 * low);
    U.sky.value.setRGB(.012, .018, .05).lerp(tmpC.setRGB(.24, .5, .86), day);
    U.hor.value.setRGB(.06, .07, .14).lerp(tmpC.setRGB(.72, .84, .95), day);
    const tw = sstep(-.28, -.02, e) * (1 - sstep(.08, .45, e)); U.hor.value.lerp(tmpC.setRGB(.85, .5, .35), tw * .45);
    U.cold.value = 1 - sstep(-.02, .25, e);
    if (S.eve > 0) { const k = S.eve, q = .45 + .55 * sstep(-.06, .12, e); U.hor.value.lerp(tmpC.setRGB(.96 * q, .55 * q, .27 * q), k * .85); U.sky.value.lerp(tmpC.setRGB(.52 * q, .36 * q, .40 * q), k * .8); U.sunCol.value.lerp(tmpC.setRGB(1, .58, .22), k * .8); U.cold.value *= 1 - .8 * k; }
    return { day, tw, e };
  }

  // ───────── 每幀 ─────────
  const camTmp = new THREE.Vector3();
  function update(dt, camera, hour = S.hour, aspect = innerWidth / innerHeight) {
    const dtw = reduce ? dt * .35 : dt; U.time.value += dtw;
    U.sweep.value = S.sweep; flagU.uFluor.value = S.fluor;
    // 風：朝是固定的風向與力道；夕會轉向、忽大忽小
    { const a = (P.windDir + S.turn) * Math.PI / 180, w = P.wind * S.wind; flagU.uWindDir.value.set(Math.cos(a), Math.sin(a)); flagU.uWind.value = leafU.uWind.value = w; U.flow.value.addScaledVector(flagU.uWindDir.value, dtw * .9 * P.gustSpeed); U.flap.value += dtw * (4 + 8 * w * .775); }
    for (const q of ['eve', 'lava', 'paint', 'head', 'tail']) U[q].value = S[q]; U.wax.value.set(S.wax[0], S.wax[1], S.wax[2] < .004 ? 0 : S.wax[2], U.time.value);
    { const a = S.paint, c = seatAt(0, -1.4 + a * 3.2); U.clr.value.set(c.x, c.z, 3.4 + a * 2.4, 6.6 + a * 1.4); const s = U.sunDir.value, l = Math.hypot(s.x, s.z) || 1; if (S.eve > 0) U.sh.value.set(-s.x / l, -s.z / l); }
    for (const q of ['open', 'heat', 'over', 'snow', 'fuzz', 'noon', 'hide', 'hero']) U[q].value = S[q];
    flags.visible = S.hide < .999; if (umb) umb.visible = S.hide > .01; noonDots.visible = S.snow > .01 || S.fuzz > .01;
    if (camera) noonDots.material.uniforms.uPx.value = innerHeight / Math.tan(camera.fov * Math.PI / 360);
    // 正午整片白的旗子把光往上反射：晷針和石台的背光面不會是全黑的
    { const b = S.noon * (.05 + .05 * S.over); gnomonMat.emissive.setRGB(b + S.eve * .030, b * .93 + S.eve * .017, b * .84 + S.eve * .026); stoneMat.emissive.setRGB(b * .7, b * .66, b * .6); }
    if (camera) { group.updateMatrixWorld(); U.camL.value.copy(group.worldToLocal(camTmp.copy(camera.position))); }
    if (S.stage > 0 && camera && flags.visible) { splitFlags(U.camL.value); flags.geometry = split.near; split.mesh.visible = true; } else if (split) split.mesh.visible = false;
    for (const [m, k] of picnic.userData.mats) { const q = S.eve * k * (1 - .62 * S.paint); m.emissive.copy(m.color).multiply(tmpC.setRGB(q, q * .55, q * .27)); }
    if (dusk) { dusk.update(S, camera, aspect); if (dusk.me.mesh.visible) dusk.sit(U.time.value); }
    // 光線
    beam.visible = vis.beam > .001;
    if (beam.visible) { beamArm.scale.set(FAR * vis.beam, 1, 1); beamArm.position.x = FAR * (1 - vis.beam); beamGlow.material.opacity = .28 * Math.min(1, vis.beam * 3); }
    firstTile.material.opacity = vis.tile * (S.stage === 1 ? .55 * (1 - .6 * sstep(1, 3, S.sweep)) : 0);
    firstTile.visible = firstTile.material.opacity > .001;
    sweepLine.visible = vis.line > .001; sweepLine.rotation.y = -S.sweep;
    for (const [m, o] of sweepMats) m.opacity = o * vis.line;
    // 鳥：凌晨酣睡，日出後醒來
    const drowse = S.eve * (S.stage === 9 ? .55 : .3) * (.6 + .4 * Math.sin(U.time.value * .5)), awake = sstep(SR, SR + .6, hour) * (1 - drowse), t = U.time.value;   // 夕：鳥兒輕微的睏倦感
    if (bluebird.visible) {
    const bb = bluebird.userData.body, song = awake * (Math.sin(t * 1.1) > .2 ? 1 : 0);
    // 凌晨：身體往前低、縮成一團（呼吸時微微鼓起）；醒來後抬頭，一陣一陣張嘴唱
    bb.rotation.z = -.18 * (1 - awake) + awake * (.1 + song * .16 + Math.sin(t * .6) * .04);
    bb.rotation.y = awake * (Math.sin(t * .45) > .7 ? .45 : Math.sin(t * .45) < -.8 ? -.35 : 0);
    bb.scale.set(1, 1 + (1 - awake) * (.06 + .03 * Math.sin(t * 1.3)), 1 + (1 - awake) * .05);
    bluebird.userData.lower.rotation.z = -song * (.25 + .2 * Math.max(0, Math.sin(t * 17)));
    bluebird.userData.eyes.forEach((o) => (o.scale.y = awake < .5 || (t % 4.3) < .12 ? .15 : 1));
    for (const b of foragers) {
      const u = b.userData, ph = t * .8 + u.ph, hop = (ph % 3) < .35 ? Math.sin((ph % 3) / .35 * Math.PI) : 0;
      const peck = Math.max(0, Math.sin(ph * 4.0)) * (((ph % 3) > 1) ? 1 : 0);
      b.position.y = .2 + hop * .25 * awake;
      if (hop > 0 && awake > .5) { b.position.x += Math.cos(b.rotation.y) * dt * .6; b.position.z -= Math.sin(b.rotation.y) * dt * .6; }
      if (b.position.distanceTo(u.home) > 4) b.rotation.y += dt * 2; else if ((ph % 3) > 2.9) b.rotation.y += (Math.random() - .5) * .3;
      u.head.rotation.z = awake > .5 ? -peck * .9 : -.5; u.head.position.x = .5 - (awake > .5 ? 0 : .14);
    }
    }
    // 風痕（朝 3 才明顯）
    const wa = (P.windDir + S.turn) * Math.PI / 180, wdx = Math.cos(wa), wdz = Math.sin(wa);
    const streakA = (S.stage === 3 ? 1 : S.stage === 2 ? .4 : S.stage === 7 ? .55 : 0) * Math.min(1, P.wind * 1.4) * U.day.value;
    for (const m of streaks) {
      const u = m.userData; u.t += dt * (.035 + .05 * P.wind) * P.gustSpeed;
      if (u.t > 1) { u.t = 0; u.seed = Math.random(); }
      const side = (u.seed - .5) * 2 * R * .95, along = (u.t * 2 - 1) * R * 1.1;
      const x = wdx * along - wdz * side, z = wdz * along + wdx * side;
      m.visible = streakA > 0 && Math.hypot(x, z) < R + 15;
      if (!m.visible) continue;
      m.position.set(x, (Math.hypot(x, z) < DIAL ? TOP : 0) + .85 + Math.sin(u.t * 9 + u.seed * 20) * .08, z);
      m.rotation.z = -wa; m.scale.set(10 + u.seed * 12, .5 + u.seed * .6, 1);
      m.material.uniforms.uA.value = streakA * .1 * Math.sin(u.t * Math.PI);
    }
  }
  // 遠近：旗子的順序本來就是隨機的，畫前面一部分就是均勻變稀
  // birds／breakfast：太遠時只有一兩個像素的小東西（鳥、草地上的早餐）整組不畫，也不用算牠們的動作
  function setProps(birds, breakfast) { bluebird.visible = birds; for (const b of foragers) b.visible = birds; picnic.visible = breakfast; }
  // far：換成遠看用的旗子（4 個三角形）
  function setDetail(f, far = false) { flags.geometry = far ? flagFar : flagNear; flags.geometry.instanceCount = Math.max(64, Math.floor(allFlags * f)); }

  // ───────── 各段的鏡頭（作品座標） ─────────
  // 從坐的地方 [往右, 往太陽, 高度] 看出去：yaw 往右幾度、pitch 往上幾度
  const lookAt = ([u, v, y], yaw, pitch) => { const pos = seatAt(u, v, y), a = yaw * Math.PI / 180, b = pitch * Math.PI / 180, x = f.x * Math.cos(a) - f.z * Math.sin(a), z = f.z * Math.cos(a) + f.x * Math.sin(a); return { pos: pos.toArray(), aim: [pos.x + x * 40, pos.y + Math.tan(b) * 40, pos.z + z * 40] }; };
  const views = {
    1: () => ({ pos: [-138, 24, 34], aim: [8, 9, -6] }),
    2: () => ({ pos: [-112, 15, 22], aim: [2, 7, -10] }), // 從西邊看晷針的三角面，太陽在右上
    3: () => ({ pos: V3.pos.toArray(), aim: V3.aim.toArray() }), // 朝 3（見上面的 V3）
    4: () => ({ pos: [7.5, 7.4, -61], aim: [2.2, .8, -44] }),      // 午：站在北邊，晷針的影子正好拖到盤面 XII，旗子在眼前轉開
    5: () => ({ pos: [-34, 12.5, -66], aim: [-10, .5, -30] }),      // 午 2：遠一點，看整齊的格子（東北邊有樹，從西北邊看）
    6: () => ({ pos: [13.6, 2.7, -60.8], aim: [4.5, 3.6, -30] }),  // 午 3：站在白色的旗子中間，往日晷看
    // 夕：坐在草地上，太陽正對著我；夕 2：靠近旗桿，太陽在右、雲在左上；夕 3：退到我背後、高一點，看得到我、寫下的 0 與 1、遠方的旗海（a：寬高比，直式時太陽放中間）
    7: (a = 1.6) => lookAt(a < .9 ? [0, -9.6, 3.2] : [0, -8.6, 2.75], a < .9 ? -2.5 : 6, a < .9 ? -2.5 : -2.4),
    8: (a = 1.6) => lookAt(a < .9 ? [0, .6, 2.3] : [0, 1.2, 2.1], a < .9 ? -2 : -3.5, a < .9 ? 4 : 4.5),
    9: (a = 1.6) => lookAt(a < .9 ? [1.0, -12.5, 6.4] : [2.5, -8.8, 4.5], a < .9 ? -3 : 0, a < .9 ? -10.5 : -8.5),
    all: (a = 1.6) => (S.stage >= 7 ? lookAt(a < .9 ? [0, -95, 78] : [12, -62, 54], 0, a < .9 ? -14.5 : -18) : { pos: [150, 120, 175], aim: [0, 4, 0] }),   // 夕的全景從我背後往上看：太陽、整個廣場、往我這裡長過來的巨影
    bird: () => { const p = bluebird.getWorldPosition(new THREE.Vector3()); group.worldToLocal(p); const d = new THREE.Vector3(PICNIC.x - p.x, 0, PICNIC.z - p.z).normalize(); return { pos: [p.x + d.x * 3.4, p.y - .9, p.z + d.z * 3.4], aim: [p.x, p.y + .1, p.z] }; },
  };
  const toWorld = (a) => group.localToWorld(new THREE.Vector3(...a));

  function dispose() {
    flagNear.dispose(); flagFar.dispose(); if (split) { split.near.dispose(); split.far.dispose(); } if (!umb) umbMat.dispose(); U.code.value.dispose(); if (dusk) dusk.me.mesh.skeleton.dispose();
    group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) { for (const k of ['map', 'bumpMap']) if (m[k]) m[k].dispose(); m.dispose(); }
    });
    group.removeFromParent();
  }

  return { group, U, P, T, NOON_T, CUT, state: S, setStage, cutNow, setCode, bitAt, sunset: SS, sunPos: (v) => (dusk ? dusk.sun.getWorldPosition(v) : toWorld([0, 1e4, 0])), step, light, update, setDetail, setProps, views, toWorld, dispose, reduce, coarse, get bird() { return bluebird; } };
}
