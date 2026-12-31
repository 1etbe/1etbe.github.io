// 憤怒的聲音 · 共用的 shader 片段：光、清水混凝土、鐵牆、克拉德尼圖形（鐵板共振時沙子排出來的線）、裂口、燒紅
//   都是同一套座標：壺身中心 (0, 3.25, 0)、半寬 (2.5, 2, 1.8)

// ── 光與雜訊（所有材質共用）──
export const LIT = /* glsl */`
uniform vec3 uSunL,uEye,uGl;uniform float uDay,uDusk,uT,uFlame;
#define PI 3.14159265
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.62+vn(p*2.3+7.)*.38;}
vec3 sunCol(){float low=1.-smoothstep(.02,.45,uSunL.y);return vec3(1.,.93-.36*low,.82-.52*low)*smoothstep(-.05,.12,uSunL.y);}
vec3 ambient(vec3 N){vec3 sky=mix(vec3(.040,.052,.105),vec3(.40,.47,.56),uDay)+vec3(.13,.07,.03)*uDusk;vec3 gr=mix(vec3(.024,.020,.020),vec3(.22,.18,.14),uDay);return mix(gr,sky,N.y*.5+.5);}
vec3 tone(vec3 c){c*=1.12;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
float glowK(){return mix(1.7,1.1,uDay);}   // 自己會亮的東西：夜裡亮一點
vec3 ember(float h){return vec3(1.25*smoothstep(.02,.6,h),1.05*pow(max(h-.26,0.),1.5),1.2*pow(max(h-.66,0.),1.8));}   // 燒紅：暗紅 → 橘 → 黃白
vec3 roomL(vec3 p,vec3 N){vec3 q=vec3(clamp(p.x,-1.2,1.2),3.3,.2)-p;float d=dot(q,q);return uGl*(max(dot(N,normalize(q)),0.)*.75+.25)/(1.+d*.30);}   // 房間裡的光（聲音自己發的光）
vec3 fireL(vec3 p,vec3 N){vec3 q=vec3(clamp(p.x,-1.2,1.2),.75,clamp(p.z,-1.,1.))-p;float d=dot(q,q);return vec3(.16,.42,1.)*uFlame*max(dot(N,normalize(q)),0.)*1.3/(1.+d*2.2);}
`;

// ── 抖動與「轟」：牆往外鼓，腳不動 ──
export const WOB = /* glsl */`
uniform float uBoom,uShake;
// 順便把直的壺身收成下寬上窄（和 body.js 的 taper 同一條）
vec3 wob(vec3 p){vec3 c=(p-vec3(0.,3.25,0.))/vec3(2.5,2.,1.8),a=clamp(c,-1.,1.);
 vec3 b=vec3(cos(a.y*1.4)*cos(a.z*1.4),cos(a.x*1.4)*cos(a.z*1.4),cos(a.x*1.4)*cos(a.y*1.4)),g=smoothstep(vec3(.7),vec3(1.),abs(c))*sign(c);
 float k=smoothstep(1.,2.,p.y),tp=1.07-.2*clamp((p.y-1.25)/4.,0.,1.);p.xz*=tp;p+=k*g*b*(uBoom*vec3(.42,.30,.42)+uShake*.030*sin(uT*vec3(71.,83.,77.)+a.yzx*7.));
 p.xz+=k*uShake*.010*vec2(sin(uT*61.),cos(uT*53.));return p;}
`;

