// 日晷 · 夕（0034、0035、0038）：大橘子、切下來的果汁與雲上的畫、彩蠟球堆成的巨影、坐在草地上的人、0 與 1
//   core.js 負責旗子、地面、段落；這裡是只有「夕」才會建立的東西，和共用的 shader 片段。
//   座標和 core.js 一樣（作品座標，島半徑 90）。f＝日落的方向（水平），坐的地方在島的另一側，所以太陽正對著我。
import { figure, BODY_COLOR } from '../../stickman.js?v=__BUILD__';

// 一輪（秒）：每 every 秒切一刀，六刀之後橘子合回去；第 k 刀噴出來的果汁變成雲上的第 k 幅畫
export const CUT = { first: 1.6, every: 6, n: 6, close: 3.2 };
const CUT_Y = [-0.62, -0.36, -0.1, 0.16, 0.42, 0.68];   // 每一刀切在橘子的哪個高度（−1 底、1 頂）
export const RHO = 0.064;                                // 橘子看起來多大（tan 半徑，約 3.7 度）

// ───────── 彩蠟球的影子：一顆一顆堆疊成一個巨影，從太陽那邊往我這裡長過來 ─────────
//   uWax：x 巨影推到哪裡（沿著影子的方向）、y 分裂的程度（0–1，超過 1 就整片鬆開）、z 濃淡、w 時間；uSh：影子的方向（太陽的反方向）；uTail：巨影從哪裡開始（夕 3 遠方的旗海還照得到光）
export const WAX_G = `
  uniform vec4 uWax; uniform vec2 uSh; uniform float uTail;
  float waxG(vec2 p){
    float s = dot(p, uSh), c = p.y * uSh.x - p.x * uSh.y, t = uWax.w;
    float l = sin(c * .085 + t * .21) * 5. + sin(c * .19 - t * .33 + s * .05) * 3. + sin(c * .43 + s * .21 + t * .5) * 1.2;
    float g = smoothstep(uWax.x + 5., uWax.x - 11., s + l) * smoothstep(uTail - 9., uTail + 9., s + l);
    float n = sin(s * .23 + 1.7 * sin(c * .15 + t * .23)) + sin(c * .20 + 1.3 * sin(s * .13 - t * .29) + 2.);   // 巨影有時分裂成幾塊
    g *= 1. - min(uWax.y, 1.) * smoothstep(.62, .06, abs(n));
    return g * (1. - max(uWax.y - 1., 0.) * (.30 + .34 * sin(s * .37 + t * .41) * sin(c * .31 - t * .36)));   // y 超過 1：整片鬆開，看得到一顆一顆的球和縫裡的光
  }`;
//   waxAt：x 全影、y 半影（邊緣柔的那一圈）。球是一格一顆，越往裡面越大、疊到看不出縫；縫隙裡另有一層球，一排往左、一排往右，很快
export const WAX_AT = `
  float wh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 waxBall(vec2 q, float r, float fw){ vec2 i = floor(q), o = vec2(wh(i), wh(i + 7.7)) - .5; float d = length(fract(q) - .5 - o * .30), k = r * (.82 + .36 * wh(i + 3.1)); return vec2(smoothstep(k + fw, k - .05 - fw, d), smoothstep(k * 1.42 + .02 + fw, k * .98, d)); }
  vec2 waxAt(vec2 p){
    float G = waxG(p); if (G < .004) return vec2(0.);
    vec2 q = vec2(dot(p, uSh) * .86, p.y * uSh.x - p.x * uSh.y) / 1.25; float fw = min(.3, length(fwidth(q)) * .6), t = uWax.w;
    vec2 a = waxBall(q + vec2(sin(t * .31), cos(t * .23)) * .8 - vec2(t * .10, 0.), mix(.10, .52, G), fw);
    float row = floor(q.x * 1.25), dir = mod(row, 2.) * 2. - 1.; vec2 b = waxBall(vec2(q.x * 1.25, q.y * 1.25 + dir * t * (1.5 + wh(vec2(row, 2.)))), .30, fw) * smoothstep(.0, .12, G) * smoothstep(.95, .55, G);
    float solid = smoothstep(.70, .98, G); return clamp(max(max(a, b), vec2(solid)) * smoothstep(0., .08, G), 0., 1.);
  }`;

