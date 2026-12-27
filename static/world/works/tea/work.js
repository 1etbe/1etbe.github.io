// 紅茶茶包 & 柚香 · 放進世界的版本（格式見 typhoon/work.js 與技能說明）
// 住在散篇島上（config：onIsland）：一張圓桌、兩張椅子，桌上一杯紅茶。
// world.island = { R, top, scale, angle, stretch }；沒有 island 時就當成海上的作品。
import { createTea, VIEWS } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const isl = world.island;
  const s = isl ? isl.scale : 1;
  const tea = createTea(THREE, { scale: s });
  if (isl) tea.group.position.y = isl.top + 0.004;
  let ui = null;
  // LOD：近 → 全部；遠 → 桌椅和杯子合成一個網格、影子合成一個（兩次繪製，不動）
  const NEAR = 30;
  const rel = (a) => tea.toWorld(a).sub(tea.group.position).toArray();
  return {
    object: tea.group,
    hitRadius: 0.7 * s,
    hitHeight: 1 * s,
    seaHole: 0,
    labelY: 4,
    focusDistance: isl ? 10 : 14,
    boundRadius: 1.2 * s + 0.5,
    // 進入時才算：全景（作品的縮放與方向換成世界座標）
    get view() {
      // 直式螢幕（手機）退後一點，兩張椅子才放得進畫面
      const t = VIEWS.room.t, p = innerWidth / innerHeight < 0.85 ? VIEWS.room.p.map((v, k) => t[k] + (v - t[k]) * 1.5) : VIEWS.room.p;
      return { side: rel(p), aim: rel(t), minDistance: 0.025 * s, maxDistance: 3.4 * s };
    },
    update(dt, ctx) {
      tea.U.uScale.value = ctx.pointScale * s;
      if (ui) { if (tea.state.detail !== 1) tea.setDetail(1); tea.update(dt, ctx.camera); ui.update(dt); return; }
      const f = ctx.dist < NEAR ? 1 : 0;
      if (f !== tea.state.detail) tea.setDetail(f);
      if (ctx.inView) tea.update(dt, ctx.camera);
    },
    enter(env) {
      ui = mountUI({ core: tea, THREE, camera: env.camera, controls: env.controls, host: 'world', onExit: env.onExit });
    },
    exit() { if (ui) { ui.destroy(); ui = null; } },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); tea.dispose(); },
  };
}
