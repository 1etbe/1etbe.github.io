// 害怕別人嫉妒的心情 · 本體（不碰 DOM 介面）：一個鏡子做的倉鼠輪（「輪鏡」），一個人在裡面一直跑；外面五盞像眼睛的探照燈，射出來的是黑色的光
//   const s = createEnvy(THREE, { scale, world })（只在世界裡用，這件沒有獨立頁）
//   s.group：放進場景（作品座標：地面 y = 0、玻璃朝 +z；人約 1.65 高、輪子中心 CY、最高約 6.9）
//   每幀 s.update(dt, camera)；遠看只要 s.look(camera)；s.setDetail(0–2) 遠近分級；s.setLight(sun（作品座標）, uScale)
//   s.show() 展示一下自己；s.butt() 一頭撞；s.hammer([x, y]?) 榔頭敲一下（敲夠了會破）；s.stare(k) 某一盞燈看過來；s.pick(raycaster)；s.say 目前的句子（原文）；s.events 這一幀的聲音事件
//
// 設計（風格詞：Art Deco 為主，混 Op Art）
//   Art Deco：黑漆、黃銅、象牙白、祖母綠（嫉妒的綠眼睛）；放射的扇形、退縮的小摩天樓、化妝鏡的燈泡、首映會的探照燈。
//     他的「鋒芒」就是一把放射的金色扇子，想展示時打開、被看到時收起來。
//   Op Art：黑色的光是黑白條紋，掃過身體時像掃描器；鏡中鏡是一圈又一圈往裡縮的輪子。
//   鏡中鏡是真的光學：前面的玻璃半透明、後面的鏡子全反射，中間的東西就有無數個像（做法見 glsl.js）。牆是用算的，沒有次數上限；人和扇子把前幾個像多畫幾次，
//     每個像比前一個慢一點點（「讓他人也想跟著模仿」）。其中一個像不跑，站著看你（「反射出我害怕的樣子」）。
//   原文最後是「我想」撞破——他自己撞，玻璃裂了又長回來；要有人在外面幫他敲，才真的會破。破了以後鏡中鏡消失，後面的鏡子只剩一個他，和他身後的天空。
import { figure, BODY_COLOR, joints } from '../../stickman.js?v=__BUILD__';
import { lit, WALL, IMG_VS, IMG_FS, CRACK, RM, HZ, CY, STEP } from './glsl.js?v=__BUILD__';
import { solidGeometry, lampGeometry, hammerGeometry, shardGeometry, LAMPS, ANCHORS, NBULB } from './build.js?v=__BUILD__';

