// 1etbe 世界：島嶼、石碑、活在世界裡的作品、共用的世界時間。
// 一般不需要改這個檔案；新增作品請改 config.js。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { SERIES, MISC, WORKS, SECTIONS, HIDE } from './config.js?v=__BUILD__';
import { sunDir, declination } from './sun.js?v=__BUILD__';
import * as player from './player.js?v=__BUILD__';
import { closeOutside } from './panel-kit.js?v=__BUILD__';

const $ = (id) => document.getElementById(id);
const msg = $('msg');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
// 背景模式（/world/?bg=1）：給首頁當背景用——沒有介面、不能操作、鏡頭緩慢環繞、畫質降一點
const BG = new URLSearchParams(location.search).has('bg');
if (BG) document.body.classList.add('bg');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};
function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
// 「活在世界裡、可以原地進入」的作品：在海上（at）或在系列的島上（onIsland）
const inWorld = (w) => !!(w.at || w.onIsland);
const ISLAND_TOP = 1.95;   // 島頂草地的高度
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ── 資料：文章自動讀入，依系列分島 ─────────────────────────
async function loadPosts() {
  const all = [];
  for (const sec of SECTIONS) {
    try {
      const r = await fetch(`/${sec}/index.json`);
      if (!r.ok) continue;
      const j = await r.json();
      for (const p of j.pages || []) all.push({ ...p, section: sec, num: String(p.number || '').slice(0, 4) });
    } catch (e) { console.warn('讀不到文章清單', sec, e); }
  }
  return all;
}
function groupIslands(posts) {
  const isl = new Map();
  const mk = (s) => ({ id: s.id, name: s.name, pos: s.pos, order: s.order, size: s.size || 1, stretch: s.stretch || 1, axis: s.axis || 0, grass: s.grass, soil: s.soil, ring: s.ring, labelY: s.labelY, posts: [], works: [] });
  for (const s of SERIES) isl.set(s.id, mk(s));
  isl.set(MISC.id, mk(MISC));
  // 已經長成「活在世界裡的作品」（有 at）的文章，不再當石碑；它們住在作品裡
  const claimed = new Set(WORKS.filter(inWorld).flatMap((w) => w.posts));
  for (const p of posts) {
    if (claimed.has(p.num)) continue;
    if (HIDE.includes(p.num)) continue;   // config 的 HIDE：不放進世界
    const s = SERIES.find((s) => s.match.some((m) => p.title.startsWith(m)));
    isl.get(s ? s.id : MISC.id).posts.push(p);
  }
  for (const w of WORKS) {
    const i = isl.get(w.series) || isl.get(MISC.id);
    i.works.push(w); w.island = i;
    w.postObjs = w.posts.map((n) => posts.find((p) => p.num === n)).filter(Boolean);   // 照 config 寫的順序（日晷：朝、午、夕）
  }
  const list = [...isl.values()].filter((i) => i.posts.length || i.works.some((w) => !w.at));
  let k = 0;
  for (const i of list) if (!i.pos) { const a = k * 2.4; i.pos = [Math.cos(a) * (120 + k * 25), Math.sin(a) * (120 + k * 25)]; k++; }
  for (const i of list) i.R = (8 + 2.2 * Math.sqrt(Math.max(1, i.posts.length)) + (i.works.some((w) => !w.at) ? 4 : 0)) * i.size;
  for (const i of list) i.posts = sortPosts(i.posts, i.order);
  return list;
}
// 島上文章的順序：有 order 就先照 order 分組（例如日晷的朝→午→夕→夜），組內照編號
function sortPosts(posts, order) {
  const rank = (p) => { const k = (order || []).findIndex((m) => p.title.startsWith(m)); return k < 0 ? Infinity : k; };
  return [...posts].sort((a, b) => rank(a) - rank(b) || a.num.localeCompare(b.num));
}

// ── 場景 ──────────────────────────────────────────────────
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const basePR = () => Math.min(devicePixelRatio, 1.25);
// 解析度 = 基本值 × 自動品質（掉幀時自動降、順了再升）；輕量模式固定 1
let quality = 1, liteMode = false;
function applyPR() { renderer.setPixelRatio((liteMode ? 1 : basePR()) * quality * (BG ? (innerWidth < 700 ? 0.6 : 0.8) : 1)); }
applyPR();
const labels = new CSS2DRenderer();
labels.domElement.style.pointerEvents = 'none';
$('labels').appendChild(labels.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 2400);
const HOME = { pos: new THREE.Vector3(0, 170, 260), target: new THREE.Vector3(0, 0, -20) };
const homePos = () => HOME.pos.clone().sub(HOME.target).multiplyScalar(innerWidth / innerHeight < 1 ? Math.min(2, 0.95 / Math.max(innerWidth / innerHeight, 0.45)) : 1).add(HOME.target);
camera.position.copy(homePos());
const controls = new OrbitControls(camera, canvas);
controls.target.copy(HOME.target);
controls.enableDamping = true;
controls.screenSpacePanning = false;
const ROAM = { minDistance: 12, maxDistance: 460, maxPolarAngle: Math.PI * 0.47 };
Object.assign(controls, ROAM);
if (BG) { controls.enabled = false; controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.12; }

