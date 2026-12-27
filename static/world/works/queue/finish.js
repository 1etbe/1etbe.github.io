// 排隊的人潮 · 每個人的畫法（顏色、光澤、材質都不一樣；網站主人 2026-12-27 要的）
//   主調是塗鴉（粗線條的街頭塗鴉），其他從技能的 styles.md 裡挑：清水混凝土、抖色、普普網點、虹彩、鉻、孔版、曼菲斯、歐普、格熱利、金繼、彩繪玻璃、合成器浪潮、髒漸層、黏土、像素、極光。
//   全部在同一支 shader 裡用編號切換，不增加繪製次數。編號：
//   0 塑膠（公版）1 塗鴉 2 混凝土 3 抖色 4 網點 5 虹彩 6 鉻 7 孔版 8 曼菲斯 9 歐普 10 格熱利 11 金繼 12 彩繪玻璃 13 合成器浪潮 14 髒漸層 15 黏土 16 像素 17 極光
import { S as STICK, HEAD_Y } from '../../stickman.js?v=__BUILD__';
export const STYLE_COUNT = 18;

// [身體, 衣服]：一副牌，發完再洗一次，所以隊伍裡每種都看得到；塗鴉最多張
const DECK = [[0, 1], [1, 0], [2, 0], [0, 1], [5, 0], [4, 4], [1, 1], [12, 0], [0, 8], [6, 0], [0, 1], [3, 3], [10, 0], [14, 14], [1, 0], [13, 0], [2, 2], [9, 0], [0, 1], [7, 7], [11, 0], [16, 0], [1, 1], [17, 0], [15, 0], [8, 0], [0, 0]];
let deck = [];
// 身體的顏色與相配的第二個顏色
const HUES = [['#ff4f9a', '#ffe14a'], ['#2f6bff', '#ffd23f'], ['#23c99a', '#ff5f45'], ['#8a55f0', '#b8f04a'], ['#ff6540', '#1f3fd0'], ['#46bfff', '#ff4f6e'], ['#b4e03a', '#7a2fd6'], ['#e3303a', '#8fe6ff'], ['#fba818', '#1d49c9'], ['#f6e7c8', '#e0392f'], ['#13a3a8', '#ffb03a'], ['#d99cf5', '#1f7a5c'], ['#ffd92e', '#e8338b'], ['#1f2a6b', '#ff8a3c']];
let hueI = 0;
export function outfitStyle(r) {
  if (!deck.length) { deck = DECK.map((d) => [r(), d]).sort((a, b) => a[0] - b[0]).map((d) => d[1]); }
  const [sb, sc] = deck.pop(), [a, b] = HUES[(hueI += 5) % HUES.length];
  // 色相、飽和度、明暗再各自偏一點，同一個底色也不會一樣
  const shift = (hex, dh, ks, kl) => { const n = parseInt(hex.slice(1), 16); let R = (n >> 16) / 255, G = ((n >> 8) & 255) / 255, B = (n & 255) / 255; const mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === R ? ((G - B) / d + 6) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; } return `hsl(${((h * 60 + dh + 360) % 360).toFixed(1)}, ${(Math.min(1, s * ks) * 100).toFixed(1)}%, ${(Math.min(0.92, Math.max(0.12, l * kl)) * 100).toFixed(1)}%)`; };
  return { sb, sc, body: shift(a, (r() - 0.5) * 26, 0.78 + r() * 0.3, 0.84 + r() * 0.28), accent: shift(b, (r() - 0.5) * 20, 0.9 + r() * 0.2, 0.9 + r() * 0.2),
    gloss: [0.02, 0.18, 0.55, 1.0, 1.7][Math.floor(r() * 5)], sharp: r() };   // 光澤：從完全霧面到很亮；sharp 反光是一大片還是一小點
}