export const VIEWS = {
  all: (portrait) => (portrait ? { t: [0, 3.0, 0.6], p: [-2.6, 4.4, 26.5] } : { t: [0, 3.05, 0.4], p: [-3.0, 2.9, 11.9] }),
  list: [
    { n: '鏡中鏡', t: [0.12, 2.45, -2.0], p: [0.55, 2.75, 5.0] },
    { n: '腳步', t: [0.1, 1.5, 0], p: [-1.7, 1.35, 3.7] },
    { n: '別人的目光', t: [0.2, 2.2, 0], p: [5.0, 5.55, 4.0] },
    { n: '背面', t: [0, 3.0, -0.9], p: [4.2, 3.6, -9.6] },
  ],
};
// 一輪的時間軸（秒），照原文的順序
const T = { chain: 3.4, two: 6.4, mirror: 8.4, ghost: 10.2, run: 13.0, still: 15.0, wheel: 16.6, gaze: 18.6, aim: 20.8, scan: 23.0, envy: 24.8, win: 27.8, pain: 29.8, stuck: 32.4, fold: 34.6, word: 37.0, butt: 40.4, hit: 41.9, end: 45.5 };
const ENVY = ['有時是被嫉妒我的吸引力', '有時是被嫉妒我的能力', '音樂才華', '我的形象', '我跟他人的關係'];   // 對應五盞燈
const NEED = 4;                                          // 敲幾下會破
const OUT = { turn: 0.5, go: 1.1, there: 3.1, back: 12.4, home: 14.6, grow: 14.4, end: 16.2 };   // 破了之後（秒）：轉身、走出來、站住、走回去、回到輪子裡、玻璃長回來
const FLOOR = CY - RM + 0.03;                            // 他踩的高度（橫桿的上緣）
const ANK = 0.063, L1 = 0.3915, L2 = 0.3285, HIPX = 0.0855;                             // 腳踝高、大腿長、小腿長（到腳踝）

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export function createEnvy(THREE, opts = {}) {
  const V3 = THREE.Vector3, V4 = THREE.Vector4, scale = opts.scale ?? 1, world = opts.world;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const group = new THREE.Group(); group.scale.setScalar(scale);
  const trash = [], track = (o) => { trash.push(o); return o; }, r = mulberry(25), events = [], ev = (k, p, o) => events.push({ k, p, ...o });
  const KM = phone ? 4 : 9, ROWS = KM + 1;                                             // 鏡子裡畫幾個像
  const arr = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const bones = new Float32Array(33 * ROWS * 4), boneT = track(new THREE.DataTexture(bones, 33, ROWS, THREE.RGBAFormat, THREE.FloatType)); boneT.needsUpdate = true;
  const U = {
    uSun: world.shared.uSun, uDay: world.shared.uDay, uDusk: world.shared.uDusk,
    uSunL: { value: new V3(0.3, 0.8, 0.5) }, uEye: { value: new V3(0, 3, 14) }, uYaw: { value: new THREE.Vector2(1, 0) }, uT: { value: 0 }, uScale: { value: 800 },
    uGl: { value: 1 }, uGrow: { value: 1 }, uRot: { value: 0 }, uPulse: { value: -99 }, uBone: { value: boneT },
    uFan: { value: arr(10, () => 0) }, uFanS: { value: 1 }, uScan: { value: new V4(1.6, 0, 0, 0) }, uGhost: { value: new THREE.Vector2(3, 0) },
    uHit: { value: arr(4, () => new V4()) }, uX: { value: arr(5, () => new V3()) },
    uLP: { value: LAMPS.map((p) => new V3(...p)) }, uLA: { value: LAMPS.map(() => new V4(0, 0.2, 0.2, 0)) }, uTG: { value: LAMPS.map(() => new V4(0, 1.6, 0, 0)) }, uBS: { value: LAMPS.map(() => new THREE.Vector2(0.05, 0.05)) },
    uCh: { value: 0 }, uSag: { value: 0.5 }, uCA: { value: ANCHORS.map(([x, y]) => new V3(x, y, -HZ + 0.07)) }, uCR: { value: arr(4, () => new V4()) },
    uHead: { value: new V3() }, uSay: { value: -1 }, uBrk: { value: -1 },
  };
  const J = joints(); [[13, 5], [14, 6], [11, 9], [12, 10]].forEach(([j, b], i) => U.uCR.value[i].set(J[j][0], J[j][1] + (i < 2 ? 0.05 : 0.02), J[j][2], b));   // 鏈子另一端扣在哪裡（手腕、腳踝）
  const LIT = lit(world.skyGLSL);
  const mat = (vs, fs, o = {}, u = {}) => track(new THREE.ShaderMaterial({ uniforms: { ...U, ...u }, vertexShader: vs, fragmentShader: fs, ...o }));
  const none = () => {}, SPH = new THREE.Sphere(new V3(0, 3.2, 0.9), 6.5);
  const add = (geo, m, o = {}) => { const x = new (o.points ? THREE.Points : THREE.Mesh)(track(geo), m); delete o.points; geo.boundingSphere = geo.boundingSphere || SPH.clone(); Object.assign(x, o); group.add(x); return x; };
  const inst = (base, attrs) => { const g = new THREE.InstancedBufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); let n = 0; for (const k in attrs) { const [a, s] = attrs[k]; g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), s)); n = a.length / s; } g.instanceCount = n; g.boundingSphere = SPH.clone(); return g; };
  const PMA = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };   // 可以同時變暗又發光

  // ── 不會變形的全部（輪子在 shader 裡轉）：一次繪製 ──
  const SOLID_VS = `attribute vec3 aM;varying vec3 vP,vN,vQ,vM;uniform float uRot;uniform mat4 matL;${LIT}
    void main(){vec3 p=position,n=normal;vQ=p;vM=aM;if(aM.y>.5){float c=cos(uRot),s=sin(uRot);mat2 m=mat2(c,s,-s,c);p.xy=m*(p.xy-vec2(0.,CY))+vec2(0.,CY);n.xy=m*n.xy;}
     vP=(matL*vec4(p,1.)).xyz;vN=mat3(matL)*n;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`;
  const SOLID_FS = `varying vec3 vP,vN,vQ,vM;uniform vec4 uLA[5];uniform float uFan[10];${LIT}${WALL}
    // 地台：一片疊一片的扇形
    vec3 fans(vec2 p,float fw){p/=.62;vec3 c=vec3(.02);float d=2.;vec2 o=vec2(0.);for(int i=0;i<3;i++){float j=ceil((p.y-1.)*2.)+float(i),ox=mod(j,2.);vec2 k=vec2(round((p.x-ox)*.5)*2.+ox,j*.5);d=length(p-k);o=p-k;if(d<1.)break;}
     float w=fw/.62,rg=d*4.,ln=smoothstep(.035+w*1.5,.035-w*.5,abs(fract(rg+.5)-.5)/4.),a=atan(o.x,o.y)*5.1,ry=smoothstep(.02+w,.02-w,abs(fract(a+.5)-.5)/5.1*d)*step(.5,d)*step(d,.75);
     float far=smoothstep(.035,.15,w);c=mix(mix(vec3(.016,.017,.020),vec3(.012,.075,.050),step(.25,d)*step(d,.5)),IVORY*.42,step(.75,d)*.55);c=mix(c,vec3(.040,.048,.040),far);return mix(c,BRASS*.62,max(ln,ry)*(1.-far));}
    void main(){int m=int(vM.x+.5);vec3 p=vP,q=vQ,N=normalize(vN),V=normalize(uEye-p);float fw=length(fwidth(p));vec2 qc=q.xy-vec2(0.,CY);float rr=length(qc);
     if(m==5){float ph=atan(qc.y,qc.x);vec3 c=wall(ph,q.z,vec2(length(fwidth(q.xy)),fwidth(q.z)));c+=c*sunCol()*max(dot(N,uSunL),0.)*1.5+BRASS*uFan[0]*.02;gl_FragColor=vec4(tone(c),1.);return;}
     if(m==4){vec3 c=BULB*(1.5+1.5*pow(max(dot(N,V),0.),1.5))*lampK()*1.35;gl_FragColor=vec4(tone(c),1.);return;}
     vec3 c=vec3(.012,.012,.015);float metal=0.,gl=.9,F0=.05,glow=0.;
     if(m==1){c=BRASS;metal=1.;}
     else if(m==7){vec3 t=normalize(vec3(N.z,0.,-N.x)+1e-5);float u=dot(q,t),k=(1.-smoothstep(.02,.07,fw))*step(abs(N.y),.5),x=fract(u*12.+.5)-.5;N=normalize(N+t*x*1.5*k);c=mix(vec3(.013,.013,.016),vec3(.010,.055,.040),.35);}   // 直的凹槽
     else if(m==11){float a=atan(qc.y,qc.x)*56.,k=1.-smoothstep(.02,.07,fw),x=fract(a)-.5;vec3 t=vec3(-qc.y,qc.x,0.)/rr;if(abs(N.z)>.5)N=normalize(N+t*x*1.5*k);c=mix(c,BRASS*.5,smoothstep(.012+fw,.012,abs(rr-2.77))*.8);}
     else if(m==9){float s=atan(qc.y,qc.x)/PI2*48.,t=(rr-2.2)/.15,tr=abs(fract(s)-.5)*2.,w=fw*5.;float z=smoothstep(-w,w,tr-t)*step(.5,abs(N.z));c=mix(c,BRASS,mix(z,.5,smoothstep(.06,.2,fw)));metal=z;}   // 前框：黃銅的尖角
     else if(m==8){vec2 d=q.xy-vec2(0.,CY-.95);float R=length(d),a=atan(d.x,max(d.y,-9.)),s=a/PI2*36.,w=fw*1.3,b=step(.5,fract(s*.5)),ln=smoothstep(.02+w,.02,abs(fract(s+.5)-.5)/36.*PI2*R);c=mix(vec3(.014,.014,.018),EMER*.42,b);   // 背面：日出
       if(d.y<0.){float y=fract(d.y*5.);c=mix(vec3(.014,.014,.018),BRASS*.5,step(.72,y));ln=0.;metal=step(.72,y);}
       float sun=smoothstep(w,-w,R-.52)*step(0.,d.y),edge=smoothstep(w,-w,abs(R-.62)-.02)*step(0.,d.y)+smoothstep(w,-w,abs(rr-1.86)-.025)+smoothstep(.012+w,.012,abs(d.y))+smoothstep(w,-w,abs(R-1.45)-.012)*step(0.,d.y);float br=clamp(max(max(sun,edge),ln),0.,1.);c=mix(c,BRASS,br);metal=max(metal,br);}
     else if(m==6){if(N.y>.5){c=fans(q.xz-vec2(0.,1.),fw);gl=.55;vec3 e=q.y>.3?vec3(2.95,1.6,.55):q.y>.15?vec3(3.1,1.75,.55):vec3(5.5,2.9,1.);float n=q.y>.15?4.:3.,d=(1.-pow(pow(abs(q.x)/e.x,n)+pow(abs(q.z-e.z)/e.y,n),1./n))*e.y;c=mix(c,vec3(.018,.020,.022),smoothstep(.17+fw,.17-fw,d));c=mix(c,BRASS*.8,smoothstep(fw,-fw,abs(d-.15)-.016));}/* 每一階的邊：一條黑、一條黃銅 */else{c=mix(vec3(.016),BRASS*.6,step(.5,fract(q.y*12.)));}}
     else if(m==10){c=BRASS;metal=1.;vec4 L=uLA[int(vM.z+.5)];glow=.08+.85*L.w;}
     vec3 R=reflect(-V,N),e=env(R);float f=F0+(1.-F0)*pow(1.-max(dot(N,V),0.),5.),dif=max(dot(N,uSunL),0.);
     vec3 col=c*(1.-metal*.75)*(ambient(N)+sunCol()*dif*1.25)+mix(e*f*gl,e*c*mix(1.2,.74,uDay),metal)+sunCol()*pow(max(dot(R,uSunL),0.),metal>.5?26.:90.)*mix(.8*gl,.9,metal)*mix(vec3(1.),c,metal);
     // 燈泡的光漏到外面來：前框、地台、燈塔朝著輪子的那一面，夜裡看得到
     vec3 l=vec3(clamp(p.x,-1.4,1.4),CY-.3,HZ)-p;float d2=dot(l,l);col+=BULB*(c*.9+.02)*max(dot(N,normalize(l))*.7+.3,0.)*(1.6/(1.4+d2))*lampK()*mix(1.,.35,uDay)*step(-.4,p.z);
     col+=BRASS*glow*mix(1.,.6,uDay);gl_FragColor=vec4(tone(col),1.);}`;
  const solidM = mat(SOLID_VS, SOLID_FS, {}, { matL: { value: new THREE.Matrix4() } });
  const solid = add(solidGeometry(THREE, phone), solidM);

  // ── 後面的鏡子＝鏡中鏡：從這裡往裡面看，是一條無限長、一節一節重複的輪子（用算的，一次繪製，遠看也是它）──
  const mirror = add(new THREE.CircleGeometry(RM, phone ? 48 : 80).translate(0, CY, -HZ), mat(`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec3 vP;uniform float uRot,uPulse,uFan[10];${LIT}${WALL}
    void main(){vec3 d=normalize(vP-uEye);vec2 o=vP.xy-vec2(0.,CY);float a=max(dot(d.xy,d.xy),1e-6),b=dot(o,d.xy),t=(-b+sqrt(max(b*b-a*(dot(o,o)-RM*RM),0.)))/a,zz=t*-d.z/(2.*HZ);
     vec2 h=o+d.xy*t;float k=floor(zz),z=HZ*(2.*fract(zz)-1.),ph=atan(h.y,h.x)-uRot;vec2 fa=vec2(length(fwidth(h)),fwidth(t*d.z));
     vec3 c=wall(ph,z,min(fa,vec2(3.)))*pow(.80,zz+.5)*mix(vec3(1.),vec3(.80,1.,.90),min(zz*.12,1.));
     c+=vec3(.001,.009,.006)*(1.-exp(-zz*.3))+BRASS*uFan[0]*.03*exp(-zz*.5);
     float pu=zz-uPulse;c*=1.+3.2*exp(-pu*pu*2.2)*smoothstep(26.,8.,uPulse);                              // 一道光往裡面跑：一個理由之後還有另一個
     if(uGl<.999){vec3 r=vec3(d.xy,-d.z),s=env(r)*.82;c=mix(k<.5?wall(ph,z,fa)*.62:s,c,uGl);}   // 玻璃破了：不再是無限，只剩一個像和天空
     c+=env(vec3(d.xy,-d.z))*.006;gl_FragColor=vec4(tone(c),1.);}`));

  // ── 前面的玻璃鏡 ──
  const glass = add(new THREE.CircleGeometry(RM, phone ? 48 : 80).translate(0, CY, HZ), mat(`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, `varying vec3 vP;uniform float uGrow;uniform vec3 uX[5];${LIT}${CRACK}
    void main(){vec3 V=normalize(uEye-vP),N=vec3(0.,0.,sign(V.z)),R=reflect(-V,N);vec2 p=vP.xy;float r=length(p-vec2(0.,CY))/RM,fw=length(fwidth(p));
     // 長回來：從邊緣往中間收，像光圈
     float th=atan(p.y-CY,p.x),op=1.-uGrow,ed=r-op*(1.+.05*cos(th*12.))*1.06;if(uGrow<.999&&ed<0.)discard;
     float f=.025+.975*pow(1.-abs(V.z),5.);vec3 c=env(R)*f*.62+sunCol()*pow(max(dot(R,uSunL),0.),240.)*2.2;float a=f*.6+.015;
     float g=(p.x*.8+p.y-CY)*.55+V.x*1.6;g=exp(-pow((g-.35)*5.,2.))+.5*exp(-pow((g-.72)*13.,2.));c+=mix(vec3(.02,.03,.04),vec3(.20,.24,.27),uDay)*g*.10;a+=g*.02;
     float k=cracks(p,fw);c+=k*(vec3(.62,.76,.78)*mix(.40,.9,uDay)+BULB*.12);a+=k*.7;
     if(uGrow<.999){float e=exp(-ed*ed*900.);c+=(BULB+vec3(.1,.5,.35))*e*1.4;a+=e*.6;}
     // 黑色的光穿過去的地方：一圈一圈的黑
     for(int i=0;i<5;i++){float s=uX[i].z;if(s<=.01)continue;float d=length(p-uX[i].xy);float w=smoothstep(.62,.05,d)*s,q=smoothstep(-.25,.25,sin(d*75.-uT*7.));a=mix(a,max(a,.82*q),w);c*=1.-w*q*.9;c+=vec3(.05,.012,.15)*w*(1.-q)*mix(.35,.16,uDay);}
     gl_FragColor=vec4(tone(c),min(a,1.));}`, PMA), { renderOrder: 5 });

  // ── 他：公版火柴人，象牙白的晚宴短外套。骨頭每幀在 CPU 算（每個像各一組），寫進一張小貼圖 ──
  const PAL = [BODY_COLOR, '#efe6d0', '#e9dfc6', '#f7f2e6', '#d8ccb0', '#1b1a1e', '#c9a25a', '#0d6b47'].map((c) => new THREE.Color(c));
  const BONE = `uniform sampler2D uBone;mat4 bone(float b,float k){ivec2 i=ivec2(int(b+.5)*3,int(k+.5));vec4 x=texelFetch(uBone,i,0),y=texelFetch(uBone,i+ivec2(1,0),0),z=texelFetch(uBone,i+ivec2(2,0),0);return mat4(x.x,y.x,z.x,0.,x.y,y.y,z.y,0.,x.z,y.z,z.z,0.,x.w,y.w,z.w,1.);}`;
  const manM = mat(`attribute float aM,aI;attribute vec4 aBo;varying vec3 vP,vN,vR,vNr;varying float vM,vA;${IMG_VS}${BONE}
    void main(){mat4 m=bone(aBo.x,aI)*(1.-aBo.z/255.)+bone(aBo.y,aI)*(aBo.z/255.);vec3 p=(m*vec4(position,1.)).xyz,n=normalize(mat3(m)*normal);vR=position;vM=aM;vA=aBo.w/255.;vK=aI;vNr=n;vP=refl(p,aI);vN=reflN(n,aI);gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`, `varying vec3 vP,vN,vR,vNr;varying float vM,vA;uniform vec3 uPal[8];uniform vec4 uScan;uniform vec2 uGhost;uniform float uFan[10];${LIT}${IMG_FS}
    void main(){gate(vP);int m=int(vM+.5);vec3 N=normalize(vN),V=normalize(uEye-vP),Nr=normalize(vNr);if(dot(N,V)<0.){N=-N;Nr=-Nr;}vec3 c=uPal[m];float gl=m==0?.55:.16,q=vR.y,ax=abs(vR.x);
     // 短外套的正面：襯衫、緞面翻領、兩顆扣子
     if(m==2&&vR.z>.03&&ax<.12){float v=(q-.86)*.20,e=.0016;float sh=smoothstep(v+e,v-e,ax)*step(.86,q);c=mix(c,uPal[3],sh);float lp=smoothstep(v+.036,v+.034,ax)*smoothstep(v-e,v+e,ax)*step(.87,q);c=mix(c,vec3(.62,.55,.40),lp);c=mix(c,vec3(.10),smoothstep(.0028,.0012,abs(ax-v-.036))*step(.87,q)*.35);if(ax<.007&&fract(q*13.)<.18&&sh>.5)c=vec3(.03);if(abs(ax-.045)<.009&&abs(fract((q-.80)*22.)-.5)<.2&&q<.88)c=BRASS;}
     float gh=vK>.5?uGhost.y*(1.-step(.5,abs(vK-uGhost.x))):0.;c=mix(c,vec3(.006),gh);gl=mix(gl,.9,gh);   // 不跑的那一個：全黑
     vec3 L=ambient(Nr)*.42*vA+bulbLight(Nr)*1.05*vA+sunCol()*max(dot(Nr,uSunL),0.)*.75+BRASS*uFan[0]*.16*(.5-.5*Nr.z+.3);
     // 站到輪子外面以後，就是外面的光
     L=mix(L,ambient(Nr)*1.05*vA+sunCol()*max(dot(Nr,uSunL),0.)*1.2+bulbLight(Nr)*.25,smoothstep(HZ-.1,HZ+.4,vK<.5?vP.z:0.));
     float fr=pow(1.-max(dot(N,V),0.),3.);vec3 R=reflect(-V,N);vec3 col=c*L+(BULB*lampK()*(pow(max(R.y*.6+R.z*.5,0.),10.)*.55+fr*.35)+ambient(Nr)*fr*.4)*gl;
     col+=gh*vec3(.02,.55,.32)*fr*1.5;if(vK>.5)col*=1.-.90*uGhost.y*(1.-gh);   // 其他的像暗下去
     // 黑色的光掃過去：黑白條紋，慢慢才褪掉
     float y=vP.y,dy=abs(y-uScan.x),st=smoothstep(-.35,.35,sin((y+Nr.z*.035)*118.)),tr=uScan.z*exp(-dy*1.5),bd=uScan.y*smoothstep(.085,.05,dy);col=mix(col,vec3(1.,.96,.88)*(.20+.55*dot(L,vec3(.33))),tr*.85*st);col=mix(col,vec3(.002),max(tr*(1.-st),bd));
     gl_FragColor=vec4(tone(col*seen()),1.);}`, { side: THREE.DoubleSide }, { uPal: { value: PAL } });
  const manG = (lo, k0, k1) => { const { geo } = figure(THREE, 'dinner', lo), g = inst(geo, { aI: [arr(k1 - k0 + 1, (i) => k0 + i), 1] }); return g; };
  const man = add(manG(phone ? 1 : 0, 0, 0), manM, { raycast: none }), others = add(manG(1, 1, KM), manM, { raycast: none });

  // ── 鋒芒：一把放射的扇子，每一根都是有稜的刀刃 ──
  const NB = 29, blades = (() => {
    const g = new THREE.BufferGeometry(), P = [[-1, 0, 0], [0, 0, 0.6], [1, 0, 0], [-1, 0.3, 0], [0, 0.3, 1], [1, 0.3, 0], [0, 1, 0]]; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4, 3, 4, 6, 4, 5, 6].flatMap((i) => P[i]), 3));
    const I = []; for (let k = 0; k <= KM; k++) for (let i = 0; i < NB; i++) { const a = (205 - i * 230 / (NB - 1)) * Math.PI / 180, j = Math.abs(i - 14); let L = j % 4 === 0 ? 1.5 : j % 2 ? 0.86 : 1.16; const cy = FLOOR + 1.2 - CY, b = cy * Math.sin(a), lim = -b + Math.sqrt(b * b - cy * cy + (RM - 0.1) ** 2) - 0.3; L = Math.min(L, lim); I.push(a, L, i / (NB - 1), k); }
    return add(inst(g, { aI: [I, 4] }), mat(`attribute vec4 aI;varying vec3 vP;varying vec4 vB;varying float vS;uniform float uFan[10],uFanS;${IMG_VS}${BONE}
      void main(){float k=aI.w,f=uFan[int(k+.5)],o=smoothstep(0.,1.,clamp(f*1.7-(1.-aI.z)*.7,0.,1.)),a=mix(3.578,aI.x,o),L=aI.y*mix(.10,1.,smoothstep(0.,1.,f))*mix(1.,uFanS,o),r0=mix(.06,.30,smoothstep(0.,.6,f));
       vec3 c=(bone(1.,k)*vec4(0.,1.18,0.,1.)).xyz;float w=mix(.05,.034,o);vec2 d=vec2(cos(a),sin(a)),n=vec2(-d.y,d.x);
       vec3 p=vec3(c.xy+d*(r0+position.y*L)+n*position.x*w*(position.y>.9?0.:position.y>.2?1.:.55),c.z-.24-.08*aI.z*(1.-o)+position.z*.022);
       vS=position.x*2.;vB=vec4(position.y,f,o,p.y);vK=k;vP=refl(p,k);gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);if(f<.02)gl_Position=vec4(2.,2.,2.,1.);}`, `varying vec3 vP;varying vec4 vB;varying float vS;uniform vec4 uScan;uniform vec2 uGhost;${LIT}${IMG_FS}
      void main(){gate(vP);vec3 N=normalize(cross(dFdx(vP),dFdy(vP))),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N);float e=vB.x;
       vec3 col=BRASS*(ambient(N)*.5+bulbLight(N)*.9+sunCol()*max(dot(N,uSunL),0.)*.9)+BRASS*env(R)*.35+BULB*pow(max(R.z*.7+R.y*.5,0.),8.)*.8*lampK();
       col+=mix(BRASS,vec3(1.,.80,.42),e*e)*vB.y*vB.z*(.14+.95*e*e)*mix(1.,.8,uDay);                            // 越到尖端越亮
       float y=vB.w,dy=abs(y-uScan.x);col=mix(col,vec3(.003),max(uScan.y*smoothstep(.11,.07,dy),uScan.z*.92*smoothstep(-.3,.3,sin(y*118.))*exp(-dy*.8)));
       gl_FragColor=vec4(tone(col*seen()*(vK>.5?.55-.45*uGhost.y:1.)),1.);}`, { side: THREE.DoubleSide }), { raycast: none });
  })();

  // ── 牽鎖：從後面的鏡子扣到手腕與腳踝。每一節是一片面向鏡頭的小方片，環的立體感是算出來的 ──
  const NL = 34, KC = phone ? 1 : 3, chains = (() => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const I = []; for (let k = 0; k <= KC; k++) for (let c = 0; c < 4; c++) for (let i = 0; i < NL; i++) I.push(c, i, k);
    return add(inst(g, { aI: [I, 3] }), mat(`attribute vec3 aI;varying vec3 vP;varying vec2 vU;varying float vO;uniform vec3 uCA[4];uniform vec4 uCR[4];uniform float uCh,uSag;${LIT}${IMG_VS}${BONE}
      vec3 at(int c,vec3 b,float t){vec3 p=mix(uCA[c],b,t);float s=t*(1.-t)*4.;p.y-=uSag*s*(c<2?1.:.35);p.z+=uSag*s*.25;p.x+=sin(uT*2.1+float(c)*2.+t*5.)*.02*s;float x=clamp(p.x,-2.,2.);p.y=max(p.y,CY-sqrt(max((RM-.09)*(RM-.09)-x*x,0.)));return p;}
      void main(){int c=int(aI.x+.5);float t=(aI.y+.5)/${NL}.;vec4 q=uCR[c];vec3 b=(bone(q.w,aI.z)*vec4(q.xyz,1.)).xyz,p=at(c,b,t),d=normalize(at(c,b,t+.01)-at(c,b,t-.01));p=refl(p,aI.z);d=reflN(d,aI.z);vec3 S=normalize(cross(d,uEye-p));
       float l=max(length(uCA[c]-b)/${NL}.*.82,.045);vU=position.xy;vO=mod(aI.y,2.);vK=aI.z;vP=p+S*position.x*.036+d*position.y*l;gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);if(t>uCh)gl_Position=vec4(2.,2.,2.,1.);}`, `varying vec3 vP;varying vec2 vU;varying float vO;${LIT}${IMG_FS}
      void main(){vec2 u=vec2(vU.x,vU.y*1.5);float d=length(vec2(u.x,max(abs(u.y)-.72,0.)));d=vO>.5?abs(d-.62)-.26:length(vec2(u.x,max(abs(u.y)-1.05,0.)))-.32;if(d>0.)discard;gate(vP);
       float h=sqrt(clamp(-d*3.6,0.,1.)),s=vO>.5?sign(length(u)-.62):sign(u.x);vec3 col=mix(vec3(.05,.045,.045),BRASS*.55,.35)*(.35+.9*h)*(ambient(vec3(0.,.7,.7))*.6+BULB*.55*lampK())+BULB*pow(h,9.)*.30*lampK();gl_FragColor=vec4(tone(col*seen()),1.);}`, { side: THREE.DoubleSide }), { raycast: none });
  })();

  // ── 燈泡的光暈（加法的小圓點；鏡子裡的前幾個像也有）──
  const KG = phone ? 1 : 3, halo = (() => { const P = [], g = new THREE.BufferGeometry(); for (let k = 0; k <= KG; k++) for (let i = 0; i < NBULB; i++) for (const z of [-0.56, 0.56]) P.push((i + 0.25) / NBULB * TAU, z, k); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    return add(g, mat(`uniform float uRot,uScale;varying vec3 vP;${LIT}${IMG_VS}void main(){float a=position.x+uRot,r=RM-.06;vK=position.z;vP=refl(vec3(cos(a)*r,CY+sin(a)*r,position.y),vK);vec4 m=modelViewMatrix*vec4(vP,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(.52*uScale/max(-m.z,.1),220.);}`, `varying vec3 vP;${LIT}${IMG_FS}
      void main(){vec2 q=gl_PointCoord*2.-1.;float d=dot(q,q);if(d>1.)discard;gate(vP);float a=(exp(-d*5.)-.0067)*mix(.60,.19,uDay)*seen()*(vK<.5?1.:.8);gl_FragColor=vec4(BULB*a,0.);}`, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }), { points: true, renderOrder: 4, raycast: none }); })();

  // ── 被僵固住的話：一圈圈的聲波，從金色的光凍成鐵，掉下去 ──
  const NA = 5, words = (() => { const g = new THREE.BufferGeometry(), P = [], I = [], S = 14; for (let i = 0; i <= S; i++) P.push(i / S * 2 - 1, -1, 0, i / S * 2 - 1, 1, 0); for (let i = 0; i < S; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
    const A = []; for (let k = 0; k <= (phone ? 1 : 2); k++) for (let i = 0; i < NA; i++) A.push(i, k);
    return add(inst(g, { aI: [A, 2] }), mat(`attribute vec2 aI;varying vec3 vP;varying vec3 vW;uniform vec3 uHead;uniform float uSay;${LIT}${IMG_VS}
      void main(){float i=aI.x,t=uSay-.26*i,g=smoothstep(0.,.45,t),r=(.27+.145*i)*mix(.72,1.,g),a=position.x*(.62-.03*i)+.10,tf=max(uSay-2.9-.13*i,0.),w=.021*g;vec2 c=vec2(cos(.10)*r,sin(.10)*r),e=vec2(cos(a),sin(a))*(r+position.y*w)-c;float ro=tf*tf*(mod(i,2.)<.5?1.1:-.9);e=mat2(cos(ro),sin(ro),-sin(ro),cos(ro))*e;
       vec3 p=vec3(uHead.xy+c+e,uHead.z);p.y-=2.3*tf*tf;vW=vec3(smoothstep(1.55+.10*i,1.85+.10*i,uSay),position.y,position.x);vK=aI.y;vP=refl(p,vK);gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);if(t<0.)gl_Position=vec4(2.,2.,2.,1.);}`, `varying vec3 vP,vW;${LIT}${IMG_FS}
      void main(){if(length(vP.xy-vec2(0.,CY))>RM-.03)discard;gate(vP);float b=1.-abs(vW.y),n=vn(vec3(vW.z*9.,vW.y*2.,1.));vec3 g=mix(BRASS,vec3(1.,.74,.34),b)*.85,f=mix(vec3(.09,.10,.115),vec3(.42,.47,.50),smoothstep(.25,.9,b)*.8+smoothstep(.62,.8,n)*.6)*(ambient(vec3(0.,.5,.8))*.8+BULB*.35*lampK()+.12);gl_FragColor=vec4(tone(mix(g,f,vW.x)*seen()),1.);}`, { side: THREE.DoubleSide }), { visible: false, raycast: none }); })();

  // ── 五盞燈（一次繪製）與黑色的光（一次繪製）──
  const lampG = (lv) => track(inst(lampGeometry(THREE, lv), { aI: [[0, 1, 2, 3, 4], 1] })), lampNear = lampG(phone ? 1 : 0), lampFar = lampG(2), lamps = add(lampNear, mat(`attribute vec2 aL;attribute float aI;varying vec3 vP,vN,vQ;varying vec2 vL;varying vec4 vA;uniform vec3 uLP[5];uniform vec4 uLA[5];${LIT}
    void main(){int k=int(aI+.5);vec4 A=uLA[k];vec3 p=position,n=normal;vQ=p;vL=aL;vA=A;float a=aL.x>1.5?mix(.80,.0,A.z):-mix(1.02,.0,A.z);
     if(aL.x>.5&&aL.x<2.5){float c=cos(a),s=sin(a);p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);}
     if(aL.x<2.5||aL.x>3.5){float c=cos(A.y),s=sin(A.y);p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);}
     {float c=cos(A.x),s=sin(A.x);p.xz=vec2(p.x*c+p.z*s,p.z*c-p.x*s);n.xz=vec2(n.x*c+n.z*s,n.z*c-n.x*s);}
     vP=p+uLP[k];vN=n;gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`, `varying vec3 vP,vN,vQ;varying vec2 vL;varying vec4 vA;${LIT}
    void main(){int m=int(vL.y+.5);vec3 N=normalize(vN),V=normalize(uEye-vP);if(!gl_FrontFacing)N=-N;vec3 c=vec3(.013,.013,.016),q=vQ;float metal=0.,gl=.9,em=0.;
     if(m==1){c=BRASS;metal=1.;}
     else if(m==3){float e=smoothstep(.032,.026,abs(q.y))+smoothstep(.006,.0,abs(abs(q.y)-.085)-.006);c=mix(vec3(.012,.020,.018),BRASS,min(e,1.));metal=min(e,1.);}
     else if(m==2){vec3 d=normalize(q);float th=acos(clamp(d.z,-1.,1.)),ph=atan(d.y,d.x),w=max(fwidth(th),.004),pu=.20+.13*vA.w,ir=.66;
       c=IVORY*.95;float s=.5+.5*cos(ph*24.),t=(th-pu)/(ir-pu);vec3 I=mix(vec3(.004,.10,.055),vec3(.03,.52,.27),smoothstep(.35,.65,s+(.5-t)*.5));I=mix(I,BRASS*.8,smoothstep(.05,.0,abs(t-.30))*.8);float in1=smoothstep(ir+w,ir-w,th);em=in1*(.10+.75*vA.w)*(1.-t*.4);
       c=mix(c,I,in1);c=mix(c,vec3(.004,.02,.014),smoothstep(.05+w,.03,abs(th-ir)));float p=smoothstep(pu+w,pu-w,th);c=mix(c,vec3(0.),p);em*=1.-p;gl=.8;}
     vec3 R=reflect(-V,N),e=env(R);float f=.05+.95*pow(1.-max(dot(N,V),0.),5.);
     vec3 col=c*(1.-metal*.75)*(ambient(N)*1.05+sunCol()*max(dot(N,uSunL),0.)*1.2)+mix(e*f*gl,e*c*mix(1.2,.74,uDay),metal)+sunCol()*pow(max(dot(R,uSunL),0.),metal>.5?26.:110.)*.8*mix(vec3(1.),c,metal);
     col+=c*em*mix(2.0,1.0,uDay);vec3 l=vec3(clamp(vP.x,-1.4,1.4),CY,HZ)-vP;col+=BULB*(c*.8+.01)*max(dot(N,normalize(l)),0.)*(1.4/(1.4+dot(l,l)))*lampK()*mix(1.,.3,uDay);
     gl_FragColor=vec4(tone(col),1.);}`, { side: THREE.DoubleSide }), { raycast: none });
  const beams = (() => { const S = phone ? 14 : 22, g = new THREE.PlaneGeometry(1, 1, S, 6).translate(0.5, 0.5, 0); g.deleteAttribute('uv'); g.deleteAttribute('normal');
    return add(inst(g, { aI: [[0, 1, 2, 3, 4], 1] }), mat(`attribute float aI;varying vec3 vP;varying vec4 vB;varying float vF,vD;uniform vec3 uLP[5];uniform vec4 uTG[5];uniform vec2 uBS[5];${LIT}
      void main(){int k=int(aI+.5);vec4 G=uTG[k];vec3 d=normalize(G.xyz-uLP[k]),p0=uLP[k]+d*.33,S=normalize(cross(d,vec3(0.,1.,0.))),Y=cross(S,d);float a=position.x*PI2,t=position.y*1.24,c=cos(a),s=sin(a),w=mix(.085,uBS[k].x,min(t,1.)),h=mix(.085,uBS[k].y,min(t,1.));
       vP=mix(p0,G.xyz,t)+S*c*w+Y*s*h;vec3 n=normalize(S*c/w+Y*s/h);vD=abs(dot(n,normalize(uEye-vP)));vB=vec4(t,c*w,G.w,uBS[k].x);vF=smoothstep(.10,.3,uBS[k].x);gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);if(G.w<.01)gl_Position=vec4(2.,2.,2.,1.);}`, `varying vec3 vP;varying vec4 vB;varying float vF,vD;${LIT}
      void main(){if(vP.z<-HZ+.01||(vP.z<HZ&&length(vP.xy-vec2(0.,CY))>RM-.02))discard;float t=vB.x,en=smoothstep(1.24,1.0,t)*smoothstep(0.,.03,t);
       float ln=smoothstep(-.25,.25,sin(vB.y/mix(.085,vB.w,min(t,1.))*20.+uT*3.)),dash=.80+.20*smoothstep(.0,.3,sin(t*46.-uT*16.));   // 掃描時是一整排黑線
       float a=vB.z*en*mix((.42+.50*smoothstep(.1,.8,vD))*dash,mix(.16,.80,ln),vF);gl_FragColor=vec4(mix(vec3(.30,.10,.62),vec3(.20,.07,.42),uDay)*vB.z*en*pow(1.-vD,3.)*mix(.55,.12,vF)*mix(1.,.45,uDay),a);}`, PMA), { visible: false, renderOrder: 6, raycast: none }); })();

  // ── 榔頭（外面的人拿的）與玻璃碎片 ──
  const hamL = { value: new THREE.Matrix4() }, ham = add(hammerGeometry(THREE), track(new THREE.ShaderMaterial({ uniforms: { ...U, matL: hamL }, vertexShader: SOLID_VS, fragmentShader: SOLID_FS })), { visible: false, raycast: none, matrixAutoUpdate: false, frustumCulled: false });
  const shards = add(shardGeometry(THREE, r), mat(`attribute vec4 aS;varying vec3 vP,vN;varying float vF;uniform float uBrk;${LIT}
    mat3 rot(vec3 a,float t){float c=cos(t),s=sin(t),o=1.-c;return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.x*a.z-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.x*a.z+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c);}
    void main(){vec2 c=aS.xy;float u=aS.z,v=aS.w,y0=CY+c.y,G=7.4,vy=.5+1.6*u+c.y*.35,vz=1.0+2.4*v*v+.5*u,vx=c.x*(.35+.6*u)+(v-.5)*.5;
     float t0=max(uBrk-.05*length(c),0.),z1=HZ+vz*.55,gy=.352,tl=(vy+sqrt(vy*vy+2.*G*(y0-gy)))/G,t=min(t0,tl);vec3 o=vec3(c.x+vx*t,y0+vy*t-.5*G*t*t,HZ+vz*t*.62);if(t0>=tl){float zz=(o.z-.55)/1.6,xx=o.x/2.95;o.y=xx*xx*xx*xx+zz*zz*zz*zz<1.?gy:.112;}
     vec3 ax=normalize(vec3(v-.5,u-.5,.35*(u-v)+.01));mat3 R=rot(ax,t*(2.5+5.*u));vec3 q=vec3(position.xy-c,0.),n=vec3(0.,0.,1.);q=R*q;n=R*n;float s=smoothstep(tl-.08,tl,t0);q=mix(q,vec3(position.x-c.x,.004*u,position.y-c.y),s);n=normalize(mix(n,vec3(0.,1.,0.),s)+1e-4);
     q*=.94*(1.-smoothstep(11.5,13.2,uBrk+u));vF=u;vP=o+q;vN=n;gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`, `varying vec3 vP,vN;varying float vF;${LIT}
    void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;vec3 R=reflect(-V,N);float f=pow(1.-max(dot(N,V),0.),4.);vec3 c=env(R)*mix(.34,.13,uDay)*(1.+2.*f)+sunCol()*pow(max(dot(R,uSunL),0.),90.)*1.6+BULB*pow(max(dot(R,normalize(vec3(0.,CY,0.)-vP)),0.),12.)*.5*lampK()+vec3(.01,.03,.024);float a=.34+.4*f;gl_FragColor=vec4(tone(c),a);}`, PMA), { visible: false, renderOrder: 7, raycast: none });

  // ── 骨頭：兩節 IK 的腿，其他是正向運動學 ──
  const PAR = [-1, 0, 1, 1, 1, 3, 4, 0, 0, 7, 8], LOC = PAR.map((p, i) => (p < 0 ? J[0] : J[i].map((v, a) => v - J[p][a]))), W = arr(11, () => new THREE.Matrix4()), eu = new THREE.Euler(), mL = new THREE.Matrix4(), mR = new THREE.Matrix4(), rx = new Float32Array(11), ry = new Float32Array(11), rz = new Float32Array(11);
  const leg = (i, hipY, lean, f, y) => { const dy = hipY - y, d = clamp(Math.hypot(f, dy), 0.12, L1 + L2 - 0.002), a = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), k = Math.acos(clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1)); rx[7 + i] = -(Math.atan2(f, dy) + a) - lean; rx[9 + i] = Math.PI - k; };
  // 跑步的腳：u＝0 踩下、DUTY 離地、1 又要踩下；回傳 [前後, 離地]
  const DUTY = 0.38, foot = (u, st, lift) => { if (u < DUTY) { const f = lerp(st, -st, u / DUTY); return [f, 0]; } const k = (u - DUTY) / (1 - DUTY), e = k * k * (3 - 2 * k); return [lerp(-st, st, e), lift * Math.sin(Math.PI * Math.pow(k, 0.8)) * (1 - 0.35 * k)]; };
  // o：x y z yaw、lean、run（跑 0–1）、st 步幅、lift 抬腳、ph 步伐、walk 走路、wph、hip、arms：open 張開、back 往後、hold 被鏈子拉住、head 摸頭、point 指著你
  const O = { x: 0, y: FLOOR, z: 0, yaw: Math.PI / 2, lean: 0.1, run: 1, st: 0.3, lift: 0.4, ph: 0, walk: 0, wph: 0, open: 0, back: 0, hold: 0, head: 0, point: 0 };
  function pose(row, o) {
    rx.fill(0); ry.fill(0); rz.fill(0); const uL = o.ph - Math.floor(o.ph), uR = (o.ph + 0.5) % 1, cL = Math.cos(TAU * (uL - 0.02)), run = o.run, still = 1 - run, t = U.uT.value + row * 1.7;
    const hip = lerp(0.768 - 0.008 * Math.abs(o.lean), 0.728 - 0.026 * Math.cos(2 * TAU * (uL - 0.17)), run) - 0.012 * o.walk * Math.abs(Math.sin(o.wph));
    const lp = o.lean * 0.45; rx[0] = lp; rx[1] = o.lean * 0.55 + 0.01 * Math.sin(t * 1.4) * still; ry[0] = -0.10 * cL * run; ry[1] = 0.24 * cL * run; rx[2] = -o.lean * 0.55;
    [uL, uR].forEach((u, i) => { const [f, h] = foot(u, o.st, o.lift), s = i ? -1 : 1, wf = o.walk * 0.24 * Math.sin(o.wph) * s, wh = o.walk * 0.09 * Math.max(0, Math.cos(o.wph) * s); leg(i, hip, lp, lerp(wf, f, run), ANK + lerp(wh, h + f * f * 0.25, run)); });
    const sw = 0.62 * cL * run * (1 - o.hold * 0.8) + 0.30 * o.walk * Math.sin(o.wph) * still;
    for (const [i, s] of [[0, 1], [1, -1]]) {
      let a = s * sw + 0.12 * run, z = 0.24, e = lerp(-0.14, -1.42 - 0.22 * s * cL, run), ez = 0;
      a = lerp(a, 0.42, o.hold); z = lerp(z, 1.02, o.hold); e = lerp(e, -0.62, o.hold);                    // 被鏈子往上、往後拉
      a = lerp(a, 0.72, o.back); z = lerp(z, 0.42, o.back); e = lerp(e, -0.35, o.back);
      a = lerp(a, -0.12, o.open); z = lerp(z, 1.98 + 0.03 * Math.sin(t * 1.1), o.open); e = lerp(e, -0.10, o.open); ez = lerp(ez, 0.16, o.open);
      if (i) { a = lerp(a, -1.05, o.head); z = lerp(z, 0.62, o.head); e = lerp(e, -2.05, o.head); a = lerp(a, -1.52, o.point); z = lerp(z, 0.10, o.point); e = lerp(e, -0.04, o.point); }
      rx[3 + i] = a; rz[3 + i] = s * z; rx[5 + i] = e; rz[5 + i] = s * ez;
    }
    for (let i = 0; i < 11; i++) {
      mL.makeRotationFromEuler(eu.set(rx[i], ry[i], rz[i])); if (i) mL.setPosition(...LOC[i]); else { mL.setPosition(0, hip, 0); mR.makeRotationY(o.yaw).setPosition(o.x, o.y, o.z); mL.premultiply(mR); }
      if (i) W[i].multiplyMatrices(W[PAR[i]], mL); else W[0].copy(mL);
      const m = W[i].elements, j = J[i], k = (row * 33 + i * 3) * 4;
      for (let a = 0; a < 3; a++) { bones[k + a * 4] = m[a]; bones[k + a * 4 + 1] = m[4 + a]; bones[k + a * 4 + 2] = m[8 + a]; bones[k + a * 4 + 3] = m[12 + a] - m[a] * j[0] - m[4 + a] * j[1] - m[8 + a] * j[2]; }
    }
    if (!row) { const m = W[2].elements, h = 0.169; U.uHead.value.set(m[12] + m[4] * h, m[13] + m[5] * h, m[14] + m[6] * h); }
  }

  // ── 一輪 ──
  let clock = 0, cur = 0, say = '', ph = 0, rot = 0, scans = 0, brk = -1, hits = [], hm = null, wph = 0, ttl = 0, own = false, lod = -1, stareT = arr(5, () => 0), showT = 0, stepU = 0, blink = arr(5, (i) => 1 + i * 0.9), px = 0;
  const S = { v: 2.4, fan: 0, tight: 0, face: 0, butt: 0, lean: 0.1, z: 0, out: 0, run: 1, open: 0, head: 0, gh: 0, point: 0, trail: 0 }, fanH = arr(10, () => 0);
  const ease = (o, k, v, rate, dt) => { o[k] += (v - o[k]) * (1 - Math.exp(-dt * rate)); };
  const LINE = [[0, '但我也還是想展示我自己'], [T.chain, '在這方面我為我施加了很多牽鎖'], [T.two, '在一個理由之後總還有另一個'], [T.mirror, '無盡的鏡中鏡'], [T.ghost, '反射出我害怕的樣子'], [T.run, '而在不斷的向前奔跑後'], [T.still, '仍留在原地'], [T.wheel, '宛如倉鼠的輪子'], [T.gaze, '則永遠存在著他人目光'], [T.aim, '黑色的光穿透鏡子描準'], [T.scan, '掃描了我'], [T.envy, 0], [T.win, '我知道我贏了'], [T.pain, '但我感受到了他人的痛苦'], [T.stuck, '這讓我無法自由施展手腳'], [T.fold, '讓我習慣了無限收起自己的鋒芒'], [T.word, '我的言語被永遠僵固住'], [T.butt, '我想一頭撞破']];
  const broken = () => brk >= 0;

  function show() { if (!broken()) { showT = 3.2; ev('open', [0, 2, 0]); } }
  function stare(k) { stareT[k] = 3.4; ev('servo', LAMPS[k]); }
  function butt() { if (broken() || (clock > T.butt - 0.2 && clock < T.hit + 0.5)) return; own = true; clock = T.butt; }
  function addHit(x, y, size, keep) { if (broken()) return; if (hits.length >= 4) hits.shift(); hits.push({ x, y, s: 0, S: size, k: Math.random() * 40, t: 0 }); ttl = keep; ev('crack', [x, y, HZ], { n: hits.length }); if (hits.length >= NEED && keep > 4) shatter(); }
  function hammer(p) { if (broken() || hm) return; if (!p) { const a = r() * TAU, d = 0.35 + r() * 1.0; p = [Math.cos(a) * d, CY + 0.15 + Math.sin(a) * d * 0.8]; } hm = { p, t: 0, hit: false }; ev('swing', [p[0], p[1], HZ + 0.6]); }
  function shatter() { brk = 0; hits.length = 0; U.uGl.value = 0; U.uGrow.value = 0; clock = 0; ev('shatter', [0, CY, HZ]); if (lod > 0) shards.visible = true; }

  function step(dt) {
    const t0 = clock, tb0 = brk, u = U; if (!broken()) clock += dt; else brk += dt;
    const t = clock, hit = (x) => !broken() && t0 < x && t >= x, tb = brk, hitB = (x) => tb0 >= 0 && tb0 < x && tb >= x, inn = (a, b) => t >= a && t < b;
    showT = Math.max(0, showT - dt); const on = !broken();
    // 事件
    if (on) {
      if (t0 === 0) ev('open', [0, 2, 0]); if (hit(T.chain)) ev('chain', [0, 3, 0]); if (hit(T.two)) { u.uPulse.value = -0.5; ev('pulse', [0, CY, -1]); } if (hit(T.mirror + 0.4)) { u.uPulse.value = -0.5; ev('pulse', [0, CY, -1]); }
      if (hit(T.ghost)) { u.uGhost.value.x = 2; ev('ghost', [0, 2, -2]); }
      LAMPS.forEach((p, k) => { if (hit(T.gaze + k * 0.22)) ev('servo', p); if (hit(T.aim + k * 0.16)) ev('lock', p, { i: k }); });
      if (hit(T.scan)) ev('scan', [0, 2, 0]); if (hit(T.win)) ev('win', [0, 2, 0]); if (hit(T.pain)) ev('pain', [0, 4, 2]); if (hit(T.stuck)) ev('chain', [0, 3, 0]); if (hit(T.fold)) ev('close', [0, 2, 0]); if (hit(T.word)) { u.uSay.value = 0; ev('say', [0.6, 2.2, 0]); }
      if (hit(T.hit)) { ev('butt', [0, 1.95, HZ]); addHit(0.02, FLOOR + 1.22, own ? 1.25 : 1.05, own ? 8 : 2.1); }
      if (t >= T.end && !broken()) { clock = 0; cur = (cur + 1) % 5; scans++; own = false; }
    }
    // 速度：跑得快慢、輪子跟著轉。轉身、撞、走出來時停下來
    const facing = on ? inn(T.butt, T.hit + 1.7) : tb < OUT.end - 0.6;
    const want = facing || !on ? 0 : t < T.chain ? 2.0 : t < T.two ? 1.45 : t < T.run ? 1.9 : t < T.gaze ? 3.0 : t < T.win ? 2.35 : t < T.stuck ? 2.6 : 1.1;
    ease(S, 'v', want, facing || !on ? 7 : 2.4, dt); ease(S, 'run', facing || !on ? 0 : 1, facing || !on ? 8 : 5, dt); ease(S, 'face', facing ? 1 : 0, 6, dt);
    const slow = reduce ? 0.55 : 1, P = lerp(0.86, 0.56, ss(1, 3, S.v)); ph += dt / P * slow * (S.run > 0.05 ? 1 : 0); rot += S.v / RM * dt * slow;
    // 人在輪子的底，臉朝 +x：地面往 −x 走，所以輪子（從前面看）是順時針
    u.uRot.value = -(rot % TAU); const st = S.v * P * DUTY * 0.5; const su = Math.floor(ph * 2); if (su !== stepU) { stepU = su; if (S.run > 0.6) ev('step', [0, FLOOR, 0], { v: S.v }); }
    // 鋒芒
    let fan = 0; if (on) fan = t < T.chain ? 0.95 : t < T.two ? 0.42 : t < T.ghost ? 0.34 : t < T.run ? 0.12 : t < T.gaze ? 0.32 : t < T.aim ? 0.5 : t < T.win ? 0.40 : t < T.stuck ? 1 : t < T.fold ? 0.55 : 0; else fan = tb < OUT.go ? 0.1 : tb < OUT.back ? 1 : 0.0;
    if (showT > 0) fan = 1; ease(S, 'fan', fan, fan > S.fan ? 4.2 : 3.0, dt); for (let k = 9; k > 0; k--) fanH[k] += (fanH[k - 1] - fanH[k]) * (1 - Math.exp(-dt * 11)); fanH[0] = S.fan; for (let k = 0; k < 10; k++) u.uFan.value[k] = fanH[k];
    u.uFanS.value = lerp(1, 1.28, S.out);
    // 牽鎖
    const tight = on && (inn(T.chain, T.two) || inn(T.stuck, T.butt)) ? 1 : 0; ease(S, 'tight', tight, 4, dt); const cv = on && t > T.chain ? 1.02 : 0; u.uCh.value += clamp(cv - u.uCh.value, -dt * 2.6, dt * 1.9); u.uSag.value = lerp(0.62, 0.05, S.tight) + 0.03 * Math.sin(u.uT.value * 3) * (1 - S.tight);
    if (u.uPulse.value > -9) u.uPulse.value += dt * 5.2 * (1 + Math.max(0, u.uPulse.value) * 0.25); if (u.uPulse.value > 26) u.uPulse.value = -99;
    // 不跑的那一個
    ease(S, 'gh', on && inn(T.ghost, T.run + 0.6) ? 1 : 0, 5, dt); ease(S, 'point', on && inn(T.ghost + 1.1, T.run + 0.3) ? 1 : 0, 4, dt); u.uGhost.value.y = S.gh;
    // 被僵固住的話
    if (u.uSay.value >= 0) { const s0 = u.uSay.value, s1 = (u.uSay.value += dt); if (s0 < 1.6 && s1 >= 1.6) ev('freeze', [0.8, 2.2, 0]); if (s0 < 3.6 && s1 >= 3.6) ev('drop', [0.8, 1, 0]); if (s1 > 5.4 || !on) u.uSay.value = -1; } words.visible = lod === 2 && u.uSay.value >= 0;
    // 用頭撞：退後、撞上去、彈回來、摸頭
    const hb = on && inn(T.butt, T.hit + 1.9) ? t - T.hit : null; let lean = lerp(0.03, 0.10 + 0.045 * S.v, S.run) - 0.16 * S.tight * S.run, z = 0;
    if (hb !== null) { const wind = ss(-0.95, -0.35, hb) * (1 - ss(-0.24, -0.01, hb)), ram = ss(-0.24, 0, hb) * (1 - ss(0.03, 0.42, hb)), rec = ss(0.05, 0.4, hb) * (1 - ss(1.0, 1.7, hb)); lean = lerp(lean, 0, S.face) - 0.34 * wind + 0.98 * ram - 0.24 * rec; z = -0.32 * wind + 0.055 * ram - 0.24 * rec; ease(S, 'butt', wind + ram > 0.2 ? 1 : 0, 9, dt); ease(S, 'head', hb > 0.35 && hb < 1.45 ? 1 : 0, 8, dt); S.lean = lean; S.z = z; }
    else { ease(S, 'butt', 0, 6, dt); ease(S, 'head', 0, 6, dt); ease(S, 'lean', lean, 6, dt); ease(S, 'z', 0, 5, dt); }
    // 玻璃破了：轉身、跨出來、把鋒芒全部打開；最後自己走回去——鏡子又長回來（「在一個理由之後總還有另一個」）
    let walk = 0, y = FLOOR, zO = 0; if (!on) {
      const go = ss(OUT.go, OUT.there, tb), bk = ss(OUT.back + 0.4, OUT.home, tb), s = go * (1 - bk); zO = 1.72 * s; const e = ss(0.52, 0.78, s); y = lerp(FLOOR, STEP, e) + 0.16 * Math.sin(Math.PI * e); const mv = Math.min(1, Math.abs(zO - px) / Math.max(dt, 1e-3) / 0.7); walk = mv; wph += Math.abs(zO - px) * 5.6; px = zO; S.out = s;
      if (hitB(OUT.there - 0.7)) ev('land', [0, STEP, 1.5]); if (hitB(OUT.there - 0.2)) ev('win', [0, 2, 1.7]); if (hitB(OUT.back - 0.6)) ev('close', [0, 2, 1.7]); if (hitB(OUT.grow)) ev('grow', [0, CY, HZ]);
      ease(S, 'open', tb > OUT.there - 0.5 && tb < OUT.back - 0.4 ? 1 : 0, 3.2, dt); u.uGrow.value = ss(OUT.grow, OUT.end - 0.2, tb); u.uGl.value = ss(OUT.end - 0.7, OUT.end, tb);
      if (tb >= OUT.end) { brk = -1; clock = T.two - 0.001; own = false; u.uGl.value = u.uGrow.value = 1; shards.visible = false; S.out = 0; }
    } else { px = 0; ease(S, 'open', showT > 0 && S.face > 0.5 ? 1 : 0, 4, dt); }
    u.uBrk.value = brk;
    // 姿勢：0 是他，1 以後是鏡子裡的像，每一個都慢一點點；其中一個站著不跑
    const turned = !on && tb > OUT.back && tb < OUT.home + 0.25 ? Math.PI * ss(OUT.back, OUT.back + 0.5, tb) * (1 - ss(OUT.home - 0.05, OUT.home + 0.25, tb)) : 0;
    for (let k = 0; k <= (lod === 2 ? KM : lod ? 2 : 0); k++) { const g = k && k === u.uGhost.value.x ? S.gh : 0, lag = on ? k * 0.085 : 0;
      Object.assign(O, { x: 0, y, z: S.z + zO, yaw: lerp(Math.PI / 2, 0, S.face) + turned, lean: S.lean, run: S.run, st, lift: lerp(0.16, 0.40, ss(0.9, 3, S.v)), ph: ph - lag / P + 40, walk, wph, open: S.open, back: S.butt, hold: S.tight * S.run, head: S.head, point: 0 });
      if (g > 0.01) { O.run *= 1 - g; O.yaw = lerp(O.yaw, k % 2 ? Math.PI : 0, g); O.lean *= 1 - g; O.point = S.point; O.hold *= 1 - g; }   // 奇數的像前後翻轉，所以轉到另一邊才會面對你
      pose(k, O); }
    boneT.needsUpdate = true;
    // 裂痕與榔頭
    if (hits.length) { ttl -= dt; for (const h of hits) h.s += (h.S - h.s) * (1 - Math.exp(-dt * 16)); if (ttl < 0.9) for (const h of hits) h.s = Math.max(0, h.s - dt * 1.6); if (ttl < 0) hits.length = 0; } for (let i = 0; i < 4; i++) { const h = hits[i]; u.uHit.value[i].set(h ? h.x : 0, h ? h.y : 0, h ? h.s : 0, h ? h.k : 0); }
    if (hm) { hm.t += dt; const q = hm.t, a = q < 0.24 ? lerp(0.7, 1.35, ss(0, 0.24, q)) : q < 0.34 ? lerp(1.35, 0, ((q - 0.24) / 0.1) ** 2) : lerp(0, 0.75, ss(0.34, 0.75, q)), k = ss(0, 0.12, q) * (1 - ss(0.55, 0.75, q)); if (!hm.hit && q >= 0.34) { hm.hit = true; ev('hammer', [hm.p[0], hm.p[1], HZ]); addHit(hm.p[0], hm.p[1], 0.95 + 0.2 * hits.length, 9); }
      hamL.value.makeRotationX(a).scale(new V3(k, k, k).addScalar(1e-3)).setPosition(hm.p[0], hm.p[1] - 1, HZ + 0.26); ham.matrix.copy(hamL.value); ham.matrixWorldNeedsUpdate = true; ham.visible = lod > 0; if (q > 0.75) { hm = null; ham.visible = false; } }
    lampsStep(dt, on, t, tb);
    // 目前的句子
    if (on) { let s = LINE[0][1]; for (const [a, l] of LINE) if (t >= a) s = l === 0 ? ENVY[cur] : l; say = hm || (hits.length && ttl > 2.5 && !inn(T.butt, T.hit + 1.2)) ? '或是用榔頭錘破' : s; } else say = tb < OUT.there - 0.4 ? '這個禁錮我的牢籠' : tb < OUT.back ? '但我也還是想展示我自己' : '在一個理由之後總還有另一個';
  }

  // 燈：平常各看各的、眨眼；他一打開鋒芒就轉過來；描準是細細一束，掃描是一整片；他贏了，它們痛得閉起眼睛
  const LS = LAMPS.map((p, i) => ({ g: new V3(p[0] * 0.4, 1, p[2] + 3), w: new V3(), next: i * 0.6, s: 0 })), vT = new V3(), vD = new V3();
  function lampsStep(dt, on, t, tb) {
    const u = U, tm = u.uT.value, scanY = FLOOR + 0.92 + 0.78 * Math.sin((t - T.scan) * 2.1 - 1.4), gz = on && t >= T.gaze && t < T.pain + 0.8, sc = on ? ss(T.scan - 0.35, T.scan + 0.25, t) * (1 - ss(T.win - 0.3, T.win + 0.1, t)) : 0; let any = 0;
    const pain = on ? ss(T.pain - 0.2, T.pain + 0.7, t) * (1 - ss(T.fold + 1.4, T.fold + 2.6, t)) : 0, shut = on ? 0 : ss(OUT.there - 0.6, OUT.there + 0.8, tb) * (1 - ss(OUT.back, OUT.back + 1, tb)), man3 = vD.set(0, FLOOR + 1.1 + (on ? 0 : -0.3 * S.out), S.z + (on ? 0 : 1.72 * S.out));
    LAMPS.forEach((p, k) => {
      const L = LS[k], A = u.uLA.value[k], G = u.uTG.value[k], B = u.uBS.value[k], late = T.gaze + k * 0.22, mine = stareT[k] > 0; stareT[k] = Math.max(0, stareT[k] - dt); const see = mine || (gz && t > late) || showT > 0 || !on;
      if (tm > L.next) { L.next = tm + 2 + 3 * r(); L.w.set((r() - 0.5) * 9, 0.4 + 4 * r(), 2 + 5 * r()); }
      const main = k === cur ? 1 : 0, sy = scanY + (main ? 0 : 0.35 * Math.sin(t * 1.3 + k * 2));
      vT.copy(see ? man3 : L.w); if (see && sc > 0) vT.y = lerp(vT.y, sy, sc); L.g.lerp(vT, 1 - Math.exp(-dt * (see ? (sc > 0.2 ? 9 : 4.2) : 1.6)));
      const dx = L.g.x - p[0], dy = L.g.y - p[1], dz = L.g.z - p[2], yaw = Math.atan2(dx, dz), dd = Math.hypot(dx, dz), droop = Math.max(pain, 0); let dA = yaw - A.x; dA = ((dA + Math.PI) % TAU + TAU) % TAU - Math.PI; A.x += dA; A.y = lerp(-Math.atan2(dy, dd), 0.72 + 0.03 * Math.sin(tm * 17 + k), droop);
      blink[k] -= dt; if (blink[k] < -0.16) blink[k] = 1.6 + 4 * r(); const bl = blink[k] < 0 ? 1 : 0; const lid = Math.max(bl, see ? 0.06 : 0.34, 0.80 * pain, shut); A.z += (lid - A.z) * (1 - Math.exp(-dt * (bl ? 34 : 9)));
      const beam = mine && on ? ss(0, 0.5, 3.4 - stareT[k]) * ss(0, 0.5, stareT[k]) : on ? ss(T.aim + k * 0.16, T.aim + k * 0.16 + 0.5, t) * (1 - ss(T.win - 0.2, T.win + 0.25, t)) : 0; ease(L, 's', beam * (sc > 0.3 && !main ? 0.62 : 1), 12, dt);
      A.w += (Math.max(L.s, see ? 0.25 : 0, main && on && t > T.envy && t < T.win ? 1 : 0) - A.w) * (1 - Math.exp(-dt * 6)); const wide = sc * (main ? 1 : 0.55); B.set(lerp(0.045, 0.50, wide), lerp(0.045, 0.014, wide)); G.set(L.g.x, L.g.y, L.g.z, L.s); any = Math.max(any, L.s);
      const f = (p[2] - HZ) / (p[2] - L.g.z || 1); u.uX.value[k].set(lerp(p[0], L.g.x, f), lerp(p[1], L.g.y, f), L.s * (on ? 1 : 0) * 0.9);
    });
    ease(S, 'trail', sc, sc > S.trail ? 1.6 : 0.8, dt); u.uScan.value.set(scanY, sc, S.trail, 0); beams.visible = lod === 2 && any > 0.01;
  }

  // ── 遠近分級：2 全部；1 沒有光束、光暈、鏈子，鏡子裡只有兩個像；0 只剩輪子、鏡子、燈（三次繪製，不動）──
  function setDetail(l) { if (l === lod) return; lod = l; solid.geometry.setDrawRange(0, l ? Infinity : solid.geometry.userData.farCount); lamps.geometry = l ? lampNear : lampFar; man.visible = others.visible = blades.visible = glass.visible = l > 0; others.geometry.instanceCount = l === 2 ? KM : 2; blades.geometry.instanceCount = NB * (l === 2 ? KM + 1 : 3); chains.visible = halo.visible = l === 2; if (l < 2) words.visible = beams.visible = false; if (!l) ham.visible = false; shards.visible = l > 0 && broken(); }
  const vE = new V3(), look = (camera) => { if (camera) U.uEye.value.copy(group.worldToLocal(vE.copy(camera.position))); };
  function update(dt, camera) { U.uT.value += dt; look(camera); step(dt); }
  setDetail(0); step(0.016); events.length = 0;

  const setLight = (sun, uScale) => { U.uSunL.value.copy(sun); U.uScale.value = uScale * scale; const a = group.rotation.y; U.uYaw.value.set(Math.cos(a), Math.sin(a)); };
  const toWorld = (a) => group.localToWorld(new V3(...a));
  // 點到什麼：燈（當成球）、他（直立的圓柱）、玻璃（哪一點）
  const lr = new THREE.Ray(), im = new THREE.Matrix4(), sp = new THREE.Sphere(new V3(), 0.62), hp = new V3();
  function pick(rc) {
    lr.copy(rc.ray).applyMatrix4(im.copy(group.matrixWorld).invert()); lr.direction.normalize(); const o = lr.origin, d = lr.direction; let best = null; const better = (t, x) => { if (t > 0 && (!best || t < best.t)) best = { t, ...x }; };
    LAMPS.forEach((p, k) => { sp.center.set(...p); if (lr.intersectSphere(sp, hp)) better(hp.distanceTo(o), { kind: 'lamp', k }); });
    { const z = S.z + (broken() ? 1.72 * S.out : 0), y0 = broken() ? lerp(FLOOR, STEP, ss(0.5, 0.8, S.out)) : FLOOR, oz = z - o.z, t = (-o.x * d.x + oz * d.z) / (d.x * d.x + d.z * d.z), y = o.y + d.y * t; if (t > 0 && y > y0 - 0.05 && y < y0 + 1.72 && Math.hypot(o.x + d.x * t, o.z + d.z * t - z) < 0.36 && (o.z > -HZ)) better(t, { kind: 'man' }); }
    if (!broken() && o.z > HZ && d.z < 0) { const t = (HZ - o.z) / d.z, x = o.x + d.x * t, y = o.y + d.y * t; if (Math.hypot(x, y - CY) < RM - 0.05 && (!best || best.kind !== 'man')) better(t, { kind: 'glass', p: [x, y] }); }
    return best;
  }
  return {
    group, scale, reduce, phone, events, update, look, setDetail, setLight, toWorld, pick, show, stare, butt, hammer, U, T,
    begin() { clock = 0; brk = -1; hits.length = 0; hm = null; own = false; showT = 0; px = 0; U.uGl.value = U.uGrow.value = 1; U.uSay.value = -1; U.uCh.value = 0; S.out = S.open = 0; ham.visible = shards.visible = false; },
    get say() { return say; }, get speed() { return S.v; }, get clock() { return clock; }, set clock(v) { clock = v; }, get broken() { return brk; }, set broken(v) { brk = v; }, get cracks() { return hits.length; }, shatter,
    dispose() { for (const o of trash) o.dispose(); group.removeFromParent(); },
  };
}
