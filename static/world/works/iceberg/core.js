// 憤怒 · 本體（不碰 DOM 介面）：一座燙白的冰山坐在懸空的水面上，水面下是六種「初級情緒」的淚柱；旁邊一個把爆炸裝進瓶子的鍊金師和他的架子
//   const s = createIceberg(THREE, { scale })（只在世界裡用，這件沒有獨立頁）
//   s.group：放進場景（作品座標：地面 y = 0、正面朝 +z；人約 1.6 高、水面高 2.75、冰山頂約 6.5）
//   每幀 s.update(dt, camera)；s.setDetail(0–2) 遠近分級；s.setLight(day, dusk, sun（作品座標）, uScale)
//   s.burst() 爆裂；s.setCry(bool) 把咒罵聽成啼哭；s.curse() 罵一聲（或哭一聲）；s.touch(k) 碰一根淚柱；s.pick(raycaster) → { kind, k }；s.say 目前的句子（原文）；s.events 這一幀的聲音事件
//
// 設計（風格詞：Claymorphism 為主，混一點 Frutiger Aero）
//   硬的只有冰：平的面、直的稜線、燙白。撐著它的全部是軟的：黏土一樣圓滾滾、餅乾糊一樣會掉屑的淚柱，六根對應原文的不公、瘋、悲傷、恐懼、羞恥、無力感。
//   水面把上下切開：上面看得到的是憤怒，下面是「初級情緒」。玩具一樣的船在水面上撞到冰山，斷成兩截沉下去。
//   冰山正面有兩道裂縫：往內斜就是生氣；把咒罵聽成啼哭時，同樣兩道裂縫往外斜、流下眼淚——淚柱反而站得更穩、不再掉屑（「有勇氣哭的人比憤怒的人 心理上更堅強嗎」）。
//   爆炸像停格的黏土動畫：炸開 → 停在半空 → 倒著收進瓶子（反熵）→ 在瓶子裡結成有鍵的晶格 → 放在架子上，架子會一格一格放滿。
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { carveIce } from './ice.js?v=__BUILD__';
import { figure, BODY_COLOR, HEAD_Y } from '../../stickman.js?v=__BUILD__';

export const W = 2.75;                               // 水面的高度
const RX = 4.45, RZ = 3.75, RC = 0.25;               // 水面的半徑（左右、前後）、中心往前移多少
const EX = 7.6, EZ = 5.9;                            // 地面的橢圓
export const VIEWS = {
  all: (portrait) => (portrait ? { t: [1.35, 3.5, 0], p: [-1.4, 6.4, 28.5] } : { t: [0.95, 2.95, 0.2], p: [-3.0, 3.45, 13.6] }),
  list: [
    { n: '淚柱', t: [-0.5, 1.45, 0.9], p: [-3.6, 1.5, 8.2] },
    { n: '船', t: [-0.9, W + 0.25, 1.7], p: [-2.7, W + 0.85, 5.6] },
    { n: '裂縫', t: [-0.4, W + 1.5, 0.4], p: [-0.7, W + 1.25, 6.4] },
    { n: '鍊金師', t: [4.2, 1.25, 3.0], p: [1.9, 1.75, 7.4] },
    { n: '架子', t: [5.75, 1.1, 2.2], p: [4.85, 1.45, 5.0] },
  ],
};
// 六種初級情緒（原文的順序）。base／top：腳與頂在哪裡 [x, z]；r 粗細；foot 腳下攤開多少；flare 頂端張開多少；path 怎麼彎
export const FEEL = ['不公', '瘋', '悲傷', '恐懼', '羞恥', '無力感'];
const TINT = ['#efc98a', '#c9a6ea', '#8fbdf0', '#a9dcc4', '#f3a3b0', '#cfc3b4'];
const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const bump = (v) => Math.sin(Math.PI * v);
const TEARS = [
  { id: 0, base: [-3.0, 1.55], top: [-2.55, 1.0], r: 0.46, foot: 0.42, flare: 0.5, path: (v) => [0.12 * bump(v), 0] },              // 不公：一根粗、一根細，分到的重量不一樣
  { id: 0, base: [-3.85, 0.55], top: [-3.25, 0.35], r: 0.13, foot: 0.24, flare: 0.3, path: (v) => [-0.18 * bump(v), 0.1 * bump(v)] },
  { id: 1, base: [-1.15, 2.55], top: [-1.05, 2.1], r: 0.26, foot: 0.44, flare: 0.42, path: (v) => { const e = Math.pow(bump(v), 0.7) * 0.3, a = v * TAU * 2.3; return [Math.cos(a) * e, Math.sin(a) * e]; } },   // 瘋：一直轉
  { id: 2, base: [1.0, 2.35], top: [0.95, 1.95], r: 0.52, foot: 0.62, flare: 0.55, path: (v) => [0.06 * Math.sin(v * 5), 0] },            // 悲傷：最重，一大滴一大滴往下
  { id: 3, base: [3.05, 1.2], top: [2.75, 0.95], r: 0.17, foot: 0.3, flare: 0.42, path: (v) => [0.05 * Math.sin(v * 19), 0.05 * Math.cos(v * 17)] },   // 恐懼：細，一直發抖
  { id: 4, base: [2.5, -1.9], top: [2.2, -1.5], r: 0.3, foot: 0.4, flare: 0.45, path: (v) => [-0.75 * bump(v) * bump(v), 0.35 * bump(v)] },     // 羞恥：往裡面縮、躲在後面
  { id: 5, base: [-2.35, -1.75], top: [-1.6, -1.4], r: 0.24, foot: 1.0, flare: 0.34, path: (v) => [-0.5 * bump(Math.pow(v, 0.6)), 0.25 * bump(v)] },    // 無力感：癱在地上，攤得最開
];
const COLH = W - 0.2;
// 架子：位置、方向；每一格放一瓶
const SHELF = { x: 5.85, z: 2.0, yaw: -0.3 }, TIER = [0.58, 1.05, 1.5], COL = 0.42, NSLOT = 12;
const slotAt = (k, off = 0) => { const c = (k % 4) - 1.5, y = TIER[2 - Math.floor(k / 4)], cs = Math.cos(SHELF.yaw), sn = Math.sin(SHELF.yaw); return [SHELF.x + c * COL * cs + off * sn, y, SHELF.z - c * COL * sn + off * cs]; };
const HOME = [3.95, 3.7];                            // 鍊金師平常站的地方
const FLANK = [1.75, W + 1.75, 0.55];                // 從冰山的哪裡炸開
const MOUTH = [-0.45, W + 1.35, 1.0];                // 罵人的地方：兩道裂縫的下面
// 一輪的時間（秒）
export const T = { hot: 2.2, sail: 2.6, hit: 6.6, hard: 8.6, soft: 10.8, words: 14.0, prim: 17.8, curse: 19.6, raise: 24.0, burst: 25.4, freeze: 26.1, rev: 27.9, shut: 30.2, form: 30.6, then: 36.6, put: 40.2, end: 44.5 };
const LINE = [
  [0, '憤怒是一整塊不可言說的情緒'], [T.hot, '一塊冰得燙白的冰山'], [T.hit - 1.7, '其質量能摧毀鐵達尼號'], [T.hard, '無敵般的堅硬'], [T.hard + 1.2, '不可拒絕'],
  [T.soft, '卻是由軟的'], [T.soft + 1.1, '脆得像餅乾糊的淚水支撐著'], ...FEEL.map((w, i) => [T.words + i * 0.62, w]), [T.prim, '也就是脆弱的"初級情緒"'],
  [T.curse, '我們能把他們的咒罵聽成啼哭嗎？'], [T.raise, '他把當下巨大無比的'], [T.burst, '爆裂'], [T.freeze, '燒燃'], [T.freeze + 0.9, '能量'], [T.rev, '裝進瓶子裡'], [T.rev + 1.2, '反向的'],
  [T.form, '把它們反凝建成'], [T.form + 1.3, '類似火藥或C4的化合物'], [T.form + 3.0, '能量間重構'], [T.form + 4.2, '架接上了化學鍵'], [T.then, '然後...'], [T.then + 1.6, '他把這些東西'], [T.put, '放在架子上'],
];
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rimJS = (a) => 1 + 0.06 * Math.sin(3 * a + 1) + 0.04 * Math.sin(5 * a + 2.2) + 0.022 * Math.sin(9 * a);
const groundY = (x, z) => { const e = 1 - Math.hypot(x / EX, z / EZ); return 0.015 + 0.09 * ss(0, 0.3, e) + 0.03 * Math.sin(x * 1.7 + z * 0.6) * Math.sin(z * 1.5 - x * 0.4) * ss(0, 0.25, e); };