// 一張四個頻道的花紋貼圖（各自獨立的灰階，可以無縫重複）：R 塗鴉線條、G 藍彩筆觸、B 裂紋、A 噴漆
export function patternTexture(THREE) {
  const N = 512, chans = []; let a = 77; const R = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const layer = (draw) => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; draw(g); chans.push(g.getImageData(0, 0, N, N).data); };
  const wrap = (g, x, y, f) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { if (x + dx < -90 || x + dx > N + 90 || y + dy < -90 || y + dy > N + 90) continue; g.save(); g.translate(x + dx, y + dy); f(); g.restore(); } };
  layer((g) => { // 塗鴉：粗細一樣的線彎來彎去填滿整面，中間空出幾格放圖樣（都是自己畫的，不是照抄誰的圖）
    const K = 4, C = N / K, spots = [[0, 0], [2, 1], [1, 2], [3, 3], [3, 0], [0, 3]];
    { // 迷宮一樣的線：雜訊反覆「模糊相減」，會自己長成寬度一致、互相讓開的線條（反應擴散的簡化版）
      const M = 256, r1 = 4, r2 = 9; let v = new Float32Array(M * M).map(() => R() * 2 - 1); const hole = new Uint8Array(M * M);
      for (const [i, j] of spots) { const cx = (i + 0.5) * M / K, cy = (j + 0.5) * M / K; for (let y = -31; y <= 31; y++) for (let x = -31; x <= 31; x++) if (x * x + y * y < 900) hole[((cy + y + M) % M | 0) * M + ((cx + x + M) % M | 0)] = 1; }
      const blur = (a, r) => { let s = a; for (let p = 0; p < 2; p++) for (const [st, ln] of [[1, M], [M, 1]]) { const o = new Float32Array(M * M), w = 1 / (2 * r + 1); for (let l = 0; l < M; l++) { let q = 0; const at = (k) => l * ln + ((k + M) % M) * st; for (let k = -r; k <= r; k++) q += s[at(k)]; for (let k = 0; k < M; k++) { o[at(k)] = q * w; q += s[at(k + r + 1)] - s[at(k - r)]; } } s = o; } return s; };
      for (let it = 0; it < 14; it++) { const A = blur(v, r1), B = blur(v, r2); for (let k = 0; k < v.length; k++) v[k] = hole[k] ? -1 : Math.tanh((A[k] - B[k]) * 9); }
      const c = document.createElement('canvas'); c.width = c.height = M; const h = c.getContext('2d'), im = h.createImageData(M, M); v = blur(v, 1); for (let k = 0; k < v.length; k++) { const q = Math.max(0, Math.min(255, 128 + v[k] * 190)); im.data.set([q, q, q, 255], k * 4); } h.putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, N, N);
    }
    const line = (P) => { g.beginPath(); P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.stroke(); }, arc = (x, y, r, s, e) => { g.beginPath(); g.arc(x, y, r, s, e); g.stroke(); };
    const art = [
      () => { g.beginPath(); g.moveTo(-28, -14); g.bezierCurveTo(-8, -40, 4, 22, 28, -10); g.stroke(); g.beginPath(); g.moveTo(-28, 14); g.bezierCurveTo(-8, -10, 4, 48, 28, 18); g.stroke(); },
      () => { g.beginPath(); for (let t = 0; t < 13; t += 0.3) { const r = 2 + t * 2.2; g[t ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r); } g.stroke(); },
      () => line([[-30, 14], [-16, -16], [-2, 14], [12, -16], [28, 14]]),
      () => { line([[-20, -20], [20, 20]]); line([[20, -20], [-20, 20]]); },
      () => { arc(0, 0, 25, 0, 7); g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); },
      () => line([[10, -32], [-14, 4], [6, 4], [-10, 32]]),
      () => { line([[-24, 20], [0, -24], [24, 20], [-24, 20]]); },
      () => { for (const x of [-20, 0, 20]) line([[x - 5, 20], [x + 5, -20]]); },
      () => { g.beginPath(); g.moveTo(0, 24); g.bezierCurveTo(-46, -8, -18, -38, 0, -12); g.bezierCurveTo(18, -38, 46, -8, 0, 24); g.stroke(); },
      () => { for (let i = 0; i < 6; i++) { const t = i / 6 * 6.283; line([[Math.cos(t) * 11, Math.sin(t) * 11], [Math.cos(t) * 28, Math.sin(t) * 28]]); } },
      () => { arc(-14, 0, 13, 3.14, 6.28); arc(14, 0, 13, 0, 3.14); line([[-27, 0], [-27, 22]]); line([[27, 0], [27, -22]]); },
      () => { line([[-26, 0], [24, 0]]); line([[8, -16], [26, 0], [8, 16]]); },
      () => { arc(0, 22, 30, 3.6, 5.8); arc(0, 22, 14, 3.4, 6.0); }];
    const pick = [1, 4, 8, 5, 9, 2]; spots.forEach(([i, j], n) => { const k = pick[n], x = (i + 0.5) * C, y = (j + 0.5) * C, t = (R() - 0.5) * 0.9, z = 1.42; wrap(g, x, y, () => { g.rotate(t); g.scale(z, z); g.lineWidth = 17 / z; art[k](); }); });
  });
  layer((g) => { // 藍彩：一筆一筆濃淡不同的花瓣、葉子
    const petal = (l, w) => { for (let i = 0; i < 5; i++) { g.globalAlpha = 0.24; g.beginPath(); const k = 1 - i * 0.17; g.moveTo(0, 0); g.quadraticCurveTo(w * k, -l * 0.55, 0, -l * (0.6 + 0.4 * k)); g.quadraticCurveTo(-w * k, -l * 0.55, 0, 0); g.fill(); } g.globalAlpha = 1; };
    for (const [x, y, s, n] of [[130, 130, 1.8, 7], [390, 180, 1.35, 6], [200, 390, 1.55, 6], [430, 430, 1.2, 5]]) wrap(g, x, y, () => { g.scale(s, s); for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * 6.283); petal(66, 34); g.restore(); } g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill(); });
    for (let i = 0; i < 26; i++) wrap(g, R() * N, R() * N, () => { g.rotate(R() * 6.283); g.globalAlpha = 0.6; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(14, -22, 4, -46); g.stroke(); g.globalAlpha = 1; g.scale(0.42, 0.42); petal(60, 26); });
  });
  layer((g) => { // 裂紋：一條一條分岔的細線
    const crack = (x, y, t, l, w) => { const P = [[0, 0]]; let cx = 0, cy = 0; for (let i = 0; i < l; i++) { t += (R() - 0.5) * 1.1; cx += Math.cos(t) * 13; cy += Math.sin(t) * 13; P.push([cx, cy]); if (w > 2.4 && R() < 0.17) crack(x + cx, y + cy, t + (R() < 0.5 ? 1 : -1) * (0.7 + R() * 0.5), Math.floor(l * 0.55), w * 0.62); } for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { g.lineWidth = w; g.beginPath(); P.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a + dx, y + b + dy)); g.stroke(); } };
    for (const [x, y, t] of [[60, 60, 0.7], [330, 110, 2.3], [180, 330, 5.4], [430, 400, 3.7]]) crack(x, y, t, 22, 5.5);
  });
  layer((g) => { // 噴漆：柔邊的一團、滴流、飛沫
    for (let i = 0; i < 9; i++) { const x = R() * N, y = R() * N, r = 38 + R() * 60; wrap(g, x, y, () => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.55, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); }); g.fillStyle = '#fff'; if (i % 2) wrap(g, x + (R() - 0.5) * r * 0.7, y, () => { g.lineWidth = 5 + R() * 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -(40 + R() * 70)); g.stroke(); }); }
    for (let i = 0; i < 260; i++) { g.beginPath(); g.arc(R() * N, R() * N, 0.8 + R() * R() * 4, 0, 7); g.fill(); }
  });
  const D = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) for (let k = 0; k < 4; k++) D[i * 4 + k] = chans[k][i * 4];
  const t = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