// ── 牆的材質與裂口 ──
export const WALL = /* glsl */`
uniform float uIron,uRes,uMx,uHeat,uCrk,uTear;uniform vec4 uMd;
// 清水混凝土：一排一排的模板、木紋、氣泡、螺栓孔、水痕。u 牆面座標、f 第幾面、fw 一個像素多大、fl 是不是平的牆
vec3 concrete(vec2 u,float f,vec3 q,float fw,float fl){
 float k=1.-smoothstep(.012,.06,fw),k2=1.-smoothstep(.004,.018,fw),row=floor(u.y/.27),w=h1(vec3(row,f,3.)),fy=fract(u.y/.27),cx=u.x/2.1+w*7.,t=h1(vec3(row,floor(cx),f)),fx=fract(cx);
 float n=fbm(vec3(u*.9,f*3.)),g=k>0.?vn(vec3(u.x*2.4+t*9.,u.y*42.,f)):.5;   // 遠了看不到的細節就不算
 vec3 c=mix(vec3(.098,.100,.101),vec3(.245,.246,.240),clamp(n*.95+(t-.5)*.24,0.,1.));
 c*=1.+(g-.5)*.13*k+(k>0.?(vn(q*9.)-.5)*.10*k:0.);float ln=min(min(fy,1.-fy)*.27,mix(9.,min(fx,1.-fx)*2.1,fl));c*=1.-.24*k*(1.-smoothstep(.002,.008+fw,ln));
 if(k2>0.)c*=1.-.55*smoothstep(.80,.86,vn(q*27.))*k2;
 vec2 h=(fract(u/vec2(1.05,1.08)+.5)-.5)*vec2(1.05,1.08);float d=length(h);c*=1.-fl*(.80*smoothstep(.050+fw,.038,d)-.12*smoothstep(.02+fw,0.,abs(d-.066)))*(1.-smoothstep(.03,.09,fw));
 return c*(1.-.34*smoothstep(.42,.8,vn(vec3(u.x*3.1,u.y*.30,f+5.)))*(.4+.6*fl));}
vec3 ironC(vec2 u,float f){float n=fbm(vec3(u*vec2(.55,2.),f+9.)),s=vn(vec3(u.x*.7,u.y*46.,f));return mix(vec3(.034,.046,.064),vec3(.088,.112,.145),n)*(.88+.24*s);}
// 克拉德尼圖形：鐵板共振，沙子停在不動的線上
float chl(vec2 a,vec2 m){return cos(m.x*PI*a.x)*cos(m.y*PI*a.y)-cos(m.y*PI*a.x)*cos(m.x*PI*a.y);}
float chladni(vec2 a){return mix(chl(a,uMd.xy),chl(a,uMd.zw),uMx);}
// 裂口：正面那道牆，從右上角一路裂到左下。x＝離裂開的邊多遠（負的就是洞）、y＝沿著裂縫走了幾成
float tri(float x){return abs(fract(x)-.5)*2.-.5;}
vec2 crack(vec2 p){const vec2 A=vec2(2.15,5.45),B=vec2(-1.75,1.05);vec2 d=B-A;float L=length(d);d/=L;vec2 q=p-A;float s=dot(q,d)/L,o=dot(q,vec2(-d.y,d.x));
 o+=tri(s*4.3+.2)*.36+tri(s*11.7)*.14+tri(s*29.)*.05;return vec2(abs(o)-uTear*(.05+.95*pow(max(sin(PI*clamp(s,0.,1.)),0.),1.4)),s);}
float crkLine(vec2 p,vec2 c){   // 還沒裂開以前的細縫，和兩條分岔
 float a=c.x-.012,on=step(abs(c.y-.5),uCrk*.62),e1=abs((p.x-.35)-(p.y-3.3)*.45+tri(p.y*2.3)*.2+tri(p.y*6.1)*.07),e2=abs((p.y-3.05)+(p.x+.2)*.35+tri(p.x*2.1)*.2+tri(p.x*7.)*.06);
 float b=max(step(p.y,3.3)*step(3.3-uCrk*2.4,p.y)*(1.-smoothstep(0.,.022,e1)),step(p.x,-.1)*step(-.1-uCrk*2.6,p.x)*(1.-smoothstep(0.,.022,e2)));
 return max((1.-smoothstep(0.,.030,a))*on,b*step(.02,uCrk));}
// 鐵牆：冷的時候是藍灰的平板，共振時沙子排成圖形，加熱時肚子先紅
vec3 iron(vec2 u,vec2 a,float f,vec3 p,vec3 N,vec3 V,vec3 l,float ao,float fw,float fl){
 vec3 c=ironC(u,f),R=reflect(-V,N);float nv=max(dot(N,V),0.);
 float ch=chladni(a),k=1.-smoothstep(.02,.10,fw),gr=uRes>.01?mix(.7,vn(vec3(u*48.,f)),k):0.,ln=fl*uRes*smoothstep(.17,.03,abs(ch))*smoothstep(.22,.55,gr);
 vec3 col=c*l*.9+ambient(R)*vec3(.80,.94,1.08)*(.13+.55*pow(1.-nv,3.))*(.35+.65*ao)+sunCol()*pow(max(dot(R,uSunL),0.),38.)*1.1*ao;
 float h=uHeat<.004?0.:uHeat*(.26+.40*mix(.45,smoothstep(.0,1.1,abs(ch)),fl)+.24*smoothstep(4.8,1.4,p.y))*(.80+.36*vn(vec3(u*2.3,uT*.35)))*(.70+.36*nv);
 col=col*(1.-.75*min(h*1.6,1.))+ember(h)*glowK()*.92;return mix(col,vec3(.70,.67,.60)*l*(1.-.6*uHeat)+ember(h)*.35,ln*.9);}
`;

// 透膜上的聲波：一條一條的線，中心高度（從中間往外排）
export const ROWS = [0, 0.42, -0.42, 0.82, -0.82, 0.21, -0.21, 0.62, -0.62, 1.14, -1.14];
