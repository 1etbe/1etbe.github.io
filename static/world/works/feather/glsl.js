// 自由落體 鵝毛 · 共用的 shader 片段：光與雜訊、鵝毛的形狀（羽軸、羽片寬度、起伏）
//   FEA 的 spine()、vw() 和 feather.js 的 spineAt()、vaneW() 是同一條，改一邊要改另一邊

// ── 光與雜訊（所有材質共用）──
export const LIT = /* glsl */`
uniform vec3 uSunL,uEye;uniform float uDay,uDusk,uT;
float h1(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.62+vn(p*2.3+7.)*.38;}
vec3 sunCol(){float low=1.-smoothstep(.02,.45,uSunL.y);return vec3(1.,.93-.36*low,.82-.52*low)*smoothstep(-.05,.12,uSunL.y);}
vec3 ambient(vec3 N){vec3 sky=mix(vec3(.040,.052,.105),vec3(.40,.47,.56),uDay)+vec3(.13,.07,.03)*uDusk;vec3 gr=mix(vec3(.024,.020,.020),vec3(.24,.21,.16),uDay);return mix(gr,sky,N.y*.5+.5);}
vec3 tone(vec3 c){c*=1.12;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
float night(){return 1.-uDay;}
`;

// ── 鵝毛：作品座標裡的一根羽毛。自己的座標：x 沿羽軸（羽根頭 → 羽尖，重心在 0）、y 是羽面朝上、z 是寬的那一片 ──
export const FEA = /* glsl */`
uniform mat4 uF;uniform float uBend,uTwist,uPanic,uLeg;
const float LF=5.,UC=.46;
vec3 spine(float u){float c=u-UC;return vec3(c*LF,uBend*c*c+uPanic*.05*sin(u*8.-uT*12.)*c*c*4.,.9*c*c-.12);}
void frame(float u,out vec3 T,out vec3 N,out vec3 B){T=normalize(spine(u+.01)-spine(u-.01));B=normalize(cross(T,vec3(0.,1.,0.)));N=cross(B,T);float a=uTwist*(u-UC)*2.,c=cos(a),s=sin(a);vec3 n=N*c+B*s;B=B*c-N*s;N=n;}
// 羽片在 u 這裡有多寬（sd > 0 是寬的那一片、< 0 是窄的前緣）
float vw(float u,float sd){return smoothstep(.17,.40,u)*sqrt(max(1.-pow(max(u-.42,0.)/.585,2.6),0.))*(sd>0.?.66:.36)+.01;}
// 羽面的高低：中間拱起來；uLeg 是「兩腿並攏」，左右兩片各自鼓成一條腿
float lift(float w,float W){float q=min(abs(w)/W,1.);return -.35*w*w+uLeg*W*.62*pow(max(4.*q*(1.-q),0.),.6);}
// 羽面上的一點（h 是離羽面多高），換成作品座標
vec3 onVane(float u,float w,float h){vec3 T,N,B;frame(u,T,N,B);float W=vw(u,w);return (uF*vec4(spine(u)+B*w+N*(lift(w,W)+h),1.)).xyz;}
`;
