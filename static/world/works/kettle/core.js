// 憤怒的聲音 · 本體（不碰 DOM 介面）：一把清水混凝土的方壺——壺嘴是一張嘴、壺耳是一隻耳朵、壺身就是那個房間
//   const s = createKettle(THREE, { scale })（只在世界裡用，這件沒有獨立頁）
//   s.group：放進場景（作品座標：地面 y = 0、正面朝 +z；壺身 5 × 4 × 3.6、最高約 6.4，房間裡的人約 1.6 高）
//   每幀 s.update(dt, camera)；s.setDetail(0–2) 遠近分級；s.setLight(day, dusk, sun（作品座標）, uScale)
//   s.lower() 頻率降低一級（哨音 → 女聲 → 中性聲 → 男人的聲音）；s.pound() 轟一下（三下之後牆會裂）；s.pick(raycaster) → { kind, p }；s.say 目前的句子（原文）；s.events 這一幀的聲音事件
//
// 設計（風格詞：Brutalism 為主，混 Rebus 畫謎）
//   原文第一句「憤怒的聲音像燒開的水壺」，後面整段發生在一個房間裡。這裡把兩個合成一個：水壺就是那個房間，所以不用另外做房間。
//   畫謎：壺嘴＝嘴、壺耳＝耳。聲音從嘴出來、從耳垂劃過、從耳道鑽進壺身，在裡面出不去。
//   頻率越低、聲音越大：同一個形狀從刀尖長成長矛、再長成彈頭，後面拖的波也越來越長、越來越寬（全部是同一個網格在 shader 裡變形）。
//   正面的窗繃著一片透膜：聲波、血絲、血粉色都長在上面。
//   混凝土的凸窗、壁柱、格柵在變成鐵的時候全部縮進牆裡（「完全是平的」「沒有地方可以躲」）；鐵牆共振時，沙子排成克拉德尼圖形。
//   轟、轟、轟之後正面那道牆裂開，所有聲音從裂口衝出去，剩下鐵片一塊一塊掉下來。最後混凝土重新灌上來，水又開始燒。
import { figure, BODY_COLOR, HEAD_Y } from '../../stickman.js?v=__BUILD__';
import { kettle, membrane, taper, YC, AX, AY, FLOOR, LIP, EAR, LOBE, HOLE, MOUTH } from './body.js?v=__BUILD__';
import { LIT, WOB, WALL, ROWS } from './glsl.js?v=__BUILD__';

export const VIEWS = {
  all: (portrait) => (portrait ? { t: [-0.1, 3.5, 0.3], p: [2.6, 5.0, 25.5] } : { t: [-0.15, 3.0, 0.3], p: [2.3, 3.9, 14.4] }),
  list: [
    { n: '嘴', t: [-4.1, 4.75, 1.0], p: [-5.3, 5.3, 5.4] },
    { n: '耳垂', t: [3.05, 3.0, 0.5], p: [4.3, 2.75, 5.6] },
    { n: '房間裡', t: [-0.1, 2.95, 0], p: [0.7, 3.2, 6.6] },
    { n: '鐵牆', t: [0.9, 3.1, 0.6], p: [6.6, 4.4, 7.4] },
    { n: '背後', t: [0, 2.9, -0.6], p: [-6.8, 4.6, -9.6] },
  ],
};
// 一輪的時間（秒）
export const T = {
  high: 1.6, lobe: 3.7, grain: 5.2, low: 7.4, scream: 8.8, blade: 10.2, mid: 11.6, lance: 12.9, male: 14.3, shell: 15.7, big: 17.2,
  room: 18.8, bounce: 20.4, quarrel: 22.0, tight: 24.4, vein: 26.2, pink: 28.0, iron: 30.4, wall: 32.4, flat: 33.6, hide: 35.0, res: 36.6, body: 38.2, shake: 39.6,
  b1: 41.2, b2: 42.3, b3: 43.4, heat: 44.6, h2: 45.9, h3: 46.5, h4: 47.1, crack: 47.8, rush: 49.4, then: 51.4, cast: 57.2, end: 60.5,
};
// 狀態列：這一刻對應的原文（照搬）
const LINE = [
  [0, '憤怒的聲音像燒開的水壺'], [T.high, '高頻的呼鳴'], [T.lobe, '從我的耳垂劃過'], [T.grain, '緊貼著破音的顆粒'], [T.low, '咿嗚聲頻率降低'], [T.scream, '先滑到女聲的尖叫'], [T.blade, '像武士刀尖'],
  [T.mid, '再滑到中性聲'], [T.lance, '轉成騎士騎馬對決用的長矛'], [T.male, '然後是男人的聲音'], [T.shell, '轉成坦克彈頭'], [T.big, '頻率越低 聲音整體就越大'],
  [T.room, '聲音存在於整個房間'], [T.bounce, '它們互相反彈'], [T.quarrel, '波幅因為它們之間的相互爭吵而更加增強'], [T.tight, '連聲音間的間隔都很擁擠'], [T.vein, '波線長出了血絲'], [T.pink, '血絲下的透膜也暈成了血粉色'],
  [T.iron, '房間從水泥化為了更冷的金屬'], [T.wall, '鐵牆'], [T.flat, '完全是平的'], [T.hide, '沒有地方可以躲'], [T.res, '房體與憤怒共振'], [T.body, '身體也受影響'], [T.shake, '憤怒得抖動著'],
  [T.b1, '”轟”'], [T.b2, '”轟” ”轟”'], [T.b3, '”轟” ”轟” ”轟”'], [T.heat, '原本的冷鐵加熱'], [T.h2, '熱'], [T.h3, '轟鳴'], [T.h4, '抖動'], [T.crack, '三者加成下讓其中一面牆裂了一道裂口'],
  [T.rush, '所有憤怒聲高速衝離了房間'], [T.then, '然後一切都……破碎的鐵聲'],
];
const EX = 6.6, EZ = 5.9;                                     // 地面那塊橢圓
const GATE = [0.12, 3.12, 1.75];                              // 聲音從裂口的哪裡衝出去

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const groundY = (x, z) => { const e = 1 - Math.hypot(x / EX, z / EZ); return 0.015 + 0.08 * ss(0, 0.3, e) + 0.03 * Math.sin(x * 1.7 + z * 0.6) * Math.sin(z * 1.5 - x * 0.4) * ss(0, 0.25, e); };