// 地面、盤面（接在 core.js 的 sheenify 裡）：夕陽貼著地面照過來的橘、影子裡的冷藍；夕 3 在我面前寫下 0 與 1
//   uSeat：坐的地方 x、z 與面向 fx、fz；uCode：原文的 UTF-8 碼（16 欄一列）；uHead：寫到第幾個
export const CODE = { w: 16, rows: 6, cw: 0.56, rh: 0.92, top: 8.3 };
export const DUSK_UNI = `uniform float uEve, uPaint, uHead; uniform vec4 uSeat; uniform sampler2D uCode; uniform vec2 uCodeN;`;
export const DUSK_GROUND = `
  vec2 gp = vWp.xz; vec2 wx = uWax.z > .001 ? waxAt(gp) * uWax.z : vec2(0.); vec3 b0 = diffuseColor.rgb; float sunk = smoothstep(-.05, .10, uSunL.y), lum = dot(b0, vec3(.3, .5, .2));
  vec2 sd = gp - uSeat.xy; float cu = dot(sd, vec2(-uSeat.w, uSeat.z)), cv = dot(sd, uSeat.zw);
  float box = uPaint * smoothstep(${(CODE.w * CODE.cw / 2 + 1.2).toFixed(2)}, ${(CODE.w * CODE.cw / 2 + .1).toFixed(2)}, abs(cu)) * smoothstep(${(CODE.top + 1).toFixed(2)}, ${CODE.top.toFixed(2)}, cv) * smoothstep(${(CODE.top - CODE.rows * CODE.rh - 1).toFixed(2)}, ${(CODE.top - CODE.rows * CODE.rh).toFixed(2)}, cv);
  float sh = clamp(wx.x * .66 + wx.y * .34, 0., 1.); sh = max(sh, gsh * .85); sh = mix(sh, .30 + sh * .22, box);
  vec3 lit = (b0 * vec3(1.55, .80, .36) + lum * vec3(.62, .24, .03)) * (.42 + .58 * sunk), shd = b0 * vec3(.19, .205, .30) + vec3(.006, .008, .022);
  vec3 dc = mix(lit, shd, sh) + vec3(.42, .15, .015) * (wx.y - wx.x) * (.4 + .6 * sunk);
  dc = mix(dc, dc * vec3(.74, .84, 1.22) + vec3(.0, .006, .036), uPaint * (.15 + .85 * sh));   // 陰影中的冷藍，和旗子的橘互補
  if (box > .01) {
    float scr = max(0., uHead / ${CODE.w}. - ${(CODE.rows - 1).toFixed(1)}), rf = (${CODE.top.toFixed(2)} - cv) / ${CODE.rh.toFixed(2)} + floor(scr) + smoothstep(.0, .5, fract(scr)), cf = cu / ${CODE.cw.toFixed(2)} + ${(CODE.w / 2).toFixed(1)}, r = floor(rf), c = floor(cf);
    if (r >= 0. && c >= 0. && c < ${CODE.w}.) {
      float idx = r * ${CODE.w}. + c, on = smoothstep(0., .6, uHead - idx), fresh = on * exp(-max(uHead - idx, 0.) * .22), bit = texelFetch(uCode, ivec2(int(c), int(mod(r, uCodeN.y))), 0).r;
      vec2 l = vec2((cf - c - .5) * ${CODE.cw.toFixed(2)}, (rf - r - .5) * ${CODE.rh.toFixed(2)}); float fd = length(fwidth(gp)) * .7, d = length(l);
      if (bit < .5) dc = mix(dc, mix(vec3(.10, .085, .11), vec3(.008, .007, .014), smoothstep(.205 + fd, .175 - fd, d)), smoothstep(.275 + fd, .225 - fd, d) * on * box);   // 球影的黑：中間全影、外圈半影
      else { float ln = smoothstep(.030 + fd, .012, abs(l.x)) * smoothstep(.33, .29, abs(l.y)), hl = exp(-abs(l.x) * 15.) * smoothstep(.42, .20, abs(l.y)); dc = mix(dc, vec3(1., .80, .42), ln * on * box) + vec3(.85, .34, .04) * hl * .45 * on * box; }
      dc += vec3(.9, .45, .1) * fresh * .22 * smoothstep(.5, 0., d) * box;
    }
  }
  totalEmissiveRadiance = mix(totalEmissiveRadiance, dc * .92, uEve); diffuseColor.rgb = mix(b0, b0 * .16, uEve);`;

// ───────── 旗桿裡的橘子汁與彩蠟（core.js 的旗子 shader 用） ─────────
//   x：管子的左右（−1 到 1）、y：高度（管子半徑＝1）、len：管子多長、rn：這支旗的亂數
export const LAVA = `
  vec4 lavaTube(float x, float y, float len, float rn, float t){
    float cyl = sqrt(max(1. - x * x, 0.)), m = 0.;
    for (int i = 0; i < 4; i++) { float q = rn * 37. + float(i) * 2.43, r = .46 + .26 * fract(q * 3.3); vec2 d = vec2(x - .24 * sin(t * .37 + q * 5.), y - len * (.5 + .44 * sin(t * (.15 + .09 * fract(q * 1.7)) + q * 3.1))); m += r * r / (dot(d, d) + .015); }
    float wax = smoothstep(.90, 1.12, m), edge = 1. - cyl, hi = smoothstep(.16, .0, abs(x + .48)) * .55 + smoothstep(.07, .0, abs(x - .62)) * .25;
    vec3 juice = mix(vec3(1., .74, .32), vec3(1., .50, .09), edge), ball = mix(vec3(.74, .17, .01), vec3(1., .38, .03), smoothstep(.95, 2.2, m)) * (.80 + .20 * cyl) + vec3(.20, .16, .05) * smoothstep(2., 5., m);
    vec3 c = mix(juice, ball, wax) + vec3(1., .86, .62) * hi * .7;
    return vec4(c, max(mix(.34 + .55 * edge * edge, .97, wax), hi) * smoothstep(1., .93, abs(x)));
  }`;

