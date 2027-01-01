// 自由落體 鵝毛 · 本體（不碰 DOM 介面）：一根鵝毛從 20 公尺高的古書塔頂落下，到羽尖落地
//   const s = createFeather(THREE, { scale })（只在世界裡用，這件沒有獨立頁）
//   s.group：放進場景（作品座標：地面 y = 0、塔頂 y = 20、鵝毛長 5）
//   每幀 s.update(dt, camera)；s.setDetail(0–2) 遠近分級；s.setLight(day, dusk, sun（作品座標）, uScale)
//   s.goto(0 | 1) 跳到「鵝毛」或「落地」；s.blow(方向) 吹一口氣；s.drop() 丟一個別的落下者；s.pick(raycaster) → { kind, p, id }
//   s.say 目前的句子（原文）；s.part 目前是第幾篇（0、1）；s.events 這一幀的聲音事件；s.anchor(名字) 鏡頭跟著的點
//
// 設計（風格詞：Ethereal 空靈為主，混 Light Academia 明亮學院）
//   兩篇是同一根鵝毛的上下兩段，所以做成一件作品、一條時間軸：0065 鵝毛（還在空中）→ 0067 落地。
//   鵝毛的每個動作都是時間的函數（pose(t)），可以直接跳到任何一刻，遠看時也照樣慢慢落。
//   地面照「蛋白的氣味，是蛋白的白，外面包著一層古書城的古」排：中間一灘蛋白的白，外面圍一圈舊書疊成的城，最高的一疊剛好 20 公尺。
//   「如同落下的人」：空氣做的火柴人（公版），頭在羽根、腳尖在羽尖，和鵝毛同一個姿勢——他是安全的，慢慢飄，最後用腳尖落地。
import { figure, HEAD_Y } from '../../stickman.js?v=__BUILD__';
import { LIT, FEA } from './glsl.js?v=__BUILD__';
import { vanes, stem, down, spineAt, LF, UC, TIP, QUILL } from './feather.js?v=__BUILD__';
import { book, roof, layout, TOWER, TOP } from './books.js?v=__BUILD__';

// 一輪的時間（秒）
export const T = {
  drop: 0, quill: 4.6, down: 8, pull: 11.5, lift: 13.3, sign: 15.4, air: 20.5, tour: 23.5, leap: 26, friend: 28.6, silk: 32.4, late: 35.2, man: 38.8, grab: 41.6, term: 46, other: 48.6, piano: 53.6, anti: 58, ear: 60.6, back: 63, deal: 67.6,
  pass: 72, hair: 75.4, calm: 78.2, again: 80.2, knife: 83, butter: 85.6, clean: 89.2, seam: 92, legs: 94.6, bal: 97.6, smell: 100.8, old: 103.4, touch: 107.4, slip: 108.7, rise: 110.5, back2: 112.6, rest: 115.4, force: 119, tongue: 123, gust: 128.4, end: 135,
};
// 狀態列：這一刻對應的原文（照搬）
const LINE = [
  [T.drop, '一根鵝毛從約 20 公尺的地方落下'], [T.quill, '羽根本身是空心的，裡面有空氣流動。'], [T.down, '根外百來根的白光透細毛'], [T.pull, '重力拉，'], [T.lift, '浮力往上托著'], [T.sign, '兩者簽了合同，取消又締結。'],
  [T.air, '空氣分子包著羽毛'], [T.tour, '在它身上做了點導覽'], [T.leap, '以此為跳板向上躍遷'], [T.friend, '疊在一起、換位置。'], [T.silk, '蜘蛛絲一樣抓黏住一團空氣'], [T.late, '讓重力這邊的合同更晚交貨'],
  [T.man, '如同落下的人'], [T.grab, '手腳反重力的左抓一點、右抓一點'], [T.term, '它知道它的終速。'], [T.other, '跟其它落下者不同，它是安全的'], [T.piano, '鋼琴鍵聲與灰塵的點聲在它的耳邊，飛遠。'], [T.anti, '這些聲音也在抗重。'], [T.ear, '耳朵跟羽根一樣是空的。'], [T.back, '重心在它的背'], [T.back + 2.3, '轉點彎後，滑著、撇著'], [T.deal, '手腳與背之間也有一個在談的協議。'],
  [T.pass, '鵝毛從畫面中由上往下經過'], [T.hair, '像頭髮般在半空中流甩著'], [T.calm, '回復些微平整的規律'], [T.again, '接著又慌了起來。'], [T.knife, '從羽根頭到羽毛尖端則像一把刀'], [T.butter, '把氣體像奶油切開'], [T.clean, '刀齒上乾淨'], [T.seam, '刀齒像緊身褲上的縫線邊'], [T.legs, '兩腿並攏，一根的兩片就是兩條腿。'], [T.bal, '跟其它部分的混亂達成了平衡'],
  [T.smell, '蛋白的氣味，是蛋白的白'], [T.old, '外面包著一層古書城的古。'], [T.touch, '終於，羽尖落地'], [T.slip, '但腳尖馬上順勢溜著氣層走'], [T.rise, '反而還反重的向上滑了一下'], [T.back2, '接著回盪回地。'], [T.rest, '鵝毛與地隔著一層空間，沙塵與影子隔著它。'], [T.force, '力線在空氣中抓著腳尖向上拖浮著。'], [T.tongue, '舌尖有股初澀的輕隱，從乾到溼。'], [T.gust, '以此為跳板向上躍遷'],
];
// 每個量隨時間怎麼變：[秒, 值]…，中間用不會衝過頭的曲線接（pchip）
const K = {
  y: [[0, 20.62], [1.2, 20.56], [4.5, 19.7], [20, 17.4], [32.5, 15.6], [36, 15.25], [39.5, 15.1], [48.5, 13.6], [60, 12.0], [72, 10.6], [75.2, 6.5], [83, 5.9], [92, 5.3], [101, 4.5], [104, 3.8], [135, 3.8]],
  gap: [[0, 1.9], [101, 1.9], [104, 1.25], [107.4, 0.01], [108.7, 0.03], [110.6, 0.95], [111.6, 1.1], [113.4, 0.35], [114.6, 0.20], [115.8, 0.36], [128.4, 0.38], [129.6, 1.2], [132, 12], [133.5, 21.3], [135, 20.62]],
  x: [[0, TOWER[0]], [1.2, TOWER[0] + 0.1], [5, 0], [72, 0], [92, -0.6], [104, -1.7], [107.4, -1.85], [108.7, -1.2], [110.6, 0.75], [111.8, 1.15], [113.4, 0.1], [114.6, -0.3], [116, 0], [128.4, 0], [130.2, 1.8], [132, 0.4], [133.5, -2.2], [135, TOWER[0]]],
  z: [[0, TOWER[1] + 0.1], [1, TOWER[1] + 0.25], [4.6, 0], [128.4, 0], [130.2, 1.2], [132, 0.4], [133.4, -3.6], [134.6, TOWER[1] + 0.1], [135, TOWER[1] + 0.1]],
  th: [[0, 0], [1.4, 0], [3, -0.35], [5, 0], [70, 0], [72, -0.25], [75, -0.55], [83, -0.72], [86, -0.5], [92, -0.9], [101, -1.05], [107.4, -1.10], [108.7, -0.74], [110.5, -0.18], [111.6, 0.12], [112.8, 0.15], [114.2, -0.04], [115.6, 0], [128.4, 0], [130, 0.6], [132.4, 0.4], [134.4, 0], [135, 0]],
  yaw: [[0, 0.25], [5, 0.3], [22, 0.12], [40, -0.28], [55, 0.1], [66, 0.35], [74, 0.15], [90, -0.15], [107, 0.05], [113, -0.06], [128.4, 0.02], [135, 0.25]],
  roll: [[0, 0.34], [1.2, 0.36], [5, 0.62], [70, 0.62], [83, 0.85], [90, 1.05], [100, 1.1], [107.4, 1.0], [110.6, 0.55], [113, 0.42], [115.6, 0.40], [128.4, 0.40], [130.4, 0.9], [133, 0.5], [134.8, 0.34], [135, 0.34]],
  amp: [[0, 0], [2.5, 0.05], [6.5, 1], [46, 1.15], [50, 0.85], [63, 1.45], [70, 1.2], [73, 0.25], [76, 0.5], [84, 0.25], [103, 0.1], [106.8, 0], [135, 0]],
  bend: [[0, -0.7], [1.4, -0.3], [4, 1.5], [72, 1.3], [75.4, 2.1], [84, 0.7], [101, 0.35], [107.4, -0.5], [108.8, 1.0], [110.6, 1.7], [112.8, 0.5], [115.6, 0.75], [128.4, 0.75], [130, 2.6], [133.5, 0.6], [135, -0.7]],
  panic: [[0, 0.06], [7.6, 0.10], [9, 0.45], [11, 0.12], [71.5, 0.2], [75, 1], [77.6, 1], [78.8, 0.10], [80, 0.10], [80.9, 1], [82.8, 0.95], [84.4, 0.16], [107.4, 0.2], [109, 0.5], [112, 0.12], [128.4, 0.12], [129.4, 0.9], [134, 0.08], [135, 0.06]],
  uAir: [[0, 0.12], [19.6, 0.16], [21, 1], [31, 1], [33.5, 0.4], [72, 0.3], [75, 0.15], [112, 0.12], [128, 0.1], [129, 0.9], [134, 0.12], [135, 0.12]],
  blob: [[0, 0], [27.8, 0], [29, 1], [37.2, 1], [38.8, 0], [135, 0]], free: [[0, 0], [36.6, 0], [38.8, 1], [135, 1]], stack: [[0, 1], [31.8, 1], [33.4, 0], [135, 0]],
  silk: [[0, 0], [32.2, 0], [33.3, 1], [135, 1]], silkA: [[0, 0], [32.1, 0], [32.5, 1], [36.4, 1], [37.1, 0], [135, 0]],
  sign: [[0, 0], [15.4, 0], [15.8, 1], [17.4, 1], [17.7, 0], [18.8, 0], [19.2, 1], [61.4, 1], [61.8, 0], [67.9, 0], [68.4, 1], [107.2, 1], [107.5, 0], [135, 0]],
  lines: [[0, 0], [11.2, 0], [12.4, 1], [20.4, 1], [22, 0.3], [32.5, 0.3], [34, 0.75], [37.5, 0.75], [39.5, 0.18], [67.4, 0.18], [68.2, 0.9], [71, 0.9], [72.4, 0.15], [107, 0.15], [108, 0], [135, 0]],
  man: [[0, 0], [38.4, 0], [40.6, 1], [70, 1], [72, 0], [94, 0], [96.6, 0.9], [109.6, 0.9], [111.8, 0], [135, 0]],
  cut: [[0, 0], [85, 0], [86, 1], [88.8, 1], [90, 0], [135, 0]], leg: [[0, 0], [91.8, 0], [94, 1], [100.5, 1], [104, 0.55], [110, 0.3], [114, 0], [135, 0]], seam: [[0, 0], [91.4, 0], [92.6, 1], [99, 1], [101.5, 0.2], [108, 0], [135, 0]],
  egg: [[0, 0.15], [100, 0.15], [101.6, 1], [106, 0.8], [114, 0.5], [135, 0.15]], old: [[0, 0.1], [103, 0.1], [104.8, 1], [113, 0.6], [119, 0.1], [135, 0.1]],
  force: [[0, 0], [118.6, 0], [120, 1], [126, 1], [128.4, 0], [135, 0]], wet: [[0, 0], [122.8, 0], [127.4, 1], [129.4, 1], [134.4, 0], [135, 0]], sand: [[0, 0], [104, 0], [107.4, 0.35], [114, 0.5], [115.6, 1], [128, 0.8], [130.5, 0], [135, 0]],
  rise: [[0, 0], [99, 0], [106.5, 2.0], [129, 2.2], [134, 0], [135, 0]],
  cam: [[0, 0], [70.2, 0], [72, -4.4], [74, -0.3], [75.3, 1.1], [78, 0], [135, 0]],
};
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// pchip：經過每個點、點與點之間不會衝過頭的三次曲線
const curve = (A) => { const n = A.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((A[i + 1][1] - A[i][1]) / (A[i + 1][0] - A[i][0])); for (let i = 0; i < n; i++) m.push(i === 0 || i === n - 1 ? 0 : d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]));
  return (t) => { if (t <= A[0][0]) return A[0][1]; if (t >= A[n - 1][0]) return A[n - 1][1]; let i = 0; while (t > A[i + 1][0]) i++; const h = A[i + 1][0] - A[i][0], s = (t - A[i][0]) / h, s2 = s * s, s3 = s2 * s; return A[i][1] * (2 * s3 - 3 * s2 + 1) + h * m[i] * (s3 - 2 * s2 + s) + A[i + 1][1] * (3 * s2 - 2 * s3) + h * m[i + 1] * (s3 - s2); }; };