export const FINISH_GLSL = /* glsl */`
uniform sampler2D uTex;
struct Fin{float gl,sharp,metal;vec3 em;int post;};
float fh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float fn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float lumi(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 hue(float t){return .5+.5*cos(6.28318*(t+vec3(0.,.33,.67)));}
float bayer(vec2 a){vec2 b=floor(a),c=floor(a*.5),d=floor(a*.25);return fract(d.x*.5+d.y*d.y*.75)*.0625+fract(c.x*.5+c.y*c.y*.75)*.25+fract(b.x*.5+b.y*b.y*.75);}
// 把身體攤平成花紋的座標：一圈剛好重複整數次，接縫接得起來；頭頂換成從上面看
vec2 unwrap(vec3 q,int b,out float tile){
 if(b==2){vec3 p=q-vec3(0.,${HEAD_Y.toFixed(4)},0.);float r=length(p),la=asin(clamp(p.y/r,-1.,1.));if(abs(la)>1.02){tile=.42;return p.xz/tile+.21;}tile=.466;return vec2(atan(p.x,p.z)/6.28318*2.,la*r/tile);}
 if(b>=3){float x0=sign(q.x)*(b<=6?uSx:${STICK.spread.toFixed(4)});tile=.42;return vec2(atan(q.x-x0,q.z)/6.28318+(q.x>0.?.37:0.),q.y/tile);}
 tile=.36;return vec2(atan(q.x,q.z)/6.28318*2.,q.y/tile);}
vec4 pat(vec2 uv,float tile){float px=max(length(dFdx(vR.xyz)),length(dFdy(vR.xyz)));return textureLod(uTex,uv,max(0.,log2(px/tile*512.)));}
int postOf(int s){return s==1?1:s==2?2:s==3||s==4||s==7?s:0;}
vec3 finish(int s,vec3 c,vec3 c2,vec3 q,int b,vec3 N,vec3 V,inout Fin F){
 float row=float(vI.x),tile;vec2 uv=unwrap(q,b,tile);vec2 u2=uv+fract(row*vec2(.618,.414));F.post=postOf(s);
 if(s==1){ // 塗鴉：粗線條填滿，底下一層噴漆
  vec4 t=pat(u2,tile);c=mix(c,c2,t.a*.5);vec3 ink=fract(row*.37)>.84?vec3(.93,.92,.88):vec3(.022,.02,.026);if(lumi(c)<.07)ink=vec3(.93,.92,.88);c=mix(c,ink,smoothstep(.38,.62,t.r));F.gl*=.45;return c;}
 if(s==2){ // 清水混凝土：模板的橫紋、氣孔、粗顆粒
  float n=fn(q*9.+row)*.5+fn(q*31.)*.3+fn(q*95.)*.2;vec3 g=mix(vec3(.40,.39,.37),c,.24)*(.55+.85*n);float y=q.y/.062+fn(q*3.)*.12;g*=1.-.42*ln(fract(y)-.5,.035);g*=.92+.16*fract(sin(floor(y+.5)*91.7)*43.7);
  vec2 h=vec2(fract(uv.x*4.)-.5,fract(uv.y*3.)-.5);g*=1.-.6*smoothstep(.075,.05,length(h*vec2(1.,1.33)));F.gl=.0;return g;}
 if(s==3||s==4||s==7){F.gl*=.6;return c;}
 if(s==5){ // 虹彩：顏色跟著看的角度變
  float f=1.-max(dot(N,V),0.);F.gl=1.3;F.sharp=.9;F.metal=.35;return mix(hue(f*1.15+q.y*.7+fn(q*4.+row)*.5+row*.13),vec3(.95),.22)*.72;}
 if(s==6){F.metal=1.;F.gl=1.2;F.sharp=.97;return mix(vec3(.82),c,.35);}
 if(s==8){ // 曼菲斯：一格一個幾何圖形
  vec2 g=u2*vec2(5.,5.),i=floor(g),f=fract(g)-.5;i=mod(i,5.);float h=fract(sin(dot(i,vec2(12.98,78.2))+row)*43758.5),a=h*37.;f=mat2(cos(a),sin(a),-sin(a),cos(a))*f;float k=fract(h*7.3),d=k<.25?length(f)-.2:k<.45?abs(length(f)-.22)-.05:k<.65?max(abs(f.x)*.866+f.y*.5,-f.y)-.15:k<.85?abs(f.y-.09*sin(f.x*21.))-.05+max(0.,abs(f.x)-.33):max(abs(f.x),abs(f.y))-.13;
  vec3 m=fract(h*3.7)<.4?c2:fract(h*3.7)<.7?vec3(.03,.03,.04):vec3(.95);vec3 base=mix(c,vec3(1.),.28);float w=fwidth(length(f))+.012;return mix(base,m,smoothstep(w,-w,d));}
 if(s==9){ // 歐普：黑白的波紋，看久了會動
  float y=uv.y*7.+.42*sin(uv.x*6.28318*2.+uv.y*3.)+uT*.06,w=length(vec2(dFdx(vR.y),dFdy(vR.y)))/tile*9.+.02;float d=abs(fract(y)-.5)-.25;return mix(vec3(.93,.92,.88),vec3(.025),smoothstep(w,-w,d));}
 if(s==10){vec4 t=pat(u2,tile);F.gl=1.25;F.sharp=.85;float k=t.g;return mix(vec3(.90,.91,.92),mix(vec3(.22,.40,.80),vec3(.015,.05,.36),smoothstep(.25,.95,k)),smoothstep(.04,.45,k));}
 if(s==11){ // 金繼：深色的陶，裂痕用金補起來
  vec4 t=pat(u2,tile);float k=smoothstep(.3,.6,t.b),n=fn(q*22.)*.6+fn(q*70.)*.4;vec3 clay=mix(c*.22,vec3(.075,.065,.062),.6)*(.65+.7*n);F.gl=mix(.05,1.4,k);F.metal=k*.9;F.sharp=.6;F.em=vec3(.34,.20,.05)*k*.35;return mix(clay,vec3(1.,.66,.22),k);}
 if(s==12){ // 彩繪玻璃：鉛條分開的彩色玻璃片，晚上會透光
  vec3 p=q*10.5+row,i=floor(p),f=fract(p);float d1=9.,d2=9.,id=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),o=vec3(fh(i+g),fh(i+g+17.3),fh(i+g+41.7));float d=length(g+o-f);if(d<d1){d2=d1;d1=d;id=fh(i+g+7.7);}else if(d<d2)d2=d;}
  float lead=smoothstep(.10,.05,d2-d1);vec3 g=mix(hue(id*.55+row*.21),c,.35);g=g*g*.9;F.gl=1.1;F.sharp=.8;F.em=g*(1.-lead)*(.55+.3*fn(q*6.+uT*.3));return mix(g,vec3(.02),lead);}
 if(s==13){ // 合成器浪潮：夕陽漸層加霓虹格線
  float y=b==2?uv.y*1.6+.5:clamp(q.y/1.3,0.,1.);vec3 g=mix(vec3(.10,.03,.36),vec3(.92,.10,.48),smoothstep(0.,.55,y));g=mix(g,vec3(1.,.55,.14),smoothstep(.5,1.,y));vec2 k=abs(fract(uv*vec2(6.,6.))-.5);float w=length(vec2(dFdx(vR.y),dFdy(vR.y)))/tile*8.+.01,l=max(smoothstep(.035+w,.035-w,.5-k.x),smoothstep(.035+w,.035-w,.5-k.y));F.em=vec3(.10,.75,.95)*l*.9+g*.18;F.gl=.6;return mix(g,vec3(.2,.9,1.),l*.6);}
 if(s==14){float t=clamp((b==2?uv.y*1.4+.5:q.y/1.25)+(fn(q*5.+row)-.5)*.9,0.,1.);vec3 g=mix(c2,c,smoothstep(.15,.85,t));float n=fract(sin(dot(floor(gl_FragCoord.xy*.7),vec2(12.98,78.23)))*43758.5);F.gl*=.25;return g*(.72+.56*n);}
 if(s==15){F.gl=.05;F.sharp=.0;return mix(c,vec3(1.),.34)*(.86+.22*fn(q*26.)+.10*fn(q*60.));}
 if(s==16){vec3 p=floor(q*24.+row);float h=fh(p*.71),h2=fh(p*1.37+3.);vec3 g=c*(.5+.85*h);g=mix(g,c2,step(.80,h2));F.gl*=.4;return g;}
 if(s==17){ // 極光：深色的身體裡有光帶慢慢流
  float w=fn(q*vec3(4.,2.,4.)+vec3(0.,-uT*.12,row)),a=pow(1.-abs(sin(q.y*8.+w*7.+uT*.35)),2.5),a2=pow(1.-abs(sin(q.y*5.-w*9.-uT*.22+q.x*6.)),3.);F.em=(mix(vec3(.05,.95,.55),vec3(.15,.55,1.),w)*a+vec3(.65,.2,.95)*a2)*.75;F.gl=.8;return vec3(.02,.035,.09);}
 return c;}
// 畫完光以後再處理的：抖色、網點、孔版
vec3 post(int m,vec3 T,vec3 c,vec3 c2){float L=lumi(T);vec2 f=gl_FragCoord.xy;float px=max(1.,floor(uPx));
 vec3 hi=pow(clamp(c*1.25+.04,0.,1.),vec3(.4545));
 if(m==3){vec3 lo=pow(clamp(mix(c2*.06,vec3(.012,.012,.03),.5),0.,1.),vec3(.4545));return mix(lo,hi,step(bayer(floor(f/px))*.9+.04,L*1.25));}
 if(m==4){float g=3.6*px;vec2 r=mat2(.7071,.7071,-.7071,.7071)*f/g;float d=length(fract(r)-.5),s=sqrt(clamp(1.05-L*1.45,0.,1.))*.72;vec3 dk=pow(clamp(mix(c*.12,c2*.25,.35),0.,1.),vec3(.4545));vec3 o=mix(hi,dk,smoothstep(s+.5/g*2.,s-.5/g*2.,d));return L>.86?mix(o,vec3(1.),.8):o;}
 float n=fract(sin(dot(floor(f/px),vec2(12.98,78.23)))*43758.5),n2=fract(sin(dot(floor(f/px+vec2(3.,1.)),vec2(39.3,11.1)))*24634.6);
 vec3 o=vec3(.95,.92,.85);o*=mix(vec3(1.),hi,step(n,.93)*.95);o*=mix(vec3(1.),pow(clamp(c2,0.,1.),vec3(.4545)),step(n2*.75+.12,1.-L*1.25));return o;}
`;
