// 颱風誕生 · 放進世界的版本
// 每件「直接活在世界裡」的作品都提供 work.js，格式：
//   export function mount(THREE, world) → {
//     object,            放進世界的 3D 物件（世界會幫你擺到 config 的 at 位置）
//     hitRadius,         點選範圍
//     view: { side, aim, minDistance, maxDistance },  進入時的鏡頭（相對作品中心）
//     update(dt, ctx),   每幀；ctx.dist = 鏡頭到作品中心的距離，ctx.inView = 是否在畫面裡
//                        （作品自己決定遠處要畫多少，見下方 LOD）
//     enter(env), exit(), resize()
//   }
// world = { skyGLSL, shared(共用 uniforms) }；env = { camera, controls, center, onExit, setPixelRatio }
import { createTyphoon, SIDE, AIM } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const ty = createTyphoon(THREE, { lite: true, skyGLSL: world.skyGLSL, shared: world.shared, seaRadius: 110 });
  let ui = null;
  // LOD：離越遠畫越少。近 1、中 0.3、遠 0.1、很遠只留海面
  const LOD = [[260, 1], [600, 0.3], [1100, 0.1], [Infinity, 0]];
  const detailAt = (d) => LOD.find(([max]) => d < max)[1];
  return {
    object: ty.group,
    hitRadius: 34,
    view: { side: SIDE, aim: AIM, minDistance: 8, maxDistance: 220 },
    update(dt, ctx) {
      ty.U.uScale.value = ctx.pointScale;
      if (ui) { if (ty.state.detail !== 1) ty.setDetail(1); ui.update(dt, ty.update(dt)); return; }
      const f = detailAt(ctx.dist);
      if (f !== ty.state.detail) ty.setDetail(f);
      // 不在畫面裡或遠到看不到：只讓時間走，跳過海鳥與粒子的更新
      if (ctx.inView && f > 0) ty.update(dt);
      else ty.U.uTime.value += dt;
    },
    enter(env) {
      if (ty.state.lite && !env.preferLite) ty.build(false);
      ui = mountUI({ core: ty, THREE, camera: env.camera, controls: env.controls, center: env.center, host: 'world', onExit: env.onExit, onLite: env.setLite });
    },
    exit() {
      if (ui) { ui.destroy(); ui = null; }
      ty.state.birth = false;
      if (!ty.state.lite) ty.build(true);
    },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); ty.dispose(); },
  };
}