// 雲上的畫：照原文「化成⋯」的五幅，加上第一刀的雲。人是公版火柴人的比例（圓頭、膠囊身體、兩節手腳），只有剪影
function pictures() {
  const W = 256, H = 160, out = [];
  const draw = (fn) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; fn(g); out.push(g.getImageData(0, 0, W, H).data); };
  const line = (g, w, ...p) => { g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); };
  const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  // 一個人：(x, y) 腳底中間、h 身高、腿張開 k、手的位置（相對肩膀，身高的幾成）
  const man = (g, x, y, h, k, hands) => { const u = h / 100, hip = y - 47 * u, sh = y - 76 * u; dot(g, x, y - 90 * u, 10 * u); line(g, 13 * u, [x, sh + 3 * u], [x, hip]); for (const s of [-1, 1]) { line(g, 8 * u, [x, hip], [x + s * k * 11 * u + 2 * u, y - 24 * u], [x + s * k * 17 * u, y - 3 * u]); const a = hands[s < 0 ? 0 : 1]; line(g, 7 * u, [x, sh + 3 * u], [x + a[0] * u, sh + a[1] * u], [x + a[2] * u, sh + a[3] * u]); } };
  // 0 光浸到了白雲上
  draw((g) => { for (const [x, y, r] of [[62, 98, 26], [98, 78, 36], [142, 70, 40], [182, 86, 31], [212, 104, 20], [128, 104, 30], [90, 106, 24], [168, 108, 22]]) dot(g, x, y, r); g.clearRect(0, 122, W, 40); });
  // 1 跟同學回家的路上：兩個背書包的人、電線桿、路
  draw((g) => { line(g, 3, [6, 146], [250, 146]); man(g, 92, 145, 92, 1, [[-13, 14, -6, 30], [12, 14, 20, 28]]); man(g, 142, 145, 84, 1.05, [[-12, 12, -20, 26], [14, 12, 25, 20]]); for (const [x, y, s] of [[76, 82, 1], [127, 88, .92]]) { g.beginPath(); g.roundRect(x - 11 * s, y, 20 * s, 29 * s, 6); g.fill(); }
    line(g, 4, [214, 146], [214, 22]); line(g, 3, [196, 36], [232, 36]); line(g, 3, [200, 50], [228, 50]); g.lineWidth = 1.6; for (const y of [36, 50]) { g.beginPath(); g.moveTo(0, y - 8); g.quadraticCurveTo(104, y + 30, 214, y); g.quadraticCurveTo(238, y + 8, 256, y + 6); g.stroke(); } });
  // 2 那個說好的約定：兩個人面對面，伸出來的手勾在一起
  draw((g) => { man(g, 66, 146, 112, .7, [[-12, 18, -7, 36], [22, 12, 46, 2]]); man(g, 190, 146, 112, .7, [[-22, 12, -46, 2], [12, 18, 7, 36]]); g.lineWidth = 6; g.beginPath(); g.arc(123, 62, 11, -2.2, 2.5); g.stroke(); g.beginPath(); g.arc(134, 62, 11, .95, 5.35); g.stroke(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; line(g, 2, [128 + Math.cos(a) * 27, 62 + Math.sin(a) * 27], [128 + Math.cos(a) * 35, 62 + Math.sin(a) * 35]); } });
  // 3 西部牛仔電影的結尾：主角騎著馬，往夕陽走去（越走越小，見下面的 uImg == 3）
  draw((g) => { g.beginPath(); g.ellipse(120, 92, 36, 17, -.05, 0, 7); g.fill(); dot(g, 92, 90, 18); line(g, 17, [146, 86], [168, 58]); line(g, 12, [168, 56], [189, 68]); line(g, 4, [165, 50], [163, 40]); line(g, 4, [171, 50], [172, 41]);   // 身體、脖子、頭、耳朵
    line(g, 9, [88, 100], [80, 122], [86, 146]); line(g, 8, [100, 102], [106, 124], [100, 146]); line(g, 9, [142, 98], [152, 120], [148, 146]); line(g, 8, [134, 100], [126, 122], [132, 144]); line(g, 7, [76, 84], [62, 98], [60, 122]);   // 四條腿、尾巴
    line(g, 15, [118, 46], [116, 72]); line(g, 9, [118, 76], [134, 92], [130, 114]); line(g, 7, [118, 48], [134, 62], [150, 62]); dot(g, 119, 26, 11); g.beginPath(); g.ellipse(119, 19, 25, 4.6, -.04, 0, 7); g.fill(); g.beginPath(); g.roundRect(108, 2, 22, 17, 5); g.fill();   // 人、帽子
    line(g, 2.6, [150, 62], [184, 70]); line(g, 2.4, [20, 149], [240, 149]); });
  // 4 在機車上：兩個人，頭靠在一起（只有剪影，不畫成任何人的樣子）
  draw((g) => { for (const x of [66, 190]) { g.lineWidth = 7; g.beginPath(); g.arc(x, 122, 22, 0, 7); g.stroke(); dot(g, x, 122, 5); } line(g, 8, [66, 122], [102, 96], [150, 98], [172, 72]); line(g, 6, [190, 122], [170, 68], [156, 62]); g.beginPath(); g.ellipse(142, 90, 24, 11, -.1, 0, 7); g.fill(); g.beginPath(); g.roundRect(104, 96, 42, 26, 8); g.fill(); line(g, 9, [56, 92], [84, 88], [122, 88]); line(g, 4, [100, 124], [44, 128]);
    line(g, 15, [118, 78], [122, 48]); line(g, 8, [118, 82], [144, 92], [138, 120]); line(g, 7, [122, 50], [142, 60], [158, 62]); dot(g, 122, 29, 11.5); line(g, 14, [90, 78], [100, 50]); line(g, 8, [90, 82], [112, 94], [104, 118]); line(g, 7, [100, 52], [114, 64], [128, 62]); dot(g, 100.5, 31, 11); for (const [y, a, b] of [[60, 8, 44], [78, 0, 36], [100, 10, 34]]) line(g, 2.4, [a, y], [b, y]); });
  // 5 颱風來的前一天：還很遠的颱風
  draw((g) => { for (let a = 0; a < 3; a++) for (let t = 0; t < 1; t += .004) { const r = 11 + 86 * Math.pow(t, .85), an = a * 2.094 + t * 5.2; g.globalAlpha = 1 - t * .55; dot(g, 128 + Math.cos(an) * r, 80 - Math.sin(an) * r * .62, 9.5 * Math.pow(1 - t, .6) + 1.2); } g.globalAlpha = 1; g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(128, 80, 9, 6, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; });
  return { W, H, out };
}