const U = {
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uDay: { value: 1 }, uDusk: { value: 0 }, uTime: { value: 0 },
  uWarm: { value: 0 },   // 0–1：天空變成昔橘的黃昏（作品用 env.setWarm 打開；平常 0）
  uHoles: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
};
// 天空：和日晷獨立頁同一套（日出前的紫、地平線那一圈暖光、星星、乾刷的白雲），
// 在 shader 裡自己做 ACES 色調與 sRGB 轉換，所以世界其他地方不受影響。
// skyCol(v) 回傳「已經可以直接顯示」的顏色；颱風等作品用它畫海的倒影與遠方，所以和天空一致。
const SKY = /* glsl */`
uniform vec3 uSun; uniform float uDay, uDusk, uWarm;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
vec3 skySunCol(){ float low=1.-smoothstep(.02,.45,uSun.y); return vec3(1.,.9-.38*low,.8-.55*low); }
// 昔橘的黃昏（uWarm 0–1）：地平線的橘 → 桃 → 灰紫；只有作品要求時才有（日晷的夕），平常是 0，天空照舊
vec3 skyEve(vec3 d){
  float h=max(d.y,0.),t=max(dot(normalize(d.xz+1e-5),normalize(uSun.xz+1e-5)),0.);
  vec3 c=mix(vec3(.80,.30,.085),vec3(.60,.27,.20),smoothstep(0.,.20,h));
  c=mix(c,vec3(.17,.15,.25),smoothstep(.10,.78,h))*mix(.60,1.12,t*t);
  c+=vec3(.95,.36,.06)*exp(-h*9.)*t*t*t*t;
  return c*mix(.42,1.,smoothstep(-.06,.10,uSun.y));
}
vec3 skyRaw(vec3 d){
  float e=uSun.y, dayF=smoothstep(-.06,.32,e);
  float tw=smoothstep(-.28,-.02,e)*(1.-smoothstep(.08,.45,e));
  float h=pow(max(d.y,0.),.55);
  vec3 night=mix(vec3(.045,.055,.12),vec3(.012,.018,.05),h);
  vec3 day=mix(vec3(.72,.84,.95),vec3(.24,.50,.86),h);
  vec3 c=mix(night,day,dayF);
  vec2 sh=normalize(uSun.xz+1e-5);
  float toward=max(dot(normalize(d.xz+1e-5),sh),0.);
  float band=exp(-max(d.y,0.)*7.);
  c+=tw*band*(vec3(1.,.52,.22)*pow(toward,3.)*1.2+vec3(.55,.32,.5)*.35);
  c+=tw*exp(-max(d.y,0.)*2.5)*vec3(.25,.18,.35)*.4;
  if(uWarm>0.)c=mix(c,skyEve(d),uWarm);
  float sd=max(dot(normalize(d),uSun),0.);
  c+=skySunCol()*mix(vec3(1.),vec3(1.,.55,.20),uWarm)*(pow(sd,220.)*1.2+pow(sd,12.)*.12)*smoothstep(-.03,0.,e);
  return c;
}
vec3 skyOut(vec3 c){
  c*=.95/.6;   // ACES Filmic（和 three.js 的 ACESFilmicToneMapping 相同，曝光 0.95）
  c=mat3(vec3(.59719,.07600,.02840),vec3(.35458,.90834,.13383),vec3(.04823,.01566,.83777))*c;
  c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);
  c=clamp(mat3(vec3(1.60475,-.10208,-.00327),vec3(-.53108,1.10813,-.07276),vec3(-.07367,-.00605,1.07602))*c,0.,1.);
  return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));   // sRGB
}
vec3 skyCol(vec3 v){ return skyOut(skyRaw(v)); }`;

const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), new THREE.ShaderMaterial({
  uniforms: U, side: THREE.BackSide, depthWrite: false,
  vertexShader: `varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: SKY + `uniform float uTime;varying vec3 vP;
    float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),u.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),u.x),u.y);}
    float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}
    void main(){
      vec3 d=normalize(vP);vec3 c=skyRaw(d);
      float e=uSun.y, dayF=smoothstep(-.06,.32,e);
      // 星星
      vec3 g=d*420.;vec3 gi=floor(g);float s=h3(gi);
      float pt=1.-smoothstep(0.,.22,length(fract(g)-.5));
      c+=vec3(.9,.92,1.)*step(.992,s)*pt*(.5+.5*h3(gi+7.))*(.75+.25*sin(uTime*2.+h3(gi+3.)*40.))*(1.-smoothstep(-.18,0.,e))*smoothstep(0.,.15,d.y);
      // 太陽
      float sd=dot(d,uSun);
      c+=skySunCol()*smoothstep(.9994,.9997,sd)*6.*smoothstep(-.03,0.,e);
      // 乾刷出的一點點白雲
      if(d.y>.02){
        vec2 p=d.xz/(d.y+.06);
        vec2 q=vec2(p.x*.35,p.y*2.4)+vec2(uTime*.004,0.);
        float n=fbm(q*1.3+3.), streak=fbm(vec2(p.x*3.5,p.y*22.)+9.);
        float cl=smoothstep(.56,.78,n)*(.45+.55*streak)*smoothstep(.02,.25,d.y);
        vec3 cc=mix(vec3(.55,.45,.55),vec3(1.),dayF)+skySunCol()*.25*(1.-dayF*.6);
        cc=mix(cc,mix(vec3(.72,.34,.20),vec3(.42,.30,.36),smoothstep(.1,.7,d.y)),uWarm);
        c=mix(c,cc,cl*.7*smoothstep(-.2,.05,e));
      }
      gl_FragColor=vec4(skyOut(c),1.);}`,
}));
sky.renderOrder = -1;
scene.add(sky);

// 世界的海；活在世界裡的作品可以在海上「挖洞」放自己的海（uHoles：x, z, 半徑）
const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400, 160, 160).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: `uniform float uTime;uniform vec4 uHoles[4];varying vec3 vW;varying vec3 vN;
    float calm(vec2 q){float f=1.;for(int i=0;i<4;i++){if(uHoles[i].z>0.)f*=smoothstep(uHoles[i].z,uHoles[i].z*1.3,length(q-uHoles[i].xy));}return f;}
    float H(vec2 q){return (sin(dot(q,vec2(.05,.02))+uTime*.6)*.3+sin(dot(q,vec2(-.03,.06))+uTime*.8)*.2+sin(dot(q,vec2(.09,-.07))+uTime*1.3)*.08)*calm(q);}
    void main(){vec3 p=position;p.y=H(p.xz)-.2;float e=.8;
      vN=normalize(vec3(-(H(p.xz+vec2(e,0.))-H(p.xz-vec2(e,0.)))/(2.*e),1.,-(H(p.xz+vec2(0.,e))-H(p.xz-vec2(0.,e)))/(2.*e)));
      vW=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
  fragmentShader: SKY + `uniform vec4 uHoles[4];varying vec3 vW;varying vec3 vN;
    void main(){
      for(int i=0;i<4;i++){if(uHoles[i].z>0.&&length(vW.xz-uHoles[i].xy)<uHoles[i].z*.99)discard;}
      vec3 N=normalize(vN);vec3 V=normalize(cameraPosition-vW);
      float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.);
      vec3 water=mix(vec3(.012,.03,.06),vec3(.02,.12,.24),uDay);
      vec3 col=mix(water*(.6+.4*max(uSun.y,0.)),skyCol(reflect(-V,N)),fr);
      vec3 Hh=normalize(uSun+V);col+=mix(vec3(1.,.85,.6),vec3(.62,.26,.06),uWarm)*pow(max(dot(N,Hh),0.),220.)*3.*smoothstep(-.05,.1,uSun.y);
      vec3 rd=normalize(vW-cameraPosition);
      col=mix(col,skyCol(normalize(vec3(rd.x,.01,rd.z))),smoothstep(300.,1000.,length(vW-cameraPosition)));
      gl_FragColor=vec4(col,1.);}`,
}));
scene.add(sea);

const sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
const hemi = new THREE.HemisphereLight(0xbcd2ff, 0x2a2418, 0.6);
scene.add(sunLight, sunLight.target, hemi);

// ── 島、石碑、作品 ────────────────────────────────────────
const pickables = [];
const islandWorks = [];   // 住在島上的作品（onIsland）：點選時直接比對作品自己的網格
const live = [];          // 每幀要更新的作品（預覽或活在世界裡的作品）
let islands = [];
const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcfc8b8, roughness: 0.85, emissive: 0xf2c14e, emissiveIntensity: 0.1, flatShading: true });
const stoneSel = stoneMat.clone(); stoneSel.emissiveIntensity = 1.2;
let holeN = 0;

function label(text, sub, cls, onClick) {
  const el = document.createElement('div');
  el.className = 'isl' + (cls ? ' ' + cls : '');
  const nm = document.createElement('span'); nm.textContent = text;
  const sm = document.createElement('small'); sm.textContent = sub;
  el.append(nm, sm);
  el.addEventListener('click', onClick);
  return new CSS2DObject(el);
}

function buildIsland(i) {
  const r = rng(hash(i.id));
  const g = new THREE.Group();
  g.position.set(i.pos[0], 0, i.pos[1]);
  const seg = 9;
  const geo = new THREE.CylinderGeometry(i.R * 0.9, i.R * 1.1, 4, seg, 1);
  const jit = Array.from({ length: seg + 1 }, () => 0.85 + r() * 0.3);
  const pa = geo.attributes.position;
  for (let v = 0; v < pa.count; v++) {
    const x = pa.getX(v), z = pa.getZ(v);
    if (x === 0 && z === 0) continue;
    const a = Math.atan2(z, x), k = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / seg)) % seg;
    pa.setX(v, x * jit[k]); pa.setZ(v, z * jit[k]);
  }
  geo.computeVertexNormals();
  const rock = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x8a8170, roughness: 1, flatShading: true }));
  rock.position.y = -0.5;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(i.R * 0.78, i.R * 0.86, 0.6, seg), new THREE.MeshStandardMaterial({ color: i.soil ?? 0x4f5f46, roughness: 1, flatShading: true }));
  top.position.y = 1.65; top.rotation.y = r() * 3;
  // 島的形狀：沿 axis 方向拉長 stretch 倍（石碑仍排在中間的圓上）
  const body = new THREE.Group();
  body.rotation.y = (i.axis * Math.PI) / 180; body.scale.set(i.stretch, 1, 1);
  body.add(rock, top);
  g.add(body);
  const onIsland = i.works.filter((w) => !w.at && !w.onIsland);   // 島中央的小模型或發光塔
  const living = i.works.filter((w) => w.onIsland);                // 住在島上、可以原地進入的作品（例如橫貫島上的路）
  rock.userData = top.userData = { kind: 'island', island: i };
  // 島上住著作品（例如散篇島的柵欄、盆栽）時，點島本身不做事：點作品就去作品、點石碑看文章，
  // 島的卡片只從名牌（字）打開。沒有作品住著的島照舊，點島就打開島的卡片。
  if (!living.length) pickables.push(rock, top);
  const posts = i.posts;   // groupIslands 已經排好（order 或編號）
  const ring = i.R * (i.ring ?? (onIsland.length ? 0.62 : 0.5));
  // 石碑的角度；島上有路（clear）時，石碑排在路的兩側，不擋路
  const strip = living.find((w) => w.clear);
  const angleOf = (n, N) => {
    if (!strip) return (n / N) * Math.PI * 2 + 0.3;
    const phi = -((strip.angle || 0) * Math.PI) / 180, d = Math.asin(Math.min(0.95, (strip.clear + 0.9) / ring)), arc = Math.PI - 2 * d;
    const t = N === 1 ? arc / 2 : ((n + 0.5) / N) * 2 * arc;   // 只有一塊時站在南側正中間（不然會落在路口）
    return t < arc ? phi + d + t : phi + Math.PI + d + (t - arc);
  };
  posts.forEach((p, n) => {
    const a = angleOf(n, posts.length);
    const h = 1.6 + r() * 1.2;
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.9, h, 0.45), stoneMat);
    s.position.set(Math.cos(a) * ring, 1.95 + h / 2, Math.sin(a) * ring);
    s.lookAt(0, s.position.y, 0);
    s.rotation.z = (r() - 0.5) * 0.12;
    s.userData = { kind: 'post', post: p, island: i };
    g.add(s); pickables.push(s);
  });
  // config 的 lawn（選填，世界單位）：作品周圍這個半徑內的草剪掉（例如茶桌椅）；寫成陣列就是圓角長方形
  const lawns = living.filter((w) => w.lawn).map((w) => {
    const a = (i.axis * Math.PI) / 180, [u, v] = w.spot || [0, 0];
    const x = u * Math.cos(a) + v * Math.sin(a), z = -u * Math.sin(a) + v * Math.cos(a);
    if (typeof w.lawn === 'number') return { x, z, a: w.lawn, b: w.lawn, c: 1, s: 0, n: 2 };
    // [半長, 半寬, 沿長邊移多少, 沿短邊移多少]：圓角長方形，方向跟著作品的 angle（例如排隊的人潮）
    const g = ((w.angle || 0) * Math.PI) / 180, c = Math.cos(g), s = Math.sin(g), [la, lb, du = 0, dv = 0] = w.lawn;
    return { x: x + du * c + dv * s, z: z - du * s + dv * c, a: la, b: lb, c, s, n: 4 };
  });
  if (i.grass) g.add(grassField(i, strip, posts.map((p, n) => { const a = angleOf(n, posts.length); return [Math.cos(a) * ring, Math.sin(a) * ring]; }), lawns));

  // 小型作品放在島中央（preview.js），大型作品用 at 放在海上（work.js）
  onIsland.forEach((w, n) => {
    const holder = new THREE.Group();
    holder.position.set(n * 6, 2, 0);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(6, 12, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 3; hit.userData = { kind: 'work', work: w, island: i };
    holder.add(hit); pickables.push(hit); g.add(holder);
    w.center = new THREE.Vector3(i.pos[0] + n * 6, 4, i.pos[1]);
    const fallback = () => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.2, 8, 6), new THREE.MeshStandardMaterial({ color: 0x241a05, emissive: 0xf2c14e, emissiveIntensity: 1.4, flatShading: true }));
      t.position.y = 4; holder.add(t);
    };
    if (w.preview) import(`./works/${w.id}/preview.js?v=__BUILD__`).then((m) => { const p = m.create(THREE); holder.add(p.object); live.push(p); }).catch(() => fallback());
    else fallback();
  });

  const n3d = onIsland.length + living.length;
  const lab = label(i.name, [i.posts.length || !n3d ? `${i.posts.length} 篇文字` : '', n3d ? `${n3d} 件 3D` : ''].filter(Boolean).join(' · '), n3d ? 'live' : '', () => focusIsland(i));
  lab.position.set(0, i.labelY ?? (onIsland.length ? 16 : living.length ? 10 : 8), 0);
  g.add(lab);
  scene.add(g);
}