export function createKettle(THREE, opts = {}) {
  const V3 = THREE.Vector3, C3 = THREE.Color, scale = opts.scale ?? 1;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const group = new THREE.Group(); group.scale.setScalar(scale);
  const trash = [], track = (o) => { trash.push(o); return o; }, r = mulberry(26), events = [], none = () => {};
  const f = (v) => ({ value: v }), U = {
    uSunL: f(new V3(0.3, 0.8, 0.5)), uEye: f(new V3(0, 3, 14)), uDay: f(1), uDusk: f(0), uT: f(0), uScale: f(800), uGl: f(new V3()),
    uIron: f(0), uFlat: f(0), uSeal: f(0), uMouth: f(0.25), uLid: f(0), uEar: f(0), uFlame: f(0.7),
    uMd: f(new THREE.Vector4(2, 5, 3, 4)), uMx: f(0), uRes: f(0), uShake: f(0), uBoom: f(0), uHeat: f(0), uCrk: f(0), uTear: f(0),
    uVein: f(0), uBlood: f(0), uLines: f(0), uAmp: f(0.2), uPitch: f(0), uTex: f(null), uRip: f(new THREE.Vector4(0, 0, 9, 0)),
    uTravel: f(0), uTb: f(0), uOut: f(0), uCrowd: f(0), uHero: f(0), uGate: f(new V3(...GATE)),
    uHead: f(-1), uJet: f(0), uBt: f(9), uBk: f(-1), uSink: f(0),
  };
  const mat = (vs, fs, o = {}) => track(new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: fs, ...o }));
  const add = (geo, m, o = {}) => { const x = new THREE.Mesh(track(geo), m); Object.assign(x, o); group.add(x); return x; };

  // ── 壺 ──
  const bodyM = mat(`attribute vec3 aOff;attribute vec4 aI;varying vec3 vP,vN,vQ,vNo;varying vec4 vI;uniform float uFlat,uMouth,uLid,uEar;${LIT}${WOB}
    void main(){vec3 p=position;vI=aI;vNo=normal;vN=normal;p+=aOff*(aI.z>1.5?uMouth:uFlat);vQ=p;
     // 壺蓋被蒸氣頂得喀喀響；耳朵被聲音劃過時抖一下
     if(aI.z>.5&&aI.z<1.5){float s=sin(uT*31.),c=sin(uT*23.+1.);p.y+=uLid*(.045+.045*s+p.x*.030*c);p.z+=uLid*.012*c;}
     if(aI.z>2.5){float w=smoothstep(2.6,4.2,p.x)*uEar;p.z+=w*.16*sin(uT*37.);p.x+=w*.05*sin(uT*29.);}
     p=wob(p);vP=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, `
    varying vec3 vP,vN,vQ,vNo;varying vec4 vI;uniform float uMouth;${LIT}${WALL}
    void main(){vec3 p=vP,q=vQ,V=normalize(uEye-p),N=normalize(vN),an=abs(vNo);float K=vI.x,fw=length(fwidth(q));
     // 正面那道牆裂開的地方
     float front=step(1.3,q.z)*step(q.y,5.3)*step(1.24,q.y)*step(K,.5)*step(vI.z,.5)*step(abs(q.x),2.52);vec2 cr=crack(q.xy);if(front*uTear>.01&&cr.x<0.)discard;
     if(dot(N,V)<0.)N=-N;
     vec2 u=an.z>max(an.x,an.y)?q.xy:an.x>an.y?q.zy:q.xz;float fc=an.z>max(an.x,an.y)?(vNo.z>0.?1.:2.):an.x>an.y?(vNo.x>0.?3.:4.):(vNo.y>0.?5.:6.);if(vI.w<.5&&K<.5)u.y=q.y,u.x=an.z>an.x?q.x:q.z;fc+=K*7.;
     vec3 c0=(q-vec3(0.,3.25,0.))/vec3(2.5,2.,1.8)*.5+.5;vec2 a=an.z>max(an.x,an.y)?c0.xy:an.x>an.y?c0.zy:c0.xz;
     float ao=vI.y,in_=step(.5,K)*step(K,1.5);
     vec3 l=(ambient(N)*ao*1.05+sunCol()*max(dot(N,uSunL),0.)*1.12*smoothstep(.2,.7,ao))*(1.-in_)+fireL(p,N);
     l+=in_*(ambient(vec3(0.,.3,1.))*(.20+.34*smoothstep(-1.6,1.6,q.z))*ao+roomL(p,N)*(.35+.65*ao));
     l+=(1.-in_)*front*roomL(p,N)*.8*smoothstep(2.35,1.2,max(abs(q.x)/1.35,abs(q.y-3.25)*1.0));
     vec3 col;
     if(K>3.5){col=ironC(q.xz*3.,1.)*.5*l+ambient(reflect(-V,N))*.12*ao;}
     else if(K>2.5){col=vec3(.80,.76,.66)*l*(.55+.45*uMouth);}
     else if(K>1.5){col=vec3(.10,.012,.018)*(l+.25)*ao+vec3(.55,.03,.05)*ao*uMouth*.25*glowK();}
     else{
      // 混凝土從下往上化成鐵：交界結一圈冷霜
      float m=uIron>0.&&uIron<1.?(q.y-1.2)/5.2*.62+fbm(q*1.15)*.38:.5,d=(uIron<1.?uIron*1.12-.06-m:1.)-9.*step(q.y,1.22),ir=smoothstep(-.012,.012,d);
      if(ir<.999)col=concrete(u,fc,q,fw,vI.w)*l+sunCol()*pow(max(dot(reflect(-V,N),uSunL),0.),12.)*.03;
      if(ir>.001){vec3 i=iron(u,a,fc,p,N,V,l,ao,fw,vI.w);col=ir<.999?mix(col,i,ir):i;}
      float rim=smoothstep(.05,0.,abs(d))*step(.004,uIron)*step(uIron,.996);col+=vec3(.45,.72,1.)*rim*(.25+.55*vn(q*17.))*glowK()*.7;
      // 焊縫：鐵牆的邊
      col*=1.-.4*ir*vI.w*smoothstep(.02,.0,min(min(a.x,1.-a.x),min(a.y,1.-a.y)));
     }
     if(front>.5&&uCrk>.0){float w=crkLine(q.xy,cr),hot=smoothstep(.30,0.,cr.x)*uTear;col=mix(col,ember(1.1+.3*uHeat)*glowK(),w*(1.-uTear)*.95);col+=ember(.24+.95*uHeat)*hot*glowK()*.9;}
     gl_FragColor=vec4(tone(col),1.);}`);
  const bodies = [track(kettle(THREE, phone ? 1 : 0)), null]; bodies[1] = track(kettle(THREE, 2));
  const body = new THREE.Mesh(bodies[1], bodyM); group.add(body);
  for (const b of bodies) { b.computeBoundingSphere(); b.boundingSphere.radius += 0.6; }

  // ── 透膜上的血絲：從每條聲波長出來的分岔細線。R 什麼時候長到（0–1）、G 線、B 線附近暈開的血 ──
  const veins = () => {
    const W = phone ? 256 : 448, H = Math.round(W * AY / AX), G = new Float32Array(W * H), B = new Float32Array(W * H).fill(1), q = mulberry(9), px = W / (2 * AX);
    const dot = (x, y, w, t) => { const R = Math.ceil(w + 1), i0 = Math.round(x), j0 = Math.round(y); for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const X = i0 + i, Y = j0 + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const v = clamp(w + 0.5 - Math.hypot(X - x, Y - y), 0, 1), o = Y * W + X; if (v > G[o]) G[o] = v; if (v > 0.05 && t < B[o]) B[o] = t; } };
    const grow = (x, y, a, w, t, life) => { let n = 0; const L = life; while (n++ < L && w > 0.22) { a += (q() - 0.5) * 0.62; const st = 1.1; x += Math.cos(a) * st; y += Math.sin(a) * st; t += 0.72 / 95; if (t > 1) return; dot(x, y, w, t); w *= 0.9935; if (q() < 0.045 && w > 0.4) grow(x, y, a + (q() < 0.5 ? -1 : 1) * (0.45 + q() * 0.7), w * 0.66, t, L * 0.62); } };
    const n = phone ? 9 : 15; ROWS.forEach((oy, k) => { for (let i = 0; i < n; i++) { const x = ((i + q()) / n) * W, y = (oy / AY * 0.5 + 0.5) * H, up = q() < 0.5 ? 1 : -1; grow(x, y, up * (Math.PI / 2 + (q() - 0.5) * 1.5), (phone ? 0.8 : 1.25) * (0.6 + 0.7 * q()), 0.02 + q() * 0.3 + (k > 4 ? 0.1 : 0), phone ? 60 : 100); } });
    // 暈開：線往兩邊糊三次
    let S = G.slice(), D = new Float32Array(W * H); const R = Math.round(px * 0.075); for (let p = 0; p < 2; p++) { for (let y = 0; y < H; y++) { let s = 0; for (let x = -R; x < W; x++) { if (x + R < W) s += S[y * W + x + R]; if (x - R - 1 >= 0) s -= S[y * W + x - R - 1]; if (x >= 0) D[y * W + x] = s / (2 * R + 1); } } for (let x = 0; x < W; x++) { let s = 0; for (let y = -R; y < H; y++) { if (y + R < H) s += D[(y + R) * W + x]; if (y - R - 1 >= 0) s -= D[(y - R - 1) * W + x]; if (y >= 0) S[y * W + x] = s / (2 * R + 1); } } }
    const O = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) { O[i * 4] = 255 * B[i]; O[i * 4 + 1] = 255 * G[i]; O[i * 4 + 2] = 255 * clamp(S[i] * 2.6, 0, 1); O[i * 4 + 3] = 255; }
    const t = track(new THREE.DataTexture(O, W, H)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
  };
  const skin = add(membrane(THREE, phone), mat(`attribute float aR;varying vec3 vP;varying vec2 vQ;varying float vR;uniform float uAmp,uLines;uniform vec4 uRip;${LIT}${WOB}
    void main(){vec3 p=position;vR=aR;vQ=p.xy;float k=1.-aR*aR;
     p.z+=k*(.05+uAmp*.05*sin(uT*9.+p.y*3.)*cos(p.x*2.+uT*7.)*uLines);
     float d=distance(p.xy,uRip.xy);p.z-=k*uRip.w*.22*exp(-uRip.z*2.2)*cos(d*7.-uRip.z*17.)*exp(-d*.7);
     p=wob(p);vP=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, `
    varying vec3 vP;varying vec2 vQ;varying float vR;uniform float uVein,uBlood,uLines,uAmp,uPitch,uSeal;uniform vec4 uRip;uniform sampler2D uTex;${LIT}${WALL}
    void main(){vec3 p=vP;vec2 cr=crack(vQ);if(uTear>.01&&cr.x<0.)discard;
     vec3 N=normalize(cross(dFdx(p),dFdy(p)));if(N.z<0.)N=-N;vec3 V=normalize(uEye-p);if(dot(N,V)<0.)N=-N;float fw=length(fwidth(p.xy)),nv=max(dot(N,V),0.);
     vec2 q=vQ-vec2(0.,3.25);float fib=vn(vec3(q*vec2(5.,60.),1.))*.5+vn(vec3(q*vec2(48.,6.),2.))*.5;
     // 聲波：頻率越低波越長、越寬；人越多、吵得越兇，線越多、振幅越大
     float k1=mix(15.,3.3,uPitch*.5),k2=mix(27.,7.1,uPitch*.5),env=1.-pow(min(abs(q.x)/1.95,1.),4.),ln=0.,gl=0.;
     ${ROWS.slice(0, phone ? 7 : 11).map((y, i) => `{float on=smoothstep(${(i / 11).toFixed(3)},${((i + 1) / 11).toFixed(3)},uLines);if(on>0.){float A=(.045+.05*uPitch)*(.35+uAmp*(.75+.45*sin(uT*${(0.9 + i * 0.13).toFixed(2)}+${(i * 1.7).toFixed(1)})))*env,a=q.x*k1*${(1 + 0.09 * ((i * 5) % 7) - 0.2).toFixed(2)}+uT*${(5 + (i % 3) * 1.7).toFixed(1)}*${i % 2 ? '-1.' : '1.'}+${(i * 2.1).toFixed(1)},b=q.x*k2-uT*${(7 + (i % 4)).toFixed(1)}+${i}.;
       float y=${y.toFixed(2)}+A*(sin(a)+uAmp*.62*sin(b)),dy=A*(k1*cos(a)+uAmp*.62*k2*cos(b)),d=abs(q.y-y)/sqrt(1.+dy*dy),w=.009+.004*uAmp;ln=max(ln,on*smoothstep(w+fw,w*.4,d));gl+=on*exp(-d*d*180.);}}`).join('\n')}
     vec2 uv=q/vec2(${AX},${AY})*.5+.5;uv.y+=.012*sin(q.x*k1+uT*5.)*uAmp;vec4 t=texture2D(uTex,uv);t.gb*=smoothstep(1.,.985,max(abs(uv.x-.5),abs(uv.y-.5))*2.);float vv=t.g*smoothstep(.0,.06,uVein*1.08-t.r)*step(.001,uVein),bl=uBlood*(.42+.75*t.b)*smoothstep(1.25,.5,vR*(1.6-uBlood*.9));
     vec3 l=ambient(N)*.85+sunCol()*max(dot(N,uSunL),0.)*.75+uGl*.42;
     // 膜：像鼓皮，薄薄的、有纖維；血粉色從線旁邊暈開
     vec3 c=mix(vec3(.84,.79,.72),vec3(.90,.30,.36),min(bl*1.15,1.));c=mix(c,vec3(.52,.035,.075),min(vv*.95+bl*t.b*.30,1.));float al=.11+.13*fib+.30*pow(1.-nv,2.)+.18*smoothstep(.86,1.,vR)+bl*.46+vv*.62;
     vec3 col=c*l*(.8+.4*fib);vec3 lc=mix(vec3(.92,.97,1.),vec3(1.,.16,.15),clamp(uVein*.8+uBlood*.4,0.,1.));
     col=mix(col,lc*(.75+.45*glowK()),ln);col+=lc*min(gl,1.5)*.10*glowK();al=max(al,ln*.96);
     col+=(ambient(reflect(-V,N))*pow(1.-nv,4.)*.6+sunCol()*pow(max(dot(reflect(-V,N),uSunL),0.),60.)*.5);
     // 鐵從框往中間封起來：完全是平的
     float d=uSeal>0.&&uSeal<1.?uSeal*1.35-(1.-vR)-.22*fbm(vec3(q*2.4,3.)):uSeal-.5,ir=smoothstep(-.015,.015,d)*step(.002,uSeal);
     if(ir>0.){vec3 l2=ambient(vec3(0.,0.,1.))+sunCol()*max(uSunL.z,0.)*1.1;vec3 i=iron(p.xy,vec2(q.x/5.+.5,q.y/4.+.5),8.,p,vec3(0.,0.,1.),V,l2,1.,fw,1.);
      float see=.78+.16*uHeat+.06*vR;i+=vec3(1.,.13,.08)*(ln*.55+vv*.28)*(1.-uHeat*.6)*glowK();col=mix(col,i,ir);al=mix(al,see,ir);}
     float rim=smoothstep(.05,0.,abs(d))*step(.004,uSeal)*step(uSeal,.996);col+=vec3(.45,.72,1.)*rim*.5;al=max(al,rim*.8);
     if(uCrk>0.){float w=crkLine(vQ,cr),hot=smoothstep(.34,0.,cr.x)*uTear;vec3 e=ember(1.1+.3*uHeat)*glowK();col=mix(col,e,w*(1.-uTear)*.95);al=max(al,w*(1.-uTear));col+=ember(.24+.95*uHeat)*hot*glowK();al=max(al,hot);}
     gl_FragColor=vec4(tone(col),clamp(al,0.,1.));}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), { renderOrder: 4, frustumCulled: false });

  // ── 聲音：刀尖 → 長矛 → 彈頭，後面拖著自己的波。每一個沿著一條會在牆上反彈的路走（路在 shader 裡摺回來，不用每幀算）──
  const NS = phone ? 18 : 28, NU = phone ? 58 : 84, NA = phone ? 5 : 7;
  const sounds = (() => {
    const P = [], I = []; for (let i = 0; i <= NU; i++) for (let j = 0; j <= NA; j++) P.push(i / NU, j / NA, 0); for (let i = 0; i < NU; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j; I.push(a, a + 1, a + NA + 2, a, a + NA + 2, a + NA + 1); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.instanceCount = NS;
    const A = [], D = [], S = [], G = []; for (let i = 0; i < NS; i++) { const hero = i === 0, a = r() * TAU, e = (r() - 0.5) * 1.5, d = hero ? new V3(0.93, 0.36, 0.05).normalize() : new V3(Math.cos(a) * Math.cos(e), Math.sin(e) * 0.8 + 0.12, Math.sin(a) * Math.cos(e) * 0.7).normalize();
      A.push(hero ? 1.6 : (r() - 0.5) * 8, hero ? 0.4 : (r() - 0.5) * 6, hero ? 0.75 : (r() - 0.5) * 5, r() * 6); D.push(d.x, d.y, d.z, hero ? 1 : 0.75 + r() * 0.7);
      const m = hero ? -1 : [0, 1, 2, 2, 1][i % 5] + 0; S.push(hero ? -1 : (i - 0.5) / (NS - 1), m, hero ? 1 : 0.36 + 0.34 * r(), r());
      const az = (i % 2 ? 1 : -1) * (0.16 + 0.85 * r()), el = 0.02 + 0.55 * r() * r(); G.push(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); }
    const inst = (n, a, k) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), k)); inst('aP', A, 4); inst('aD', D, 4); inst('aS', S, 4); inst('aG', G, 3);
    const m = mat(`attribute vec4 aP,aD,aS;attribute vec3 aG;uniform float uTravel,uTb,uOut,uCrowd,uHero,uPitch,uAmp;uniform vec3 uGate;varying vec3 vP,vN;varying vec4 vS;varying vec2 vF;${LIT}
      vec3 fold(vec3 x){const vec3 H=vec3(1.95,1.42,1.12);vec3 z=mod(x/H+1.,4.);return vec3(0.,3.30,.05)+H*(1.-abs(z-2.));}
      vec3 path(float s){float e=aP.w+aD.w*uTb;if(uOut<=0.||s<e)return fold(aP.xyz+aD.xyz*s);
       vec3 a=fold(aP.xyz+aD.xyz*e),g=uGate+vec3(aG.x*.35,(aS.w-.5)*.9,0.);float v=s-e,l=distance(a,g);return v<l?mix(a,g,v/l):g+aG*(v-l);}
      float mix3(vec3 v,float m){return m<1.?mix(v.x,v.y,m):mix(v.y,v.z,m-1.);}
      // 三種頭的剖面（w：0 尖端 → 1 尾端），回傳 [直的半徑, 橫的半徑]
      vec2 prof(float w,float m){
       float b=.105*pow(clamp(w/.30,0.,1.),.62)*(1.-.10*w);vec2 k=vec2(b,b*.16);
       float c=.010+.105*min(w/.8,1.);if(w>.78)c=mix(c,.27,smoothstep(.78,.80,w)*(1.-smoothstep(.855,.875,w)));if(w>.86)c=mix(c,.050,smoothstep(.86,.875,w));vec2 j=vec2(c);
       float s=.34*pow(sin(min(w/.56,1.)*1.5708),.72);if(w>.60)s*=.92+.10*step(.80,w)*step(w,.88);s*=1.-smoothstep(.975,1.,w);vec2 t=vec2(s);
       return m<1.?mix(k,j,smoothstep(0.,1.,m)):mix(j,t,smoothstep(0.,1.,m-1.));}
      void main(){float u=position.x,a=position.y*6.2831853,hero=step(aS.x,-.5),m=hero>.5?uPitch:aS.y,sz=aS.z*mix(smoothstep(0.,.10,uCrowd-aS.x*.92),uHero,hero);
       float LP=mix3(vec3(1.35,2.3,1.35),m)*sz,LT=mix3(vec3(1.3,1.9,2.9),m)*sz,hd=step(u,.44),w=hd>.5?u/.44:(u-.44)/.56,off=hd>.5?w*LP:LP+w*LT;
       float v=max(0.,uOut-(aS.x<0.?0.:aS.x)*7.)*(.8+.5*aS.w),head=aP.w+aD.w*uTravel+(uOut>0.?v:0.),s=head-off;
       vec3 c=path(s),c2=path(s+.05),T=c2-c;T=length(T)>1e-4?normalize(T):aD.xyz;vec3 N=vec3(0.,1.,0.)-T*T.y;N=length(N)>.05?normalize(N):vec3(1.,0.,0.);vec3 B=cross(T,N);
       vec2 R;float am=0.;
       if(hd>.5){R=prof(w,m)*sz;c+=N*(m<1.?(1.-m)*.30*w*w*sz:0.);}   // 刀有一點弧度
       else{R=vec2(mix3(vec3(.015,.024,.036),m)*mix(1.,.40,w)*(.35+.65*sz));float lam=mix3(vec3(.20,.42,1.05),m)*(.45+.55*sz);am=mix3(vec3(.045,.11,.23),m)*(.55+.75*uAmp)*sz*smoothstep(0.,.14,w)*(1.-.35*w);
        c+=N*(sin(off/lam*6.2832+uT*9.)*am+(m<1.?(1.-m)*.30*sz*(1.-smoothstep(0.,.3,w)):0.));}
       vec3 n=normalize(N*cos(a)/max(R.x,.002)+B*sin(a)/max(R.y,.002));if(hd>.5){vec2 R2=prof(min(w+.02,1.),m)*sz;n=normalize(n+T*(R2.x-R.x)/(.02*max(LP,.1)));}
       vec3 p=c+N*cos(a)*R.x+B*sin(a)*R.y;float far=distance(c,uGate);p=mix(p,c,uOut>0.?smoothstep(26.,44.,far):0.);if(sz<.004)p=vec3(0.,3.2,0.);
       vP=p;vN=n;vS=vec4(hd>.5?w:-1.-w,a,m,aS.w);vF=vec2(sz,uOut>0.?smoothstep(0.,2.,far):0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, `
      varying vec3 vP,vN;varying vec4 vS;varying vec2 vF;uniform float uVein,uBlood,uHeat,uIron;${LIT}
      void main(){vec3 N=normalize(vN),V=normalize(uEye-vP),R=reflect(-V,N);if(dot(N,V)<0.)N=-N;float w=vS.x,a=vS.y,m=vS.z,out_=vF.y,nv=max(dot(N,V),0.);
       vec3 l=mix(ambient(N)*.55+uGl*.55+.10,ambient(N)+sunCol()*max(dot(N,uSunL),0.),out_),col;vec3 hot=mix(vec3(.88,.95,1.),vec3(1.,.13,.12),clamp(uVein*.75+uBlood*.4+m*.22,0.,1.));
       if(w<0.){ // 波：破音的地方斷斷續續
        float g=vn(vec3(vP*34.+uT*3.));if(m<.8&&g<.26*(1.-m))discard;col=hot*(.62+.5*glowK()*(.6+.4*nv));}
       else{
        float edge=smoothstep(.20,.75,-cos(a)),ha=smoothstep(.02,-.02,cos(a)+.30+.10*sin(w*40.)+.05*sin(w*97.));   // 刀：刃口一條白、刃文
        vec3 bl=mix(vec3(.20,.23,.27),vec3(.80,.86,.92),ha)*l+ambient(R)*.55+sunCol()*pow(max(dot(R,uSunL),0.),40.)*.8+edge*.12;
        float sp=smoothstep(.46,.50,abs(fract(w*5.+a/6.2832)-.5)*2.);vec3 lc=w>.785&&w<.865?vec3(.34,.36,.40):w>.865?vec3(.16,.08,.045):mix(vec3(.80,.74,.62),vec3(.56,.035,.045),sp);vec3 la=lc*l*1.25+ambient(R)*pow(1.-nv,3.)*.5;   // 長矛：紅白螺旋、護手盤
        vec3 sc=w<.12?vec3(.62,.42,.14):w>.80&&w<.88?vec3(.58,.24,.09):vec3(.075,.080,.085);vec3 sh=sc*l*1.3+ambient(R)*(.16+.5*pow(1.-nv,3.))+sunCol()*pow(max(dot(R,uSunL),0.),30.)*.7;   // 彈頭：黃銅尖、銅帶
        col=m<1.?mix(bl,la,smoothstep(.25,.75,m)):mix(la,sh,smoothstep(.25,.75,m-1.));col+=hot*pow(1.-nv,2.2)*(.20+.35*uBlood)*glowK();}
       {float h=(.34+.26*uHeat)*out_*(w<0.?1.+w*.0-.7*(-w-1.):1.);col=col*(1.-.45*out_*step(0.,w))+ember(h)*.85*glowK();}
       gl_FragColor=vec4(tone(col),1.);}`, { side: THREE.DoubleSide });
    return add(g, m, { frustumCulled: false, raycast: none });
  })();

  // ── 哨音：從嘴出來、繞過壺頂、從耳垂劃過、鑽進耳道的一條高頻的線 ──
  const curve = new THREE.CatmullRomCurve3([[MOUTH[0] + LIP.d[0] * 0.15, MOUTH[1] + LIP.d[1] * 0.15, MOUTH[2] + LIP.d[2] * 0.15], [-4.95, 5.55, 2.5], [-3.4, 6.7, 3.3], [-0.6, 7.0, 3.0], [2.4, 6.4, 2.7], [4.55, 4.9, 2.5], [4.7, 3.0, 1.9], [3.75, 2.0, 1.15], [LOBE[0] + 0.05, LOBE[1] - 0.05, LOBE[2] + 0.13], [2.72, 2.35, 1.5], [2.75, 2.95, 1.75], [2.86, 3.24, 1.2], [HOLE[0], HOLE[1], HOLE[2] - 0.12]].map((p) => new V3(...p)), false, 'centripetal');
  const U_LOBE = 0.79, CL = curve.getLength();
  const wire = (() => {
    const n = phone ? 460 : 820, P = [], A = [], I = [], F = curve.computeFrenetFrames(60, false), up = new V3(); for (let i = 0; i <= n; i++) { const t = i / n, c = curve.getPointAt(t), k = Math.min(59, Math.floor(t * 60)), q = t * 60 - k; up.copy(F.normals[k]).lerp(F.normals[k + 1], q).normalize(); for (const s of [-1, 1]) { P.push(c.x, c.y, c.z); A.push(up.x, up.y, up.z, s * (t + 1)); } if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const T_ = []; for (let i = 0; i <= n; i++) { const c = curve.getTangentAt(i / n); T_.push(c.x, c.y, c.z, c.x, c.y, c.z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T_, 3)); g.setIndex(I);
    return add(g, mat(`attribute vec4 aW;attribute vec3 aT;uniform float uHead,uScale;varying vec3 vK;${LIT}
      void main(){float s=sign(aW.w),u=abs(aW.w)-1.,d=uHead-u,L=${CL.toFixed(2)};vec3 p=position;float a=.075*smoothstep(0.,.05,u)*smoothstep(1.,.90,u)*(.6+.4*sin(u*37.-uT*5.));p+=aW.xyz*sin(u*L*${phone ? '26' : '38'}.-uT*60.)*a;
       vec3 e=normalize(cross(aT,uEye-p));float hd=exp(-d*d*2600.);vec4 m=modelViewMatrix*vec4(p,1.);float px=uScale/max(-m.z,.05);float w=max(.013+.022*hd,1.05/px);p+=e*s*w;vK=vec3(u,s,d);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, `
      varying vec3 vK;uniform float uHead;${LIT}
      void main(){float d=vK.z,al=step(0.,d)*exp(-d*3.4)*(1.-smoothstep(1.05,1.5,uHead));float g=vn(vec3(vK.x*420.,uT*21.,0.));al*=mix(1.,smoothstep(.30,.42,g),smoothstep(.02,.22,d));if(al<.01)discard;
       gl_FragColor=vec4(tone(mix(vec3(.70,.90,1.),vec3(1.),exp(-d*30.))*(1.2+.9*exp(-d*d*2000.))),al);}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }), { renderOrder: 5, frustumCulled: false, raycast: none });
  })();

  // ── 粒子：嘴裡的蒸氣、貼著哨音的破音顆粒、「轟」震起來的灰、裂開時的火星 ──
  const KN = phone ? [46, 150, 70, 90] : [84, 340, 150, 200];
  const dots = (() => {
    const P = [], A = [], B = [], q = new V3(); KN.forEach((n, kind) => { for (let i = 0; i < n; i++) { const a = [r(), r(), r()]; let b = [0, 0, 0];
      if (kind === 0) P.push(...MOUTH); else if (kind === 1) { curve.getPointAt(a[0] * 0.995, q); const s = 0.025 + 0.13 * r() ** 3; P.push(q.x + (r() - 0.5) * s * 2, q.y + (r() - 0.5) * s * 2, q.z + (r() - 0.5) * s * 2); } else if (kind === 2) { const g = r() * TAU; P.push(Math.cos(g) * 3.0, 0.1, Math.sin(g) * 2.35); b = [Math.cos(g), 0, Math.sin(g)]; } else { const s = r(), y = lerp(5.0, 1.5, s), x = lerp(1.75, -1.35, s) + (r() - 0.5) * 0.5; P.push(x, y, 1.85); b = [(r() - 0.5) * 5, r() * 4.2 - 0.6, 2 + r() * 7]; }
      A.push(...a, kind); B.push(...b); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 3));
    const x = new THREE.Points(track(g), mat(`attribute vec4 aA;attribute vec3 aB;uniform float uScale,uJet,uHead,uBt,uBk,uSink;varying vec4 vC;varying vec2 vK;${LIT}
      const vec3 D=vec3(${LIP.d.map((v) => v.toFixed(3)).join(',')});
      void main(){float k=aA.w;vec3 p=position,c=vec3(1.);float a=0.,sz=.05;vec3 up=vec3(0.,1.,0.),li=ambient(up)*1.2+sunCol()*.95;
       if(k<.5){float u=fract(aA.x+uT*(.42+.25*aA.y)),e=u*(1.1+1.6*aA.z);vec3 j=vec3(sin(aA.y*51.+uT),sin(aA.z*67.+uT*.8),cos(aA.x*43.+uT*.7));p+=D*(.25+e*(.7+.9*uJet))+up*(u*u*1.5)+j*u*(.16+.42*u);a=uJet*sin(3.14159*pow(u,.6))*.34;sz=.14+.85*u;c=vec3(.93,.95,.97)*li;}
       else if(k<1.5){float d=uHead-aA.x;a=step(0.,d)*exp(-d*5.)*(1.-smoothstep(1.05,1.4,uHead));p+=(aA.yzy-.5)*d*.9+vec3(sin(uT*40.+aA.y*90.),sin(uT*47.+aA.z*90.),0.)*.012;sz=.018+.034*aA.y*aA.y;c=mix(vec3(.8,.94,1.),vec3(1.,.62,.30),aA.z)*1.5;}
       else if(k<2.5){float t=uBt;p+=aB*(t*(2.2+2.2*aA.x)*exp(-t*.6));p.y+=.45*aA.y*(1.-exp(-t*3.))+.12*t;a=.36*exp(-t*1.5)*smoothstep(0.,.05,t);sz=.22+.55*sqrt(max(t,0.))*(.5+aA.z);c=vec3(.40,.36,.32)*li;}
       else{float t=uBk-aA.x*.5;if(t>0.){p+=aB*t*(1.-.10*t)+vec3(0.,-4.4*t*t,0.);if(p.y<.12){p.y=.12;}a=exp(-t*(.55+aA.y))*(1.-uSink);sz=.018+.035*aA.z*aA.z;c=ember(1.25*exp(-t*.45)+.15)*1.5*glowK();}}
       vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float px=sz*uScale/max(-m.z,.05);a*=smoothstep(.3,1.4,-m.z);if(px<1.5){a*=px/1.5;px=1.5;}gl_PointSize=min(px,240.);vK=vec2(k,aA.x);vC=vec4(c,a);if(a<.004)gl_Position=vec4(2.,2.,2.,1.);}`, `
      varying vec4 vC;varying vec2 vK;${LIT}
      void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;float a=vC.a;bool big=vK.x<.5||(vK.x>1.5&&vK.x<2.5);
       if(big){float n=vn(vec3(q*1.8+vK.y*40.,uT*.4));a*=smoothstep(1.,.05,d+(n-.5)*1.1);}else a*=smoothstep(1.,.4,d);
       gl_FragColor=vec4(tone(vC.rgb),min(a,1.));}`, { transparent: true, depthWrite: false }));
    x.renderOrder = 6; x.frustumCulled = false; x.raycast = none; group.add(x); return x;
  })();

  // ── 壺底的火：一圈藍色的瓦斯火 ──
  const flames = (() => {
    const P = [], A = [], I = [], nA = phone ? 5 : 7, nH = phone ? 4 : 6; for (const [R, n, h, ph] of [[1.2, phone ? 18 : 28, 0.78, 0], [0.6, phone ? 9 : 14, 0.6, 5]]) for (let k = 0; k < n; k++) { const g = (k / n) * TAU, cx = Math.cos(g) * R, cz = Math.sin(g) * R, b = P.length / 3, hh = h * (0.85 + 0.3 * r()); for (let j = 0; j <= nH; j++) for (let i = 0; i <= nA; i++) { const t = j / nH, a = (i / nA) * TAU, q = 0.085 * Math.sin(Math.PI * Math.pow(t * 0.94 + 0.06, 0.6)) + 0.012; P.push(cx + Math.cos(a) * q, 0.47 + t * hh, cz + Math.sin(a) * q); A.push(t, k * 1.7 + ph, Math.cos(g), Math.sin(g)); } for (let j = 0; j < nH; j++) for (let i = 0; i < nA; i++) { const a = b + j * (nA + 1) + i; I.push(a, a + 1, a + nA + 2, a, a + nA + 2, a + nA + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
    return add(g, mat(`attribute vec4 aA;varying vec2 vA;varying vec3 vP;${LIT}
      void main(){vec3 p=position;float t=aA.x,k=.35+.65*uFlame;p.y=.47+(p.y-.47)*k*(.86+.22*sin(uT*17.+aA.y)*sin(uT*11.3+aA.y*2.));p.xz+=aA.zw*(t*t*.16*uFlame)+vec2(sin(uT*13.+aA.y),cos(uT*12.+aA.y*1.3))*.03*t*t;vA=vec2(t,aA.y);vP=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, `
      varying vec2 vA;varying vec3 vP;${LIT}
      void main(){float t=vA.x;vec3 c=mix(vec3(.05,.28,1.),vec3(.45,.32,1.),smoothstep(.25,.75,t));c=mix(c,vec3(1.,.52,.16),smoothstep(.70,1.,t)*.8);float a=(1.-smoothstep(.45,1.,t))*.55+.18;gl_FragColor=vec4(c*a*(.35+.75*uFlame)*mix(1.25,.85,uDay),1.);}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }), { renderOrder: 3, frustumCulled: false, raycast: none });
  })();

  // ── 裂開時飛出來的鐵片：拋出去、落地、冷掉；有幾片過一陣子才掉下來（「破碎的鐵聲」）──
  const NK = phone ? 26 : 46, falls = [];
  const shards = (() => {
    const P = [], Nn = [], C = [], V = [], S = [], K = []; const G = 9.0;
    for (let i = 0; i < NK; i++) {
      const s = 0.06 + 0.88 * r(), late = i % 3 === 2, delay = late ? 0.9 + 5.4 * r() : 0.08 * r(), big = r(), R = 0.07 + 0.30 * big * big, x = lerp(2.0, -1.6, s) + (r() - 0.5) * 0.7, y = lerp(5.15, 1.45, s), z = 1.86;
      const vx = late ? (r() - 0.5) * 0.7 : x * 0.5 + (r() - 0.5) * 3.4, vy = late ? 0.1 : 0.4 + 3.4 * r(), vz = late ? 0.25 + 0.8 * r() : 1.6 + 4.6 * r();
      let tl = 1; for (let k = 0; k < 6; k++) { const gx = x + vx * tl, gz = z + vz * tl, gy = Math.abs(gx) < 2.9 && gz < 2.25 ? 0.27 : groundY(gx, gz) + 0.02; tl = (vy + Math.sqrt(vy * vy + 2 * G * (y - gy))) / G; }
      falls.push([delay + tl, x + vx * tl, 0.35 + big * 0.65]);
      const n = 3 + Math.floor(r() * 3), ring = []; for (let k = 0; k < n; k++) { const a = ((k + 0.7 * (r() - 0.5)) / n) * TAU, q = R * (0.65 + 0.6 * r()); ring.push([Math.cos(a) * q, Math.sin(a) * q * 0.8]); }
      const h = 0.022, tri = (a, b, c, nn) => { for (const v of [a, b, c]) { P.push(...v); Nn.push(...nn); C.push(x, y, z, delay); V.push(vx, vy, vz, tl); S.push(r_[0], r_[1], r_[2]); K.push(R); } }, r_ = [r() * TAU, (r() - 0.5) * 16, r()];
      for (let k = 0; k < n; k++) { const a = ring[k], b = ring[(k + 1) % n], e = [b[1] - a[1], a[0] - b[0]], L = Math.hypot(...e) || 1; tri([0, 0, h], [...a, h], [...b, h], [0, 0, 1]); tri([0, 0, -h], [...b, -h], [...a, -h], [0, 0, -1]); tri([...a, h], [...a, -h], [...b, -h], [e[0] / L, e[1] / L, 0]); tri([...a, h], [...b, -h], [...b, h], [e[0] / L, e[1] / L, 0]); }
    }
    const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', P, 3], ['normal', Nn, 3], ['aC', C, 4], ['aV', V, 4], ['aS', S, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    return add(g, mat(`attribute vec4 aC,aV;attribute vec3 aS;uniform float uBk,uSink;varying vec3 vP,vN;varying vec2 vT;${LIT}
      vec3 rx(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c);}vec3 rz(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c-v.y*s,v.x*s+v.y*c,v.z);}
      void main(){float t=uBk-aC.w,q=clamp(t/aV.w,0.,1.),sp=(1.-q)*aS.y,w=t>aV.w?exp(-(t-aV.w)*5.)*sin((t-aV.w)*26.)*.35:0.;vec3 p=position,n=normal;
       p=rz(p,aS.x);n=rz(n,aS.x);p=rx(p,sp+w);n=rx(n,sp+w);p=rz(p,sp*.6);n=rz(n,sp*.6);p=rx(p,-1.5708);n=rx(n,-1.5708);
       float tt=clamp(t,0.,aV.w);vec3 c=aC.xyz+aV.xyz*tt-vec3(0.,4.5*tt*tt,0.);if(t>aV.w){float s=t-aV.w;c.xz+=aV.xz*.10*(1.-exp(-s*4.));c.y+=.20*aS.z*abs(sin(s*9.))*exp(-s*5.);}
       c.y-=uSink*.16;p=c+p*(t>0.&&uBk>=0.?1.-smoothstep(.75,1.,uSink):0.);vP=p;vN=n;vT=vec2(t,aS.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`, `
      varying vec3 vP,vN;varying vec2 vT;${LIT}uniform float uHeat;
      void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N);float n=vn(vP*7.);vec3 c=mix(vec3(.07,.085,.11),vec3(.17,.20,.24),n),l=ambient(N)+sunCol()*max(dot(N,uSunL),0.);
       float h=.92*exp(-max(vT.x,0.)*(.36+.3*vT.y))-.03+.12*n;vec3 col=(c*l*.7+ambient(R)*vec3(.8,.94,1.08)*(.10+.4*pow(1.-max(dot(N,V),0.),3.))+sunCol()*pow(max(dot(R,uSunL),0.),30.)*.9)*(1.-.85*min(h*1.5,1.))+ember(h)*glowK();gl_FragColor=vec4(tone(col),1.);}`, { side: THREE.DoubleSide }), { frustumCulled: false, raycast: none, visible: false });
  })(); falls.sort((a, b) => a[0] - b[0]);

  // ── 地面：燒過的土上一塊灰，共振時沙子也排成一圈一圈 ──
  const soilG = new THREE.BufferGeometry(); (() => { const RN = phone ? 12 : 18, AN = phone ? 48 : 72, P = [0, groundY(0, 0), 0], I = []; for (let q = 1; q <= RN; q++) for (let a = 0; a < AN; a++) { const x = Math.cos((a / AN) * TAU) * EX * 1.1 * q / RN, z = Math.sin((a / AN) * TAU) * EZ * 1.1 * q / RN; P.push(x, groundY(x, z), z); }
    const id = (q, a) => (q ? 1 + (q - 1) * AN + (a % AN) : 0); for (let a = 0; a < AN; a++) { I.push(0, id(1, a + 1), id(1, a)); for (let q = 1; q < RN; q++) I.push(id(q, a), id(q, a + 1), id(q + 1, a), id(q, a + 1), id(q + 1, a + 1), id(q + 1, a)); }
    soilG.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); soilG.setIndex(I); soilG.computeVertexNormals(); })();
  const soil = add(soilG, mat(`varying vec3 vP,vN;${LIT}void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `
    varying vec3 vP,vN;uniform float uRes,uBt,uHeat,uTear,uBk;${LIT}
    void main(){vec3 p=vP;float e=1.-length(p.xz/vec2(${EX.toFixed(1)},${EZ.toFixed(1)})),fw=length(fwidth(p.xz)),k=1.-smoothstep(.02,.1,fw),n=fbm(vec3(p.xz*1.5,2.)),gr=mix(.5,h1(floor(vec3(p.xz*52.,1.))),k),n2=vn(vec3(p.xz*21.,6.));
     if(e*2.2+(n-.5)*.75+(n2-.5)*.24<.12)discard;
     vec3 c=mix(vec3(.066,.052,.044),vec3(.150,.122,.100),n)*(.82+.36*gr);
     // 沙圈：從壺腳往外，一圈一圈；轟的時候往外推一圈
     vec2 b=max(abs(p.xz)-vec2(2.5,1.8),0.);float d=length(b)+min(max(abs(p.x)-2.5,abs(p.z)-1.8),0.),rg=abs(fract(d*1.55+(n-.5)*.22-uRes*uT*.10)-.5)*2.,ash=smoothstep(.30,.62,n*.5+gr*.35+.18)*smoothstep(3.6,.2,d);
     c=mix(c,vec3(.42,.39,.35),ash*(mix(.32,smoothstep(.55,.92,rg),uRes)*.62)*(.6+.4*k));
     c=mix(c,vec3(.52,.48,.42),.6*smoothstep(.28,0.,abs(d-.25-uBt*4.2))*exp(-uBt*1.6));
     // 壺的影子：從地面往太陽看，碰到壺身就是影子；底下永遠暗
     vec3 s=uSunL;s+=vec3(1e-3)*(step(vec3(0.),s)*2.-1.);vec3 lo=(vec3(-2.6,1.2,-1.95)-p)/s,hi=(vec3(2.6,5.5,2.0)-p)/s,mn=min(lo,hi),mx=max(lo,hi);float ov=min(mx.x,min(mx.y,mx.z))-max(max(mn.x,mn.y),max(mn.z,0.)),sh=1.-.86*smoothstep(-.10,.85,ov);
     float ao=mix(.42,1.,smoothstep(-1.2,1.1,d));vec3 N=normalize(vN);vec3 col=c*(ambient(N)*ao+sunCol()*max(dot(N,uSunL),0.)*1.05*sh);
     vec3 q=vec3(clamp(p.x,-1.2,1.2),.7,clamp(p.z,-1.2,1.2))-p;col+=c*vec3(.18,.45,1.)*uFlame*3.2/(1.+dot(q,q)*1.6);
     // 牆燒紅、裂開時照在地上
     vec3 w=vec3(clamp(p.x,-1.8,1.8),2.6,1.9)-p;float fr=smoothstep(.9,3.2,p.z)*max(w.y,0.)/(1.+dot(w,w)*.35);col+=c*(ember(uHeat*.72)*1.5+uGl*vec3(1.,.8,.7)*(.30+1.2*uTear))*fr*glowK();
     gl_FragColor=vec4(tone(col),1.);}`), { renderOrder: -1, raycast: none });

  // ── 房間裡的「我」：公版火柴人，戴著耳機 ──
  const man = (() => {
    const { geo, J } = figure(THREE, 'listener', phone ? 1 : 0), PAR = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8], n = geo.attributes.position.count, bo = geo.attributes.aBo, am = geo.attributes.aM, col = new C3();
    const SI = new Uint8Array(n * 4), SW = new Float32Array(n * 4), C = new Float32Array(n * 3), PAL = [BODY_COLOR, '#e8e2d2', '#33363d', '#e9e4d8', '#23262e', '#15161a', '#6b4a2f', '#d8323c'].map((c) => new C3(c));
    for (let i = 0; i < n; i++) { const w = bo.getZ(i) / 255; SI.set([bo.getX(i), bo.getY(i), 0, 0], i * 4); SW.set([1 - w, w, 0, 0], i * 4); col.copy(PAL[am.getX(i)]).multiplyScalar(bo.getW(i) / 255).toArray(C, i * 3); }
    geo.deleteAttribute('aBo'); geo.deleteAttribute('aM'); geo.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); geo.setAttribute('aCol', new THREE.BufferAttribute(C, 3));
    const uM = { value: new THREE.Matrix4() }, m = track(new THREE.ShaderMaterial({ uniforms: { ...U, uM }, vertexShader: `attribute vec3 aCol;varying vec3 vP,vN,vC;uniform mat4 uM;
#include <common>
#include <skinning_pars_vertex>
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
vC=aCol;vec4 q=uM*vec4(transformed,1.);vP=q.xyz;vN=normalize(mat3(uM)*objectNormal);gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);}`, fragmentShader: `varying vec3 vP,vN,vC;${LIT}uniform float uHeat,uTear;
void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N);
 // 光從窗外進來，和房間裡聲音自己發的光
 vec3 l=ambient(vec3(0.,.4,.9))*(.38+.34*max(N.z,0.)+.14*N.y+.30*uTear)+roomL(vP,N)*1.25+ember(uHeat*.8)*.25;vec3 col=vC*l+ambient(R)*pow(1.-max(dot(N,V),0.),3.)*.22+uGl*pow(max(dot(R,normalize(vec3(0.,3.4,.6)-vP)),0.),18.)*.30+ambient(vec3(0.,1.,0.))*pow(max(dot(R,normalize(vec3(.2,.6,1.))),0.),24.)*.35;
 gl_FragColor=vec4(tone(col),1.);}`, side: THREE.DoubleSide }));
    const bones = PAR.map(() => new THREE.Bone()); PAR.forEach((p, i) => { const j = J[i], q = p < 0 ? [0, 0, 0] : J[p]; bones[i].position.set(j[0] - q[0], j[1] - q[1], j[2] - q[2]); if (p >= 0) bones[p].add(bones[i]); });
    const mesh = new THREE.SkinnedMesh(track(geo), m); mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.frustumCulled = false; mesh.raycast = none; mesh.scale.setScalar(0.96); group.add(mesh);
    const UA = Math.abs(J[5][1] - J[3][1]), FA = Math.abs(J[13][1] - J[5][1]);
    return { mesh, bones, uM, UA, FA, hy: HEAD_Y - J[1][1], hip: bones[0].position.y, x: -0.5, z: 0.1, yaw: 0, ph: 0, walk: 0, wave: 0, cover: 0, crouch: 0, bow: 0, look: 0 };
  })();
  // 兩節的手臂：肩膀到目標，手肘往外、往下彎（和憤怒 works/iceberg 同一個做法）
  const v1 = new V3(), v2 = new V3(), v3 = new V3(), D0 = new V3(0, -1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function reach(up, fore, target, side) {
    const S = man.bones[up].position, d = v1.copy(target).sub(S), L = clamp(d.length(), 0.12, (man.UA + man.FA) * 0.995); d.normalize();
    const a = Math.acos(clamp((man.UA * man.UA + L * L - man.FA * man.FA) / (2 * man.UA * L), -1, 1)), pole = v2.set(side * 0.95, -0.35, 0.15); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const u = v3.copy(d).multiplyScalar(Math.cos(a)).addScaledVector(pole, Math.sin(a)); qa.setFromUnitVectors(D0, u); man.bones[up].quaternion.copy(qa);
    const g = pole.copy(d).multiplyScalar(L).addScaledVector(u, -man.UA).normalize(); qb.setFromUnitVectors(D0, g); man.bones[fore].quaternion.copy(qa.invert().multiply(qb));
  }

  // ── 一輪 ──
  let clock = 0, say = LINE[0][1], hold = 0, modeT = 0, mode = 0, pingT = 0, fallK = 0, shout = 0, earK = 0, lod = -1;
  const u = (k) => U[k], ease = (o, k, v, rate, dt) => { o[k] += (v - o[k]) * (1 - Math.exp(-dt * rate)); }, tgt = new V3(), gl = new V3();
  const MODES = [[1, 4], [2, 5], [3, 5], [1, 6], [4, 6], [3, 7], [5, 7]];
  function nextMode() { const a = MODES[mode % 7], b = MODES[++mode % 7]; u('uMd').value.set(a[0], a[1], b[0], b[1]); u('uMx').value = 0; modeT = 0; }
  const boom = (k) => { u('uBoom').value = reduce ? 0.12 : k; u('uBt').value = 0; };
  // 轟：還沒到鐵牆就直接跳到第一下；之後每按一次往前一下，第三下之後牆就裂了
  function pound() { if (clock < T.b1 || clock >= T.cast) clock = T.b1 - 0.02; else if (clock < T.b2) clock = T.b2 - 0.02; else if (clock < T.b3) clock = T.b3 - 0.02; else if (clock < T.crack) { boom(0.8); events.push({ k: 'boom', g: 0.8 }); if (clock < T.crack - 0.4) clock = T.crack - 0.4; } else { boom(0.25); events.push({ k: 'thud', iron: 1 }); } }
  // 頻率降低：哨音 → 女聲的尖叫 → 中性聲 → 男人的聲音 → 又從哨音開始
  function lower() { clock = (clock < T.scream ? T.scream : clock < T.mid ? T.mid : clock < T.male ? T.male : T.high) - 0.03; }
  function cycle(dt) {
    const t0 = clock; clock += dt; const t = clock, hit = (x) => t0 < x && t >= x, span = (a, b, f = 0.5, g = 0.5) => ss(a, a + f, t) * (1 - ss(b - g, b, t)), broken = t >= T.crack && t < T.cast + 2;
    if (hit(0.15)) events.push({ k: 'boil' });
    if (hit(T.high)) events.push({ k: 'whistle', L: T.scream - T.high, p: 'mouth' });
    if (hit(T.lobe + 0.05)) { earK = 1; events.push({ k: 'graze', p: 'ear' }); }
    if (hit(T.scream)) events.push({ k: 'voice', v: 0 });
    if (hit(T.mid)) events.push({ k: 'voice', v: 1 });
    if (hit(T.male)) events.push({ k: 'voice', v: 2 });
    if (hit(T.room)) events.push({ k: 'crowd', L: T.iron - T.room });
    if (hit(T.vein)) events.push({ k: 'vein' });
    if (hit(T.iron)) events.push({ k: 'freeze' });
    if (hit(T.flat - 0.3)) events.push({ k: 'flat' });
    if (hit(T.res)) { events.push({ k: 'drone', L: T.crack - T.res }); nextMode(); }
    for (const [b, g] of [[T.b1, 0.85], [T.b2, 1], [T.b3, 1.2]]) if (hit(b)) { boom(g); nextMode(); events.push({ k: 'boom', g }); }
    if (hit(T.heat)) events.push({ k: 'heat', L: T.crack - T.heat });
    if (hit(T.crack)) { boom(1); u('uBk').value = 0; fallK = 0; u('uTb').value = u('uTravel').value; events.push({ k: 'crack' }); }
    if (hit(T.crack + 0.55)) events.push({ k: 'rush' });
    if (hit(T.cast)) events.push({ k: 'cast' });
    if (t >= T.end) { clock = 0; u('uOut').value = 0; u('uBk').value = -1; }
    if (hold > 0) hold -= dt; else { let s = LINE[0][1]; for (const [a, l] of LINE) if (clock >= a) s = l; say = s; }

    // 水：燒開、吹哨；聲音進到房間以後火小一點，轟的時候又大起來
    ease(u('uFlame'), 'value', 0.62 + 0.38 * (1 - ss(T.low, T.room, t)) + 0.3 * span(T.b1, T.crack + 0.4) - 0.42 * span(T.then, T.cast + 1, 1.5, 1), 4, dt);
    ease(u('uLid'), 'value', reduce ? 0 : 1 - ss(T.low, T.scream, t) + ss(T.end - 1.4, T.end, t), 5, dt);
    ease(u('uJet'), 'value', span(-1, T.scream + 0.6, 0.1, 1.2) * (t > T.high - 0.4 ? 1 : 0.5) + 0.35 * span(T.scream, T.room, 0.5, 2) + 0.45 * ss(T.end - 1.6, T.end, t), 4, dt);
    shout = Math.max(0, shout - dt); earK = Math.max(0, earK - dt * 0.9); u('uEar').value = reduce ? 0 : earK * earK;
    const mo = shout > 0 ? 1 : t < T.high - 0.3 ? 0.3 : t < T.low ? 0 : t < T.room ? lerp(0.35, 1.05, ss(T.low, T.scream + 0.3, t)) + (reduce ? 0 : 0.07 * Math.sin(t * 23)) : lerp(0.45, 0.12, ss(T.iron, T.flat, t)) + 0.5 * span(T.crack, T.then); ease(u('uMouth'), 'value', mo, 9, dt);
    // 哨音
    u('uHead').value = t < T.high || t > T.scream + 2 ? (t < T.high ? -1 : 2) : t < T.lobe ? U_LOBE * Math.pow((t - T.high) / (T.lobe - T.high), 0.9) : U_LOBE + (1 - U_LOBE) * ss(T.lobe, T.grain, t) + 0.9 * ss(T.grain + 0.6, T.scream + 1.2, t);
    // 音高（形狀）：0 刀尖、1 長矛、2 彈頭；頻率越低、聲音越大
    ease(u('uPitch'), 'value', t < T.low || t > T.end - 0.4 ? 0 : ss(T.mid, T.lance + 0.3, t) + ss(T.male, T.shell + 0.3, t), 7, dt);
    ease(u('uHero'), 'value', t < T.grain + 0.9 || t > T.cast ? 0 : lerp(0.62, 1.0, ss(T.scream, T.mid, t)) + 0.12 * ss(T.mid, T.lance, t) + 0.3 * ss(T.shell, T.big + 0.6, t) - 0.45 * ss(T.room, T.quarrel, t), t > T.cast ? 9 : 4, dt);
    ease(u('uCrowd'), 'value', t < T.room || t > T.cast ? 0 : 0.35 * ss(T.room, T.bounce, t) + 0.35 * ss(T.bounce, T.tight, t) + 0.3 * ss(T.tight, T.vein, t), 5, dt);
    ease(u('uAmp'), 'value', t < T.low ? 0.15 : 0.35 * ss(T.low, T.room, t) + 0.25 * ss(T.bounce, T.quarrel, t) + 0.55 * ss(T.quarrel, T.tight, t), 4, dt);
    ease(u('uLines'), 'value', t < T.grain + 0.8 || broken ? 0 : t > T.cast ? 0 : 0.09 + 0.12 * ss(T.scream, T.big, t) + 0.8 * ss(T.room, T.tight + 1, t), broken ? 6 : 3, dt);
    u('uTravel').value += dt * (reduce ? 0.4 : 1) * (t < T.room ? 1.15 : lerp(1.3, 2.6, ss(T.room, T.tight, t)) * (1 + 0.5 * ss(T.b1, T.crack, t))) * (broken ? 0 : 1);
    if (broken) u('uOut').value = Math.max(0, t - T.crack - 0.45) * (reduce ? 9 : 17) + (reduce ? 0 : 7) * Math.max(0, t - T.crack - 1.2) ** 1.6; else u('uOut').value = 0;
    // 血絲、血粉色
    const clean = t >= T.crack + 0.2 ? 0 : 1; ease(u('uVein'), 'value', ss(T.vein, T.iron, t) * clean, 5, dt); ease(u('uBlood'), 'value', ss(T.pink, T.iron + 0.8, t) * clean, 5, dt);
    // 水泥 → 鐵 → 完全是平的；最後混凝土重新灌上來
    const re = 1 - ss(T.cast, T.end - 0.4, t); ease(u('uIron'), 'value', ss(T.iron, T.flat, t) * re, 7, dt); ease(u('uFlat'), 'value', ss(T.flat - 0.4, T.hide, t) * re, 7, dt); ease(u('uSeal'), 'value', ss(T.wall - 0.4, T.hide + 0.4, t) * re, 7, dt);
    for (const k of ['uIron', 'uSeal', 'uHeat', 'uRes']) { const x = u(k).value; if (x < 0.003) u(k).value = 0; else if (x > 0.997 && k !== 'uHeat') u(k).value = 1; }   // 靠到底：shader 才能跳過不用算的那一半
    const rs = span(T.res, T.crack + 0.6, 1.2, 0.5); ease(u('uRes'), 'value', rs, 5, dt); ease(u('uShake'), 'value', reduce ? 0 : 0.35 * rs + 0.5 * span(T.shake, T.crack + 0.2, 1, 0.3) + 0.5 * span(T.heat, T.crack + 0.2, 1.5, 0.3), 8, dt);
    if (rs > 0.05 || u('uRes').value > 0.05) { modeT += dt; u('uMx').value = ss(0, 0.35, modeT); if (modeT > 1.7 && t < T.b1) nextMode(); }
    ease(u('uHeat'), 'value', t < T.b1 ? 0 : t < T.crack ? 0.18 * ss(T.b1, T.b1 + 0.3, t) + 0.17 * ss(T.b2, T.b2 + 0.3, t) + 0.2 * ss(T.b3, T.b3 + 0.3, t) + 0.45 * ss(T.heat, T.crack, t) : 1 - ss(T.crack + 1, T.cast - 0.6, t), 6, dt);
    ease(u('uCrk'), 'value', t < T.b2 || t > T.cast + 1 ? 0 : 0.18 * ss(T.b2, T.b2 + 0.1, t) + 0.3 * ss(T.b3, T.b3 + 0.1, t) + 0.52 * ss(T.heat, T.crack - 0.1, t), 10, dt);
    ease(u('uTear'), 'value', t < T.crack || t > T.end - 0.5 ? 0 : 0.35 * ss(T.crack, T.crack + 0.35, t) + 0.65 * ss(T.crack + 0.4, T.rush, t) - ss(T.cast, T.end - 0.8, t), 12, dt); if (u('uTear').value < 0.012) u('uTear').value = 0;
    u('uBoom').value *= Math.exp(-dt * 7); u('uBt').value += dt; u('uRip').value.z += dt;
    // 鐵片
    if (u('uBk').value >= 0) { u('uBk').value += dt; while (fallK < falls.length && falls[fallK][0] < u('uBk').value) { const q = falls[fallK++]; events.push({ k: 'shard', g: q[2], x: q[1] }); } } u('uSink').value = ss(T.cast, T.end - 0.3, t); shards.visible = lod > 0 && u('uBk').value >= 0 && broken;
    // 反彈：每撞一次牆一聲
    if (t > T.scream && t < T.crack) { pingT -= dt; if (pingT <= 0) { const c = u('uCrowd').value; pingT = lerp(1.1, 0.11, c) * (0.6 + 0.8 * r()); if (t < T.room) { if (r() < 0.6) events.push({ k: 'ping', v: u('uPitch').value, g: 0.8, x: (r() - 0.5) * 4 }); } else events.push({ k: 'ping', v: [0, 1, 2, 2][Math.floor(r() * 4)], g: 0.5 * (1 - 0.5 * ss(T.iron, T.flat, t)), x: (r() - 0.5) * 4, iron: t > T.flat }); } }
    // 房間裡的光：聲音越多越亮、越紅
    const g = 0.10 + 0.30 * u('uHero').value + 0.75 * u('uCrowd').value * (broken ? 1 - ss(T.rush, T.then, t) : 1) + 0.9 * u('uHeat').value, red = clamp(0.25 * u('uPitch').value + 0.6 * u('uVein').value + 0.3 * u('uBlood').value + u('uHeat').value, 0, 1); gl.set(lerp(0.62, 1.0, red), lerp(0.80, 0.16, red), lerp(0.95, 0.10, red)).multiplyScalar(g * (1 + 0.5 * u('uBoom').value)); u('uGl').value.copy(gl);
  }
  // 我：摀耳朵 → 躲到壁柱中間 → 壁柱縮進牆裡，沒有地方可以躲 → 跟著牆一起抖 → 裂口打開，手放下來，往外看
  function moveMan(dt) {
    const m = man, B = m.bones, t = clock, tt = u('uT').value; m.wave = Math.max(0, m.wave - dt);
    const [gx, gz, gy] = t < T.bounce ? [-0.45, 0.15, 0.12] : t < T.hide ? [-0.8, -1.2, 0.35] : t < T.crack + 1.5 ? [-0.35, -0.25, 0] : t < T.cast ? [-0.15, 0.75, 0.05] : [-0.45, 0.15, 0.12];
    const dx = gx - m.x, dz = gz - m.z, d = Math.hypot(dx, dz), going = d > 0.05, sp = going ? Math.min(1.0, d * 3 + 0.12) : 0, st = Math.min(d, sp * dt); if (d > 1e-4) { m.x += (dx / d) * st; m.z += (dz / d) * st; } ease(m, 'walk', sp, 8, dt); m.ph += (st / 0.55) * Math.PI;
    const yaw = m.wave > 0 ? 0.15 : going && d > 0.2 ? Math.atan2(dx, dz) : gy, dy = ((yaw - m.yaw + Math.PI * 5) % TAU) - Math.PI; m.yaw += dy * Math.min(1, dt * 6);
    const cov = m.wave > 0 ? 0 : t < T.high + 0.6 ? 0 : t < T.crack + 1.3 ? 1 : 0, cr = m.wave > 0 ? 0 : t < T.bounce ? 0.03 : t < T.hide ? 0.20 : t < T.shake ? 0.07 : t < T.crack + 0.8 ? 0.14 : 0; ease(m, 'cover', cov, 5, dt); ease(m, 'crouch', cr, 5, dt); ease(m, 'bow', cov * (0.10 + cr * 1.4), 5, dt);
    const jt = reduce ? 0 : 0.010 * u('uShake').value + 0.05 * u('uBoom').value, s = Math.sin(m.ph), c = Math.cos(m.ph), w = m.walk;
    m.mesh.position.set(m.x + jt * Math.sin(tt * 67), FLOOR - 0.01, m.z + jt * Math.cos(tt * 59)); m.mesh.rotation.y = m.yaw;
    B[0].position.y = m.hip - 0.010 * w * Math.abs(s) - m.crouch; B[0].rotation.set(0, 0.05 * w * s, 0); B[1].rotation.set(m.bow + jt * 2 * Math.sin(tt * 53), -0.06 * w * s, 0.012 * Math.sin(tt * 1.3) + jt * 2 * Math.sin(tt * 61));
    const k = Math.acos(clamp(1 - m.crouch / (m.hip * 1.02), -1, 1)); B[7].rotation.set(-0.22 * w * s - k, 0, 0.05); B[8].rotation.set(0.22 * w * s - k, 0, -0.05); B[9].rotation.x = w * (0.06 + 0.32 * Math.max(0, c)) + k * 2; B[10].rotation.x = w * (0.06 + 0.32 * Math.max(0, -c)) + k * 2;
    ease(m, 'look', t > T.crack + 1.3 && t < T.cast ? -0.16 : 0.12 * m.cover, 4, dt); B[2].rotation.set(m.look, 0.10 * Math.sin(tt * 0.7) * (1 - m.cover), jt * 4 * Math.sin(tt * 71));
    // 手：垂著 ↔ 按在耳機上
    for (const [a, b, sd] of [[3, 5, 1], [4, 6, -1]]) { const e = ss(0, 1, m.cover); tgt.set(sd * lerp(0.225, 0.232, e), lerp(0.035, m.hy + 0.01, e), lerp(0.05 + 0.10 * w * s * sd, 0.015 + 0.05 * Math.sin(m.look), e) + 0.16 * Math.sin(Math.PI * e)); tgt.x += sd * 0.12 * Math.sin(Math.PI * e); reach(a, b, tgt, sd); }
    if (m.wave > 0) { const e = ss(0, 0.35, m.wave) * ss(2.4, 2.1, m.wave); B[3].rotation.set(-0.2 * e, 0, 0.18 + 2.25 * e); B[5].rotation.set(-0.15, 0, e * (0.45 + 0.4 * Math.sin(tt * 9))); }
    m.mesh.updateMatrix(); m.uM.value.copy(m.mesh.matrix);
  }

  // ── 遠近分級：2 全部；1 沒有哨音的線、粒子、聲音少一半；0 粗的壺、膜、地面，三次繪製，什麼都不動 ──
  function setDetail(l) {
    if (l === lod) return; lod = l; if (!u('uTex').value) u('uTex').value = veins();
    body.geometry = l > 0 ? bodies[0] : bodies[1]; for (const o of [sounds, man.mesh, flames]) o.visible = l > 0; wire.visible = dots.visible = l === 2; if (l === 0) { shards.visible = false; rest(); }
    sounds.geometry.instanceCount = l === 2 ? NS : Math.ceil(NS * 0.5);
  }
  // 遠看：停在「血粉色的膜」那一刻，看得出是一把長著嘴和耳朵的壺
  function rest() {
    clock = T.pink + 0.6; for (const k of ['uLid', 'uIron', 'uFlat', 'uSeal', 'uHeat', 'uCrk', 'uTear', 'uRes', 'uShake', 'uBoom', 'uOut', 'uJet', 'uSink']) u(k).value = 0;
    for (const [k, v] of [['uCrowd', 0.9], ['uVein', 0.95], ['uBlood', 0.9], ['uLines', 1], ['uAmp', 0.8], ['uPitch', 1.6], ['uFlame', 0.8], ['uMouth', 0.7], ['uBk', -1], ['uHead', 2]]) u(k).value = v; u('uGl').value.set(0.95, 0.24, 0.2);
  }
  setDetail(0); moveMan(0.016);

  const vE = new V3(), see = (camera) => { if (camera) u('uEye').value.copy(group.worldToLocal(vE.copy(camera.position))); };   // 遠看不動的時候也要知道從哪裡看（反光、正反面）
  function update(dt, camera) {
    u('uT').value += dt; see(camera);
    cycle(dt); if (lod > 0) moveMan(dt);
  }
  const setLight = (day, dusk, sun, uScale) => { u('uDay').value = day; u('uDusk').value = dusk; u('uSunL').value.copy(sun); u('uScale').value = uScale * scale; };
  const toWorld = (a) => group.localToWorld(new V3(...a));
  // 點到什麼：嘴、耳朵、透膜（隔著膜點得到人）、壺身
  const lr = new THREE.Ray(), im = new THREE.Matrix4(), bv = new V3(), sphere = new THREE.Sphere();
  function pick(rc) {
    lr.copy(rc.ray).applyMatrix4(im.copy(group.matrixWorld).invert()); const L = lr.direction.length(); lr.direction.normalize();
    const near = (c, q) => { sphere.set(bv.set(...c), q); const p = lr.intersectSphere(sphere, v1); return p ? p.distanceTo(lr.origin) : 1e9; }, h = rc.intersectObjects([body, skin], false)[0]; if (!h) return null;
    const d = h.distance / scale, p = group.worldToLocal(h.point.clone()); if (near(MOUTH, 0.85) < d + 0.6) return { kind: 'mouth', p }; if (p.x > 2.62 && p.y > 1.9 && p.y < 4.9) return { kind: 'ear', p };
    if (h.object === skin) { const ox = man.x - lr.origin.x, oz = man.z - lr.origin.z, dx = lr.direction.x, dz = lr.direction.z, l2 = dx * dx + dz * dz, q = (ox * dx + oz * dz) / l2, y = lr.origin.y + lr.direction.y * q; if (q > 0 && y > FLOOR && y < FLOOR + 1.68 && Math.hypot(ox - dx * q, oz - dz * q) < 0.27) return { kind: 'man', p }; return { kind: 'skin', p }; }
    return { kind: 'wall', p };
  }
  const PLACE = { mouth: MOUTH, ear: [EAR.x, EAR.y, EAR.z], room: [0, YC, 0], gate: GATE };
  return {
    group, scale, reduce, phone, events, update, see, setDetail, setLight, toWorld, pick, pound, lower, U, T, man, bodies,
    shout() { shout = 0.9; events.push({ k: 'voice', v: Math.floor(r() * 3), short: 1, p: 'mouth' }); },
    flick() { earK = 1; events.push({ k: 'graze', p: 'ear' }); },
    pluck(p) { u('uRip').value.set(p.x, p.y, 0, 1); events.push({ k: 'drum', x: p.x }); },
    // 敲牆：鐵的時候換一個共振的圖形，水泥的時候只是悶悶的一聲
    knock(p) { const iron = u('uIron').value > 0.6; boom(iron ? 0.4 : 0.12); if (iron) { nextMode(); u('uRes').value = Math.max(u('uRes').value, 0.7); } events.push({ k: 'thud', iron: iron ? 1 : 0, x: p.x }); },
    wave() { man.wave = 2.4; },
    placeOf(e) { return e.x !== undefined ? [e.x, 2, 1.8] : PLACE[e.p] || PLACE.room; },
    begin() { clock = 0; hold = 0; u('uBk').value = -1; u('uOut').value = 0; for (const k of ['uIron', 'uFlat', 'uSeal', 'uCrowd', 'uVein', 'uBlood', 'uLines', 'uHeat', 'uCrk', 'uTear', 'uHero', 'uRes', 'uPitch']) u(k).value = 0; man.x = -0.45; man.z = 0.15; man.yaw = 0.12; man.cover = 0; man.crouch = 0; },   // 進入時從燒開開始
    get say() { return say; }, get clock() { return clock; }, set clock(v) { clock = v; }, get lod() { return lod; },
    dispose() { for (const o of trash) o.dispose(); man.mesh.skeleton.dispose(); group.removeFromParent(); },
  };
}
