// 颱風誕生 · 世界裡的縮小版
// 每件作品的 preview.js 都遵守同一個格式：
//   export function create(THREE) → { object, update(dt, ctx) }
//   ctx = { time(0–24), day(0–1), dusk, sun, pointScale, reduce }
export function create(THREE) {
  const N = 6000, R = 9;
  const rnd = (() => { let a = 20260530; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
  const g = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const pos = new Float32Array(N * 3), arm = new Float32Array(N), u = new Float32Array(N), seed = new Float32Array(N), type = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const wall = i < N * 0.18;
    type[i] = wall ? 1 : 0;
    arm[i] = wall ? rnd() * Math.PI * 2 : Math.floor(rnd() * 5) * Math.PI * 2 / 5 + g() * 0.35;
    u[i] = rnd(); seed[i] = g();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aArm', new THREE.BufferAttribute(arm, 1));
  geo.setAttribute('aU', new THREE.BufferAttribute(u, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.setAttribute('aType', new THREE.BufferAttribute(type, 1));
  const uni = { uTime: { value: 0 }, uScale: { value: 500 }, uDay: { value: 1 }, uSun: { value: new THREE.Vector3(0, 1, 0) } };
  const mat = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: `attribute float aArm,aU,aSeed,aType;uniform float uTime,uScale;varying float vA;varying float vH;
      void main(){float r,th,y;
        if(aType<.5){r=mix(1.3,${R.toFixed(1)},pow(aU,1.15));th=aArm+1.7*log(${R.toFixed(1)}/r)+uTime*(.9/(.4+r*.18));
          y=abs(aSeed)*(1.-aU*.7)*2.4+.5;vA=smoothstep(0.,.08,aU)*smoothstep(1.,.75,aU);}
        else{float hh=fract(aU+uTime*.12);r=1.1+.15*aSeed+hh*.5;th=aArm+uTime*2.2;y=hh*3.2+.3;vA=smoothstep(0.,.15,hh)*smoothstep(1.,.7,hh);}
        vec3 p=vec3(r*cos(th),y,-r*sin(th));vH=y/3.;
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(.55*uScale/-mv.z,1.,10.);}`,
    fragmentShader: `uniform float uDay;varying float vA;varying float vH;
      void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
        vec3 c=mix(vec3(.28,.33,.45),vec3(.97,.96,.92),.35+.65*uDay)*(.8+.3*vH);
        c+=vec3(.95,.76,.31)*(1.-uDay)*.25;
        gl_FragColor=vec4(c,pow(1.-d,1.4)*vA*(.55+.15*uDay));}`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const object = new THREE.Group();
  object.add(pts);
  object.position.y = 0.4;
  return {
    object,
    update(dt, ctx) {
      uni.uTime.value += dt * (ctx.reduce ? 0.3 : 1);
      uni.uScale.value = ctx.pointScale;
      uni.uDay.value = ctx.day;
    },
  };
}
