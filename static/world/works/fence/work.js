// 路邊的交叉鐵柵欄 · 放進世界的版本（格式見 typhoon/work.js 與 README）
// 這件作品是一塊漂在海上的瀝青，不需要自己的海，所以 seaHole: 0（世界的海不挖洞）。
import { createFence, SIDE, AIM, fit } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  // 在世界裡遠遠看到的是已經長好的柵欄；走進去時才從瀝青重新長出來
  const fe = createFence(THREE, { grown: true, shared: { uDay: world.shared.uDay } });
  let ui = null;
  // LOD：鐵線很細，太遠只會閃爍，所以遠處只留瀝青
  const detailAt = (d) => (d < 700 ? 1 : 0);
  return {
    object: fe.group,
    hitRadius: 20,
    seaHole: 0,
    labelY: 13,
    focusDistance: 70,
    boundRadius: 24,
    get view() { return { side: fit(SIDE), aim: AIM, minDistance: 3, maxDistance: 70 }; },   // 進入時才算（依螢幕直橫）
    update(dt, ctx) {
      fe.U.uScale.value = ctx.pointScale;
      if (ui) { if (fe.state.detail !== 1) fe.setDetail(1); ui.update(dt, fe.update(dt)); return; }
      const f = detailAt(ctx.dist);
      if (f !== fe.state.detail) fe.setDetail(f);
      if (ctx.inView && f > 0) fe.update(dt);
      else fe.U.uTime.value += dt;
    },
    enter(env) {
      fe.regrow();
      ui = mountUI({ core: fe, THREE, camera: env.camera, controls: env.controls, center: env.center, host: 'world', onExit: env.onExit });
    },
    exit() {
      if (ui) { ui.destroy(); ui = null; }
      fe.state.speed = 1;
    },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); fe.dispose(); },
  };
}