// ── 草地（config 的島寫 grass: true，或寫數字＝每平方單位幾根）──────────────
// 一根草＝一片細長的三角形（7 個頂點、5 個三角形），所有草合成一次繪製（InstancedBufferGeometry）。
// 以前一根草是一串 7–16 個點，每個點都是一小塊要挖圓的方形；換成一片三角形，同樣的效能可以長好幾倍的草。
// 草片永遠側身面向鏡頭（不會轉到側面變成一條線），太遠時至少留約 1 像素寬，不會閃。
// 底部深綠、往上變亮；有幾片區域泛黃枯掉；遠一點的草微微泛白，做出朦朧感。
// 路（clear 帶）和石碑旁邊不長；草跟著世界的時間變亮變暗，隨風擺。
const grassU = { uTime: U.uTime, uDay: U.uDay, uDusk: U.uDusk, uScale: { value: 800 } };
const grassMats = [];
function grassField(i, strip, stones, lawns = []) {
  const r = rng(hash(i.id + ':grass'));
  const ax = (i.axis * Math.PI) / 180, ca = Math.cos(ax), sa = Math.sin(ax);
  const sphi = strip ? -((strip.angle || 0) * Math.PI) / 180 : 0, sClear = strip ? strip.clear + 0.6 : 0;
  // 手機（觸控、螢幕窄）只長一半的草
  const phone = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
  const dens = typeof i.grass === 'number' ? i.grass : 28;
  const R0 = i.R * 0.72, area = Math.PI * R0 * R0 * i.stretch, N = Math.floor(area * dens * (phone ? 0.5 : 1));
  const nz = (x, z) => { const s = Math.sin(x * 0.11 + 3.1) * Math.cos(z * 0.13 - 1.7) + 0.6 * Math.sin(x * 0.27 + z * 0.21 + 5) + 0.35 * Math.sin(x * 0.6 - z * 0.5); return s * 0.5 + 0.5; };
  const A = [], B = [];
  for (let k = 0; k < N; k++) {
    const rr = Math.sqrt(r()) * R0, a = r() * Math.PI * 2, u = Math.cos(a) * rr * i.stretch, v = Math.sin(a) * rr;
    const x = u * ca + v * sa, z = -u * sa + v * ca;                                 // 島的長軸座標 → 島的座標
    if (strip && Math.abs(-Math.sin(sphi) * x + Math.cos(sphi) * z) < sClear + (r() - 0.5) * 0.8) continue;
    if (stones.some(([sx, sz]) => (sx - x) ** 2 + (sz - z) ** 2 < 0.55)) continue;
    const dry = Math.max(0, nz(x + i.pos[0], z + i.pos[1]) - 0.62) * 3.2 + (r() < 0.07 ? 0.5 : 0);   // 枯黃的區域，和零星幾根
    if (lawns.some((l) => { const dx = x - l.x, dz = z - l.z; return Math.abs((dx * l.c - dz * l.s) / l.a) ** l.n + Math.abs((dx * l.s + dz * l.c) / l.b) ** l.n < 0.75 + 0.5 * r(); })) continue;   // 作品周圍的草剪掉（邊緣參差）
    const h = 0.17 + r() * 0.25 * (1 - Math.min(0.5, dry * 0.4));
    A.push(x, z, h, r() * Math.PI * 2);                    // 位置、高度、傾倒方向
    B.push(r() * 6.283, 0.85 + r() * 0.3, dry, r() * 0.4); // 擺動相位、明暗、枯黃、鏽色
  }
  // 一片草：t＝0、⅓、⅔ 各一對左右頂點，尖端一個
  const blade = new THREE.InstancedBufferGeometry();
  const T = [0, 0, 1 / 3, 1 / 3, 2 / 3, 2 / 3, 1], S = [-1, 1, -1, 1, -1, 1, 0];
  blade.setAttribute('position', new THREE.Float32BufferAttribute(new Array(21).fill(0), 3));
  blade.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
  blade.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1));
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  blade.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
  blade.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
  const total = A.length / 4;
  blade.instanceCount = total;
  blade.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, ISLAND_TOP, 0), R0 * i.stretch + 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: grassU,
    side: THREE.DoubleSide,
    vertexShader: `attribute float aT,aS;attribute vec4 iA,iB;uniform float uTime,uDay,uDusk,uScale;varying vec3 vC;varying float vS;
      void main(){float t=aT,h=iA.z;
        vec3 p=vec3(iA.x+cos(iA.w)*h*.35*t*t,${ISLAND_TOP.toFixed(2)}+t*h,iA.y+sin(iA.w)*h*.35*t*t);
        vec4 wp=modelMatrix*vec4(p,1.);
        float w=t*t*(.065+.04*sin(uTime*.35+wp.x*.03));
        float s=sin(uTime*1.5+wp.x*.22+wp.z*.17)+.45*sin(uTime*3.3+iB.x);
        p.x+=s*w*.8;p.z+=s*w*.45;
        // 側身面向鏡頭；寬度往尖端收窄，太遠時至少約 1 像素
        vec3 toC=cameraPosition-wp.xyz;float dist=length(toC);
        vec2 sd=normalize(vec2(-toC.z,toC.x)+1e-5);
        float wd=max(.05*(1.-t*.9),1.3*dist/uScale*(1.-t*.6));
        p.xz+=sd*aS*wd*.5;
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        vec3 dark=vec3(.07,.17,.05),green=vec3(.24,.42,.13),light=vec3(.55,.7,.3),straw=vec3(.72,.6,.28),rust=vec3(.55,.38,.16);
        vec3 c=mix(dark,mix(green,light,t),min(1.,t*1.3));
        float dry=iB.z;
        if(dry>0.)c=mix(c,mix(straw,rust,iB.w+(1.-t)*.3),min(1.,dry)*(.35+.65*t));
        c*=iB.y;
        vec3 L=mix(vec3(.13,.16,.28),vec3(1.,.97,.9),uDay)+vec3(.35,.16,.02)*uDusk;
        vC=c*L+vec3(.28,.26,.12)*t*t*uDay*.45+vec3(.3,.14,.02)*t*uDusk*.35;
        vC=mix(vC,mix(vec3(.2,.24,.36),vec3(.78,.8,.72),uDay),.28*smoothstep(4.,70.,-mv.z)*(.5+.5*t));
        vS=aS;}`,
    fragmentShader: `varying vec3 vC;varying float vS;void main(){gl_FragColor=vec4(vC*(1.-.22*abs(vS)),1.);}`,
  });
  const grass = new THREE.Mesh(blade, mat);
  grass.raycast = () => {};   // 草不參與點選
  grassMats.push(mat);
  const grp = new THREE.Group(); grp.add(grass);
  // 遠近：草的順序本來就是隨機的，所以只畫前面一部分就是均勻地變稀
  live.push({
    __sphere: new THREE.Sphere(new THREE.Vector3(i.pos[0], ISLAND_TOP, i.pos[1]), R0 * i.stretch + 2),
    update(dt, ctx) {
      const f = ctx.dist < 70 ? 1 : ctx.dist < 160 ? 0.5 : ctx.dist < 320 ? 0.25 : 0.12;
      blade.instanceCount = Math.floor(total * f);
    },
  });
  return grp;
}

