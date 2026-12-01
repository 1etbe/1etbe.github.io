// 颱風誕生 · 放進世界的版本
// 每件「直接活在世界裡」的作品都提供 work.js，格式：
//   export function mount(THREE, world) → {
//     object,            放進世界的 3D 物件（世界會幫你擺到 config 的 at 位置）
//     hitRadius,         點選範圍
//     view: { side, aim, minDistance, maxDistance },  進入時的鏡頭（相對作品中心）
//     update(dt, ctx),   每幀
//     enter(env), exit(), resize()
//   }
// world = { skyGLSL, shared(共用 uniforms) }；env = { camera, controls, center, onExit, setPixelRatio }
import { createTyphoon, SIDE, AIM } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const ty = createTyphoon(THREE, { lite: true, skyGLSL: world.skyGLSL, shared: world.shared, seaRadius: 110 });
  let ui = null;
  return {
    object: ty.group,
    hitRadius: 34,
    view: { side: SIDE, aim: AIM, minDistance: 8, maxDistance: 220 },
    update(dt, ctx) {
      ty.U.uScale.value = ctx.pointScale;
      const moved = ty.update(dt);
      if (ui) ui.update(dt, moved);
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
  };
}