// 只有進入「夕」才建。o：{ group, U, coarse, rand, seat, f（日落方向）, sunFar, picnic, reduce }
export function createDusk(THREE, o) {
  const { group, U, coarse, rand, seat, f, sunFar } = o, r = rand(3438), V3 = THREE.Vector3, D = sunFar;
  const right = new V3(-f.z, 0, f.x);

  // ── 大橘子：永遠在太陽的方向、很遠的地方，蓋在世界的太陽前面；海平面和日晷會擋住它 ──
  const sunU = { uSl: { value: Array.from({ length: 7 }, () => new V3()) }, uEve: U.eve, uTime: U.time, uCutY: { value: CUT_Y }, uPulp: { value: 0.25 }, uKn: { value: new THREE.Vector2(0, 0) }, uE: { value: 0.1 } };
  const sun = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: sunU,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy * 4.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uSl[7]; uniform float uCutY[6]; uniform float uEve, uTime, uPulp, uE; uniform vec2 uKn; varying vec2 vP;
    void main(){
      vec2 p = vP; float hit = 0., aa = fwidth(vP.y) * 1.2; vec3 col = vec3(0.);
      for (int i = 0; i < 7; i++) {
        vec2 q = p - uSl[i].xy; float lo = i == 0 ? -9. : uCutY[i - 1] - .05 * (1. - min(uSl[i - 1].z * 4., 1.)), hi = i == 6 ? 9. : uCutY[i] + .05 * (1. - min(uSl[i].z * 4., 1.)), rr = length(q), in_ = smoothstep(lo - aa * .5, lo + aa * .5, q.y) * smoothstep(hi + aa * .5, hi - aa * .5, q.y) * smoothstep(1. + aa, 1. - aa, rr); if (in_ < .003) continue;
        // 皮 → 白色的瓤 → 一瓣一瓣的果肉；整顆都在發光
        float an = atan(q.y, q.x) / 6.28318 * 11. + .25, seg = abs(fract(an) - .5) * 2., mem = smoothstep(1. - .030 / max(rr, .08), 1., seg) * smoothstep(.06, .16, rr);
        float fib = .5 + .5 * sin(rr * 46. + sin(an * 31.) * 3. + floor(an) * 2.); vec3 pulp = mix(vec3(1., .66, .17), vec3(1., .50, .07), rr) + vec3(.0, .05, .02) * fib; float pith = max(mem, smoothstep(.845, .885, rr) * smoothstep(.945, .915, rr));
        vec3 whole = mix(vec3(1., .78, .34), vec3(1., .47, .08), smoothstep(.0, 1., rr)), c = mix(whole, mix(pulp, vec3(1., .88, .58), pith * .85), uPulp * smoothstep(1., .96, rr)); c = mix(c, vec3(1., .40, .05), smoothstep(.95, .985, rr) * .8);
        c += vec3(.0, .28, .30) * uSl[i].z * smoothstep(.10, 0., hi - q.y); c *= mix(vec3(1., .74, .60), vec3(1.), smoothstep(-1.1, .5, q.y + uE * 9.)); col = mix(col, c, in_); hit = max(hit, in_);
      }
      // 外面的光暈，和切下去那一刀的光
      float d = max(length(p) - 1., 0.), halo = exp(-d * 1.25) * .62 * smoothstep(4., 2.4, length(p)), kn = uKn.y * exp(-abs(p.y - uKn.x) * 34.) * smoothstep(3.6, .9, abs(p.x));
      vec3 hc = vec3(1., .56, .17); float a = max(hit, halo * (1. - hit)); col = mix(hc, col, hit); col = mix(col, vec3(1., .95, .80), kn); a = max(a, kn) * uEve; if (a < .004) discard;
      gl_FragColor = vec4(col, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  sun.frustumCulled = false; sun.renderOrder = -.5; sun.raycast = () => {}; group.add(sun);

  // ── 雲（果汁浸進去的那一片）和果汁的粒子（切口噴出來 → 化成光 → 雲上的畫） ──
  const imU = { uC: { value: new V3() }, uX: { value: new V3() }, uY: { value: new V3() }, uS: { value: 0.16 }, uSoak: { value: 0 }, uShow: { value: 0 }, uTime: U.time };
  const cloud = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: { ...imU, uCamL: U.camL },
    vertexShader: `uniform vec3 uCamL, uC, uX, uY; uniform float uS; varying vec2 vQ; void main(){ vQ = position.xy; vec3 p = uCamL + (uC + uX * position.x * uS * 1.75 + uY * position.y * uS * 1.05) * ${(D * 1.02).toFixed(1)}; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform float uTime, uSoak, uShow; varying vec2 vQ;
    float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y); }
    void main(){
      vec2 p = vQ * vec2(3.1, 1.9) + vec2(uTime * .012, 3.); float a = .5 * n(p) + .27 * n(p * 2.1 + 4.) + .15 * n(p * 4.3 + 9.) + .08 * n(p * vec2(8., 15.)); float e = 1. - smoothstep(.25, 1., length(vQ * vec2(1., 1.02)));
      float m = smoothstep(.30, .72, a + e * .38 - .12) * smoothstep(0., .35, e), lowlit = smoothstep(.5, -.8, vQ.y + (a - .5) * .9);
      vec3 c = mix(vec3(.72, .50, .48), vec3(.95, .76, .62), a + .25 * lowlit); c = mix(c, mix(vec3(.80, .34, .16), vec3(1., .56, .20), lowlit * .7 + a * .4), uSoak * (.55 + .35 * lowlit));
      gl_FragColor = vec4(c, m * .80 * uShow); if (gl_FragColor.a < .004) discard;
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  cloud.frustumCulled = false; cloud.renderOrder = -.4; cloud.raycast = () => {}; group.add(cloud);

  const N = coarse ? 2600 : 5600;
  const jU = { ...imU, uCamL: U.camL, uC0: { value: new V3() }, uImg: { value: 0 }, uK: { value: -1 }, uKe: { value: CUT.every }, uCy: { value: 0 }, uPx: { value: 800 } };
  const juice = (() => {
    const pic = pictures(), A = new Float32Array(N * 4), T = [0, 1, 2].map(() => new Float32Array(N * 4));
    pic.out.forEach((px, k) => { const ok = []; for (let y = 0; y < pic.H; y++) for (let x = 0; x < pic.W; x++) { const a = px[(y * pic.W + x) * 4 + 3]; if (a > 40) ok.push(x, y, a); }
      for (let i = 0; i < N; i++) { let j; do j = Math.floor(r() * ok.length / 3) * 3; while (r() * 255 > ok[j + 2]); const t = T[k >> 1]; t[i * 4 + (k & 1) * 2] = (ok[j] + r()) / pic.W * 2 - 1; t[i * 4 + (k & 1) * 2 + 1] = (1 - (ok[j + 1] + r()) / pic.H * 2) * pic.H / pic.W; } });
    for (let i = 0; i < N * 4; i++) A[i] = r();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(A, 4)); T.forEach((t, i) => g.setAttribute('aS' + i, new THREE.BufferAttribute(t, 4)));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: jU,
      vertexShader: `uniform vec3 uCamL, uC, uX, uY, uC0; uniform float uS, uK, uKe, uCy, uPx, uTime; uniform int uImg; attribute vec4 aR, aS0, aS1, aS2; varying vec4 vC;
      void main(){
        vec2 q = uImg == 0 ? aS0.xy : uImg == 1 ? aS0.zw : uImg == 2 ? aS1.xy : uImg == 3 ? aS1.zw : uImg == 4 ? aS2.xy : aS2.zw; float t = uK, hold = smoothstep(1.8, uKe, t);
        if (uImg == 1) { q.y += .010 * abs(sin(t * 4.2 + step(-.1, q.x) * 1.3)) * step(-.52, q.y) * step(q.x, .42); }                       // 走路
        if (uImg == 3) { q.y += .012 * abs(sin(t * 4.6)) * step(-.56, q.y); q *= mix(1.05, .40, hold); q += vec2(.30, -.34) * hold * hold; }      // 一步一步走遠，往太陽那邊
        if (uImg == 4) { q += .005 * vec2(sin(t * 39. + aR.x * 6.), cos(t * 47. + aR.y * 6.)); q.x += .10 * (hold - .5); }               // 引擎在抖、往前騎
        if (uImg == 5) { float a = t * .32, c = cos(a), s = sin(a); q.y /= .62; q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); q.y *= .62; }  // 轉
        vec3 T = uC + (uX * q.x + uY * q.y) * uS * 1.35;
        // 從切口的兩端噴出來
        float side = aR.x < .5 ? -1. : 1., w = sqrt(max(1. - uCy * uCy, 0.)), b = max(t - aR.w * .7, 0.), th = .10 + 1.35 * aR.z, sp = .035 + .25 * pow(fract(aR.x * 17.3), 1.7); vec3 B = uC0 + uX * side * ${RHO} * w * (.25 + .8 * aR.y) + uY * ${RHO} * uCy;
        B += (uX * side * cos(th) + uY * sin(th)) * sp * b - uY * .050 * b * b;
        float e = smoothstep(.25 + aR.z * .8, 1.5 + aR.y * 1.2, t); vec3 p = mix(B, T, e) + (uX * sin(t * 2.3 + aR.z * 20.) + uY * cos(t * 1.9 + aR.x * 20.)) * .012 * e * (1. - e) * 4.;
        float out_ = smoothstep(uKe - 1.1 + aR.y * .4, uKe - .25 + aR.y * .2, t); p += uY * .012 * out_ * aR.z; float a = smoothstep(aR.w * .7, aR.w * .7 + .12, t) * (1. - out_) * step(0., t) * mix(step(.55, fract(aR.y * 13.7)), 1., smoothstep(.1, .7, e));   // 剛噴出來時只有一半看得到，一滴一滴的
        vec4 mv = modelViewMatrix * vec4(uCamL + p * ${D.toFixed(1)}, 1.); gl_Position = projectionMatrix * mv; float big = mix(.0052 + .0060 * aR.w * aR.w, .0016 + .0014 * aR.x * aR.x, e); gl_PointSize = clamp(big * uPx, 1.5, 22.);
        vC = vec4(mix(vec3(1., .50, .06), mix(vec3(1., .84, .46), vec3(1., .96, .80), aR.w), e), a * mix(.95, .86, e)); if (a < .01) gl_Position = vec4(2., 2., 2., 1.);
      }`,
      fragmentShader: `varying vec4 vC; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; gl_FragColor = vec4(vC.rgb, vC.a * smoothstep(1., .35, d));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
    m.frustumCulled = false; m.renderOrder = -.3; m.raycast = () => {}; group.add(m); return m;
  })();

  // ── 草地上：摺起來的薄外套（「所以我不至於把薄外套穿上」）；早餐的餐墊跟著搬過來（core.js 的 picnic） ──
  const waxU = { uWax: U.wax, uSh: U.sh, uTail: U.tail, uEve: U.eve };
  // 受光：夕陽從正面貼著地照過來，球影一顆一顆滑過身上
  const duskLit = (m, M) => { m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, waxU, { uM: M, uSunL: U.sunDir });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uM; varying vec3 vWp2, vNo;').replace('#include <project_vertex>', '#include <project_vertex>\nvWp2 = (uM * vec4(transformed, 1.)).xyz; vNo = mat3(uM) * objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uEve; uniform vec3 uSunL; varying vec3 vWp2, vNo;\n${WAX_G}\n${WAX_AT}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 sp = vWp2.xz + uSh * vWp2.y * 1.1 + vec2(-uSh.y, uSh.x) * vWp2.y * .35, wb = waxAt(sp) * uWax.z; float wd = clamp(wb.x * .7 + wb.y * .3, 0., 1.); vec3 nn = normalize(vNo), L = normalize(vec3(uSunL.x, max(uSunL.y, .05), uSunL.z));
      float face = smoothstep(-.35, .9, dot(nn, L)), rim = pow(1. - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.2);
      vec3 b = diffuseColor.rgb; totalEmissiveRadiance += uEve * (b * (vec3(1.25, .66, .28) * (.20 + .95 * face) * (1. - .88 * wd) + vec3(.16, .17, .28)) + vec3(1., .46, .10) * rim * .42 * (1. - .6 * wd)); diffuseColor.rgb *= 1. - .75 * uEve;`); }; return m; };
  const props = new THREE.Group(), pM = { value: new THREE.Matrix4() };
  {
    const box = (w, h, d, x, y, z, ry) => { const g = new THREE.BoxGeometry(w, h, d, 4, 1, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const k = (Math.abs(P.getX(i)) / (w / 2)) ** 4 + (Math.abs(P.getZ(i)) / (d / 2)) ** 4; P.setY(i, P.getY(i) * (1 - .22 * Math.min(1, k)) + .012 * Math.sin(P.getX(i) * 19 + P.getZ(i) * 13 + y * 50)); } g.computeVertexNormals(); return g.rotateY(ry).translate(x, y, z); };
    const mat = duskLit(new THREE.MeshStandardMaterial({ color: 0x6d8f93, roughness: .95 }), pM), parts = [box(.50, .065, .36, 0, .05, 0, 0), box(.47, .06, .34, .01, .105, .005, .05), box(.30, .05, .13, -.05, .15, .02, .35), new THREE.TorusGeometry(.075, .026, 6, 12, Math.PI * 1.2).rotateX(Math.PI / 2).scale(1, .8, 1).translate(.10, .175, -.04)];
    for (const g of parts) { const m = new THREE.Mesh(g, mat); m.raycast = () => {}; props.add(m); } group.add(props);
  }

  // ── 我：公版火柴人（短袖、太陽眼鏡），抱著膝蓋坐在餐墊上，看著太陽那邊；夕 3 鏡頭退到他背後時才看得到（「我也在畫中」） ──
  const me = (() => {
    const { geo, J } = figure(THREE, 'dusk', coarse ? 1 : 0), PAR = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8], n = geo.attributes.position.count, bo = geo.attributes.aBo, am = geo.attributes.aM, SI = new Uint8Array(n * 4), SW = new Float32Array(n * 4), C = new Float32Array(n * 3), col = new THREE.Color();
    const PAL = [BODY_COLOR, '#e8e2d2', '#33363d', '#f1e9d8', '#4a5568', '#22252c', '#6b4a2f', '#0c0d11'].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) { const w = bo.getZ(i) / 255; SI.set([bo.getX(i), bo.getY(i), 0, 0], i * 4); SW.set([1 - w, w, 0, 0], i * 4); col.copy(PAL[am.getX(i)]).multiplyScalar(bo.getW(i) / 255).toArray(C, i * 3); }
    geo.deleteAttribute('aBo'); geo.deleteAttribute('aM'); geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const M = { value: new THREE.Matrix4() }, mat = duskLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45, side: THREE.DoubleSide }), M);
    const bones = PAR.map(() => new THREE.Bone()); PAR.forEach((p, i) => { const j = J[i], q = p < 0 ? [0, 0, 0] : J[p]; bones[i].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); if (p >= 0) bones[p].add(bones[i]); });
    const mesh = new THREE.SkinnedMesh(geo, mat); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.scale.setScalar(1.42); group.add(mesh);
    return { mesh, bones, M, J, UA: Math.abs(J[5][1] - J[3][1]), FA: Math.abs(J[13][1] - J[5][1]) };
  })();
  const vA = new V3(), vB = new V3(), vC = new V3(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), DOWN = new V3(0, -1, 0);
  // 兩節的手臂（骨頭在身體座標裡）：手放在膝蓋上
  function reach(up, fore, tgt, side) {
    const S = me.bones[up].position, d = vA.copy(tgt).sub(S), L = Math.min(Math.max(d.length(), .12), (me.UA + me.FA) * .995); d.normalize();
    const a = Math.acos(Math.min(1, (me.UA ** 2 + L * L - me.FA ** 2) / (2 * me.UA * L))), pole = vB.set(side * .95, -.12, -.1); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const u = vC.copy(d).multiplyScalar(Math.cos(a)).addScaledVector(pole, Math.sin(a)); qA.setFromUnitVectors(DOWN, u); me.bones[up].quaternion.copy(qA);
    const g = pole.copy(d).multiplyScalar(L).addScaledVector(u, -me.UA).normalize(); qB.setFromUnitVectors(DOWN, g); me.bones[fore].quaternion.copy(qA.invert().multiply(qB));
  }
  const tgt = new V3();
  function sit(t) {
    const B = me.bones, lean = .10 + .03 * Math.sin(t * .7), nod = .5 + .5 * Math.sin(t * .23);
    B[0].position.y = me.J[0][1] - .688; B[1].rotation.x = lean; B[2].rotation.set(-.04 + .16 * nod * nod, .22 * Math.sin(t * .17), .05 * Math.sin(t * .31));
    for (const s of [0, 1]) { B[7 + s].rotation.set(-2.16 + .02 * Math.sin(t * .9 + s), 0, s ? -.10 : .10); B[9 + s].rotation.x = 1.66; }
    // 手放在膝蓋上面（身體座標；膝蓋中心約在 y .217、z .305，往外加上膝蓋和手的半徑，才不會穿過去）
    for (const s of [0, 1]) reach(3 + s, 5 + s, tgt.set((s ? -1 : 1) * .112, .352 + .004 * Math.sin(t * .9), .318), s ? -1 : 1);
  }

  // ── 放到位置上 ──
  const yawF = Math.atan2(f.x, f.z), at = (u, v, y = 0) => new V3(seat.x + right.x * u + f.x * v, y, seat.z + right.z * u + f.z * v);
  me.mesh.position.copy(at(.72, -.25)); me.mesh.rotation.y = yawF; props.position.copy(at(-.66, -.30, .03)); props.rotation.y = yawF + .25; props.scale.setScalar(1.5);
  for (const [o3, M] of [[me.mesh, me.M], [props, pM]]) { o3.updateMatrix(); M.value.copy(o3.matrix); }
  const picnicAt = { pos: at(0, .35), ry: Math.atan2(-f.x, -f.z) };

  // 天空是一顆包著世界的大球（不跟著鏡頭走），所以鏡頭看到的太陽和太陽方向差幾度；橘子要對準天空裡的太陽
  const sd = new V3(), sunAt = (dir) => { group.worldToLocal(sd.copy(dir).multiplyScalar(o.skyR)); return sd.sub(U.camL.value).normalize(); };
  const X = new V3(), Y = new V3(), tmp = new V3(), UP = new V3(0, 1, 0), ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  // S：core 的 state；aspect：看得到的寬高比
  function update(S, camera, aspect) {
    const e = U.eve.value, s = sunAt(U.sunDir.value); const on = e > .01; sun.visible = on; cloud.visible = juice.visible = S.lava > .02 && S.stage === 8; props.visible = S.stage >= 7; me.mesh.visible = S.stage === 9 && U.camL.value.distanceTo(tmp.copy(me.mesh.position).setY(1.1)) > 2.2;
    if (!on) return;
    X.crossVectors(s, UP).normalize(); Y.crossVectors(X, s).normalize();
    sun.position.copy(U.camL.value).addScaledVector(s, D); sun.scale.setScalar(D * RHO * 4); sun.matrix.makeBasis(X, Y, tmp.copy(s).negate()); sun.quaternion.setFromRotationMatrix(sun.matrix);
    const c = S.cut; sunU.uPulp.value += ((S.stage === 8 ? 1 : .22) - sunU.uPulp.value) * .05; sunU.uE.value = s.y;
    // 每一刀：切口以下往下掉一點、左右錯開；一輪結束再合回去
    let drop = 0; for (let i = 6; i >= 0; i--) { const p = i < 6 && S.stage === 8 ? ease((c - CUT.every * i) / .7) * (1 - ease((c - CUT.every * CUT.n) / 2.2)) : 0, k = S.slice[i] += (p - S.slice[i]) * .35; drop -= k * .045; sunU.uSl.value[i].set((i % 2 ? 1 : -1) * k * .085, drop, k); }
    const ci = Math.floor(c / CUT.every), ck = c - ci * CUT.every, live = S.stage === 8 && c >= 0 && ci < CUT.n;
    sunU.uKn.value.set(live ? CUT_Y[ci] : 0, live ? Math.exp(-ck * 3.2) * (1 - Math.exp(-ck * 40)) : 0);
    if (!cloud.visible) return;
    // 畫在太陽左上方的雲上；直式螢幕放在正上方
    const wide = Math.min(1, Math.max(0, (aspect - .75) / .5)), az = -.27 * wide, el = .30 - s.y; imU.uC.value.copy(s).addScaledVector(X, az).addScaledVector(Y, el); imU.uX.value.copy(X); imU.uY.value.copy(Y); imU.uS.value = .125 + .035 * wide;
    jU.uC0.value.copy(s); jU.uImg.value = live ? ci : 0; jU.uK.value = live ? ck : -1; jU.uCy.value = live ? CUT_Y[ci] : 0; jU.uPx.value = innerHeight / Math.tan(camera.fov * Math.PI / 360) * .5 * 2;
    imU.uShow.value = S.lava * Math.min(1, Math.max(0, (S.t - .5) / 2)); imU.uSoak.value = live ? Math.min(1, ease((ck - .9) / 1.6) + (ci ? .5 : 0)) : .5; juice.visible = live;
  }
  return { update, sit, me, sun, picnicAt, at, right, objects: [sun, cloud, juice, props, me.mesh] };
}