async function mountWorldWork(w) {
  const m = await import(`./works/${w.id}/work.js?v=__BUILD__`);
  // onIsland：作品放在自己系列的島上。世界給作品島的大小、島頂高度、縮放與方向（config 的 scale／angle），
  // 作品自己決定縮放和高度；世界負責放到島的中心、轉到 angle。
  const isl = w.onIsland ? w.island : null;
  const inst = m.mount(THREE, {
    skyGLSL: SKY, shared: { uSun: U.uSun, uDay: U.uDay, uDusk: U.uDusk, uWarm: U.uWarm }, cfg: w,
    island: isl ? { R: isl.R, top: ISLAND_TOP, scale: w.scale || 1, angle: w.angle || 0, stretch: isl.stretch || 1, pos: isl.pos } : null,
  });
  let [x, z] = isl ? isl.pos : w.at;
  // spot：[沿島的長軸, 橫過長軸]，換成世界座標
  if (isl && w.spot) { const a = ((isl.axis || 0) * Math.PI) / 180, [u, v] = w.spot; x += u * Math.cos(a) + v * Math.sin(a); z += -u * Math.sin(a) + v * Math.cos(a); }
  inst.object.position.x = x; inst.object.position.z = z;
  if (isl) inst.object.rotation.y = ((w.angle || 0) * Math.PI) / 180;
  scene.add(inst.object);
  inst.object.updateMatrixWorld(true);
  w.inst = inst;
  w.center = isl ? inst.object.position.clone() : new THREE.Vector3(x, 0, z);
  if (isl) {
    // 住在島上的作品：點到作品自己的網格（柵欄的鐵條與柏油路、盆栽的大樓⋯）才算點到作品，不用一整個圓柱
    islandWorks.push(w);
  } else {
    const hitH = inst.hitHeight || 16;
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(inst.hitRadius, inst.hitRadius, hitH, 16), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(x, hitH / 2, z);
    hit.userData = { kind: 'work', work: w, island: w.island };
    scene.add(hit); pickables.push(hit);
  }
  if (!isl) {
    // 作品自己畫海的話（例如颱風）在世界的海上挖洞；seaHole: 0 代表不挖
    const hole = inst.seaHole ?? 110;
    if (hole > 0 && holeN < 4) U.uHoles.value[holeN++].set(x, z, hole, 0);
    // 島上的作品不另外掛名牌（島的名牌會寫「· 1 件 3D」）
    const lab = label(w.title, '點一下進入', 'live work', () => focusWork(w));
    lab.position.set(x, inst.labelY ?? 24, z);
    scene.add(lab);
    w.label = lab;
  }
  inst.__sphere = new THREE.Sphere(w.center.clone().setY(8), inst.boundRadius ?? 70);
  live.push(inst);
}