const k = Object.fromEntries(Object.entries(K).map(([n, a]) => [n, curve(a)]));

// 看哪裡：f = 跟著鵝毛的哪一點（不寫就是不動的地方），t 看的點、p 鏡頭（都是相對那一點）
export const VIEWS = {
  follow: { f: 'body', t: [0, -0.1, 0], p: [1.3, 1.5, 8.4] },
  list: [
    { n: '羽根', f: 'quill', t: [0.35, 0, 0], p: [-1.5, 0.75, 2.5] },
    { n: '刀齒', f: 'edge', t: [0, 0, 0], p: [0.9, 1.0, 2.7] },
    { n: '仰望', f: 'up', t: [0, 0, 0], p: [2.6, 0.45, 5.0] },
    { n: '落地的地方', t: [0, 0.9, 0], p: [2.6, 2.5, 7.4] },
    { n: '古書城', t: [-0.6, 9.2, -2.4], p: [6.5, 12.5, 27] },
  ],
};
const ER = 10.4;                                              // 地面那塊圓的半徑

export function createFeather(THREE, opts = {}) {
  const V3 = THREE.Vector3, scale = opts.scale ?? 1, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const group = new THREE.Group(); group.scale.setScalar(scale);
  const trash = [], track = (o) => { trash.push(o); return o; }, r = mulberry(65), events = [], none = () => {};
  const f = (v) => ({ value: v }), U = {
    uSunL: f(new V3(0.3, 0.8, 0.5)), uEye: f(new V3(0, 3, 14)), uDay: f(1), uDusk: f(0), uT: f(0), uScale: f(800),
    uF: f(new THREE.Matrix4()), uBend: f(0), uTwist: f(0), uPanic: f(0), uLeg: f(0), uSeam: f(0), uEgg: f(0), uOld: f(0), uC: f(new V3(0, 20, 0)), uTip: f(new V3()), uQl: f(new V3()),
    uAir: f(0), uBl: f(new V3(0, 10, 0)), uBa: f(0), uFree: f(0), uStack: f(1), uSilk: f(0), uSilkA: f(0), uSign: f(0), uLines: f(0), uForce: f(0), uCut: f(0), uWet: f(0), uSand: f(0), uMan: f(0), uStamp: f(0),
    uPuff: f(new THREE.Vector4(0, 0, 9, 0)), uWp: f(new V3()), uPop: f(new THREE.Vector2(-1, 0)),
  }, u = (n) => U[n];
  const mat = (vs, fs, o = {}) => track(new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: fs, ...o }));
  const add = (geo, m, o = {}) => { const x = new THREE.Mesh(track(geo), m); Object.assign(x, o); group.add(x); return x; };
  const END = 'gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);';

  // ── 羽片：一根一根的羽枝 ──
  const vaneM = mat(`attribute vec4 aB;attribute vec2 aE;varying vec3 vP,vN;varying vec4 vB;varying vec3 vQ;varying float vG;${LIT}${FEA}
    void main(){vG=aE.x;float uu=position.x,w=position.y,W=vw(uu,aB.z),q=min(abs(w)/W,1.);vec3 T,N,B;frame(uu,T,N,B);
     // 羽枝的末端跟著風抖；窄的前緣比較硬
     float fl=q*q*(aB.z>0.?1.:.22)*(.010+.085*uPanic)*(sin(uT*(7.+5.*uPanic)+uu*24.+sin(uT*2.3+uu*7.)*1.6)+.45*sin(uT*19.+aB.w*40.)*uPanic);
     float h=lift(w,W),e=.012,sl=(lift(w+e,W)-lift(w-e,W))/(2.*e);vec3 p=spine(uu)+B*w+N*(h+fl+position.z);
     vP=p=(uF*vec4(p,1.)).xyz;vN=mat3(uF)*normalize(N-B*sl);vB=aB;vQ=vec3(uu,w/W,aE.y);${END}}`, `
    varying vec3 vP,vN;varying vec4 vB;varying vec3 vQ;varying float vG;uniform float uLeg,uSeam,uEgg;${LIT}
    void main(){vec3 V=normalize(uEye-vP),N=normalize(vN),S=uSunL;float front=dot(N,V)<0.?-1.:1.;N*=front;
     float s=vB.x,a=vB.y,px=fwidth(s*vQ.z),near=1.-smoothstep(.003,.012,px);
     // 每根羽枝中間高、兩邊低；貼近看有更細的羽小枝
     float side=vB.z*3.,streak=.55*vn(vec3(vG*44.,side,1.))+.45*vn(vec3(vG*130.,side,4.)),ridge=1.-.34*smoothstep(.15,1.,abs(a))*(1.-.6*smoothstep(.006,.03,px)),bar=near>0.?.5+.5*sin((s*vQ.z*420.)+abs(a)*5.):.5;
     vec3 c=mix(vec3(.60,.60,.605),vec3(.90,.89,.865),smoothstep(.18,.72,streak))*ridge*(1.-.12*near*bar)*(.82+.18*smoothstep(0.,.22,s));c*=mix(vec3(.90,.87,.82),vec3(1.),smoothstep(.16,.42,vQ.x));
     float di=dot(N,S),nv=max(dot(N,V),0.);vec3 R=reflect(-V,N),sc=sunCol();
     // 白光透：太陽在另一面時，光從羽片透過來
     vec3 col=c*(ambient(N)*.92+sc*(max(di,0.)*.80+max(-di,0.)*.58*vec3(1.,.95,.86)));
     col+=c*vec3(.66,.72,.86)*(.44+.26*pow(1.-nv,2.))*night();col+=ambient(R)*pow(1.-nv,4.)*.25;
     col+=(sc*.25+.05)*pow(max(dot(R,S),0.),18.)*(.3+uEgg);
     // 緊身褲：薄薄一層，側面比較深；刀齒旁邊一道縫線邊，羽軸兩側也有
     float q=abs(vQ.y);col*=mix(vec3(1.),mix(vec3(.62,.55,.52),vec3(1.,.97,.95),smoothstep(.0,.75,nv)),uLeg*.85);
     if(uSeam>.01){float d=fract(vQ.x*74.),st=(smoothstep(.012+px*1.5,.004,abs(q-.875))+smoothstep(.014+px*1.5,.004,abs(q-.10)))*smoothstep(.10,.18,d)*smoothstep(.72,.64,d)*smoothstep(.2,.3,vQ.x)*smoothstep(.985,.95,vQ.x);col=mix(col,vec3(.36,.17,.10)*(ambient(N)+sc*max(di,0.)*.7+.15),min(st,1.)*uSeam);
      float g=smoothstep(.05,.0,abs(q-.875))*.18;col*=1.-g*uSeam;}
     gl_FragColor=vec4(tone(col),1.);}`, { side: THREE.DoubleSide });
  const vaneG = [vanes(THREE, 26, 2), phone ? vanes(THREE, 84, 5) : vanes(THREE, 150, 8)].map(track);
  const vane = new THREE.Mesh(vaneG[1], vaneM); vane.frustumCulled = false; vane.raycast = none; group.add(vane);
  // 點選用的替身（不畫）：羽毛的頂點是在 shader 裡算的，滑鼠點不到
  const proxy = new THREE.Mesh(track(new THREE.BoxGeometry(LF, 0.5, 1.15)), track(new THREE.MeshBasicMaterial({ visible: false }))); proxy.matrixAutoUpdate = false; group.add(proxy);

  // ── 羽軸；羽根是空心透明的管 ──
  const shaft = add(stem(THREE, phone ? 26 : 44, phone ? 7 : 12), mat(`varying vec3 vP,vN;varying float vU;${LIT}${FEA}
    void main(){vec3 T,N,B;frame(position.x,T,N,B);vec3 d=B*cos(position.y)+N*sin(position.y);vP=(uF*vec4(spine(position.x)+d*position.z+N*(.004),1.)).xyz;vN=mat3(uF)*d;vU=position.x;vec3 p=vP;${END}}`, `
    varying vec3 vP,vN;varying float vU;${LIT}
    void main(){vec3 V=normalize(uEye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float nv=max(dot(N,V),0.),hol=1.-smoothstep(.13,.20,vU);vec3 R=reflect(-V,N);
     vec3 c=mix(vec3(.93,.89,.78),vec3(.98,.95,.88),vU),l=ambient(N)+sunCol()*(max(dot(N,uSunL),0.)*.8+.18);vec3 col=c*l+ambient(R)*.35*pow(1.-nv,2.)+sunCol()*pow(max(dot(R,uSunL),0.),40.)*.9+vec3(.30,.36,.48)*night()*.35;
     float pith=smoothstep(.55,.9,sin(vU*210.))*hol*.18;gl_FragColor=vec4(tone(col),mix(1.,clamp(.16+.72*pow(1.-nv,1.6)+pith,0.,1.),hol));}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), { renderOrder: 3, frustumCulled: false, raycast: none });

  // ── 羽絮：百來根白光透的細毛，慌亂時像頭髮一樣流甩 ──
  const NDN = phone ? 64 : 124, fluff = add(down(THREE, NDN, phone ? 7 : 11), mat(`attribute vec4 aB;varying vec3 vP,vD;varying vec3 vS;uniform float uScale;${LIT}${FEA}
    vec3 up;
    vec3 hair(float s){vec3 T,N,B;frame(position.x,T,N,B);float l=aB.y,ph=aB.z*6.2831,k=aB.w;vec3 d=normalize(B*cos(aB.x)+N*(sin(aB.x)*.7+.15)+T*(.25-.5*k));
     // 平常：順著往上的氣流翹起來；慌亂時整束流甩
     float a=s*s*(.05+.52*uPanic)*l,w=uT*(3.2+7.5*uPanic);
     float cu=5.+4.*k;vec3 curl=(T*sin(s*cu+ph)+N*cos(s*cu*.9+ph*1.7))*l*.17*s*(1.-uPanic*.35);
     return spine(position.x)+d*l*s*(1.-.25*s)+curl+up*l*s*s*(.24+.20*sin(w*.6+ph))+N*a*(sin(w+s*4.+ph)+.5*sin(w*1.9+ph*2.+s*7.))+T*a*(cos(w*.8+s*3.5+ph*1.3)-.5*uPanic)+B*a*.6*sin(w*1.3+ph+s*5.);}
    void main(){up=transpose(mat3(uF))*vec3(0.,1.,0.);float s=position.y;vec3 a=hair(s),b=hair(s+.03);vec3 p=(uF*vec4(a,1.)).xyz;vec3 t=mat3(uF)*(b-a);vD=normalize(t);vec3 sd=normalize(cross(vD,uEye-p));
     vec4 m=modelViewMatrix*vec4(p,1.);float w=max((.052+.020*aB.w)*sin(3.1416*pow(min(s+.04,1.),.62))+.004,1.1*-m.z/uScale);p+=sd*position.z*w;vP=p;vS=vec3(position.z,s,aB.z);${END}}`, `
    varying vec3 vP,vD,vS;${LIT}
    void main(){float x=abs(vS.x),s=vS.y,near=1.-smoothstep(.06,.22,fwidth(s*30.)),h=abs(fract(s*34.-x*2.6+vS.z*7.)-.5)*2.;
     float al=smoothstep(.16,.0,x)*.66+mix(.17,smoothstep(.70,.10,h)*.50,near)*(1.-x);al*=(1.-.55*s)*smoothstep(0.,.03,s);if(al<.01)discard;
     vec3 V=normalize(uEye-vP);float tr=pow(max(dot(-V,uSunL),0.),3.),di=sqrt(max(1.-pow(dot(vD,uSunL),2.),0.));
     vec3 c=vec3(.99,.985,.97)*(ambient(vec3(0.,1.,0.))*.95+sunCol()*(.50*di+.9*tr)+vec3(.30,.35,.46)*night()*.7);gl_FragColor=vec4(tone(c),al);}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), { renderOrder: 4, frustumCulled: false, raycast: none });

  // ── 古書城 ──
  const city = layout(), bookM = mat(`attribute float aK;attribute vec4 aI;varying vec3 vP,vN,vQ,vS;varying float vK;varying vec4 vI;uniform vec2 uPop;${LIT}
    void main(){mat3 m=mat3(instanceMatrix);vec3 s=vec3(length(m[0]),length(m[1]),length(m[2]));vQ=position;vS=s;vK=aK;vI=aI;vec3 q=position;if(abs(aI.w-uPop.x)<.25)q.z+=uPop.y*.30;
     vN=normalize(m*(normal/(s*s)));vec3 p=(instanceMatrix*vec4(q,1.)).xyz;vP=p;${END}}`, `
    varying vec3 vP,vN,vQ,vS;varying float vK;varying vec4 vI;uniform float uOld;uniform vec2 uPop;${LIT}
    // 一扇拱窗：回傳到窗框的距離
    float arch(vec2 p,vec2 b){p.x=abs(p.x);return p.y>0.?length(p)-b.x:max(p.x-b.x,-p.y-b.y);}
    void main(){vec3 N=normalize(vN),V=normalize(uEye-vP),q=vQ,w=q*vS;if(dot(N,V)<0.)N=-N;float id=floor(vI.x+.5),r1=vI.y,fw=length(fwidth(w)),k=1.-smoothstep(.02,.10,fw),pop=step(abs(vI.w-uPop.x),.25)*uPop.y;
     // 舊書的顏色：羊皮紙、褐、赭、褪色的綠、酒紅、墨藍、駝
     vec3 c=id<.5?vec3(.40,.325,.215):id<1.5?vec3(.115,.066,.036):id<2.5?vec3(.195,.108,.050):id<3.5?vec3(.066,.080,.056):id<4.5?vec3(.130,.036,.032):id<5.5?vec3(.042,.054,.078):vec3(.265,.190,.112);
     vec3 gold=vec3(.60,.41,.15);float n=fbm(w*vec3(2.6,6.,2.6)+r1*40.),g=0.,lit=0.,spec=.05;
     if(vK>.5&&vK<1.5){ // 書頁：一張一張，邊緣泛黃
      float y=vQ.y*vS.y,a=vn(vec3(y*(110.),w.x*.8+w.z*.8,r1*9.)),b=vn(vec3(y*34.,w.x*.5+w.z*.5,r1*5.));c=mix(vec3(.33,.245,.145),vec3(.62,.53,.385),.15+.5*mix(.5,a,k)+.4*b);c*=.72+.28*smoothstep(.5,.30,abs(q.y));c=mix(c,vec3(.46,.33,.18),.45*smoothstep(.55,.8,n));spec=0.;
     }else{
      c*=.62+.72*n;c=mix(c,c*1.9+.05,.35*smoothstep(.40,.5,max(abs(q.x),abs(q.y)*step(1.5,vK)))*smoothstep(.35,.75,n));   // 邊角磨白
      if(vK>1.5){ // 書背：幾道隆起的竹節、金線、一格一格的窗
       float L=q.x*5.,cell=floor(L+.5),fx=(fract(L+.5)-.5)*vS.x/5.,band=abs(abs(fx)-vS.x*.1);c*=1.-.30*smoothstep(.035,.0,abs(band-.018));c*=1.+.25*smoothstep(.022,.0,band);g=max(g,smoothstep(.007+fw*.7,.002,abs(band-.045))*.9);
       float H=vS.y,hh=min(H*.28,.17);if(mod(cell+floor(r1*7.),4.)<.5){c=mix(c,mix(vec3(.11,.028,.022),vec3(.035,.042,.032),step(.5,fract(r1*13.))),.75*step(abs(fx),vS.x*.072)*step(abs(w.y),H*.34));g=max(g,smoothstep(.010+fw,.003,abs(max(abs(fx)-vS.x*.066,abs(w.y)-H*.30))));}
       else for(int i=-1;i<=1;i++){float o=float(i)*vS.x*.052,on=step(.42,h1(vec3(cell,float(i),r1*91.)));vec2 a=vec2(fx-o,w.y-hh*.38),b=vec2(min(vS.x*.0135,.026),hh*1.0);float d=arch(a,b),in_=smoothstep(.003+fw*.5,-.003,d);c=mix(c,c*.22,in_);g=max(g,smoothstep(.005+fw*.7,.001,abs(d-.006))*.8);lit=max(lit,in_*on);}
      }else{ // 封面：一圈金框
       vec2 e=(.5-abs(q.xz))*vS.xz;float d=min(e.x,e.y);g=max(g,(smoothstep(.014+fw,.004,abs(d-.10))+.6*smoothstep(.010+fw,.003,abs(d-.135)))*step(.5,max(abs(vN.y)+.3,step(.49,abs(q.y)))));vec2 m2=abs(q.xz*vS.xz);float lz=m2.x*.8+m2.y-min(vS.x,vS.z)*.20;if(vI.w<999.)g=max(g,smoothstep(.010+fw,.003,abs(lz))+.5*smoothstep(.008+fw,.002,abs(lz+.05)));}
      g*=.30+.60*smoothstep(.25,.6,n);   // 金箔掉了一些
     }
     float ao=mix(.50,1.,smoothstep(0.,1.3,vP.y))*(1.-.34*smoothstep(.36,.5,abs(q.y))*step(abs(N.y),.7));vec3 R=reflect(-V,N),sc=sunCol();float di=max(dot(N,uSunL),0.);
     vec3 l=ambient(N)*ao+sc*di*1.0;vec3 col=c*l+sc*pow(max(dot(R,uSunL),0.),14.)*spec;
     col=mix(col,gold*(l*.75+ambient(R)*.5+sc*pow(max(dot(R,uSunL),0.),8.)*1.2)+gold*(.10*night()+.28*uOld+pop*.5),clamp(g,0.,1.)*.85);
     col=mix(col,vec3(1.25,.72,.26)*(.10+1.15*night()+.55*uOld*(1.-.5*night())+pop),lit*(.14+.86*max(night(),uOld*.75)));
     gl_FragColor=vec4(tone(col),1.);}`);
  const place = (geo, list, off) => {
    const n = list.length, A = new Float32Array(n * 4), m = new THREE.InstancedMesh(geo, bookM, n), q = new THREE.Quaternion(), q2 = new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), Math.PI / 2), Y = new V3(0, 1, 0), M = new THREE.Matrix4();
    list.forEach((b, i) => { q.setFromAxisAngle(Y, b.yaw); if (b.up) q.multiply(q2); M.compose(new V3(...b.p), q, new V3(...b.s)); m.setMatrixAt(i, M); A.set([b.c, b.r, 0, off + i], i * 4); }); return [m, A];
  };
  const bookG = [track(book(THREE, true)), track(book(THREE, false))], roofG = track(roof(THREE));
  const [books, bA] = place(bookG[1], city.books, 0), [roofs, rA] = place(roofG, city.roofs, 1000);
  for (const g of bookG) g.setAttribute('aI', new THREE.InstancedBufferAttribute(bA, 4)); roofG.setAttribute('aI', new THREE.InstancedBufferAttribute(rA, 4));
  for (const m of [books, roofs]) { m.computeBoundingSphere(); m.boundingSphere.radius += 0.5; group.add(m); trash.push(m); }

  // ── 地面：中間一灘蛋白的白，外面一層古：沙、舊紙屑；鵝毛與塔的影子；從乾到溼 ──
  const groundG = (() => { const RN = phone ? 10 : 16, AN = phone ? 40 : 64, P = [0, 0.05, 0], I = [], id = (q, a) => (q ? 1 + (q - 1) * AN + (a % AN) : 0); for (let q = 1; q <= RN; q++) for (let a = 0; a < AN; a++) { const R = ER * Math.pow(q / RN, 1.15), x = Math.cos(a / AN * TAU) * R, z = Math.sin(a / AN * TAU) * R; P.push(x, 0.012 + 0.045 * ss(ER, ER * 0.7, R), z); }
    for (let a = 0; a < AN; a++) { I.push(0, id(1, a + 1), id(1, a)); for (let q = 1; q < RN; q++) I.push(id(q, a), id(q, a + 1), id(q + 1, a), id(q, a + 1), id(q + 1, a + 1), id(q + 1, a)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; })();
  const ground = add(groundG, mat(`varying vec3 vP;void main(){vec3 p=position;vP=p;${END}}`, `
    varying vec3 vP;uniform vec3 uC,uTip,uQl,uWp;uniform float uWet,uEgg,uOld,uSand;uniform vec4 uPuff;${LIT}
    float seg(vec2 p,vec2 a,vec2 b,out float h){vec2 d=b-a;h=clamp(dot(p-a,d)/max(dot(d,d),1e-4),0.,1.);return length(p-a-d*h);}
    void main(){vec2 p=vP.xz;float R=length(p),fw=length(fwidth(p)),n=fbm(vec3(p*1.2,2.)),n2=vn(vec3(p*6.,5.)),k=1.-smoothstep(.02,.09,fw),gr=mix(.5,h1(floor(vec3(p*46.,1.))),k);
     if((1.-R/${ER.toFixed(1)})*3.4+(n-.5)*.9+(n2-.5)*.3<.14)discard;vec3 V=normalize(uEye-vP),N=vec3(0.,1.,0.),sc=sunCol();
     // 古：沙土上散著發黃的紙屑
     vec3 c=mix(vec3(.235,.185,.125),vec3(.43,.35,.245),n)*(.80+.40*gr);vec2 cl=floor(p*1.9),cf=fract(p*1.9)-.5;float rr=h1(vec3(cl,7.)),an=rr*19.;cf=mat2(cos(an),-sin(an),sin(an),cos(an))*(cf-(vec2(h1(vec3(cl,2.)),h1(vec3(cl,3.)))-.5)*.3);float ps=.55+.9*h1(vec3(cl,4.)),pg=step(.80,rr)*step(abs(cf.x),.20*ps)*step(abs(cf.y),.14*ps)*smoothstep(4.1,5.6,R);
     c=mix(c,vec3(.56,.47,.325)*(.80+.30*n2)*(1.-.35*k*step(.5,fract(cf.y*26.))*step(abs(cf.x),.16)*step(abs(cf.y),.12)),pg*.9);
     // 蛋白：一灘不規則的白，邊緣微微隆起、半透明，面上發亮
     float th=atan(p.y,p.x),er=3.55+.34*sin(th*3.+1.)+.22*sin(th*5.-.6)+.12*sin(th*9.+2.),d=er-R,egg=smoothstep(-.02-fw,.05,d),dome=smoothstep(0.,.42,d),rim=exp(-pow((d-.14)*9.,2.));
     N=normalize(vec3(p/max(R,.01)*(1.-dome)*.9*egg,1.).xzy+vec3((n2-.5)*.05,0.,(n-.5)*.06)*egg);
     float milk=smoothstep(.25,.85,fbm(vec3(p*.85,8.)))*.45+.22*(1.-dome)+.16;c=mix(c,mix(c*vec3(.80,.82,.84),vec3(.72,.72,.70),milk),egg);
     float ao=mix(.45,1.,smoothstep(8.6,4.6,R)*.75+.25)*(1.-.5*smoothstep(2.1,1.0,distance(p,vec2(${TOWER[0].toFixed(1)},${TOWER[1].toFixed(1)}))));
     // 影子：羽毛的兩端沿著陽光投到地上，離地越遠越糊；塔的影子是一長條
     vec3 S=vec3(uSunL.xz,max(uSunL.y,.16));vec2 a=uQl.xz-S.xy*(uQl.y/S.z),b=uTip.xz-S.xy*(uTip.y/S.z);float h,sd=seg(p,a,b,h),hy=max(mix(uQl.y,uTip.y,h),0.),wd=.40*smoothstep(0.,.3,h)*sqrt(max(1.-h*h*h,0.))+.05,so=.05+.13*hy;
     float sh=1.-.80/(1.+.22*hy)*smoothstep(so,-so,sd-wd)*(.88+.12*sin((h*60.+sd*9.)));vec2 tw=vec2(${TOWER[0].toFixed(1)},${TOWER[1].toFixed(1)});float h2,s2=seg(p,tw,tw-S.xy*(${TOP.toFixed(1)}/S.z),h2);sh*=1.-.78*smoothstep(.22+h2*1.1,-.1-h2*.5,s2-mix(1.25,.75,h2));
     // 貼近地面時，底下那層空氣是暗的
     float h3_,s3=seg(p,uQl.xz,uTip.xz,h3_),y3=max(mix(uQl.y,uTip.y,h3_),0.);ao*=1.-.72*exp(-y3*1.3)*smoothstep(1.35,.10,s3);
     // 從乾到溼：羽尖碰到的地方慢慢暈開
     float dw=distance(p,uWp.xz)+(n2-.5)*.22+(n-.5)*.5,wr=uWet*2.3,wet=smoothstep(wr,wr-.10,dw)*step(.01,uWet),edge=exp(-pow((dw-wr)*13.,2.))*step(.01,uWet)*(1.-uWet*.6);c*=mix(vec3(1.),vec3(.44,.42,.40),wet);c*=1.-.25*edge;
     vec3 R_=reflect(-V,N),l=ambient(N)*ao+sc*max(dot(N,uSunL),0.)*sh;float fr=pow(1.-max(dot(N,V),0.),4.);vec3 col=c*l;
     col+=(egg*(.10+.25*uEgg)+wet*.65)*(ambient(R_)*(.12+.9*fr)+sc*pow(max(dot(R_,uSunL),0.),90.)*1.6*sh);col+=egg*c*(.16*uEgg*(.6+.4*uDay)+vec3(.10,.115,.15)*night());col+=egg*rim*vec3(1.,.98,.92)*(.10+.14*uEgg)*(ambient(N)+sc*.5);
     // 夜裡，書的窗光照在地上
     col+=c*vec3(1.,.66,.36)*(smoothstep(2.,8.5,R)*.16*night()+.035*night()+.10*uOld*smoothstep(3.,8.5,R));
     float pr=uPuff.z*2.2,pd=distance(p,uPuff.xy);col=mix(col,vec3(.62,.54,.42)*l,.45*smoothstep(.35,0.,abs(pd-pr))*exp(-uPuff.z*2.2)*uPuff.w);
     gl_FragColor=vec4(tone(col),1.);}`), { renderOrder: -1 });

  // ── 細線：重力、浮力（簽合同時在重心絞在一起）、蜘蛛絲、力線 ──
  const NS = phone ? 24 : 40, KL = [[0, 1], [1, 1], [2, 7], [3, phone ? 9 : 13]];
  const lines = (() => {
    const P = [], I = [], A = []; for (let i = 0; i <= NS; i++) P.push(i / NS, -1, 0, i / NS, 1, 0); for (let i = 0; i < NS; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } for (const [kd, n] of KL) for (let i = 0; i < n; i++) A.push(kd, n > 1 ? i / (n - 1) : 0, r(), r());
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.instanceCount = A.length / 4;
    return add(g, mat(`attribute vec4 aL;varying vec4 vC;varying vec2 vS;uniform vec3 uC,uBl,uTip;uniform float uSign,uLines,uSilk,uSilkA,uForce,uScale,uFree;${LIT}${FEA}
      vec3 crv(float s){float kd=aL.x;
       if(kd<1.5){float sg=kd<.5?-1.:1.,y0=mix(-.40,.55,uSign),d=-y0+s*4.1,y=d*sg;float in_=smoothstep(.62,.30,abs(y))*uSign,a=y*15.+uT*1.6+(kd<.5?0.:3.14159);
        float wv=.05*sin(d*2.1-uT*1.3*sg+kd*2.)*smoothstep(.3,1.4,d);return uC+vec3(cos(a)*.15*in_+wv,y,sin(a)*.15*in_)+normalize(vec3(uEye.x-uC.x,0.,uEye.z-uC.z)+1e-4)*.45;}
       if(kd<2.5){float u0=.34+.40*aL.y,w=(aL.z-.35)*.7*vw(u0,aL.z-.35);vec3 a=onVane(u0,w,-.03),e=vec3(aL.y-.5,aL.z-.5,aL.w-.5),b=uBl+e*.55;float q=s*uSilk;vec3 p=mix(a,b,q);p.y-=.16*sin(3.1416*q)*(1.-.5*uFree);p+=e.zxy*.10*sin(q*9.+uT*2.);return p;}
       float az=aL.y*6.2831+aL.z*.3,t=s*(.55+.45*aL.w),h=t*3.5;return uTip+vec3(cos(az)*(.05+.62*sin(t*2.6)*(1.+.25*sin(uT*.9+aL.z*9.))),h,sin(az)*(.05+.62*sin(t*2.6)));}
      void main(){float s=position.x,kd=aL.x;vec3 p=crv(s),t=crv(s+.012)-crv(s-.012);vec3 sd=normalize(cross(t,uEye-p)+1e-5);vec4 m=modelViewMatrix*vec4(p,1.);float w=(kd<1.5?.020:kd<2.5?.0065:.011*(1.-.6*s)),mn=(kd<2.5&&kd>1.5?.8:1.2)*-m.z/uScale;float k=min(w/mn,1.);
       vec3 gold=vec3(1.05,.58,.17),sky=vec3(.62,.86,1.15);float fl=fract(s*6.-uT*(kd<.5?.55:kd<1.5?.55:.5)),dash=smoothstep(.0,.15,fl)*smoothstep(1.,.35,fl);
       float al=kd<1.5?uLines*(.35+.65*dash)*smoothstep(1.,.55,s)*(.55+.45*uSign):kd<2.5?uSilkA*.95*step(s,uSilk+.02):uForce*(.25+.75*dash)*smoothstep(1.,.5,s)*smoothstep(0.,.05,s);
       vC=vec4(kd<.5?gold:kd<1.5?sky:kd<2.5?vec3(1.,1.,1.1):vec3(.95,.98,1.1),al*mix(.55,1.,k));vS=vec2(position.y,s);p+=sd*position.y*max(w,mn);if(al<.004)p=vec3(0.,-9.,0.);${END}}`, `
      varying vec4 vC;varying vec2 vS;${LIT}
      void main(){gl_FragColor=vec4(tone(vC.rgb*mix(.9,1.15,uDay)),vC.a*smoothstep(1.,.35,abs(vS.x)));}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), { renderOrder: 6, frustumCulled: false, raycast: none });
  })();
  // 封蠟：簽了就蓋上去，取消就裂成兩半掉開
  const seal = add(new THREE.PlaneGeometry(2, 2), mat(`varying vec2 vQ;uniform vec3 uC,uEye;uniform float uStamp,uScale;void main(){vQ=position.xy;vec4 m=modelViewMatrix*vec4(uC+normalize(uEye-uC)*.72,1.);float s=.19*${scale.toFixed(3)};m.xy+=position.xy*s*(1.+.9*max(1.-uStamp*3.,0.)*step(.001,uStamp));gl_Position=projectionMatrix*m;}`, `
    varying vec2 vQ;uniform float uSign,uLines,uStamp;${LIT}
    void main(){vec2 q=vQ*1.12;float off=(1.-uSign)*.55;q.x-=sign(q.x+.12*sin(q.y*9.))*off*.5;float th=atan(q.y,q.x),R=.80+.05*sin(th*5.+1.)+.035*sin(th*11.),d=length(q);if(d>R||(off>.0&&abs(vQ.x)<off*.25))discard;
     // 蓋章的圖案：一根小羽毛
     vec2 p=mat2(.82,.57,-.57,.82)*q;float fe=abs(p.x)-.17*sqrt(max(1.-p.y*p.y*3.2,0.)),ht=smoothstep(R,R-.16,d)*.8-.35*smoothstep(.60,.55,d)+.30*smoothstep(.03,-.03,fe)*(.6+.4*sin(p.y*46.+abs(p.x)*26.))+.25*smoothstep(.03,.0,abs(p.x))*step(abs(p.y),.55);
     vec3 N=normalize(vec3(-dFdx(ht),-dFdy(ht),.10));float di=max(dot(N,normalize(vec3(-.4,.7,.6))),0.);vec3 c=vec3(.52,.035,.03)*(.35+.9*di)*(.35+.75*uDay)+vec3(1.,.7,.6)*pow(di,24.)*.35;gl_FragColor=vec4(tone(c),smoothstep(0.,.25,uLines)*mix(.0,1.,smoothstep(0.,.6,uSign)));}`, { transparent: true, depthWrite: false }), { renderOrder: 7, frustumCulled: false, raycast: none });

  // ── 奶油：刀齒把空氣切開，捲起一片一片半透明的奶油捲 ──
  const butter = (() => {
    const n = phone ? 18 : 30, P = [], I = [], A = []; for (let i = 0; i <= n; i++) P.push(i / n, -1, 0, i / n, 1, 0); for (let i = 0; i < n; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const N = phone ? 6 : 9; for (let i = 0; i < N; i++) A.push((i + 0.5) / N, r(), r(), r());
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.instanceCount = N;
    return add(g, mat(`attribute vec4 aL;varying vec3 vP,vN;varying vec3 vS;uniform float uCut;${LIT}${FEA}
      vec3 T,N,B;vec3 root;float g_;
      vec3 roll(float s){float R0=.10+.26*g_,a=s*(2.+7.5*g_),R=R0*(1.-.62*s);return root+(-B)*(R0*.95-R*cos(a)+.35*g_*g_)+T*(R*sin(a)*sign(aL.w-.5)+.25*g_*(aL.z-.5));}
      void main(){float ph=uT*.30+aL.y*3.,u0=.28+.62*aL.x;g_=fract(ph);float s=position.x;frame(u0,T,N,B);root=spine(u0)+B*(-vw(u0,-1.)*.98);vec3 p=roll(s),t=roll(s+.02)-p;vec3 ax=normalize(N*.85+B*.30+T*(.55+.4*aL.z)*sign(aL.y-.5));p+=ax*position.y*(.20+.06*aL.z)*smoothstep(0.,.06,g_)*(1.-.30*s);
       vN=mat3(uF)*normalize(cross(ax,t));vP=p=(uF*vec4(p,1.)).xyz;vS=vec3(position.y,s,uCut*smoothstep(0.,.10,g_)*smoothstep(1.,.62,g_));if(vS.z<.004)p=vec3(0.,-9.,0.);${END}}`, `
      varying vec3 vP,vN,vS;${LIT}
      void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N);float nv=max(dot(N,V),0.);vec3 c=vec3(1.05,.83,.42)*(ambient(N)+sunCol()*(max(dot(N,uSunL),0.)*.75+.25)+.12)+ambient(R)*pow(1.-nv,3.)*.6+sunCol()*pow(max(dot(R,uSunL),0.),30.)*.7;
       float st=.5+.5*sin(vS.x*16.);gl_FragColor=vec4(tone(c*(.90+.10*st)),vS.z*(.66+.30*pow(1.-nv,1.5))*smoothstep(1.,.90,abs(vS.x)));}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), { renderOrder: 5, frustumCulled: false, raycast: none });
  })();

  // ── 粒子：空氣分子（兩顆黏在一起）、一團空氣、灰塵、落地的沙、羽根裡流動的空氣 ──
  const KN = phone ? [230, 36, 90, 120, 26] : [620, 36, 190, 300, 54];
  const dots = (() => {
    const P = [], A = [], G = []; KN.forEach((n, kd) => { for (let i = 0; i < n; i++) { P.push(kd === 1 ? i % 4 : kd, kd === 1 ? Math.floor(i / 4) % 3 : i / n, kd === 1 ? Math.floor(i / 12) : 0); A.push(r(), r(), r(), r()); G.push(kd); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aG', new THREE.Float32BufferAttribute(G, 1));
    const x = new THREE.Points(track(g), mat(`attribute vec4 aA;attribute float aG;uniform float uScale,uAir,uBa,uFree,uStack,uSand,uOld;uniform vec3 uC,uBl,uTip,uQl;uniform vec4 uPuff;varying vec4 vC;varying vec3 vK;${LIT}${FEA}
      void main(){float kd=aG,a=0.,sz=.05,rot=aA.x*6.28+uT*(aA.y-.5)*1.6,two=0.;vec3 p=vec3(0.),c=vec3(1.),li=ambient(vec3(0.,1.,0.))*1.15+sunCol()*.75+vec3(.20,.24,.32)*night();
       if(kd<.5){ // 從下面來 → 沿著羽面滑一圈（導覽）→ 從羽面往上跳走
        float ph=fract(aA.x+uT*(.085+.055*aA.y)),q0=smoothstep(0.,.36,ph),q1=clamp((ph-.34)/.34,0.,1.),q2=clamp((ph-.66)/.34,0.,1.),sd=aA.w>.42?1.:-1.,u0=clamp(.24+.64*aA.z+.14*(aA.y-.5)*q1*2.,.2,.95),w=sd*vw(u0,sd)*(.12+.84*q1);
        vec3 s=onVane(u0,w,.07+.05*abs(sin(q1*9.4))*(1.-q2));vec3 fr=vec3((aA.y-.5)*1.9,-2.5,(aA.w-.5)*1.5);float e=1.-q0;
        p=s+fr*e*e+vec3((aA.z-.5)*1.3,3.3,(aA.x-.5)*1.0)*(q2*(1.4-.4*q2));p.x+=.10*sin(uT*1.7+aA.y*30.)*e;a=smoothstep(0.,.10,ph)*smoothstep(1.,.72,ph)*smoothstep(aA.y-.06,aA.y+.06,uAir*1.12)*.92;sz=.105+.06*aA.w;two=1.;c=aA.z>.80?vec3(1.12,.88,.80):vec3(.82,.95,1.12);}
       else if(kd<1.5){ // 一團空氣：疊在一起、兩兩換位置；被絲黏住時擠成一團，放開時往上散掉
        vec3 g=position;float tt=uT*.55,ep=floor(tt),q=smoothstep(.15,.85,fract(tt)),ax=mod(floor(ep/2.),3.);vec3 d=vec3(0.);float o=0.;
        if(ax<.5){o=mod(g.x,2.)<.5?1.:-1.;d.x=o;}else if(ax<1.5){if(g.y<1.5){o=g.y<.5?1.:-1.;d.y=o;}}else if(g.z<1.5){o=g.z<.5?1.:-1.;d.z=o;}
        vec3 off=d*(mod(ep,2.)<.5?.5-.5*cos(3.14159*q):.5+.5*cos(3.14159*q))+d.yzx*.55*sin(3.14159*q);   // 換過去、換回來
        vec3 grid=(g-vec3(1.5,1.,1.)+off)*.215,ba=normalize(aA.xyz-.5)*.46*pow(aA.w,.4)+.03*sin(uT*3.+aA.xyz*40.);p=uBl+mix(ba,grid,uStack)+normalize(aA.xyz-.5+vec3(0.,.35,0.))*uFree*(1.2+2.*aA.w)+vec3(0.,uFree*uFree*2.2,0.);a=uBa*.95;sz=.20;two=1.;c=aA.w>.80?vec3(1.12,.88,.80):vec3(.82,.95,1.12);}
       else if(kd<2.5){ // 灰塵：停在空中慢慢往上，鵝毛從它們中間落下
        vec3 H=vec3(4.2,3.4,3.);vec3 q=aA.xyz*H*2.+vec3(.25*sin(uT*.3+aA.w*20.),uT*(.10+.16*aA.w),.2*cos(uT*.27+aA.w*30.))-uC;q=mod(q,H*2.)-H;p=uC+q;vec3 e=abs(q)/H;a=(1.-smoothstep(.7,1.,max(e.x,max(e.y,e.z))))*(.30+.45*uOld);sz=.016+.03*aA.w*aA.w;c=mix(vec3(1.,.97,.90),vec3(1.05,.78,.42),step(.55,aA.w)*.8);}
       else if(kd<3.5){ // 沙：貼著地的一層，鵝毛隔著它；碰到地、有東西落地時揚起來
        float an=aA.x*6.2831+uT*(.10+.12*aA.y),t=uPuff.z;if(aA.w<.5){vec2 b=mix(uQl.xz,uTip.xz,aA.z*1.1-.05)+vec2(cos(an),sin(an))*(.15+.75*aA.y);float y=mix(uQl.y,uTip.y,aA.z);p=vec3(b.x,.07+.20*aA.y*(.6+.4*sin(uT*1.1+aA.x*30.)),b.y);p.y=min(p.y,max(y-.05,.07));a=uSand*.75*smoothstep(1.6,.5,y);}
        else{float v=1.4+2.*aA.y;p=vec3(uPuff.x,.06,uPuff.y)+vec3(cos(an)*v,0.,sin(an)*v)*(1.-exp(-t*2.2))*.65;p.y+=(.25+.9*aA.z)*(1.-exp(-t*3.))*exp(-t*.55);a=uPuff.w*.8*exp(-t*1.5)*smoothstep(0.,.05,t);}sz=.022+.045*aA.z*aA.z;c=vec3(.95,.80,.58);}
       else{ // 羽根裡的空氣：往裡面流
        float q=fract(aA.x+uT*(.16+.10*aA.y)),uu=.19-.20*q;vec3 T,N,B;frame(max(uu,.001),T,N,B);float R=.050*(.2+.75*aA.z);p=(uF*vec4(spine(uu)+(B*cos(aA.w*6.28+uT*2.)+N*sin(aA.w*6.28+uT*2.))*R,1.)).xyz;a=sin(3.1416*q)*.95;sz=.020+.012*aA.y;c=vec3(.80,.96,1.2);}
       c*=li;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float px=sz*uScale/max(-m.z,.05);a*=smoothstep(.15,.7,-m.z);if(px<1.6){a*=px/1.6;px=1.6;}if(px<6.)two*=step(3.,px);gl_PointSize=min(px,120.);vK=vec3(rot,two,aA.y);vC=vec4(c,a);if(a<.004)gl_Position=vec4(2.,2.,2.,1.);}`, `
      varying vec4 vC;varying vec3 vK;${LIT}
      void main(){vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;if(vK.y<.5){float d=dot(q,q);if(d>1.)discard;gl_FragColor=vec4(tone(vC.rgb),vC.a*smoothstep(1.,.3,d));return;}
       // 兩顆黏在一起的空氣分子：像小水泡，邊緣亮、中間透
       float c=cos(vK.x),s=sin(vK.x);vec2 p=mat2(c,-s,s,c)*q;float o=.34,R=.60;vec2 a=p-vec2(o,0.),b=p+vec2(o,0.);float da=length(a)/R,db=length(b)/R,d=min(da,db);if(d>1.)discard;vec2 l=(da<db?a:b)/R;l=mat2(c,s,-s,c)*l;
       float z=sqrt(max(1.-d*d,0.)),fr=pow(1.-z,1.6),hi=smoothstep(.42,.05,length(l-vec2(-.38,.42))),seam=smoothstep(.10,.0,abs(da-db))*.25;gl_FragColor=vec4(tone(vC.rgb*(.72+.5*fr+.10*z)+hi*.55*(.35+.65*uDay)),vC.a*clamp(.30+.62*fr+hi*.6+seam,0.,1.)*smoothstep(1.,.93,d));}`, { transparent: true, depthWrite: false }));
    x.renderOrder = 8; x.frustumCulled = false; x.raycast = none; group.add(x); return x;
  })();

  // ── 空氣做的火柴人（公版）：只有輪廓的光 ──
  const man = (() => {
    const { geo, J } = figure(THREE, 'bare', phone ? 1 : 0), PAR = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8], n = geo.attributes.position.count, bo = geo.attributes.aBo, SI = new Uint8Array(n * 4), SW = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const w = bo.getZ(i) / 255; SI.set([bo.getX(i), bo.getY(i), 0, 0], i * 4); SW.set([1 - w, w, 0, 0], i * 4); } geo.deleteAttribute('aBo'); geo.deleteAttribute('aM'); geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
    const uM = { value: new THREE.Matrix4() }, vs = `varying vec3 vP,vN;uniform mat4 uM;
#include <common>
#include <skinning_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vP=(uM*vec4(transformed,1.)).xyz;vN=normalize(mat3(uM)*objectNormal);gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}`;
    const M = (fs, o) => track(new THREE.ShaderMaterial({ uniforms: { ...U, uM }, vertexShader: vs, fragmentShader: fs, ...o }));
    // 先只寫深度，再畫最前面那一層：手腳重疊的地方才不會疊成一塊一塊
    const m0 = M('varying vec3 vP,vN;void main(){gl_FragColor=vec4(0.);}', { colorWrite: false }), m1 = M(`varying vec3 vP,vN;uniform float uMan;${LIT}
void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;float nv=max(dot(N,V),0.),fr=pow(1.-nv,1.7),fl=vn(vP*2.2+vec3(0.,-uT*1.1,0.)),ln=smoothstep(.80,1.,sin(vP.y*9.-uT*2.2+fl*7.)*.5+.5);vec3 R=reflect(-V,N);
 vec3 c=mix(vec3(.34,.56,.84),vec3(.62,.84,1.10),ln*.6+.4*fl)*(ambient(N)*1.1+sunCol()*(.30+.45*max(dot(N,uSunL),0.)))+vec3(.16,.26,.44)*night();gl_FragColor=vec4(tone(c*(.72+.35*(1.-fr))+sunCol()*pow(max(dot(R,uSunL),0.),22.)*.75),uMan*clamp(.30+.58*fr+.14*ln*(.3+nv),0.,.92));}`, { transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth });
    const bones = PAR.map(() => new THREE.Bone()); PAR.forEach((p, i) => { const j = J[i], q = p < 0 ? [0, 0, 0] : J[p]; bones[i].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); if (p >= 0) bones[p].add(bones[i]); });
    track(geo); const a = new THREE.SkinnedMesh(geo, m0); a.add(bones[0]); a.updateMatrixWorld(true); const sk = new THREE.Skeleton(bones); a.bind(sk); const b = new THREE.SkinnedMesh(geo, m1); b.bind(sk, a.bindMatrix);
    for (const [m, o] of [[a, 9], [b, 10]]) { m.frustumCulled = false; m.raycast = none; m.renderOrder = o; m.matrixAutoUpdate = false; group.add(m); }
    // 人 → 鵝毛：頭朝羽根、腳尖在羽尖、肚子朝下、背貼著羽軸
    const S = 2.42, FIT = new THREE.Matrix4().makeBasis(new V3(0, 0, 1), new V3(-1, 0, 0), new V3(0, -1, 0)).scale(new V3(S, S, S)).setPosition(TIP * 0.95, 0.34, 0.06);
    return { a, b, bones, uM, FIT, hip: bones[0].position.y };
  })();

  // ── 實心的小東西：鋼琴鍵（飛遠）、其它的落下者（石頭、蘋果、一本書）──
  const solid = mat(`attribute vec3 aC;varying vec3 vP,vN,vC;${LIT}
    void main(){mat4 m=mat4(1.);
#ifdef USE_INSTANCING
    m=instanceMatrix;
#endif
    vec3 n=mat3(m)*normal;m=MM*m;vec3 p=(m*vec4(position,1.)).xyz;vP=p;vN=normalize(mat3(MM)*n);vC=aC;
#ifdef USE_INSTANCING_COLOR
    vC*=instanceColor;
#endif
    gl_Position=projectionMatrix*modelViewMatrix*vec4((inverse(MM)*vec4(p,1.)).xyz,1.);}`.replace('void main(){mat4 m', 'uniform mat4 uMM;\n#define MM uMM\nvoid main(){mat4 m'), `
    varying vec3 vP,vN,vC;${LIT}void main(){vec3 N=normalize(vN),V=normalize(uEye-vP),R=reflect(-V,N);float nv=max(dot(N,V),0.);vec3 col=vC*(ambient(N)+sunCol()*max(dot(N,uSunL),0.)+vec3(.10,.11,.14)*night())+(ambient(R)*pow(1.-nv,4.)*.5+sunCol()*pow(max(dot(R,uSunL),0.),40.)*.55);gl_FragColor=vec4(tone(col),1.);}`);
  solid.uniforms = { ...U, uMM: f(new THREE.Matrix4()) };
  const paint = (g, fn) => { if (g.index) { const q = g.toNonIndexed(); g.dispose(); g = q; } const P = g.attributes.position, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) C.set(fn(P.getX(i), P.getY(i), P.getZ(i)), i * 3); g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); return track(g); };
  const NKEY = 18, keys = new THREE.InstancedMesh(paint(new THREE.BoxGeometry(1, 1, 1), () => [1, 1, 1]), solid, NKEY); keys.frustumCulled = false; keys.raycast = none; group.add(keys); trash.push(keys);
  // 鍵盤上的位置：自己寫的一小段，全部是降 D 大調的音（sound.js 的音階），頭尾都落在降 D
  const TUNE = [0, 4, 7, 9, 7, 4, 2, 7, 12, 9, 7, 2, 4, 7, 4, 2, -5, 0], BLACK = [0, 2, 5, 7, 9];   // 降 D、降 E、降 G、降 A、降 B 是黑鍵
  const KEY = TUNE.map((n, i) => ({ n, t: T.piano + 0.25 + i * 0.3225 * (i % 3 === 2 ? 1.5 : 1.2), bl: BLACK.includes(((n % 12) + 12) % 12), a: (i * 2.4) % TAU, v: 0.6 + 0.5 * r(), s: (r() - 0.5) * 2, w: (r() - 0.5) * 3 })); for (let i = 1; i < NKEY; i++) KEY[i].t = Math.max(KEY[i].t, KEY[i - 1].t + 0.2);
  KEY.forEach((q, i) => keys.setColorAt(i, new THREE.Color().setRGB(...(q.bl ? [0.022, 0.022, 0.026] : [0.80, 0.77, 0.69]))));
  const rock = new THREE.IcosahedronGeometry(0.42, 1); { const P = rock.attributes.position; for (let i = 0; i < P.count; i++) { const q = 0.82 + 0.3 * Math.abs(Math.sin(P.getX(i) * 9 + P.getY(i) * 5) * Math.cos(P.getZ(i) * 7)); P.setXYZ(i, P.getX(i) * q * 1.15, P.getY(i) * q * 0.85, P.getZ(i) * q); } rock.computeVertexNormals(); }
  const applePts = [[0.02, 0.27], [0.10, 0.31], [0.24, 0.32], [0.345, 0.20], [0.36, 0.05], [0.31, -0.14], [0.20, -0.27], [0.10, -0.29], [0, -0.25]].map(([x, y]) => new THREE.Vector2(x, y)).reverse();
  const apple = (() => { const g = new THREE.LatheGeometry(applePts, phone ? 10 : 18).toNonIndexed(), s = new THREE.CylinderGeometry(0.018, 0.026, 0.2, 5).translate(0, 0.37, 0).rotateZ(-0.12).toNonIndexed(), o = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) { const a = g.attributes[n].array, b = s.attributes[n].array, c = new Float32Array(a.length + b.length); c.set(a); c.set(b, a.length); o.setAttribute(n, new THREE.BufferAttribute(c, 3)); } g.dispose(); s.dispose(); return o; })();
  const tome = new THREE.BoxGeometry(0.95, 0.24, 0.68);
  const FALL = [{ k: 'rock', g: paint(rock, (x, y) => { const q = 0.24 + 0.10 * Math.sin(x * 21 + y * 13); return [q, q * 0.97, q * 0.90]; }), h: 0.33, b: 0.05 }, { k: 'apple', g: paint(apple, (x, y, z) => (Math.hypot(x, z) < 0.05 && y > 0.27 ? [0.16, 0.10, 0.05] : y > 0.27 ? [0.55, 0.42, 0.10] : [0.56 + 0.1 * Math.sin(x * 9), 0.055, 0.045])), h: 0.29, b: 0.34 }, { k: 'book', g: paint(tome, (x, y, z) => (Math.abs(y) < 0.1 && (z < -0.33 || Math.abs(x) > 0.47) ? [0.72, 0.62, 0.45] : [0.24, 0.06, 0.055])), h: 0.13, b: 0.04 }]
    .map((o) => { const m = new THREE.Mesh(o.g, solid); m.visible = false; m.raycast = none; m.frustumCulled = false; group.add(m); return { ...o, m, t: -1, x: 0, z: 0, y0: 0, hit: 0, tl: 0, rx: 0 }; });
  // 每個落下者有自己的位置：畫它之前把矩陣交給 shader（燈光要用作品座標算）
  for (const o of FALL) o.m.onBeforeRender = () => { solid.uniforms.uMM.value.copy(o.m.matrix); solid.uniformsNeedUpdate = true; }; keys.onBeforeRender = () => { solid.uniforms.uMM.value.identity(); solid.uniformsNeedUpdate = true; };

  // ── 姿勢：時間 → 鵝毛在哪裡、怎麼傾斜 ──
  const W = TAU / 6.4, e_ = new THREE.Euler(0, 0, 0, 'YZX'), q_ = new THREE.Quaternion(), pos = new V3(), base = new V3(), v1 = new V3(), v2 = new V3(), one = new V3(1, 1, 1), calm = reduce ? 0.35 : 1;
  const low = (bend) => { let m = 0; for (const uu of [0, 0.2, 0.45, 0.7, 0.9, 1]) { const s = spineAt(uu, bend); for (const w of uu > 0.3 && uu < 0.95 ? [-0.34, 0, 0.62] : [0]) { v1.set(s[0], s[1] - 0.35 * w * w, s[2] + w).applyQuaternion(q_); m = Math.min(m, v1.y); } } return m; };
  // 吹一口氣：在算好的姿勢上加一個會慢慢回來的偏移
  const puff = { p: new V3(), v: new V3(), spin: 0, sv: 0, k: 0 };
  function pose(t, dt) {
    const A = k.amp(t) * calm, ph = (t - 5) * W, sn = Math.sin(ph), cs = Math.cos(ph), bend = k.bend(t) + A * 0.45 * Math.cos(2 * ph) + puff.k * 0.8;
    const y0 = k.y(t), nearK = ss(T.smell, T.old, t);
    base.set(k.x(t), y0, k.z(t)); pos.copy(base); pos.x += A * 1.25 * sn; pos.z += A * 0.35 * Math.sin(ph * 0.5 + 1); pos.y += -A * 0.30 * Math.cos(2 * ph);
    e_.set(k.roll(t) + A * 0.30 * cs + puff.spin, k.yaw(t) + A * 0.16 * Math.sin(ph * 0.5), k.th(t) + A * (0.30 * sn + 0.14 * cs)); q_.setFromEuler(e_);
    if (nearK > 0) { const m = low(bend), y = k.gap(t) - m + 0.045; pos.y = lerp(pos.y, y, nearK); base.y = lerp(base.y, y, nearK); }
    if (dt > 0) { puff.v.addScaledVector(puff.p, -1.5 * dt).multiplyScalar(Math.exp(-dt * 1.1)); puff.p.addScaledVector(puff.v, dt); puff.sv += (-9 * puff.spin - 1.4 * puff.sv) * dt; puff.spin += puff.sv * dt; puff.k *= Math.exp(-dt * 1.3); }
    pos.add(puff.p); if (pos.y < 4 && puff.p.lengthSq() > 1e-4) pos.y = Math.max(pos.y, 0.06 - low(bend));
    u('uF').value.compose(pos, q_, one); u('uC').value.copy(pos); u('uBend').value = bend; u('uTwist').value = A * 0.22 * cs + 0.10 * Math.sin(t * 0.9) * k.panic(t); u('uPanic').value = Math.min(1.1, k.panic(t) * (reduce ? 0.45 : 1) + puff.k * 0.8);
    const s1 = spineAt(1, bend), s0 = spineAt(0, bend); u('uTip').value.set(...s1).applyMatrix4(u('uF').value); u('uQl').value.set(...s0).applyMatrix4(u('uF').value); proxy.matrix.copy(u('uF').value); proxy.matrixWorldNeedsUpdate = true;
  }

  // ── 一輪 ──
  let clock = 0, wait = 0, say = LINE[0][1], hold = 0, lod = -1, nextF = 0, popT = 0, gustT = 0;
  const blob = new V3(0, 10, 0), ev = (o) => events.push(o), dust = (x, z, g) => u('uPuff').value.set(x, z, 0, g);
  const MAPS = [['uAir', 'uAir'], ['uBa', 'blob'], ['uFree', 'free'], ['uStack', 'stack'], ['uSilk', 'silk'], ['uSilkA', 'silkA'], ['uSign', 'sign'], ['uLines', 'lines'], ['uCut', 'cut'], ['uLeg', 'leg'], ['uSeam', 'seam'], ['uEgg', 'egg'], ['uOld', 'old'], ['uForce', 'force'], ['uWet', 'wet'], ['uSand', 'sand'], ['uMan', 'man']];
  function drop(kind) {
    const o = FALL[kind ?? nextF]; nextF = ((kind ?? nextF) + 1) % FALL.length; const C = u('uC').value;
    o.t = 0; o.hit = 0; o.x = 2.9 + (r() - 0.5) * 0.8; o.z = -0.9 - r() * 0.9; o.y0 = Math.min(C.y + 6.5, 22); o.tl = Math.sqrt(Math.max(0.1, (o.y0 - o.h) / 3.6)); o.rx = (r() - 0.5) * 7; ev({ k: 'fall', L: o.tl, p: [o.x, o.y0 / 2, o.z] });
  }
  function cycle(dt) {
    const t0 = clock; if (wait > 0) wait -= dt; else clock += dt; if (clock >= T.end) { clock -= T.end; } const t = clock, hit = (x) => t0 < x && t >= x;
    if (hit(0.4)) ev({ k: 'leave' }); if (hit(T.quill)) ev({ k: 'hollow', L: 5 }); if (hit(T.down)) ev({ k: 'flutter', L: 2.6, g: 0.5 }); if (hit(T.pull)) ev({ k: 'pull' }); if (hit(T.lift)) ev({ k: 'lift' });
    for (const x of [15.4, 18.8, 67.9]) if (hit(x)) { u('uStamp').value = 0.001; ev({ k: 'sign' }); } for (const x of [17.4, 61.4]) if (hit(x)) ev({ k: 'tear' });
    if (hit(T.air)) ev({ k: 'air', L: T.silk - T.air }); if (hit(T.leap)) ev({ k: 'leap' }); if (hit(T.silk)) ev({ k: 'silk' }); if (hit(36.5)) ev({ k: 'snap' }); if (hit(T.man)) ev({ k: 'man' });
    for (let i = 0; i < 6; i++) if (hit(T.grab + 0.2 + i * 1.6)) ev({ k: 'grab', s: i % 2 ? -1 : 1 });
    for (const [i, x] of [[0, 0.3], [1, 1.9], [2, 3.3]]) if (hit(T.other + x)) drop(i);
    KEY.forEach((q, i) => { if (hit(q.t)) ev({ k: 'key', n: q.n, g: i === NKEY - 1 ? 1.2 : 0.8 + 0.3 * r(), L: i === NKEY - 1 ? 4 : 2.4 }); }); if (hit(T.anti)) ev({ k: 'motes', L: 3.4 }); if (hit(T.ear)) ev({ k: 'hollow', L: 3.4 }); if (hit(T.back + 2.2)) ev({ k: 'glide', L: 2.4 });
    if (hit(T.pass)) ev({ k: 'pass' }); if (hit(T.hair - 0.6)) ev({ k: 'flutter', L: 3.2, g: 1 }); if (hit(T.again)) ev({ k: 'flutter', L: 2.8, g: 1 }); if (hit(T.knife)) ev({ k: 'cut', L: 2 }); if (hit(T.butter)) ev({ k: 'butter', L: 3.2 }); if (hit(T.seam)) ev({ k: 'sew', L: 2.2 }); if (hit(T.old)) ev({ k: 'pages' });
    if (hit(T.touch)) { const q = u('uTip').value; u('uWp').value.copy(q); dust(q.x, q.z, 0.55); ev({ k: 'touch' }); } if (hit(T.slip)) ev({ k: 'slide', L: 1.8 }); if (hit(T.rise)) ev({ k: 'rise' }); if (hit(T.back2 + 1.5)) { const q = u('uC').value; dust(q.x, q.z, 0.35); ev({ k: 'settle' }); } if (hit(T.force)) ev({ k: 'force', L: 4 }); if (hit(T.tongue - 0.2)) { u('uWp').value.copy(u('uTip').value); ev({ k: 'wet', L: 4 }); } if (hit(T.gust)) { const q = u('uC').value; dust(q.x, q.z, 1); ev({ k: 'gust', L: 4.6 }); }
    if (hold > 0) hold -= dt; else { let s = LINE[0][1]; for (const [a, l] of LINE) if (clock >= a) s = l; say = s; }
    for (const [n, m] of MAPS) u(n).value = k[m](t); u('uStamp').value += dt; u('uPuff').value.z += dt; popT = Math.max(0, popT - dt); u('uPop').value.y = Math.sin(Math.PI * Math.min(1, popT / 0.9)) * (popT > 0 ? 1 : 0); gustT = Math.max(0, gustT - dt); if (gustT > 0) u('uAir').value = Math.max(u('uAir').value, Math.min(1, gustT));
    pose(t, dt);
    // 被絲黏住的一團空氣：掛在羽面右下方，慢半拍跟著
    const C = u('uC').value, tx = C.x + lerp(1.9, 0.9, u('uSilk').value), ty = C.y - lerp(0.9, 1.35, u('uSilk').value), tz = C.z + 0.95; if (u('uBa').value < 0.02) blob.set(tx, ty - 0.6, tz); else { const a = 1 - Math.exp(-dt * 2.6); blob.x += (tx - blob.x) * a; blob.y += (ty - blob.y) * a; blob.z += (tz - blob.z) * a; } u('uBl').value.copy(blob);
  }
  const mK = new THREE.Matrix4(), qK = new THREE.Quaternion(), eK = new THREE.Euler(), sK = new V3();
  function props(dt) {
    // 鋼琴鍵：從羽根（耳邊）冒出來，往上、往外飛遠
    const t = clock, on = t > T.piano && t < T.back + 4 && lod > 0; keys.visible = on;
    if (on) { const Q = v2.copy(u('uC').value); Q.x -= 2.0; Q.y += 0.15; KEY.forEach((q, i) => { const a = t - q.t, s = a < 0 ? 0 : ss(0, 0.5, a) * (1 - ss(6, 8.2, a)), g = Math.max(a, 0); v1.set(Q.x + Math.cos(q.a) * (0.35 + 0.62 * g * q.v) - 0.25 * g, Q.y + 0.25 + 0.42 * g + 0.10 * g * g, 1.0 + Math.sin(q.a) * (0.3 + 0.45 * g * q.v)); eK.set(q.w + g * 0.5 * q.s, q.a + g * 0.35, q.s + g * 0.4); mK.compose(v1, qK.setFromEuler(eK), sK.set(q.bl ? 0.11 : 0.19, q.bl ? 0.12 : 0.10, q.bl ? 0.62 : 0.95).multiplyScalar(s * 0.9 + 1e-4)); keys.setMatrixAt(i, mK); }); keys.instanceMatrix.needsUpdate = true; }
    for (const o of FALL) {
      if (o.t < 0) { o.m.visible = false; continue; } o.t += dt; const a = o.t, m = o.m; m.visible = lod > 0; let y, sp = 1;
      if (a < o.tl) y = o.y0 - 3.6 * a * a; else { if (!o.hit) { o.hit = 1; dust(o.x, o.z, 1); ev({ k: 'thud', w: o.k, p: [o.x, 0.3, o.z] }); } const b = a - o.tl, T1 = Math.sqrt(o.b * 2) * 0.9 + 0.05; y = o.h + (b < T1 ? o.b * 4 * (b / T1) * (1 - b / T1) : b < T1 * 1.5 ? o.b * 0.8 * ((b - T1) / (T1 * 0.5)) * (1 - (b - T1) / (T1 * 0.5)) : 0); sp = Math.exp(-b * 9); }
      const fade = 1 - ss(o.tl + 7, o.tl + 8, a); m.scale.setScalar(Math.max(fade, 0.001)); m.position.set(o.x, y, o.z); const g = Math.min(a, o.tl) * o.rx; m.rotation.set(o.k === 'book' ? g * sp : g, 0.6, o.k === 'apple' ? g * 0.5 : 0); if (a >= o.tl && o.k === 'book') m.rotation.x = 0; if (a > o.tl + 8) o.t = -1; m.updateMatrix();
    }
  }
  // 空氣人：手一左一右輪流往上抓，腳輕輕擺；站到腳尖時手打開保持平衡
  function moveMan() {
    const on = u('uMan').value > 0.01 && lod > 0; man.a.visible = man.b.visible = on; if (!on) return; const B = man.bones, t = u('uT').value, up = ss(T.legs - 1, T.legs + 2, clock), deal = clock > T.deal - 0.5 && clock < T.pass ? 1 : 0;
    const M = u('uF').value; man.a.matrix.multiplyMatrices(M, man.FIT); man.b.matrix.copy(man.a.matrix); man.uM.value.copy(man.a.matrix); man.a.matrixWorldNeedsUpdate = man.b.matrixWorldNeedsUpdate = true;
    for (const [a, b, sd, ph] of [[3, 5, 1, 0], [4, 6, -1, Math.PI]]) { const c = Math.sin((clock - T.grab - 0.2) / 3.2 * TAU + ph), g = ss(-0.2, 1, c); B[a].rotation.set(lerp(-0.25 - 0.55 * g, 0.1, up), 0, sd * lerp(1.15 + 0.95 * g - 0.5 * deal, 1.5 + 0.10 * Math.sin(t * 1.3 + ph), up)); B[b].rotation.set(lerp(-0.35 - 0.75 * (1 - g), -0.1, up), 0, sd * lerp(0.75 - 0.45 * g, 0.22, up)); }
    for (const [a, b, sd, ph] of [[7, 9, 1, 0.8], [8, 10, -1, 3.6]]) { const c = Math.sin(t * 1.5 + ph) * (1 - up); B[a].rotation.set(0.16 * c + 0.10 * (1 - up), 0, sd * lerp(0.13 + 0.05 * c, -0.045, up)); B[b].rotation.set(0.30 * (1 - up) + 0.16 * c, 0, 0); }
    B[1].rotation.set(-0.14 * (1 - up), 0.10 * Math.sin(t * 0.9) * (1 - up), 0); B[2].rotation.set(-0.35 * (1 - up), 0.22 * Math.sin(t * 0.6), 0);
  }

  // ── 遠近分級：2 全部；1 沒有粒子、細線、羽絮減半；0 粗的鵝毛與書，鵝毛照樣慢慢落（四次繪製）──
  function setDetail(l) {
    if (l === lod) return; lod = l; vane.geometry = vaneG[l > 0 ? 1 : 0]; const g = bookG[l > 0 ? 1 : 0]; if (books.geometry !== g) books.geometry = g;
    shaft.visible = fluff.visible = l > 0; for (const o of [lines, dots, butter]) o.visible = l === 2; seal.visible = l === 2; if (l === 0) { keys.visible = false; for (const o of FALL) o.m.visible = false; man.a.visible = man.b.visible = false; }
  }
  const vE = new V3(), see = (camera) => { if (camera) u('uEye').value.copy(group.worldToLocal(vE.copy(camera.position))); };
  function update(dt, camera) {
    u('uT').value += dt * (reduce ? 0.5 : 1); see(camera); cycle(dt); if (lod > 0) { props(dt); moveMan(); }
    if (lod === 2) { lines.visible = u('uLines').value > 0.01 || u('uSilkA').value > 0.01 || u('uForce').value > 0.01; seal.visible = u('uLines').value > 0.05 && u('uSign').value > 0.02; butter.visible = u('uCut').value > 0.01; }
  }
  setDetail(0); cycle(0.0001);

  // 鏡頭跟著哪一點（作品座標）：不跟著左右搖擺，只跟著往下落，畫面才不會晃
  const anchor = (n, t = clock, out = new V3()) => {
    if (n === 'quill') { const q = spineAt(0.10, u('uBend').value); return out.set(...q).applyMatrix4(u('uF').value); }
    if (n === 'edge') { const q = spineAt(0.55, u('uBend').value); return out.set(q[0], q[1] - 0.05, q[2] - 0.3).applyMatrix4(u('uF').value); }
    if (n === 'up') return out.copy(u('uC').value);
    return out.set(base.x * 0.8, base.y + k.cam(t) + puff.p.y * 0.4, base.z * 0.8);
  };
  const setLight = (day, dusk, sun, uScale) => { u('uDay').value = day; u('uDusk').value = dusk; u('uSunL').value.copy(sun); u('uScale').value = uScale * scale; };
  const toWorld = (a) => group.localToWorld(new V3(...(a.toArray ? a.toArray() : a)));
  function pick(rc) {
    const h = rc.intersectObjects([proxy, books, roofs, ground], false)[0]; if (!h) return null; const p = group.worldToLocal(h.point.clone());
    if (h.object === proxy) return { kind: 'feather', p }; if (h.object === ground) return Math.hypot(p.x, p.z) < ER * 0.94 ? { kind: 'ground', p } : null; return { kind: 'book', p, id: h.instanceId + (h.object === roofs ? 1000 : 0) };
  }
  return {
    group, scale, reduce, phone, events, update, see, setDetail, setLight, toWorld, pick, anchor, drop, U, T, LINE, pose: (t) => { clock = t; cycle(0.0001); },
    // 吹一口氣：往上推、轉一下，再自己飄回來
    blow(dx = 0) { puff.v.y += 2.5 * calm; puff.v.x += (dx || (r() - 0.5)) * 1.6 * calm; puff.sv += (r() < 0.5 ? -1 : 1) * 2.2 * calm; puff.k = 1; gustT = 2.2; ev({ k: 'blow' }); },
    poke(p) { dust(p.x, p.z, 0.8); ev({ k: 'sand', p: [p.x, 0.2, p.z] }); },
    pull(id, p) { u('uPop').value.x = id; popT = 0.9; ev({ k: 'book', p: p.toArray() }); },
    goto(i) { clock = i ? T.pass - 1.9 : 0; wait = i ? 0 : 0.5; hold = 0; puff.p.set(0, 0, 0); puff.v.set(0, 0, 0); for (const o of FALL) o.t = -1; cycle(0.0001); },
    begin() { this.goto(0); wait = 1.6; }, placeOf: (e) => (e.p ? e.p : u('uC').value.toArray()),
    get say() { return say; }, get rise() { return k.rise(clock); }, get part() { return clock >= T.pass - 2 && clock < T.end ? 1 : 0; }, get clock() { return clock; }, set clock(v) { clock = v; }, get lod() { return lod; },
    dispose() { for (const o of trash) o.dispose(); man.a.skeleton.dispose(); group.removeFromParent(); },
  };
}
