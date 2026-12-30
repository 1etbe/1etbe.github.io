// 害怕別人嫉妒的心情 · 共用的 shader 片段（光、鏡中鏡、輪子的內壁）
//   尺寸（作品座標，公尺）：輪子的中心高 CY、內側半徑 RM、兩面鏡子各在 z = ±HZ（前面是半透明的玻璃鏡，後面是全反射的鏡子）
export const RM = 2.1, RO = 2.42, HZ = 0.78, SLAB = 0.1, STEP = 0.34, CY = STEP + RO + 0.05;
const f = (x) => x.toFixed(4);
const DIM = `
#ifndef HZ
#define PI2 6.2831853
#define CY ${f(CY)}
#define RM ${f(RM)}
#define HZ ${f(HZ)}
#endif
`;

// sky：世界的天空（world.skyGLSL，已經宣告 uSun、uDay、uDusk 與 skyRaw）
export const lit = (sky) => /* glsl */`
${sky}
${DIM}uniform vec3 uSunL,uEye;uniform vec2 uYaw;uniform float uT,uGl;
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
const vec3 BRASS=vec3(.80,.46,.13),IVORY=vec3(.80,.71,.54),EMER=vec3(.010,.30,.17),BULB=vec3(1.,.70,.34);
vec3 sunCol(){float low=1.-smoothstep(.02,.45,uSunL.y);return vec3(1.,.93-.36*low,.82-.52*low)*smoothstep(-.05,.12,uSunL.y);}
vec3 ambient(vec3 N){vec3 sky=mix(vec3(.030,.038,.080),vec3(.42,.49,.58),uDay)+vec3(.13,.07,.03)*uDusk;vec3 gr=mix(vec3(.020,.018,.018),vec3(.17,.18,.11),uDay);return mix(gr,sky,N.y*.5+.5);}
// 反光看到什麼：上面是世界的天空，下面是草地
vec3 env(vec3 R){vec3 g=mix(vec3(.018,.02,.022),vec3(.13,.17,.075),uDay)+vec3(.05,.025,.01)*uDusk;float k=smoothstep(-.10,.06,R.y);if(k<=0.)return g;
 return mix(g,skyRaw(vec3(R.x*uYaw.x+R.z*uYaw.y,max(R.y,.004),R.z*uYaw.x-R.x*uYaw.y)),k);}
vec3 tone(vec3 c){c*=1.12;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
float lampK(){return mix(1.3,.85,uDay);}                                   // 燈泡：夜裡亮一點
vec3 bulbLight(vec3 N){return BULB*lampK()*(.34+.30*abs(N.z)+.16*N.y);}     // 輪子裡面的東西：被一整圈燈泡照著
float att(float k){return pow(.80,k);}                                      // 每多反射一次就暗一點
`;

// 輪子的內壁：橫桿、燈泡、一小片一小片的鏡子。ph 繞輪子的角度（已經扣掉轉了多少）、z 前後、fa 這個像素蓋住多大（繞圈方向、前後方向）——太小就換成平均色，不會閃
export const WALL = /* glsl */`
vec3 wall(float ph,float z,vec2 fa){
 float s=ph/PI2*40.,dr=(.5-abs(fract(s)-.5))*PI2*RM/40.,w=max(fa.x,.002),ru=mix(smoothstep(.026+w,.026-w,dr),.16,smoothstep(.09,.3,fa.x));
 vec2 q=vec2((fract(ph/PI2*20.+.25)-.5)*PI2*RM/20.,abs(z)-.56);float db=length(q),wb=max(max(fa.x,fa.y),.003),av=smoothstep(.10,.36,wb);
 float core=mix(smoothstep(.058+wb,.058-wb,db),.03,av),glow=mix(exp(-db*db*34.)*.62+exp(-db*4.4)*.32,.16,av);
 vec3 c=vec3(.006,.020,.016)*(.5+1.2*fract(s))+BULB*glow*glow*.55*lampK();
 c=mix(c,BRASS*(.05+.95*glow*lampK())*(.65+.5*smoothstep(.02,.0,dr)),ru);
 c=mix(c,BRASS*(.10+.7*glow),smoothstep(.055,.035,HZ-abs(z))*(1.-av));
 return c+BULB*core*2.8*lampK();}
`;

// 鏡中鏡：兩面平行的鏡子之間，每樣東西都有無數個像，一個比一個遠。這裡直接把東西多畫幾次（第 k 個像前後翻轉、往後退 2·HZ·k），
// 只留下「從眼睛看過去會穿過後面那面鏡子」的部分，深度寫成鏡子的深度——像在鏡子裡，不會被後面真正的東西擋住，也不會跑出來。
export const IMG_VS = /* glsl */`${DIM}varying float vK;
vec3 refl(vec3 p,float k){return vec3(p.xy,(mod(k,2.)<.5?p.z:-p.z)-2.*HZ*k);}
vec3 reflN(vec3 n,float k){return vec3(n.xy,mod(k,2.)<.5?n.z:-n.z);}
`;
export const IMG_FS = /* glsl */`
varying float vK;uniform mat4 modelViewMatrix,projectionMatrix;
void gate(vec3 p){
 if(vK<.5){gl_FragDepth=gl_FragCoord.z;return;}
 if(vK>1.5&&uGl<.01)discard;                                                // 前面的玻璃破了：只剩後面那面鏡子裡的一個像
 vec3 d=p-uEye;float t=(-HZ-uEye.z)/d.z;vec3 q=uEye+d*t;if(t<=0.||t>=1.||length(q.xy-vec2(0.,CY))>RM)discard;
 float sd=length(p-q);q=mix(q,uEye,(.006+.10*exp(-sd*.22))/max(length(q-uEye),.2));vec4 c=projectionMatrix*(modelViewMatrix*vec4(q,1.));gl_FragDepth=c.z/c.w*.5+.5;}
float seen(){return vK<.5?1.:att(vK)*(vK>1.5?uGl:1.);}
`;

// 玻璃上的裂痕：每一下是一個 (x, y, 大小, 亂數)
export const CRACK = /* glsl */`
uniform vec4 uHit[4];
float cracks(vec2 p,float fw){float a=0.;for(int i=0;i<4;i++){vec4 h=uHit[i];if(h.z<=.001)continue;vec2 q=p-h.xy;float r=length(q),R=h.z;if(r>R*1.05)continue;
 float n=17.,th=atan(q.y,q.x)/PI2*n+(vn(vec3(q*2.6,h.w))-.5)*.9*smoothstep(.1,.9,r),id=floor(th),fr=fract(th)-.5,o=(h1(vec3(id,h.w,2.))-.5)*.55,L=R*(.38+.66*h1(vec3(id,h.w,5.)));
 float w=fw*.55+.0030*(1.-r/R)*(1.-r/R),dl=abs(fr-o)*PI2/n*r;a=max(a,smoothstep(w+fw,w-fw*.2,dl)*smoothstep(L,L*.55,r));
 float g=log2(max(r*(1.+.22*abs(fr-o)),.02)/.05)*1.6+h1(vec3(id,h.w,8.))*.22,gi=floor(g),dg=abs(fract(g)-.5)*r/1.6*.69,on=step(.36,h1(vec3(id,gi,h.w)))*step(r,L*.8);a=max(a,smoothstep(w+fw,w-fw*.2,dg)*on*.7);
 a=max(a,smoothstep(.05*min(R,1.)+.01,.0,r)*(.35+.65*vn(vec3(q*70.,1.))));}
 return a;}
`;