// ── 卡片與目錄 ────────────────────────────────────────────
const card = $('card');
let selected = null;
function h(tag, props = {}, ...kids) { const e = document.createElement(tag); Object.assign(e, props); e.append(...kids); return e; }
function postLink(p) { return h('li', {}, h('a', { href: p.url }, h('span', {}, p.num), p.title)); }
function workOf(p) { return WORKS.find((w) => w.posts.includes(p.num)); }
function enterBtn(w, text) {
  if (inWorld(w)) { const b = h('button', { className: 'btn primary', textContent: text }); b.onclick = () => enterWork(w); return b; }
  return h('a', { className: 'btn primary', href: `works/${w.id}/`, textContent: text });
}

function setSelected(mesh) {
  if (selected) selected.material = stoneMat;
  selected = mesh && mesh.userData.kind === 'post' ? mesh : null;
  if (selected) selected.material = stoneSel;
}
function showCard(kind, data, island) {
  card.replaceChildren();
  const x = h('button', { className: 'x', textContent: '關閉', onclick: closeCard });
  if (kind === 'island') {
    card.append(x, h('div', { className: 'tag', textContent: '島' + (data.posts.length ? ` · ${data.posts.length} 篇文字` : '') }), h('h2', { textContent: data.name }));
    if (data.works.length) {
      const acts = h('div', { className: 'acts' });
      data.works.forEach((w) => acts.append(enterBtn(w, `進入〈${w.title}〉`)));
      card.append(acts);
    }
    const ul = h('ul');
    data.posts.forEach((p) => ul.append(postLink(p)));
    card.append(ul);
  } else if (kind === 'post') {
    const w = workOf(data);
    card.append(x, h('div', { className: 'tag', textContent: `${island.name} · ${data.number} · ${data.date}` }), h('h2', { textContent: data.title }));
    const acts = h('div', { className: 'acts' });
    if (w) acts.append(enterBtn(w, `進入〈${w.title}〉`));
    acts.append(h('a', { className: 'btn', href: data.url, textContent: '閱讀文字' }));
    card.append(acts);
    if (!w) card.append(h('p', { textContent: '這篇還只有文字，尚未長成 3D。', style: 'color:var(--mute);font-size:13px;margin:8px 0 0' }));
  } else {
    card.append(x, h('div', { className: 'tag', textContent: `${island.name} · 3D 作品` }), h('h2', { textContent: data.title }));
    const acts = h('div', { className: 'acts' }, enterBtn(data, '進入作品'));
    // config 的 page: false：這件沒有獨立頁，不顯示「單獨開啟」
    if (inWorld(data) && data.page !== false) acts.append(h('a', { className: 'btn', href: `works/${data.id}/`, textContent: '單獨開啟' }));
    card.append(acts);
    const ul = h('ul');
    (data.postObjs || []).forEach((p) => ul.append(postLink(p)));
    if (data.postObjs && data.postObjs.length) card.append(h('div', { className: 'tag', textContent: '對應的文字', style: 'margin-top:10px' }), ul);
  }
  card.hidden = false;
  if (innerWidth <= 600) player.collapse();   // 手機上卡片和播放器在同一個位置
}
function closeCard() { card.hidden = true; setSelected(null); }

const dir = $('dir'), dirBtn = $('dirBtn');
function buildDir() {
  dir.replaceChildren();
  WORKS.filter(inWorld).forEach((w) => {
    const b = h('button', { className: 'live' }, w.title, h('span', { textContent: '3D' }));
    b.onclick = () => { focusWork(w); if (innerWidth < 600) toggleDir(false); };
    dir.append(b);
  });
  islands.forEach((i) => {
    const b = h('button', { className: i.works.some((w) => !w.at) ? 'live' : '' }, i.name, h('span', { textContent: `${i.posts.length} 篇` }));
    b.onclick = () => { focusIsland(i); if (innerWidth < 600) toggleDir(false); };
    dir.append(b);
  });
}
function toggleDir(v) { dir.hidden = !v; dirBtn.setAttribute('aria-pressed', v); }
dirBtn.onclick = () => toggleDir(dir.hidden);
// 控制列左邊的箭頭：⌄ 收起整個控制列、⌃ 拉回來
const dock = document.querySelector('.dock'), barBtn = $('barBtn');
barBtn.onclick = () => {
  const min = !dock.classList.contains('min');
  dock.classList.toggle('min', min); $('bar').inert = min;
  barBtn.setAttribute('aria-expanded', !min); barBtn.setAttribute('aria-label', min ? '打開控制列' : '收起控制列'); barBtn.title = min ? '打開' : '收起';
  if (min) toggleDir(false);
};