// ── 光（所有材質共用）與雜訊 ──
const LIT = /* glsl */`
uniform vec3 uSunL,uEye,uFlC;uniform vec4 uFl;uniform float uDay,uDusk,uT,uCry;
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.6+vn(p*2.2+7.)*.28+vn(p*4.7+3.)*.12;}
vec3 sunCol(){float low=1.-smoothstep(.02,.45,uSunL.y);return vec3(1.,.93-.36*low,.82-.52*low)*smoothstep(-.05,.12,uSunL.y);}
vec3 ambient(vec3 N){vec3 sky=mix(vec3(.045,.058,.115),vec3(.42,.50,.60),uDay)+vec3(.13,.07,.03)*uDusk;vec3 gr=mix(vec3(.026,.022,.022),vec3(.24,.20,.16),uDay);return mix(gr,sky,N.y*.5+.5);}
vec3 tone(vec3 c){c*=1.12;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 fireL(vec3 p,vec3 N){vec3 q=uFl.xyz-p;float d=dot(q,q);return uFlC*uFl.w*(max(dot(N,normalize(q)),0.)*.8+.2)/(1.+d*.16);}
float glowK(){return mix(1.75,1.1,uDay);}
// 黏土：光很軟、邊緣透一點亮、暗的那邊還是有顏色
vec3 clay(vec3 c,vec3 p,vec3 N,vec3 V,float ao,float wet){float w=dot(N,uSunL)*.5+.5;w*=w;float nv=max(dot(N,V),0.);
 vec3 l=(ambient(N)*.80+ambient(vec3(0.,1.,0.))*.10)*ao+sunCol()*w*.62*(.45+.55*ao)+fireL(p,N);vec3 col=c*l+c*c*l*.22;
 col+=mix(c,vec3(1.),.35)*l*pow(1.-nv,2.5)*.30;
 col+=(sunCol()*(pow(max(dot(reflect(-V,N),uSunL),0.),14.)*.16+pow(max(dot(reflect(-V,N),uSunL),0.),70.)*.55*wet)+ambient(reflect(-V,N))*pow(1.-nv,4.)*.4*wet)*ao;return col;}
`;
const VS = (attr = '', body = '') => `${attr}varying vec3 vP,vN;${LIT}
void main(){vec3 p=position,n=normal;${body}vP=p;vN=n;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;

export function createIceberg(THREE, opts = {}) {
  const V3 = THREE.Vector3, C3 = THREE.Color, scale = opts.scale ?? 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const group = new THREE.Group(); group.scale.setScalar(scale);
  const trash = [], track = (o) => { trash.push(o); return o; }, r = mulberry(23), events = [], none = () => {};
  const U = {
    uSunL: { value: new V3(0.3, 0.8, 0.5) }, uEye: { value: new V3(0, 3, 14) }, uDay: { value: 1 }, uDusk: { value: 0 }, uT: { value: 0 }, uScale: { value: 800 },
    uFl: { value: new THREE.Vector4(...FLANK, 0) }, uFlC: { value: new V3(1, 0.5, 0.12) },
    uCry: { value: 0 }, uHeat: { value: 0.3 }, uSag: { value: 0 }, uAct: { value: [0, 0, 0, 0, 0, 0] }, uCrumb: { value: 0.4 },
    uS: { value: 0 }, uRev: { value: 0 }, uBot: { value: new V3(...HOME, 1) }, uVol: { value: -1 }, uRip: { value: new THREE.Vector4(0, 2, -1, 0) },
    uTint: { value: TINT.map((c) => new C3(c)) },
  };
  const mat = (vs, fs, o = {}) => track(new THREE.ShaderMaterial({ uniforms: o.own ? { ...U, ...o.own } : U, vertexShader: vs, fragmentShader: fs, ...(delete o.own, o) }));
  const add = (geo, m, o = {}) => { const x = new THREE.Mesh(track(geo), m); Object.assign(x, o); group.add(x); return x; };

  // ── 冰山 ──
  const bergG = carveIce(THREE); bergG.translate(0, W, 0);
  const berg = add(bergG, mat(VS('attribute vec3 aS;attribute float aE,aK;varying vec3 vS;varying float vE,vK;uniform float uSag;', 'p.y+=uSag*(1.+.02*p.x);vS=aS;vE=aE;vK=aK;'), `
    varying vec3 vP,vN,vS;varying float vE,vK;uniform float uHeat;${LIT}
    // 一道裂縫：中間寬、兩頭尖，邊緣是碎的。a 是傾斜的角度；回傳（裡面、旁邊的光）
    vec2 rift(vec2 q,float a,float L,float hgt){float c=cos(a),s=sin(a);q=vec2(c*q.x+s*q.y,-s*q.x+c*q.y);q.y+=(vn(vec3(q.x*6.+3.,a>0.?2.:8.,1.))-.5)*.085;float t=clamp(1.-abs(q.x)/L,0.,1.),h=hgt*pow(t,.62)*(.8+.4*vn(vec3(q*9.,4.))),d=abs(q.y)-h;return vec2(smoothstep(.02,-.02,d)*step(.001,t),exp(-max(length(vec2(max(abs(q.x)-L,0.),max(d,0.))),0.)*6.5));}
    void main(){vec3 p=vP,V=normalize(uEye-p),F=normalize(vN),N=normalize(mix(F,normalize(vS),.10+.62*uCry));float y=p.y-${W.toFixed(2)},fw=length(fwidth(p)),near=1.-smoothstep(.012,.06,fw);
     // 冰的紋理：一層一層斜斜的年紋、細的裂紋
     float fc=fract(vK)/.4,n=fbm(p*1.1+3.),band=sin(dot(p,vec3(.9,5.2,-.6))*2.1+n*5.),n2=vn(p*13.);
     vec3 bm=(vec3(vn(p*5.+vec3(.4,0.,0.)),vn(p*5.+vec3(0.,.4,0.)),vn(p*5.+vec3(0.,0.,.4)))-vn(p*5.))*near;N=normalize(N-bm*.26);
     float deep=clamp(smoothstep(1.5,-.3,y+(n-.5)*1.6)*.75+max(-N.y,0.)*.5+smoothstep(.55,.95,n+.12*band)*.45,0.,1.);
     vec3 white=vec3(.93,.965,.985),blue=mix(vec3(.36,.68,.84),vec3(.30,.58,.92),uCry),c=mix(white,blue,clamp(deep*.8+(fc-.55)*.34*(1.-.5*uCry)+uCry*.16*(1.-deep),0.,1.));c*=.80+.26*fc;c*=.94+.06*band*near;c=mix(c,vec3(1.),smoothstep(.55,.9,N.y)*.65);
     float nl=dot(N,uSunL),dif=mix(smoothstep(.28,1.,nl)*1.05,nl*.5+.5,.04+.42*uCry);
     vec3 l=ambient(N)*vec3(.50,.62,.74)+sunCol()*dif*.66+fireL(p,N)*.8;vec3 col=c*l;
     // 透進去又透出來的光（背光的面是藍的，不會死黑）
     col+=blue*(ambient(vec3(0.,1.,0.))*.16+sunCol()*pow(max(dot(-V,uSunL),0.),3.)*.35)*(1.-dif);
     col+=sunCol()*pow(max(dot(reflect(-V,N),uSunL),0.),48.)*.7+ambient(reflect(-V,N))*pow(1.-max(dot(N,V),0.),4.)*.35;
     // 燙白：整塊自己發白，稜線最亮，旁邊一圈橘
     float hot=uHeat*(1.-.8*uCry),e=vE+(n2-.5)*.05*near;col+=vec3(.80,.90,1.)*(.01+.26*hot*hot+.05*uCry)*mix(1.5,.62,uDay)*(.6+.4*n);
     float rim=smoothstep(.055,0.,e);col=mix(col,vec3(1.25,1.28,1.3),rim*(.22+.70*hot)*(1.-.75*uCry)*step(-.05,y));col+=vec3(1.,.42,.10)*(smoothstep(.30,.03,e)-rim)*hot*.42*glowK();
     // 正面的兩道裂縫：往內斜＝生氣；往外斜＝在哭
     if(vK<.5&&F.z>.35){vec2 q=vec2(p.x+.45,y-1.72);float a=mix(-.46,.46,uCry);vec2 A=rift(q-vec2(.60,0.),-a,.52,.115),B=rift(q-vec2(-.60,0.),a,.52,.115);float in_=max(A.x,B.x),gl=max(A.y,B.y);
      vec3 rage=mix(vec3(1.,.24,.02),vec3(1.,.86,.55),smoothstep(.35,.85,vn(vec3(p.xy*5.,uT*1.6))))*(1.0+mix(.9,.25,uDay)*uHeat),sad=mix(vec3(.02,.09,.22),vec3(.35,.70,.95),smoothstep(.45,.8,vn(vec3(p.xy*6.,uT*.5))));
      col=mix(col,mix(rage*glowK(),sad,uCry),in_);col+=mix(vec3(1.,.38,.07)*(.30+.55*uHeat)*glowK()*mix(1.,.45,uDay),vec3(-.10,-.05,.02),uCry)*gl*(1.-in_);
      // 眼淚：從兩道裂縫往下流到水面
      float x=abs(q.x)-.62+.05*sin(q.y*3.),s=q.x>0.?1.:0.,run=smoothstep(.02,-.10,q.y+.05),tr=vn(vec3(x*1.,q.y*1.4+uT*1.15+s*5.,s*9.)),wd=.055+.10*smoothstep(.45,.85,tr),tear=smoothstep(wd,wd*.45,abs(x))*run*uCry;
      vec3 TN=normalize(N+vec3(x/wd*.8*sign(q.x),.0,0.));col=mix(col,vec3(.45,.74,.95)*(ambient(TN)*1.4+sunCol()*max(dot(TN,uSunL),0.)*.7)+sunCol()*pow(max(dot(reflect(-V,TN),uSunL),0.),40.)*1.2+vec3(.10,.18,.26),tear*.82);}
     // 泡在水裡的那一截
     col=mix(col,col*vec3(.42,.80,.90),smoothstep(.02,-.05,y));
     gl_FragColor=vec4(tone(col),1.);}`));

  // ── 淚柱：先在 CPU 上把每一根的樣子做好（粗的那份遠看用），搖晃、往下流的大滴、發抖在 shader 裡 ──
  // aQ：第幾種、沿柱子的位置 0–1、相位、這根多粗
  function tears(an, vn) {
    const P = [], N = [], Q = [], I = [], c = new V3(), a0 = new V3(), a1 = new V3();
    TEARS.forEach((t, k) => {
      const pt = (v, a, o) => { const y = v * COLH, [ox, oz] = t.path(v), up = (1 - v) * COLH;
        const pile = Math.exp(-y * 2.6), fold = 0.5 + 0.5 * Math.cos((y * TAU) / 0.2 + a * 0.35 + k);                    // 腳下一圈一圈疊起來的糊
        const rad = t.r * (1 - 0.22 * bump(v)) + pile * (t.foot + 0.1 * fold) + t.flare * Math.exp(-up * 3.4) + 0.025 * Math.sin(a * 3 + y * 5 + k) * bump(v), sq = 1 + 0.12 * Math.sin(a * 2 + k * 1.7) * pile;
        return o.set(lerp(t.base[0], t.top[0], v) + ox + Math.cos(a) * rad * sq, y, lerp(t.base[1], t.top[1], v) + oz + Math.sin(a) * rad * sq); };
      const base = P.length / 3;
      for (let i = 0; i <= vn; i++) { const u = i / vn, v = clamp(0.62 * u + 0.38 * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)), 0, 1);
        for (let j = 0; j < an; j++) { const a = (j / an) * TAU, v0 = clamp(v - 0.004, 0, 0.992); pt(v, a, c); pt(v0, a, a0); pt(v0 + 0.008, a, a1); const dv = a1.clone().sub(a0); pt(v, a - 0.02, a0); pt(v, a + 0.02, a1); const n = dv.cross(a1.clone().sub(a0)).normalize(); P.push(c.x, c.y, c.z); N.push(n.x, n.y, n.z); Q.push(t.id, v, k * 1.7, t.r); } }
      // 頂端收成圓的、封起來（從水面往下看是實心的）
      for (const [q, h] of [[0.9, 0.035], [0.55, 0.06], [0.001, 0.07]]) for (let j = 0; j < an; j++) { const o = (base / 1 + vn * an + j) * 3, cx = t.top[0] + t.path(1)[0], cz = t.top[1] + t.path(1)[1]; P.push(cx + (P[o] - cx) * q, COLH + h, cz + (P[o + 2] - cz) * q); N.push(0, 1, 0); Q.push(t.id, 1, k * 1.7, t.r); }
      for (let i = 0; i < vn + 3; i++) for (let j = 0; j < an; j++) { const a = base + i * an + j, b = base + i * an + ((j + 1) % an); I.push(a, a + an, b, b, a + an, b + an); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 4)); g.setIndex(I); return g;
  }
  const cols = add(tears(phone ? 16 : 26, phone ? 34 : 60), mat(VS('attribute vec4 aQ;varying vec4 vQ;varying float vA,vL;uniform float uAct[6],uSag;', `
    int id=int(aQ.x+.5);float v=aQ.y,ph=aQ.z,act=uAct[id],env=sin(3.14159*v),soft=1.-.86*uCry,y=p.y;vQ=aQ;vA=act;
    // 一大滴一大滴往下流；悲傷的最大滴
    float big=id==2?1.7:1.,k=id==1?5.:3.1,w=y*k+uT*(id==1?1.7:.85)+ph*2.,s=.5+.5*sin(w),L=s*s*s*s*.15*big*(.45+aQ.w)*env*(1.+.9*act)*mix(1.,.55,uCry),dL=2.*s*s*s*cos(w)*k*.15*big*(.45+aQ.w)*env;vL=s*s*s*s*env;
    vec3 h=normalize(vec3(n.x,0.,n.z)+1e-5);p+=h*(L+.055*uCry*env);n=normalize(n-vec3(0.,dL*.9,0.));
    // 軟：站不太穩；恐懼一直發抖
    float am=.055*soft*(1.+2.6*act);p.xz+=vec2(sin(uT*1.1+ph+y*.9),cos(uT*.83+ph*1.3+y*.7))*am*env;
    if(id==3)p.xz+=vec2(sin(uT*37.+y*11.),sin(uT*43.+y*8.+2.))*.016*env*soft*(1.+1.6*act);
    if(act>.01)p.xz+=vec2(sin(uT*13.+y*3.),cos(uT*11.+y*3.))*.05*act*env*soft;
    p.y+=uSag*v;`), `
    varying vec3 vP,vN;varying vec4 vQ;varying float vA,vL;uniform vec3 uTint[6];uniform float uCrumb;${LIT}
    void main(){vec3 p=vP,N=normalize(vN),V=normalize(uEye-p);float fw=length(fwidth(p)),near=1.-smoothstep(.008,.035,fw);int id=int(vQ.x+.5);vec3 c=uTint[id];
     // 餅乾糊：乾掉的地方起粉、龜裂、露出裡面深一點的顏色；一大滴流過的地方是濕的
     float n=fbm(p*vec3(2.6,1.7,2.6)+vQ.z),g=vn(p*46.),dry=smoothstep(.40,.62,n+.10*(g-.5))*(1.-smoothstep(.15,.6,vL))*(1.-.85*uCry);
     vec3 q=p*vec3(6.5,5.,6.5)+vQ.z;float cr=abs(vn(q)-.5)+abs(vn(q*1.9+4.)-.5)*.5;cr=smoothstep(.055,.012,cr)*dry*near;
     vec3 bm=(vec3(vn(p*21.+vec3(.6,0.,0.)),vn(p*21.+vec3(0.,.6,0.)),vn(p*21.+vec3(0.,0.,.6)))-vn(p*21.))*near;N=normalize(N-bm*(.12+.6*dry));
     c=mix(c,c*c*vec3(1.02,.93,.82),.18+.25*vQ.y*(1.-dry));c=mix(c,mix(c,vec3(.93,.84,.68),.55)*(.90+.16*g),dry*.75);c=mix(c,c*vec3(.42,.30,.24),cr*.85);c*=1.-.35*step(.80,g)*dry*near;
     float ao=mix(.62,1.,smoothstep(0.,.5,p.y))*mix(1.,.50,smoothstep(${(COLH - 0.75).toFixed(2)},${COLH.toFixed(2)},p.y));
     vec3 col=clay(c,p,N,V,ao,(1.-dry)*(.7+.5*uCry));
     col+=mix(uTint[id],vec3(1.),.25)*(vA*(.16+.36*pow(1.-max(dot(N,V),0.),1.6))*mix(.62,1.,uDay)+uCry*.05+.035*(1.-uDay))*glowK();
     // 頂端慢慢化進水裡
     col=mix(col,vec3(.16,.55,.68)*(ambient(vec3(0.,1.,0.))*1.1+sunCol()*.55),.86*smoothstep(-.16,.03,p.y-${COLH.toFixed(2)}));
     gl_FragColor=vec4(tone(col),1.);}`));

  // ── 懸空的水面：圓角的水緣、上面有波、下面看得到柱頂 ──
  const slabG = (() => {
    const an = phone ? 64 : 104, prof = []; for (const q of phone ? [0, 0.3, 0.55, 0.75, 0.9] : [0, 0.18, 0.34, 0.48, 0.61, 0.73, 0.84, 0.93]) prof.push([q, 0, 0]);
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI; prof.push([0.97 + 0.035 * Math.sin(a), -0.13 + 0.13 * Math.cos(a), i > 3 ? 1 : 0.4]); } for (const q of [0.8, 0.5, 0.2, 0]) prof.push([q, -0.26 - 0.1 * (1 - q), 1]);
    const P = [], A = [], I = []; prof.forEach(([q, y, u]) => { for (let j = 0; j < an; j++) { const a = (j / an) * TAU, k = q * lerp(1, rimJS(a), q); P.push(Math.cos(a) * RX * k, W + y, RC + Math.sin(a) * RZ * k); A.push(q, u); } });
    for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < an; j++) { const a = i * an + j, b = i * an + ((j + 1) % an); I.push(a, b, a + an, b, b + an, a + an); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  })();
  const slab = add(slabG, mat(VS('attribute vec2 aW;varying vec2 vW;uniform float uSag;uniform vec4 uRip;', `vW=aW;float r_=length(p.xz-uRip.xy),wv=uRip.z<0.?0.:uRip.w*sin(r_*7.-uRip.z*9.)*exp(-pow(r_-uRip.z*1.35,2.)*2.2)*exp(-uRip.z*.9);
    p.y+=(sin(p.x*1.9+uT*1.1)*.012+sin(p.z*2.3-uT*.9)*.012+wv*.07)*(1.-aW.y)+uSag*.5;p.xz+=n.xz*sin(atan(p.z,p.x)*7.+uT*.8)*.025*step(.95,aW.x);`), `
    varying vec3 vP,vN;varying vec2 vW;uniform vec4 uRip;uniform float uHeat;${LIT}
    vec2 grad(vec2 x){vec2 g=vec2(cos(x.x*3.1+x.y*1.2+uT*1.2)*.05+cos(x.x*7.3-x.y*4.1-uT*1.7)*.035,cos(x.y*3.7-x.x*1.1-uT*1.)*.05+cos(x.y*8.1+x.x*3.3+uT*1.9)*.035);
     if(uRip.z>0.){vec2 d=x-uRip.xy;float r=length(d)+.001;g+=d/r*cos(r*7.-uRip.z*9.)*exp(-pow(r-uRip.z*1.35,2.)*2.2)*exp(-uRip.z*.9)*.55*uRip.w;}return g;}
    void main(){vec3 p=vP,V=normalize(uEye-p);float top=1.-step(.3,vW.y);vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;vec2 g=grad(p.xz);if(top>.5||vW.y>.9)N=normalize(N+vec3(-g.x,0.,-g.y)*(top>.5?1.:.6));
     float nv=max(dot(N,V),0.),fr=.05+.95*pow(1.-nv,4.);vec3 R=reflect(-V,N);R.y=abs(R.y);
     // 亮晶晶的水：天藍到草綠，邊緣一圈白
     vec3 deepc=mix(vec3(.10,.50,.66),vec3(.30,.80,.72),smoothstep(.2,1.,vW.x)),l=ambient(vec3(0.,1.,0.))*1.25+sunCol()*.75+fireL(p,vec3(0.,1.,0.))*.8;vec3 col=deepc*l;
     // 水底的光紋
     vec2 q=p.xz*1.5;float c1=abs(sin(q.x*1.7+sin(q.y*1.3+uT*.5)*1.4+uT*.3)+sin(q.y*1.9+sin(q.x*1.1-uT*.4)*1.5));float web=pow(1.-clamp(c1*.62,0.,1.),5.);col+=vec3(.75,1.,.95)*web*.32*(ambient(vec3(0.,1.,0.))+sunCol()*.6);
     vec3 sky=ambient(R)*1.5+sunCol()*.12;col=mix(col,sky,fr*.75);
     float sp=pow(max(dot(R,uSunL),0.),260.)*3.+pow(max(dot(R,uSunL),0.),30.)*.22;col+=sunCol()*sp;
     float edge=smoothstep(.93,.985,vW.x);col+=vec3(.85,1.,1.)*(ambient(vec3(0.,1.,0.))+sunCol()*.5)*edge*(.22+.7*pow(1.-nv,2.));
     float a=mix(top>.5?.50:.34,.96,clamp(fr+sp*.5+edge*.35+web*.18,0.,1.));
     gl_FragColor=vec4(tone(col),a);}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), { renderOrder: 3 });

  // ── 地面：燒過的土上結了一圈霜，中間是接住眼淚的一灘水 ──
  const soilG = new THREE.BufferGeometry(); (() => {
    const RN = phone ? 12 : 18, AN = phone ? 48 : 72, P = [0, groundY(0, 0), 0], I = []; for (let q = 1; q <= RN; q++) for (let a = 0; a < AN; a++) { const x = Math.cos((a / AN) * TAU) * EX * 1.08 * q / RN, z = Math.sin((a / AN) * TAU) * EZ * 1.08 * q / RN; P.push(x, groundY(x, z), z); }
    const id = (q, a) => (q ? 1 + (q - 1) * AN + (a % AN) : 0); for (let a = 0; a < AN; a++) { I.push(0, id(1, a + 1), id(1, a)); for (let q = 1; q < RN; q++) I.push(id(q, a), id(q, a + 1), id(q + 1, a), id(q, a + 1), id(q + 1, a + 1), id(q + 1, a)); }
    soilG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); soilG.setIndex(I); soilG.computeVertexNormals();
  })();
  const FEET = TEARS.map((t) => new THREE.Vector4(t.base[0], t.base[1], t.r + t.foot, t.id));
  const soil = add(soilG, mat(VS(), `varying vec3 vP,vN;uniform vec4 uFeet[7];uniform vec3 uTint[6];${LIT}
    void main(){vec3 p=vP,V=normalize(uEye-p);float fw=length(fwidth(p.xz)),k=1.-smoothstep(.02,.1,fw),e=1.-length(p.xz/vec2(${EX.toFixed(1)},${EZ.toFixed(1)}));
     float n=fbm(vec3(p.xz*1.5,2.)),n2=vn(vec3(p.xz*8.,1.)),gr=.5+(vn(vec3(p.xz*60.,3.))-.5)*1.6*k;
     if(e+(n-.5)*.34+(vn(vec3(p.xz*24.,6.))-.5)*.10<.045)discard;
     vec3 q=vec3(p.xz*4.5,4.);float b0=fbm(q);vec3 N=normalize(vN+vec3(b0-fbm(q+vec3(.2,0.,0.)),0.,b0-fbm(q+vec3(0.,.2,0.)))*2.2*k);
     vec3 c=mix(vec3(.052,.040,.034),vec3(.125,.092,.066),n)*(.8+.4*gr);
     // 霜：越靠近冰山腳下越白，邊緣一粒一粒的
     float pr=length((p.xz-vec2(0.,.35))/vec2(3.7,2.75)),fz=smoothstep(.34,.74,(1.62-pr)*.75+(n-.5)*1.25+(gr-.5)*.30+(n2-.5)*.25)*smoothstep(-.02,.22,e);c=mix(c,vec3(.56,.66,.76)*(.75+.4*n2),fz*.85);
     // 一灘眼淚
     float pool=smoothstep(.03,-.03,pr-.86+(n-.5)*.5);
     vec3 stain=vec3(0.);float st=0.;for(int i=0;i<7;i++){float d=length(p.xz-uFeet[i].xy)/uFeet[i].z,w=smoothstep(1.75,.8,d+(n-.5)*.6);stain=mix(stain,uTint[int(uFeet[i].w+.5)],w);st=max(st,w);}
     vec3 l=ambient(N)*1.1+sunCol()*max(dot(N,uSunL),0.)*1.05+fireL(p,N);float sh=smoothstep(1.02,.62,length((p.xz-vec2(uSunL.x,uSunL.z)*-1.5/max(uSunL.y,.4)*.8-vec2(0.,.25))/vec2(${RX},${RZ})));l*=1.-.42*sh*uDay;   // 冰山和水面的影子
     vec3 col=c*l;
     if(pool>0.){vec2 g=vec2(0.);for(int i=0;i<5;i++){float f=float(i),t=uT*.55+f*.37,id=floor(t),a=fract(t);vec2 o=vec2(h1(vec3(id,f,1.))-.5,h1(vec3(id,f,2.))-.5)*vec2(5.6,4.2)+vec2(0.,.35),d=p.xz-o;float r=length(d)+.001;g+=d/r*sin(clamp((r-a*1.1)*24.,-6.283,6.283))*exp(-pow((r-a*1.1)*5.,2.))*(1.-a)*.30;}
      vec3 WN=normalize(vec3(-g.x,1.,-g.y)+vec3(b0-.5,0.,n-.5)*.05);float nv=max(dot(WN,V),0.),fr=.06+.94*pow(1.-nv,4.);vec3 R=reflect(-V,WN),wc=mix(vec3(.16,.30,.36),stain*.8,st*.7)*l*(.75+.25*n);
      wc=mix(wc,ambient(R)*1.1*(1.-.35*sh)+vec3(.05,.08,.09)*uDay,fr);wc+=sunCol()*pow(max(dot(R,uSunL),0.),160.)*1.6*(1.-sh);col=mix(col,wc,pool);}
     col=mix(col,clay(stain,p,N,V,.75,.6)*(1.-.35*sh),st*.55*(1.-pool*.6));
     gl_FragColor=vec4(tone(col),1.);}`, { own: { uFeet: { value: FEET } } }), { renderOrder: -1 });

  // ── 船：玩具大小的四根煙囪郵輪，撞上去、從中間斷開、沉下去 ──
  const ship = (() => {
    const list = [], col = new C3(), box = (c, w, h, d, x, y, z = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); put(g, c); };
    function put(g, c) { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, C = new Float32Array(n * 3); col.set(c); for (let i = 0; i < n; i++) col.toArray(C, i * 3); g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); list.push(g); }
    // 船身：從船頭到船尾幾個斷面（中間切開，兩截各自封起來）
    const L = 0.72, beam = (x) => 0.125 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / L, x > 0 ? 2.6 : 5)), 0.6), hull = (xs, y0, y1, k0, k1, c) => { const P = [], tri = (...v) => v.forEach((q) => P.push(...q)); for (let i = 0; i < xs.length - 1; i++) { const a = xs[i], b = xs[i + 1], A = beam(a), B = beam(b); for (const s of [1, -1]) { const q = [[a, y0, s * A * k0], [b, y0, s * B * k0], [b, y1, s * B * k1], [a, y1, s * A * k1]]; if (s > 0) tri(q[0], q[1], q[2], q[0], q[2], q[3]); else tri(q[0], q[2], q[1], q[0], q[3], q[2]); } tri([a, y1, -A * k1], [a, y1, A * k1], [b, y1, B * k1], [a, y1, -A * k1], [b, y1, B * k1], [b, y1, -B * k1]); } for (const e of [xs[0], xs[xs.length - 1]]) { const A = beam(e), s = e === xs[0] ? -1 : 1; if (A > 0.01) tri(...[[e, y0, -A * k0], [e, y1 + 0.02, -A * k1], [e, y1 + 0.02, A * k1], [e, y0, -A * k0], [e, y1 + 0.02, A * k1], [e, y0, A * k0]].map((v, i, all) => (s > 0 ? v : all[[0, 2, 1, 3, 5, 4][i]]))); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); put(g, c); };
    for (const s of [1, -1]) { const xs = s > 0 ? [0.0005, 0.2, 0.38, 0.52, 0.62, 0.68, 0.72] : [-0.72, -0.7, -0.64, -0.5, -0.3, -0.0005]; hull(xs, -0.12, -0.02, 0.6, 0.96, '#8e2f26'); hull(xs, -0.02, 0.13, 0.96, 1, '#1d1f27'); hull(xs, 0.13, 0.15, 1.02, 1.02, '#e9dfc6');
      box('#f4efe2', 0.4, 0.05, 0.19, s * 0.21, 0.17); box('#f4efe2', 0.36, 0.045, 0.15, s * 0.19, 0.215); for (const x of [0.09, 0.27]) { const g = new THREE.CylinderGeometry(0.034, 0.034, 0.17, 10); g.rotateZ(0.12); g.translate(s * x, 0.31, 0); put(g, '#dba04a'); const t = new THREE.CylinderGeometry(0.036, 0.036, 0.045, 10); t.rotateZ(0.12); t.translate(s * x - 0.0125, 0.41, 0); put(t, '#1d1f27'); }
      const m = new THREE.CylinderGeometry(0.006, 0.009, 0.42, 5); m.translate(s * 0.5, 0.35, 0); put(m, '#6d4a2c'); }
    const g = mergeGeometries(list); list.forEach((x) => x.dispose());
    const own = { uBr: { value: 0 }, uSink: { value: new THREE.Vector2(0, 0) }, matS: { value: new THREE.Matrix4() } };
    const x = add(g, mat(`attribute vec3 aC;varying vec3 vP,vN,vC,vL;uniform float uBr;uniform vec2 uSink;uniform mat4 matS;${LIT}
      // 兩截各自繞著斷口轉：船頭先往下栽、船尾翹起來
      void main(){float s=position.x>0.?1.:-1.;float a=uBr*(s>0.?-.62:.95)-(s>0.?uSink.x:uSink.y)*(s>0.?.35:-.35);vec3 q=position;q.x-=s*uBr*-.05;float c=cos(a),n=sin(a);q.xy=mat2(c,n,-n,c)*q.xy;q.x+=s*uBr*.10;q.y-=(s>0.?uSink.x:uSink.y)*1.25;vec3 nn=normal;nn.xy=mat2(c,n,-n,c)*nn.xy;
       vL=position;vC=aC;vP=(matS*vec4(q,1.)).xyz;vN=normalize(mat3(matS)*nn);gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);}`, `varying vec3 vP,vN,vC,vL;${LIT}
      void main(){if(vP.y<${(W - 0.16).toFixed(2)})discard;vec3 N=normalize(vN),V=normalize(uEye-vP);if(!gl_FrontFacing)N=-N;vec3 c=vC;
       // 一排一排亮著的小窗
       float w=step(.5,fract(vL.x*26.))*(step(abs(vL.y-.085),.009)+step(abs(vL.y-.17),.010)+step(abs(vL.y-.215),.009))*step(.5,abs(N.z));c=mix(c,vec3(.20,.17,.14),w*step(.4,c.r)*.6);
       vec3 col=clay(c,vP,N,V,.95,.35)+vec3(1.,.72,.30)*w*mix(.9,.10,uDay);col=mix(col,col*vec3(.45,.85,.95),smoothstep(.0,-.05,vP.y-${W.toFixed(2)}));gl_FragColor=vec4(tone(col),1.);}`, { own, side: THREE.DoubleSide }), { raycast: none, visible: false });
    return { mesh: x, own, L };
  })();

  // ── 飛出來的東西：餅乾屑、咒罵（尖的）／啼哭（圓的）、停格的黏土火團。同一顆球，在 shader 裡變形，一次繪製 ──
  // aR 四個亂數、aKi（種類 0 屑 1 罵 2 火、第幾個 0–1）、aO 屑從哪裡掉下來（w＝哪一種）
  const NB = phone ? [22, 36, 30] : [44, 60, 52], bits = (() => {
    let s = new THREE.IcosahedronGeometry(1, phone ? 2 : 3); s.deleteAttribute('uv'); s.deleteAttribute('normal'); s = mergeVertices(s);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', s.attributes.position); g.setIndex(s.index); const R = [], K = [], O = [];
    NB.forEach((n, kind) => { for (let i = 0; i < n; i++) { R.push(r(), r(), r(), r()); K.push(kind, (i + 0.5) / n); const t = TEARS[Math.floor(r() * TEARS.length)], v = 0.25 + 0.6 * r(), a = r() * TAU, [ox, oz] = t.path(v), q = t.r * 0.95; O.push(lerp(t.base[0], t.top[0], v) + ox + Math.cos(a) * q, v * COLH, lerp(t.base[1], t.top[1], v) + oz + Math.sin(a) * q, t.id); } });
    g.setAttribute('aR', new THREE.InstancedBufferAttribute(new Float32Array(R), 4)); g.setAttribute('aKi', new THREE.InstancedBufferAttribute(new Float32Array(K), 2)); g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(O), 4)); g.instanceCount = NB[0] + NB[1];
    return add(g, mat(`attribute vec4 aR,aO;attribute vec2 aKi;varying vec3 vP,vN,vC;varying float vH;uniform float uS,uRev,uVol,uCrumb;uniform vec3 uBot,uTint[6];${LIT}
      void main(){vec3 n=position,q=n,c=vec3(0.),ax=vec3(0.,0.,1.),nn=n;float sz=0.;vH=0.;vC=vec3(1.);
       if(aKi.x<.5){   // 餅乾屑：鬆脫、掉下去、在地上碎掉
        float per=2.4+3.*aR.x,t=fract(uT/per+aR.y)*per,fall=max(t-.25,0.);c=aO.xyz-vec3(0.,2.6*fall*fall,0.);c.xz+=(aR.zw-.5)*.35*fall;float on=step(aR.w,uCrumb);
        sz=(.022+.05*aR.z*aR.z)*smoothstep(0.,.2,t)*step(.08,c.y)*on;q=n*(1.+.35*sin(n.x*4.+aR.x*9.)*sin(n.y*5.+aR.y*9.));ax=normalize(vec3(sin(t*4.+aR.x*6.),cos(t*3.),.4));vC=mix(uTint[int(aO.w+.5)],vec3(.93,.84,.68),.5);}
       else if(aKi.x<1.5){   // 一個音節一把：罵人是又直又快的尖刺，哭是畫一道弧掉進水裡的圓水滴（同樣的節奏）
        float syl=floor(aKi.y*6.),t=uVol-syl*.27-aR.x*.07;if(uVol>=0.&&t>0.){float a=(aR.y-.5)*2.2,e=(aR.z-.38)*1.15;vec3 d=normalize(vec3(sin(a),e,cos(a)*.9+.15));float cr=uCry;
         vec3 pa=d*(5.4*(1.-exp(-t*2.6)))*(.55+.6*aR.w),pc=vec3(d.x*1.25,.9*abs(d.y)+.7,d.z*1.05+.5)*t*(.8+.5*aR.w)-vec3(0.,2.5*t*t,0.);c=vec3(${MOUTH.map((x) => x.toFixed(2)).join(',')})+mix(pa,pc,cr);
         float la=smoothstep(0.,.08,t)*smoothstep(1.35,.75,t),lc=smoothstep(0.,.12,t)*step(${W.toFixed(2)},c.y);sz=mix((.10+.10*aR.w)*la,(.06+.07*aR.w)*lc,cr);
         vec3 vel=mix(d,vec3(d.x*1.25,.9*abs(d.y)+.7-5.*t,d.z*1.05+.5),cr);ax=normalize(vel);
         float xy=length(n.xy)+1e-4;vec3 sp=vec3(n.xy/xy*(1.-abs(n.z))*.34,n.z*1.9),dr=vec3(n.xy*(.72-.38*max(-n.z,0.)),n.z*(n.z<0.?1.45:.8));q=mix(sp,dr,cr);nn=normalize(mix(vec3(n.xy/xy,.25*sign(n.z)),n,cr));
         vH=mix(.55+.45*la,.30,cr);vC=mix(vec3(1.,.50,.14),vec3(.42,.72,.96),cr);}}
       else{   // 停格的爆炸：uS 炸開（1＝停住）；uRev 倒著收進瓶子
        float a=(aR.x-.5)*2.7+.45,e=(aR.y-.22)*1.5;vec3 d=normalize(vec3(sin(a),e,cos(a)));float R=.25+2.75*pow(aR.z,.75),s=uS;vec3 F=vec3(${FLANK.map((x) => x.toFixed(2)).join(',')});c=F+d*R*s;c.y+=.35*s*s*aR.w*R*.4;
        sz=(.20+.52*aR.w*(1.-.35*aR.z))*smoothstep(0.,.35,s+.02*R);
        float w=clamp(uRev*1.75-.75*(1.-aR.z)*.6-.3*aR.w,0.,1.),k=w*w*(3.-2.*w);vec3 to=uBot-c;vec3 sw=normalize(cross(to,vec3(0.,1.,.2)));c+=to*k*k+(sw*sin(k*3.14159+aR.x)*.55+vec3(0.,.5,0.))*sin(k*3.14159);sz*=mix(1.,.07,pow(k,.8))*step(w,.995);
        float lump=sin(n.x*4.+aR.x*20.+uT*.0)*sin(n.y*4.3+aR.y*20.)*sin(n.z*3.9+aR.z*20.);q=n*(1.+.26*lump);nn=normalize(n+.35*vec3(cos(n.x*4.+aR.x*20.),cos(n.y*4.3+aR.y*20.),cos(n.z*3.9+aR.z*20.))*lump);ax=d;
        float core=clamp(1.25-R*.38+.25*(aR.y-.5),0.,1.);core=mix(core,1.,k);vec3 f0=mix(vec3(.42,.07,.035),vec3(.98,.30,.05),smoothstep(0.,.5,core));f0=mix(f0,vec3(1.,.80,.25),smoothstep(.45,1.,core));vec3 w0=mix(vec3(.20,.42,.80),vec3(.80,.93,1.),core);vC=mix(f0,w0,uCry);vH=(.18+.62*core)*mix(1.,.55,uCry);}
       vec3 zx=normalize(cross(abs(ax.y)>.95?vec3(1.,0.,0.):vec3(0.,1.,0.),ax)),zy=cross(ax,zx);mat3 B=mat3(zx,zy,ax);vP=c+B*q*sz;vN=normalize(B*nn);gl_Position=sz<.0005?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(vP,1.);}`, `varying vec3 vP,vN,vC;varying float vH;${LIT}
      void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);float g=vn(vP*34.);N=normalize(N+(vec3(vn(vP*17.),vn(vP*17.+9.),vn(vP*17.+21.))-.5)*.16);vec3 col=clay(vC*(.94+.12*g),vP,N,V,1.,.35+.4*uCry);col+=vC*vH*glowK()*(.55+.45*max(dot(N,V),0.));gl_FragColor=vec4(tone(col),1.);}`), { raycast: none, frustumCulled: false });
  })();

  // ── 點：冷霧從冰山腳下漫過水面、從水緣流下去；水緣滴下來的眼淚；爆炸的火星 ──
  const KN = phone ? [26, 70, 90] : [54, 170, 260], NP = KN.reduce((a, b) => a + b), dots = (() => {
    const g = new THREE.BufferGeometry(), P = [], A = []; KN.forEach((n, kind) => { for (let i = 0; i < n; i++) { const a = r() * TAU, k = rimJS(a) * 0.985; P.push(Math.cos(a) * RX * k, W - 0.12, RC + Math.sin(a) * RZ * k); A.push(r(), r(), r(), kind); } });
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.boundingSphere = new THREE.Sphere(new V3(0, 3, 0), 10);
    const x = new THREE.Points(track(g), mat(`attribute vec4 aA;uniform float uS,uRev,uScale,uHeat;uniform vec3 uBot;varying vec4 vC;varying vec2 vK;${LIT}
      void main(){vec3 p=position;float a=0.,sz=.1,k=aA.w;vec3 lit=ambient(vec3(0.,1.,0.))*1.3+sunCol()*.9;
       if(k<.5){float u=fract(aA.x+uT*(.035+.02*aA.y)),q=.52+.62*u;vec2 d=(position.xz-vec2(0.,${RC}))/length(position.xz);p=vec3(0.,${(W + 0.16).toFixed(2)},${RC})+vec3(position.x*q,0.,(position.z-${RC})*q);float o=max(q-1.,0.)/.14;p.y+=.18*sin(u*9.+aA.z*6.)*.4-1.5*o*o;p.y+=.12*aA.z;a=.17*smoothstep(0.,.25,u)*smoothstep(1.,.7,u)*(.6+.7*uHeat);sz=.75+.7*aA.y;vC=vec4(mix(vec3(.90,.95,1.),vec3(.80,.92,1.),uCry)*lit,a);}
       else if(k<1.5){float per=1.6+2.4*aA.x,t=fract(uT/per+aA.y)*per,f=max(t-.7,0.);p.y-=.03+3.6*f*f;p.x+=.02*sin(t*3.);a=smoothstep(0.,.3,t)*step(.07,p.y)*mix(step(aA.z,.55),1.,uCry);sz=.045+.05*smoothstep(0.,.7,t)*(1.-smoothstep(.7,.95,t))+.02*aA.z;vC=vec4(vec3(.62,.88,1.)*(lit*1.1+.22),a*.9);}
       else{float th=(aA.x-.5)*3.2+.4,e=(aA.y-.2)*1.7;vec3 d=normalize(vec3(sin(th),e,cos(th)));float R=1.+4.2*aA.z,s=uS;vec3 F=vec3(${FLANK.map((x) => x.toFixed(2)).join(',')});p=F+d*R*s;float w=clamp(uRev*1.7-.7*(1.-aA.z)*.7-.2*aA.y,0.,1.),q=w*w*(3.-2.*w);vec3 to=uBot-p;p+=to*q*q+(normalize(cross(to,vec3(0.,1.,.1)))*.8+vec3(0.,.6,0.))*sin(q*3.14159)*(.5+aA.x*.7);
        a=smoothstep(.02,.2,s)*step(w,.99)*(.75+.25*sin(uT*21.+aA.x*50.));sz=.05+.05*aA.y;vC=vec4(mix(mix(vec3(1.,.36,.06),vec3(1.,.86,.45),aA.y),vec3(.70,.90,1.),uCry)*1.7,a);}
       vK=vec2(k,aA.x);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float px=sz*uScale/max(-m.z,.05);if(k<.5)vC.a*=smoothstep(.5,2.2,-m.z);if(px<1.5){vC.a*=px/1.5;px=1.5;}gl_PointSize=min(px,220.);if(vC.a<.004)gl_Position=vec4(2.,2.,2.,1.);}`, `varying vec4 vC;varying vec2 vK;${LIT}
      void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;float a=vC.a;vec3 c=vC.rgb;if(vK.x<.5){float n=vn(vec3(q*1.6+vK.y*40.,uT*.12));a*=smoothstep(1.,.0,d+(n-.5)*.7);}else if(vK.x<1.5){a*=smoothstep(1.,.75,d);c*=.65+.6*smoothstep(.7,.0,length(q-vec2(-.3,-.35)));}else a*=smoothstep(1.,.25,d);gl_FragColor=vec4(tone(c),min(a,1.));}`, { transparent: true, depthWrite: false }));
    x.renderOrder = 5; x.raycast = none; group.add(x); return x;
  })();

  // ── 架子：三層，圓角的木板 ──
  const shelfG = (() => {
    const w = COL * 4 + 0.22, list = [], b = (x, y, z, sx, sy, sz, c, rx = 0) => { const g = new RoundedBoxGeometry(sx, sy, sz, phone ? 1 : 2, Math.min(sx, sy, sz) * 0.42); g.rotateX(rx); g.translate(x, y, z); g.deleteAttribute('uv'); const n = g.attributes.position.count, C = new Float32Array(n).fill(c); g.setAttribute('aC', new THREE.BufferAttribute(C, 1)); list.push(g); };
    for (const y of TIER) b(0, y - 0.035, 0, w, 0.07, 0.34, 0); for (const s of [1, -1]) { b(s * (w / 2 + 0.02), 0.98, 0.12, 0.08, 1.98, 0.08, 1); b(s * (w / 2 + 0.02), 1.02, -0.13, 0.08, 2.06, 0.08, 1); for (const y of TIER) b(s * (w / 2 + 0.02), y - 0.09, 0, 0.06, 0.05, 0.28, 1); } for (const y of TIER) b(0, y + 0.2, -0.15, w, 0.045, 0.035, 1); b(0, 2.0, -0.13, w + 0.1, 0.07, 0.07, 0);
    const g = mergeGeometries(list); list.forEach((x) => x.dispose()); g.rotateY(SHELF.yaw); g.translate(SHELF.x, 0, SHELF.z); return g;
  })();
  const shelf = add(shelfG, mat(VS('attribute float aC;varying float vC;', 'vC=aC;'), `varying vec3 vP,vN;varying float vC;${LIT}
    void main(){vec3 p=vP,N=normalize(vN),V=normalize(uEye-p);vec3 q=vC<.5?p*vec3(2.,26.,18.):p*vec3(24.,1.6,24.);float n=fbm(q),n2=vn(p*30.);vec3 c=mix(vec3(.66,.45,.28),vec3(.85,.66,.45),n)*(vC<.5?1.05:.86)*(.93+.1*n2);
     gl_FragColor=vec4(tone(clay(c,p,N,V,mix(.6,1.,smoothstep(0.,.4,p.y)),.15)),1.);}`));

  // ── 瓶子：圓肚燒瓶。玻璃一次繪製、裡面的東西一次繪製（12 格＋手上那一瓶）──
  // iB：顏色 rgb、狀態（-1 這一格沒有瓶子、0 空瓶、0–1 火、1–2 火變成有鍵的晶格）
  const NBT = NSLOT + 1, flaskP = [[0.0, 0.02], [0.0, 0.10], [0.02, 0.128], [0.075, 0.148], [0.14, 0.142], [0.2, 0.108], [0.245, 0.066], [0.28, 0.048], [0.35, 0.046], [0.37, 0.06], [0.385, 0.056], [0.385, 0.036]];
  const iB = new THREE.InstancedBufferAttribute(new Float32Array(NBT * 4), 4); iB.setUsage(THREE.DynamicDrawUsage);
  const glass = new THREE.InstancedMesh(track((() => { const a = new THREE.LatheGeometry(flaskP.map(([y, q]) => new THREE.Vector2(q, y)), phone ? 14 : 22), b = new THREE.CylinderGeometry(0.044, 0.036, 0.075, phone ? 8 : 12); a.deleteAttribute('uv'); b.deleteAttribute('uv'); b.translate(0, 0.395, 0); const n = a.attributes.position.count, m = b.attributes.position.count; a.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(n), 1)); b.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(m).fill(1), 1)); const g = mergeGeometries([a, b]); g.setAttribute('iB', iB); return g; })()), mat(`attribute float aC;attribute vec4 iB;varying vec3 vP,vN;varying vec4 vB;varying float vC;${LIT}
    void main(){vec3 l=position;if(aC>.5)l.y+=(1.-smoothstep(.9,1.05,iB.a))*.35;vec4 q=instanceMatrix*vec4(l,1.);vP=q.xyz;vN=normalize(mat3(instanceMatrix)*normal);vB=iB;vC=aC;gl_Position=projectionMatrix*modelViewMatrix*q;if((aC>.5&&iB.a<.95)||iB.a<-.5)gl_Position=vec4(2.,2.,2.,1.);}`, `varying vec3 vP,vN;varying vec4 vB;varying float vC;${LIT}
    void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);float ff=step(0.,dot(N,V));if(ff<.5)N=-N;if(vC>.5){gl_FragColor=vec4(tone(clay(vec3(.62,.42,.26)*(.8+.35*vn(vP*60.)),vP,N,V,1.,0.)),1.);return;}
     float nv=max(dot(N,V),0.),fr=pow(1.-nv,2.6);vec3 R=reflect(-V,N);float on=smoothstep(0.,.4,vB.a);vec3 col=ambient(R)*1.35*fr+vec3(.60,.80,.85)*ambient(N)*.35+vB.rgb*on*(.16+.35*fr)*glowK();
     float wr=dot(R,normalize(uSunL+vec3(0.,.25,0.))),win=smoothstep(.955,.985,wr)*ff*.8;col+=(sunCol()*1.5+ambient(vec3(0.,1.,0.))*.5)*win;gl_FragColor=vec4(tone(col),clamp(.13+fr*.72+win*.75+on*.10,0.,.97));}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), NBT);
  glass.renderOrder = 4; glass.frustumCulled = false; group.add(glass);
  const stuffG = (() => {
    // 晶格：八顆球（立方體的角，扭一點）、十二根鍵，中間一顆；aF 0 鍵、1 球、2 火。都縮在瓶肚裡
    const list = [], tag = (g, f, o) => { g.deleteAttribute('uv'); const n = g.attributes.position.count; g.setAttribute('aF', new THREE.BufferAttribute(new Float32Array(n).fill(f), 1)); const O = new Float32Array(n * 3); for (let i = 0; i < n; i++) o.toArray(O, i * 3); g.setAttribute('aO', new THREE.BufferAttribute(O, 3)); list.push(g.index ? g : mergeVertices(g)); };
    const pts = [], Y = new V3(0, 1, 0); for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const a = y * 0.3, q = 0.06; pts.push(new V3((x * Math.cos(a) - z * Math.sin(a)) * q, y * 0.048 + 0.105, (x * Math.sin(a) + z * Math.cos(a)) * q)); }
    pts.push(new V3(0, 0.105, 0)); pts.forEach((p, i) => { const g = new THREE.SphereGeometry(i === 8 ? 0.02 : 0.021, phone ? 7 : 10, phone ? 5 : 7); g.translate(p.x, p.y, p.z); tag(g, 1, p); });
    const link = (a, b) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(0.0072, 0.0072, d.length(), 6, 1, true), m = a.clone().lerp(b, 0.5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y, d.normalize())); g.translate(m.x, m.y, m.z); tag(g, 0, m); };
    for (let i = 0; i < 8; i++) { for (const b of [1, 2, 4]) if (!(i & b)) link(pts[i], pts[i | b]); if (i % 3 === 0) link(pts[8], pts[i]); }
    const f = new THREE.SphereGeometry(1, phone ? 9 : 14, phone ? 7 : 10), p = f.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 0.085 * Math.sqrt(Math.max(0, 1 - y * y)) * (y > 0 ? Math.pow(1 - y, 0.55) : 1); const a = Math.atan2(p.getZ(i), p.getX(i)); p.setXYZ(i, Math.cos(a) * k, 0.085 + (y > 0 ? y * 0.135 : y * 0.066), Math.sin(a) * k); } f.computeVertexNormals(); tag(f, 2, new V3(0, 0.09, 0));
    const g = mergeGeometries(list); list.forEach((x) => x.dispose()); g.setAttribute('iB', iB); return g;
  })();
  const stuff = new THREE.InstancedMesh(track(stuffG), mat(`attribute float aF;attribute vec3 aO;attribute vec4 iB;varying vec3 vP,vN,vC;varying float vF,vG;${LIT}
    void main(){vec3 l=position;float st=iB.a,f=clamp(st,0.,1.),x=clamp(st-1.,0.,1.),id=float(gl_InstanceID);vF=aF;vG=0.;
     if(aF>1.5){float s=f*mix(1.,.46,smoothstep(.1,.75,x));vec3 q=l-aO;q*=s;float h=max(l.y-.06,0.);q.x+=sin(uT*7.+l.y*30.+id)*h*.16*s;q.z+=cos(uT*6.1+l.y*27.+id*2.)*h*.16*s;l=q+vec3(0.,.02,0.)*0.+aO;vG=clamp((l.y-.03)/.17,0.,1.);}
     else{float s=aF>.5?smoothstep(.05,.45,x):smoothstep(.5,.95,x);l=mix(vec3(0.,.105,0.),l,aF>.5?smoothstep(.05,.8,x):1.);l=aO+(l-aO)*s;if(s<.01)l=vec3(0.,.1,0.);float a=uT*.35+id;vec2 c=vec2(cos(a),sin(a));l.xz=mat2(c.x,c.y,-c.y,c.x)*l.xz;}
     vec4 q=instanceMatrix*vec4(l,1.);vP=q.xyz;vN=normalize(mat3(instanceMatrix)*normal);vC=iB.rgb;gl_Position=f<.01?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*q;}`, `varying vec3 vP,vN,vC;varying float vF,vG;${LIT}
    void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);float nv=max(dot(N,V),0.);vec3 col;if(vF>1.5)col=mix(mix(vec3(1.),vC,.35),vC,smoothstep(.05,.55,vG))*(.62+.35*nv)*glowK();
     else{vec3 c=vF>.5?vC:vec3(.93,.93,.90);col=clay(c,vP,N,V,1.,.9)+c*(vF>.5?.30:.05)*glowK();}gl_FragColor=vec4(tone(col),1.);}`), NBT);
  stuff.renderOrder = 2; stuff.frustumCulled = false; stuff.raycast = none; group.add(stuff);
  // 每一瓶的顏色：都是火，但沒有兩瓶一樣
  const HUES = ['#ff7a1c', '#ffb52e', '#ff4d3a', '#ff8f5a', '#ffd24a', '#ff5f8a', '#ff9a2a', '#f56a24'], COOL = ['#6fb8ff', '#9ad8ff', '#8f9dff', '#7fe0e6'];
  const slots = Array.from({ length: NSLOT }, (_, k) => ({ a: k < 7 ? 2 : -1, c: new C3(HUES[k % HUES.length]) })), hand = { a: 0, c: new C3(HUES[7]) }; let nextSlot = 7, made = 0;
  const mB = new THREE.Matrix4(), qB = new THREE.Quaternion(), sB = new V3(1, 1, 1), pB = new V3(), eB = new THREE.Euler();
  slots.forEach((_, k) => { pB.set(...slotAt(k)); eB.set(0, SHELF.yaw + (k * 2.4) % 6, 0); mB.compose(pB, qB.setFromEuler(eB), sB); glass.setMatrixAt(k, mB); stuff.setMatrixAt(k, mB); });
  function syncBottles() { slots.forEach((s, k) => iB.setXYZW(k, s.c.r, s.c.g, s.c.b, s.a)); iB.setXYZW(NSLOT, hand.c.r, hand.c.g, hand.c.b, hand.a); iB.needsUpdate = true; }

  // ── 鍊金師：公版火柴人，穿長袍和圍裙、護目鏡推在額頭上 ──
  const man = (() => {
    const { geo, J } = figure(THREE, 'alchemist', phone ? 1 : 0), PAR = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8], n = geo.attributes.position.count, bo = geo.attributes.aBo, am = geo.attributes.aM, col = new C3();
    const SI = new Uint8Array(n * 4), SW = new Float32Array(n * 4), C = new Float32Array(n * 3), PAL = ['#7fc7d9', '#e8e2d2', '#3d4a78', '#efeadc', '#2a2b33', '#1b1a20', '#6b4a2f', '#f2c14e'].map((c) => new C3(c));
    for (let i = 0; i < n; i++) { const w = bo.getZ(i) / 255; SI.set([bo.getX(i), bo.getY(i), 0, 0], i * 4); SW.set([1 - w, w, 0, 0], i * 4); col.copy(PAL[am.getX(i)]).multiplyScalar(bo.getW(i) / 255).toArray(C, i * 3); }
    const robe = new Float32Array(n); for (let i = 0; i < n; i++) robe[i] = am.getX(i) === 2 && bo.getX(i) < 3 && bo.getY(i) !== 5 ? 1 : 0;
    geo.deleteAttribute('aBo'); geo.deleteAttribute('aM'); geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); geo.setAttribute('color', new THREE.BufferAttribute(C, 3)); geo.setAttribute('aRb', new THREE.BufferAttribute(robe, 1));
    const m = track(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide }));
    // 圍裙是畫的（皮革色，胸口窄、裙襬寬，袋口一條線），不增加面數；爆炸和瓶子的光照在他身上
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uFl: U.uFl, uFlC: U.uFlC }); s.vertexShader = 'attribute float aRb;varying float vRb;varying vec3 vRest,vMd;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRb=aRb;vRest=position;').replace('#include <project_vertex>', '#include <project_vertex>\nvMd=transformed;');
      s.fragmentShader = 'varying float vRb;varying vec3 vRest,vMd;uniform vec4 uFl;uniform vec3 uFlC;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        if(vRb>.5&&vRest.z>0.){float w=mix(.150,.062,smoothstep(.78,1.08,vRest.y)),d=max(abs(vRest.x)-w,max(vRest.y-1.13,.40-vRest.y)),aa=max(fwidth(d),.002);vec3 le=vec3(.40,.20,.085);le=mix(le,vec3(.80,.55,.25),smoothstep(aa,0.,abs(d+.012)-.003));le=mix(le,vec3(.16,.075,.03),smoothstep(aa,0.,max(abs(vRest.y-.72)-.004,abs(vRest.x)-.075)));diffuseColor.rgb=mix(diffuseColor.rgb,le,smoothstep(aa,-aa,d));}`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{vec3 q=uFl.xyz-vMd;totalEmissiveRadiance+=diffuseColor.rgb*uFlC*uFl.w*1.1/(1.+dot(q,q)*.16);}'); };
    const bones = PAR.map(() => new THREE.Bone()); PAR.forEach((p, i) => { const j = J[i], q = p < 0 ? [0, 0, 0] : J[p]; bones[i].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); if (p >= 0) bones[p].add(bones[i]); });
    const mesh = new THREE.SkinnedMesh(track(geo), m); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.frustumCulled = false; mesh.raycast = none; mesh.scale.setScalar(0.96); group.add(mesh);
    const UA = Math.abs(J[5][1] - J[3][1]), FA = Math.abs(J[13][1] - J[5][1]);   // 上臂、前臂（到手）
    return { mesh, bones, UA, FA, hip: bones[0].position.y, x: HOME[0], z: HOME[1], yaw: -2.4, ph: 0, walk: 0, wave: 0, look: new V3(...FLANK), aim: new V3(), tilt: 0, crouch: 0, off: new V3(0, 0.3, 0) };
  })();
  // 兩節的手臂：肩膀到目標，手肘往外、往下彎
  const v1 = new V3(), v2 = new V3(), v3 = new V3(), D0 = new V3(0, -1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function reach(up, fore, target, side) {   // target 在身體那根骨頭的座標裡
    const S = man.bones[up].position, d = v1.copy(target).sub(S), L = clamp(d.length(), 0.12, (man.UA + man.FA) * 0.995); d.normalize();
    const a = Math.acos(clamp((man.UA * man.UA + L * L - man.FA * man.FA) / (2 * man.UA * L), -1, 1)), pole = v2.set(side * 0.75, -0.7, -0.35); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const u = v3.copy(d).multiplyScalar(Math.cos(a)).addScaledVector(pole, Math.sin(a)); qa.setFromUnitVectors(D0, u); man.bones[up].quaternion.copy(qa);
    const f = pole.copy(d).multiplyScalar(L).addScaledVector(u, -man.UA).normalize(); qb.setFromUnitVectors(D0, f); man.bones[fore].quaternion.copy(qa.invert().multiply(qb));
  }

  // ── 遠看：冰山、淚柱、地面、架子合成一個網格（什麼都不動），水面另外一次 ──
  const far = (() => {
    const list = [], push = (g, f) => { g = g.index ? g.toNonIndexed() : g.clone(); const p = g.attributes.position, n = g.attributes.normal, C = new Float32Array(p.count * 4), c = new C3(); for (let i = 0; i < p.count; i++) { const e = f(c, p.getX(i), p.getY(i), p.getZ(i), i, g, n); c.toArray(C, i * 4); C[i * 4 + 3] = e; } for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.setAttribute('aC', new THREE.BufferAttribute(C, 4)); list.push(g); };
    push(bergG, (c, x, y, z) => { const d = ss(W + 1.4, W - 0.2, y + 0.3 * Math.sin(x * 2 + z)); c.setRGB(lerp(0.93, 0.5, d), lerp(0.97, 0.78, d), lerp(1, 0.9, d)); return 0.2; });
    push(tears(8, 12), (c, x, y, z, i, g) => { c.set(TINT[Math.round(g.attributes.aQ.getX(i))]); c.multiplyScalar(0.62 + 0.38 * ss(0, 0.6, y)); return 0.0; });
    push(shelfG, (c) => { c.setRGB(0.68, 0.47, 0.3); return 0; });
    const disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2); disc.scale(EX * 0.86, 1, EZ * 0.86); disc.translate(0, 0.1, 0); push(disc, (c, x, y, z) => { const d = Math.hypot(x / 4.4, z / 3.6); if (d < 0.05) c.setRGB(0.3, 0.46, 0.52); else c.setRGB(0.16, 0.13, 0.115); return 0; });
    const wet = new THREE.RingGeometry(0, 1, 30, 1).rotateX(-Math.PI / 2); wet.scale(4.1, 1, 3.1); wet.translate(0, 0.13, 0.35); push(wet, (c, x, y, z) => { const d = Math.hypot(x / 4.1, (z - 0.35) / 3.1); c.setRGB(lerp(0.32, 0.6, d), lerp(0.48, 0.68, d), lerp(0.55, 0.74, d)); return 0; });
    for (const k of [0, 1, 2, 3, 4, 5, 6]) { const g = new THREE.OctahedronGeometry(0.13, 0), [x, y, z] = slotAt(k); g.translate(x, y + 0.15, z); push(g, (c) => { c.set(HUES[k]); return 0.7; }); }
    const g = mergeGeometries(list); list.forEach((x) => x.dispose());
    return add(g, mat(`attribute vec4 aC;varying vec4 vC;varying vec3 vP,vN;void main(){vP=position;vN=normal;vC=aC;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec4 vC;varying vec3 vP,vN;${LIT}
      void main(){vec3 N=normalize(vN);float w=dot(N,uSunL)*.5+.5;vec3 col=vC.rgb*(ambient(N)*1.15+sunCol()*mix(max(dot(N,uSunL),0.),w*w,.4)*1.05)+vC.rgb*vC.a*glowK();gl_FragColor=vec4(tone(col),1.);}`), { visible: false });
  })();

  // ── 一輪 ──
  let clock = 0, say = LINE[0][1], cryWant = 0, cryPeek = 0, ripT = -1, sag = 0, sagV = 0, lod = -1, trail = 0;
  const act = [0, 0, 0, 0, 0, 0], ACT = U.uAct.value, u = (k) => U[k], ease = (o, k, v, rate, dt) => { o[k] += (v - o[k]) * (1 - Math.exp(-dt * rate)); };
  const ripple = (x, z, a) => { u('uRip').value.set(x, z, 0, a); ripT = 0; };
  const cryNow = () => cryWant || cryPeek > 0;
  function curse() { u('uVol').value = 0; events.push({ k: cryNow() ? 'cry' : 'curse', p: 'mouth' }); sagV -= 0.25; }
  function burst() { if (clock > T.raise - 0.5 && clock < T.shut) return; if (hand.a > 0.5 && clock < T.put) drop(); clock = T.raise + 0.35; hand.a = 0; }
  function drop() { const s = slots[nextSlot]; s.a = 2; s.c.copy(hand.c); nextSlot = (nextSlot + 1) % NSLOT; hand.a = 0; }   // 手上那瓶直接上架（使用者急著要下一次爆裂時）
  function touch(k) { act[k] = 1; say = FEEL[k]; hold = 2.2; events.push({ k: 'feel', id: k }); }
  let hold = 0;   // 使用者點了淚柱：狀態列先停在那個詞

  function cycle(dt) {
    const t0 = clock; clock += dt; const t = clock, hit = (x) => t0 < x && t >= x, span = (a, b, f = 0.5, g = 0.5) => ss(a, a + f, t) * (1 - ss(b - g, b, t));
    if (t >= T.end) { clock = 0; made++; }
    if (hit(T.hot)) events.push({ k: 'crackle', p: 'mouth' });
    if (hit(T.sail)) events.push({ k: 'horn', p: 'ship' });
    if (hit(T.hit)) { events.push({ k: 'crash', p: 'ship' }); ripple(1.1, 1.45, 1); sagV -= 0.12; }
    if (hit(T.hit + 1.4)) events.push({ k: 'sink', p: 'ship' });
    if (hit(T.soft + 0.9)) events.push({ k: 'crumble' });
    FEEL.forEach((_, i) => { if (hit(T.words + i * 0.62)) { act[i] = Math.max(act[i], 0.9); events.push({ k: 'feel', id: i, soft: 1 }); } });
    if (hit(T.curse + 0.5)) curse();
    if (hit(T.curse + 2.3) && !cryWant) { cryPeek = 1.75; }                  // 同一串音節再聽一次：這次聽成啼哭
    if (hit(T.curse + 2.6)) curse();
    if (hit(T.burst)) { events.push({ k: 'burst', p: 'flank' }); sagV += 0.5; ripple(1.9, 1.2, 0.8); hand.c.set((cryNow() ? COOL : HUES)[(made * 3 + 1) % (cryNow() ? COOL : HUES).length]); }
    if (hit(T.rev - 0.15)) events.push({ k: 'rewind', L: T.shut - T.rev, p: 'man' });
    if (hit(T.shut)) events.push({ k: 'cork', p: 'man' });
    if (hit(T.form + 1.2)) events.push({ k: 'bond', p: 'man' });
    if (hit(T.put)) { drop(); events.push({ k: 'place', p: 'shelf' }); }
    if (hold > 0) hold -= dt; else { let s = LINE[0][1]; for (const [a, l] of LINE) if (clock >= a) s = l; say = s; }

    // 咒罵 ⇄ 啼哭
    cryPeek = Math.max(0, cryPeek - dt); ease(u('uCry'), 'value', cryNow() ? 1 : 0, 3.2, dt);
    if (u('uVol').value >= 0) { u('uVol').value += dt; if (u('uVol').value > 3.6) u('uVol').value = -1; }
    ease(u('uHeat'), 'value', 0.22 + 0.78 * Math.max(span(T.hot, T.hard + 2.0, 1.2, 1.6), span(T.raise, T.rev, 1.2, 1.4)), 4, dt);
    ease(u('uCrumb'), 'value', (0.3 + 0.7 * span(T.soft, T.prim + 1, 0.8, 1.5)) * (1 - 0.95 * u('uCry').value), 3, dt);
    for (let i = 0; i < 6; i++) { act[i] = Math.max(0, act[i] - dt * 0.55); ACT[i] += (Math.min(1, act[i] * 1.6) - ACT[i]) * Math.min(1, dt * 9); }
    // 冰山的重量：一點點沉下去又彈回來；哭的時候反而被撐高一點
    const rest = -0.035 + 0.13 * u('uCry').value + (reduce ? 0 : 0.018 * Math.sin(u('uT').value * 0.9)); sagV += ((rest - sag) * 26 - sagV * 3.2) * dt; sag += sagV * dt; u('uSag').value = sag;
    if (ripT >= 0) { ripT += dt; u('uRip').value.z = ripT; if (ripT > 4) { ripT = -1; u('uRip').value.z = -1; } }

    // 爆炸：炸開 → 停住（還會很慢地漲一點點）→ 倒帶
    const s = t < T.burst ? 0 : t < T.shut + 0.3 ? (1 - Math.pow(1 - clamp((t - T.burst) / 0.62, 0, 1), 3)) * (0.94 + 0.06 * ss(T.freeze, T.rev, t)) : 0, rv = clamp((t - T.rev) / (T.shut - T.rev), 0, 1); u('uS').value = s; u('uRev').value = rv * rv * (1.6 - 0.6 * rv);
    bits.geometry.instanceCount = s > 0 ? NB[0] + NB[1] + NB[2] : NB[0] + NB[1]; dots.geometry.setDrawRange(0, s > 0 ? NP : KN[0] + KN[1]);
    const f = u('uFl').value, k = ss(0.1, 1, rv), fl = s > 0 ? s * lerp(reduce ? 1.6 : 2.6, 0.9, k) * (1 + (reduce ? 0 : 0.12 * Math.sin(u('uT').value * 17))) : hand.a > 0.02 ? 0.5 * hand.a * (1 - ss(1.2, 2, hand.a) * 0.5) : 0;
    const b = u('uBot').value; f.x = lerp(FLANK[0] + 1.1, b.x, k); f.y = lerp(FLANK[1] + 0.2, b.y, k); f.z = lerp(FLANK[2] + 1.4, b.z, k); if (s <= 0) { f.x = b.x; f.y = b.y - 0.2; f.z = b.z; } ease(f, 'w', fl, s > 0 ? 14 : 6, dt);
    const cr = u('uCry').value; u('uFlC').value.set(lerp(1, 0.35, cr), lerp(0.47, 0.7, cr), lerp(0.1, 1, cr));
    // 瓶子裡：火一團一團進來 → 火縮成晶格
    if (t > T.rev && t < T.put) ease(hand, 'a', t < T.form ? ss(0.12, 1, rv) : 1 + ss(T.form + 0.8, T.form + 4.8, t), 12, dt);
    slots.forEach((q, i) => { if (i === nextSlot && t > T.then - 1 && t < T.put && q.a >= 0) q.a = q.a > 0 ? Math.max(0, q.a - dt * 1.2) : -1; });   // 放滿了：下一格的舊瓶子先讓位

    // 船：進來 → 撞上 → 斷開 → 沉下去
    const m = ship.mesh, a0 = T.sail - 0.8, on = t > a0 && t < T.hit + 4.6; m.visible = on && lod > 0;
    if (on) { const k = clamp((t - a0) / (T.hit - a0), 0, 1), q = t > T.hit ? 1 : k * (0.75 + 0.25 * k), x = lerp(-3.75, 0.36, q), z = lerp(2.9, 1.62, q), rock = reduce ? 0 : 0.03 * Math.sin(u('uT').value * 1.9), kick = t > T.hit ? 0.1 * Math.exp(-(t - T.hit) * 3) : 0;
      m.position.set(x - kick, W + 0.03 + sag * 0.5, z); m.rotation.set(rock, Math.atan2(1.28, 4.11), t > T.hit ? 0 : 0.02 * Math.sin(u('uT').value * 1.5)); m.scale.setScalar(ss(0, 0.8, t - a0) * 0.98 + 0.02); m.updateMatrix(); ship.own.matS.value.copy(m.matrix);
      ship.own.uBr.value = ss(0, 1.5, t - T.hit - 0.15); ship.own.uSink.value.set(ss(0.8, 3.2, t - T.hit) * 0.75, ss(1.6, 4.2, t - T.hit) * 0.85); }
  }

  // 鍊金師：平常站著看冰山 → 舉起瓶子接 → 低頭看瓶子裡結晶 → 走去架子放好 → 走回來
  const loc = new V3(), tgt = new V3(), other = new V3(), mw = new THREE.Matrix4(), hd = new V3();
  function moveMan(dt) {
    const m = man, B = m.bones, t = clock, tt = u('uT').value, S = slotAt(nextSlot, 0.52), toShelf = t > T.then + 0.4 && t < T.put + 0.9, idle = t < T.raise || t > T.put + 0.9;
    const gx = toShelf ? S[0] + 0.12 : HOME[0], gz = toShelf ? S[2] : HOME[1], dx = gx - m.x, dz = gz - m.z, d = Math.hypot(dx, dz), going = d > 0.06, sp = going ? Math.min(1.15, d * 3 + 0.15) : 0;
    m.wave = Math.max(0, m.wave - dt); const st = Math.min(d, sp * dt); if (d > 1e-4) { m.x += (dx / d) * st; m.z += (dz / d) * st; } ease(m, 'walk', sp / 1.15, 8, dt); m.ph += (st / 0.62) * Math.PI;
    let yaw = going && d > 0.25 ? Math.atan2(dx, dz) : toShelf ? SHELF.yaw + Math.PI : m.wave > 0 ? -0.35 : t > T.shut - 0.2 && t < T.then + 0.4 ? -0.55 : Math.atan2(FLANK[0] - 0.6 - m.x, FLANK[2] - m.z) + 0.25;
    let dy = ((yaw - m.yaw + Math.PI * 5) % TAU) - Math.PI; m.yaw += dy * Math.min(1, dt * 5);
    const s = Math.sin(m.ph), c = Math.cos(m.ph), w = m.walk; ease(m, 'crouch', toShelf && !going ? (nextSlot >= 8 ? 0.12 : 0) : 0, 5, dt);
    m.mesh.position.set(m.x, groundY(m.x, m.z) - 0.01, m.z); m.mesh.rotation.y = m.yaw;
    B[0].position.y = m.hip - 0.012 * w * Math.abs(s) - m.crouch * 0.5; B[0].rotation.set(0.02 * w, 0.05 * w * s, 0); B[1].rotation.set(0.03 * w + m.crouch * 1.9 + 0.012 * Math.sin(tt * 1.6), -0.08 * w * s, 0.012 * Math.sin(tt * 1.1));
    const cr = Math.acos(clamp(1 - m.crouch * 0.5 / (m.hip * 1.02), -1, 1)); B[7].rotation.x = -0.21 * w * s - cr; B[8].rotation.x = 0.21 * w * s - cr; B[9].rotation.x = w * (0.06 + 0.3 * Math.max(0, c)) + cr * 2; B[10].rotation.x = w * (0.06 + 0.3 * Math.max(0, -c)) + cr * 2;
    m.mesh.updateMatrixWorld(true); mw.copy(B[1].matrixWorld).invert();
    // 右手（拿瓶子的手）要去的地方，作品座標
    const fx = Math.sin(m.yaw), fz = Math.cos(m.yaw), at = (f, y, r_) => tgt.set(m.x + fx * f - fz * r_, y, m.z + fz * f + fx * r_);
    let tilt = 0, offy = 0.3;   // offy：手握在瓶子的多高（0.3 瓶頸、0.07 從底下托著）
    if (toShelf && !going) { const q = slotAt(nextSlot), k = ss(T.put + 0.15, T.put + 0.7, t), tier = 2 - Math.floor(nextSlot / 4); offy = [0.33, 0.19, 0.05][tier]; tgt.set(q[0], q[1] + offy + 0.03 * (1 - k), q[2]); if (k > 0) { at(0.3, 1.0, 0.2); tgt.lerpVectors(hd.set(q[0], q[1] + offy, q[2]), tgt.clone(), k); } }
    else if (idle) at(going ? 0.12 : 0.17, 0.82, 0.2);
    else if (t < T.shut) { const k = ss(T.raise + 0.1, T.raise + 1.1, t); at(lerp(0.17, 0.4, k), lerp(0.82, 1.46, k), lerp(0.2, 0.08, k)); tilt = 0.5 * k; offy = lerp(0.3, 0.07, k); if (!reduce && t > T.burst) { const j = 0.012 * (t < T.rev ? 0.4 : 1.6); tgt.x += Math.sin(tt * 41) * j; tgt.y += Math.sin(tt * 47) * j; } }
    else at(0.31, 1.13 + 0.01 * Math.sin(tt * 1.6), 0.03);
    m.aim.lerp(tgt, 1 - Math.exp(-dt * 7)); if (m.aim.distanceTo(tgt) > 1.2) m.aim.copy(tgt); ease(m, 'tilt', tilt, 6, dt); ease(m.off, 'y', offy, 7, dt);
    reach(4, 6, loc.copy(m.aim).applyMatrix4(group.matrixWorld).applyMatrix4(mw), -1);
    // 左手：揮手、結晶時護著瓶子、其他時候自然垂著
    if (m.wave > 0) { const k = ss(0, 0.35, m.wave) * ss(2.4, 2.1, m.wave); B[3].rotation.set(-0.2 * k, 0, 0.18 + 2.25 * k); B[5].rotation.set(-0.15, 0, k * (0.45 + 0.4 * Math.sin(tt * 9))); }
    else if (t > T.raise + 0.3 && t < T.then + 0.4) { const k = t < T.shut ? 1.42 : 1.0; other.copy(at(t < T.shut ? 0.38 : 0.33, k, t < T.shut ? -0.1 : -0.1)); reach(3, 5, loc.copy(other).applyMatrix4(group.matrixWorld).applyMatrix4(mw), 1); }
    else { B[3].rotation.set(0.3 * w * s, 0, 0.2); B[5].rotation.set(-0.2 * w - 0.1, 0, 0); }
    // 頭：看冰山、看爆炸、看瓶子、看架子
    const look = m.wave > 0 ? hd.set(m.x + fx * 4, 1.7, m.z + fz * 4) : t > T.shut - 0.5 && !idle ? hd.copy(m.aim) : t > T.burst && !idle ? hd.set(u('uFl').value.x, u('uFl').value.y, u('uFl').value.z) : hd.set(-0.4, W + 1.9, 0.4); m.look.lerp(look, 1 - Math.exp(-dt * 4));
    loc.copy(m.look).applyMatrix4(group.matrixWorld).applyMatrix4(mw).sub(B[2].position); B[2].rotation.set(clamp(-Math.atan2(loc.y - 0.17, Math.hypot(loc.x, loc.z)), -0.5, 0.42) * 0.8, clamp(Math.atan2(loc.x, loc.z), -1, 1), 0, 'YXZ');
    m.mesh.updateMatrixWorld(true);
    // 手上的瓶子：握在瓶頸；往前傾去接
    const hp = pB.setFromMatrixPosition(B[6].matrixWorld), fv = v1.set(0, -m.FA, 0).applyMatrix4(B[6].matrixWorld); hp.copy(fv).applyMatrix4(mw.copy(group.matrixWorld).invert()); eB.set(m.tilt, m.yaw, 0, 'YXZ'); qB.setFromEuler(eB);
    const vis = t < T.put || t > T.end - 1.6 ? 1 : 0; ease(m, 'vis', vis, vis ? 5 : 60, dt); hp.add(v2.set(0, -m.off.y, 0.045).applyQuaternion(qB)); if (toShelf && !going && t < T.put && t > T.put - 0.25) hp.lerp(v3.set(...slotAt(nextSlot)), ss(T.put - 0.25, T.put, t));
    mB.compose(hp, qB, sB.setScalar(Math.max(m.vis, 0.001))); glass.setMatrixAt(NSLOT, mB); stuff.setMatrixAt(NSLOT, mB); glass.instanceMatrix.needsUpdate = stuff.instanceMatrix.needsUpdate = true; sB.setScalar(1);
    u('uBot').value.set(0, 0.4, 0).applyQuaternion(qB).add(hp);
  }
  man.vis = 1;

  // ── 遠近分級：2 全部；1 沒有霧、水滴、屑；0 合成一個網格＋水面（兩次繪製）──
  function setDetail(l) { if (l === lod) return; lod = l; far.visible = l === 0; for (const o of [berg, cols, soil, shelf, glass, stuff, man.mesh]) o.visible = l > 0; bits.visible = dots.visible = l === 2; if (l === 0) ship.mesh.visible = false; }
  setDetail(0);

  const vE = new V3();
  function update(dt, camera) {
    u('uT').value += dt; if (camera) u('uEye').value.copy(group.worldToLocal(vE.copy(camera.position)));
    cycle(dt); if (lod > 0) { moveMan(dt); syncBottles(); }
  }
  const setLight = (day, dusk, sun, uScale) => { u('uDay').value = day; u('uDusk').value = dusk; u('uSunL').value.copy(sun); u('uScale').value = uScale * scale; };
  const toWorld = (a) => group.localToWorld(new V3(...a));
  // 點到什麼：冰山、淚柱、架上的瓶子、水面、鍊金師（當成一根直立的圓柱算）
  const lr = new THREE.Ray(), im = new THREE.Matrix4();
  function pick(rc) {
    const h = rc.intersectObjects([berg, cols, shelf, glass, slab], false)[0]; let best = null;
    if (h) { const o = h.object; best = { d: h.distance, kind: o === berg ? 'berg' : o === cols ? 'tear' : o === slab ? 'water' : 'shelf', k: o === cols ? Math.round(cols.geometry.attributes.aQ.getX(h.face.a)) : -1, p: group.worldToLocal(h.point.clone()) }; }
    lr.copy(rc.ray).applyMatrix4(im.copy(group.matrixWorld).invert()); const dx = lr.direction.x, dz = lr.direction.z, ox = man.x - lr.origin.x, oz = man.z - lr.origin.z, l2 = dx * dx + dz * dz, t = (ox * dx + oz * dz) / l2, y = lr.origin.y + lr.direction.y * t;
    if (t > 0 && y > 0 && y < 1.72 && Math.hypot(ox - dx * t, oz - dz * t) < 0.3 && (!best || t * scale < best.d)) best = { d: t, kind: 'man', k: -1 };
    return best;
  }
  const PLACE = { mouth: MOUTH, flank: FLANK, ship: [0.6, W, 1.6], shelf: [SHELF.x, 1, SHELF.z] };
  return {
    group, scale, reduce, phone, events, update, setDetail, setLight, toWorld, pick, burst, curse, touch, U, T,
    get crying() { return !!cryWant; }, setCry(v) { cryWant = v ? 1 : 0; curse(); },
    splash(p) { ripple(p.x, p.z, 0.7); events.push({ k: 'drop' }); }, wave() { man.wave = 2.4; }, rattle() { events.push({ k: 'clink', p: 'shelf' }); slots.forEach((s) => { if (s.a >= 2) s.a = 1.25; }); trail = 1; },
    placeOf(e) { return e.p === 'man' ? [man.x, 1.2, man.z] : e.id !== undefined ? [TEARS.find((t) => t.id === e.id).base[0], 1.2, 1] : PLACE[e.p] || [0, 2, 0]; },
    begin() { clock = 0; hold = 0; man.x = HOME[0]; man.z = HOME[1]; if (hand.a > 0.5) drop(); hand.a = 0; },   // 進入時從頭開始
    relight(dt) { if (trail > 0) { let busy = false; slots.forEach((s) => { if (s.a >= 1 && s.a < 2) { s.a = Math.min(2, s.a + dt * 0.45); busy = true; } }); if (!busy) trail = 0; } },
    get say() { return say; }, get clock() { return clock; }, set clock(v) { clock = v; }, get lod() { return lod; }, man,
    dispose() { for (const o of trash) o.dispose(); glass.dispose(); stuff.dispose(); man.mesh.skeleton.dispose(); group.removeFromParent(); },
  };
}