// ── 鏡頭飛行 ──────────────────────────────────────────────
let fly = null;
function flyRaw(pos, target) { fly = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: target, k: reduce ? 1 : 0 }; }
function flyTo(target, dist) {
  if (innerWidth < 600) { dist *= 1.5; target = target.clone(); target.y -= dist * 0.3; }
  const dirV = camera.position.clone().sub(controls.target).normalize();
  if (dirV.y < 0.35) { dirV.y = 0.45; dirV.normalize(); }
  flyRaw(target.clone().add(dirV.multiplyScalar(dist)), target.clone());
}
controls.addEventListener('start', () => { fly = null; });
function focusIsland(i, open = true) {
  flyTo(new THREE.Vector3(i.pos[0], 3, i.pos[1]), i.R * 3.2 * Math.sqrt(i.stretch || 1) + 20);
  if (open) { setSelected(null); showCard('island', i); }
  history.replaceState(null, '', '#' + i.id);
}
function focusWork(w) {
  if (!w.center) return;
  flyTo(w.center.clone().setY(w.at ? 6 : 5), inWorld(w) ? (w.inst && w.inst.focusDistance) || 150 : 34);
  setSelected(null); showCard('work', w, w.island);
  history.replaceState(null, '', '#' + w.id);
}
$('home').onclick = () => { flyRaw(homePos(), HOME.target.clone()); closeCard(); history.replaceState(null, '', location.pathname); };

// ── 進入／離開活在世界裡的作品 ──────────────────────────────
let mode = 'roam', current = null, saved = null;
// 作品可以在進入後暫時接管世界的時間（例如日晷的朝：凌晨 → 日出）；null＝照世界自己的時間
let timeOverride = null;
// 配樂：作品裡開始播的歌，回到世界繼續播；控制列多一顆音符按鈕（有歌在播時才出現）
player.mountButton(document.querySelector('.bar'));
closeOutside(document.querySelector('.lt details'));   // 左上標題展開的說明：點別處收起
const worldUI = ['.lt', '.dock', '#card', '#labels'].map((s) => document.querySelector(s));
function enterWork(w) {
  if (!w.inst || mode === 'work') return;
  mode = 'work'; current = w;
  saved = { pos: camera.position.clone(), target: controls.target.clone() };
  closeCard(); toggleDir(false);
  worldUI.forEach((e) => { e.dataset.hide = '1'; e.style.display = 'none'; });
  const v = w.inst.view;
  Object.assign(controls, { minDistance: v.minDistance, maxDistance: v.maxDistance, maxPolarAngle: Math.PI * 0.495 });
  flyRaw(w.center.clone().add(new THREE.Vector3(...v.side)), w.center.clone().add(new THREE.Vector3(...v.aim)));
  w.inst.enter({
    camera, controls, center: w.center, onExit: exitWork,
    setLite: (l) => { liteMode = l; applyPR(); resize(); },
    setTime: (h) => { timeOverride = h; },
    setWarm: (k) => { U.uWarm.value = k; },   // 天空、海變成昔橘的黃昏（0–1）；離開時世界會歸零
  });
  history.replaceState(null, '', '#' + w.id + '/in');
}
function exitWork() {
  if (mode !== 'work') return;
  current.inst.exit();
  timeOverride = null; U.uWarm.value = 0;
  worldUI.forEach((e) => { e.style.display = ''; delete e.dataset.hide; });
  $('card').hidden = true; dir.hidden = true;
  liteMode = false; applyPR();
  Object.assign(controls, ROAM);
  flyRaw(saved.pos, saved.target);
  history.replaceState(null, '', '#' + current.id);
  mode = 'roam'; current = null;
  resize();
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode === 'work') exitWork(); });

// ── 點選 ──────────────────────────────────────────────────
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
// 點擊＝左鍵（或手指）按下、移動 ≤ 6px、放開得夠快；按久了多半是在看視角，不當點擊
const CLICK_MOVE = 6, CLICK_MS = 450;
let down = null;
// 回傳 { object, data }：data 是 { kind: 'post' | 'work' | 'island', ... }
const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
function pickAt(x, y) {
  const rc = canvas.getBoundingClientRect();
  ndc.set(((x - rc.left) / rc.width) * 2 - 1, -((y - rc.top) / rc.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  let best = ray.intersectObjects(pickables, false)[0];
  let data = best && best.object.userData;
  for (const w of islandWorks) {
    if (!w.inst || !shown(w.inst.object)) continue;
    const meshes = [];
    w.inst.object.traverse((o) => { if (o.isMesh && shown(o)) meshes.push(o); });
    const h = ray.intersectObjects(meshes, false)[0];
    if (h && (!best || h.distance < best.distance)) { best = h; data = { kind: 'work', work: w, island: w.island }; }
  }
  return best ? { object: best.object, data } : null;
}
canvas.addEventListener('pointerdown', (e) => { down = e.button === 0 ? [e.clientX, e.clientY, performance.now()] : null; });
canvas.addEventListener('pointercancel', () => { down = null; });
canvas.addEventListener('pointerup', (e) => {
  const d = down; down = null;
  if (mode !== 'roam' || !d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > CLICK_MOVE || performance.now() - d[2] > CLICK_MS) return;
  const hit = pickAt(e.clientX, e.clientY);
  if (!hit) { closeCard(); return; }
  const u = hit.data;
  if (u.kind === 'post') { setSelected(hit.object); showCard('post', u.post, u.island); }
  else if (u.kind === 'work') focusWork(u.work);
  else focusIsland(u.island);
});

// 游標：滑鼠停在點得到的東西（石碑、島、作品）上時變成手指；不在畫面上多畫任何提示
// （只收回世界自己設的手指；進入作品後游標交給作品自己管，例如柵欄的「摸」）
let hoverAt = null, hoverDirty = false, hoverT = 0, ownCursor = false;
function setOwnCursor(on) {
  if (on === ownCursor) return;
  ownCursor = on; canvas.style.cursor = on ? 'pointer' : '';
}
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  hoverAt = [e.clientX, e.clientY]; hoverDirty = true;
});
canvas.addEventListener('pointerleave', () => { hoverAt = null; if (mode === 'roam') setOwnCursor(false); });
function updateHover(dt) {
  if (BG) return;
  if (mode !== 'roam' || down || !hoverAt) { setOwnCursor(false); return; }
  // 滑鼠沒動但鏡頭在飛或在轉時，東西也會跑到游標底下，所以每 0.12 秒也重看一次
  hoverT += dt;
  if (!hoverDirty && hoverT < 0.12) return;
  hoverDirty = false; hoverT = 0;
  setOwnCursor(!!pickAt(hoverAt[0], hoverAt[1]));
}

// ── 世界時間（全站共用；localStorage 的 world.time）──────────
const slider = $('time'), clock = $('clock'), nowBtn = $('now');
let followReal = store.get('world.live') !== '0';
let worldTime = parseFloat(store.get('world.time'));
const realHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
if (followReal || !isFinite(worldTime)) worldTime = realHour();
function syncUI() {
  slider.value = worldTime.toFixed(2);
  const m = Math.floor(worldTime * 60) % 1440;
  clock.textContent = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  nowBtn.setAttribute('aria-pressed', followReal);
}
slider.oninput = () => { followReal = false; worldTime = +slider.value; store.set('world.live', '0'); store.set('world.time', worldTime); syncUI(); };
nowBtn.onclick = () => { followReal = true; store.set('world.live', '1'); worldTime = realHour(); syncUI(); };
syncUI();

let dec = declination();
function applyTime(t) {
  // 高雄真實的太陽路徑（sun.js）：東升西落、正午在南邊；日期用今天，所以冬天低、夏天高
  const sun = new THREE.Vector3(...sunDir(t, dec)).normalize();
  U.uSun.value.copy(sun);
  const day = ss(-0.18, 0.22, sun.y), dusk = Math.exp(-(sun.y * sun.y) / 0.03);
  U.uDay.value = day; U.uDusk.value = dusk;
  sunLight.position.copy(sun).multiplyScalar(200);
  sunLight.intensity = 0.05 + 1.6 * day;
  sunLight.color.setRGB(1, 0.75 + 0.25 * day * (1 - dusk), 0.55 + 0.45 * day * (1 - dusk));
  hemi.intensity = 0.55 + 0.35 * day;
  hemi.color.setRGB(0.45 + 0.3 * day, 0.55 + 0.27 * day, 0.85);
  stoneMat.emissiveIntensity = 0.06 + 0.55 * (1 - day);
  return day;
}

// ── 啟動 ──────────────────────────────────────────────────
function resize() {
  const w = innerWidth, hgt = innerHeight;
  renderer.setSize(w, hgt, false); labels.setSize(w, hgt);
  if (mode === 'work' && current) current.inst.resize();
  else { camera.clearViewOffset(); camera.aspect = w / hgt; camera.updateProjectionMatrix(); }
}
addEventListener('resize', resize);
resize();

const posts = await loadPosts();
islands = groupIslands(posts);
islands.forEach(buildIsland);
await Promise.all(WORKS.filter(inWorld).map((w) => mountWorldWork(w).catch((e) => console.warn('作品載入失敗', w.id, e))));
buildDir();

const tag = BG ? [] : decodeURIComponent(location.hash.slice(1)).split('/');
if (tag[0]) {
  const i = islands.find((x) => x.id === tag[0]);
  const w = WORKS.find((x) => x.id === tag[0]);
  if (w && w.center) { camera.position.copy(w.center).add(new THREE.Vector3(60, 90, 140)); controls.target.copy(w.center); if (tag[1] === 'in' && w.inst) enterWork(w); else focusWork(w); }
  else if (i) focusIsland(i);
}

const clk = new THREE.Clock();
const frustum = new THREE.Frustum(), projView = new THREE.Matrix4();
// 自動品質：每 2 秒看一次平均幀時間
let ftSum = 0, ftN = 0, ftT = 0;
function autoQuality(raw) {
  if (raw > 0.2) return;            // 切分頁回來之類的長停頓不算
  ftSum += raw; ftN++; ftT += raw;
  if (ftT < 2) return;
  const avg = ftSum / ftN; ftSum = ftN = ftT = 0;
  const q0 = quality;
  if (avg > 1 / 40 && quality > 0.55) quality = Math.max(0.55, quality - 0.15);
  else if (avg < 1 / 58 && quality < 1) quality = Math.min(1, quality + 0.1);
  if (quality !== q0) { applyPR(); resize(); }
}
window.__worldInfo = () => ({ ...renderer.info.render, pixelRatio: renderer.getPixelRatio(), quality });
let first = true, tick = 0;
const bufSize = new THREE.Vector2();
renderer.setAnimationLoop(() => {
  const raw = clk.getDelta(), dt = Math.min(raw, 0.05);
  autoQuality(raw);
  if (followReal && (tick++ % 60 === 0)) { worldTime = realHour(); syncUI(); }
  if (tick % 600 === 1) dec = declination();   // 日期換了（過午夜）時，太陽的高度跟著換季
  const tNow = timeOverride ?? worldTime;
  const day = applyTime(tNow);
  U.uTime.value += dt;
  const pointScale = renderer.getDrawingBufferSize(bufSize).y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
  const ctx = { time: tNow, day, dusk: U.uDusk.value, sun: U.uSun.value, pointScale, reduce, camera };
  grassU.uScale.value = pointScale;
  projView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(projView);
  for (const p of live) {
    if (!p.update) continue;
    if (p.__sphere) { ctx.dist = camera.position.distanceTo(p.__sphere.center); ctx.inView = frustum.intersectsSphere(p.__sphere); }
    else { ctx.dist = 0; ctx.inView = true; }
    p.update(dt, ctx);
  }
  if (fly) {
    fly.k = Math.min(1, fly.k + dt / 1.4);
    const e = ss(0, 1, fly.k);
    camera.position.lerpVectors(fly.p0, fly.p1, e);
    controls.target.lerpVectors(fly.t0, fly.t1, e);
    if (fly.k >= 1) fly = null;
  }
  controls.update();
  updateHover(raw);
  renderer.render(scene, camera);
  if (mode === 'roam' && !BG) labels.render(scene, camera);
  if (first) { first = false; window.__ok = true; msg.style.display = 'none'; }
});
