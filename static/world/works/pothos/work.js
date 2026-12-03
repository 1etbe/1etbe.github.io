// 窗台上的盆栽 · 放進世界的版本（格式見 typhoon/work.js 與技能說明）
// 住在散篇島上（config：onIsland），柏油路北側的一棟破損大樓；頂樓陽台的前緣有一盆黃金葛。
// world.island = { R, top, scale, angle, stretch }；沒有 island 時就當成海上的作品。
import { createPothos, VIEWS } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const isl = world.island;
  const s = isl ? isl.scale : 1;
  const po = createPothos(THREE, { world: true, scale: s });
  if (isl) po.group.position.y = isl.top + 0.01;
  let ui = null;
  // LOD：近 → 全部（盆栽是點，很細）；遠 → 只畫大樓（實體網格，一直都在）
  const LOD = [[90, 1], [Infinity, 0.5]];
  const detailAt = (d) => LOD.find(([max]) => d < max)[1];
  const rel = (a) => po.toWorld(a).sub(po.group.position).toArray();
  const sh = world.shared;
  return {
    object: po.group,
    hitRadius: isl ? 2.4 * s / 0.3 : 8,
    hitHeight: isl ? 11 * s : 12,
    seaHole: 0,
    labelY: 14,
    focusDistance: isl ? 26 : 40,
    boundRadius: isl ? 16 * s : 16,
    // 進入時才算：近看盆栽（作品的縮放與方向換成世界座標）
    get view() { return { side: rel(VIEWS.near.p), aim: rel(VIEWS.near.t), minDistance: 0.3 * s, maxDistance: 48 * s }; },
    update(dt, ctx) {
      po.U.uScale.value = ctx.pointScale * s;
      po.setLight(sh.uDay.value, sh.uDusk.value);
      if (ui) { if (po.state.detail !== 1) po.setDetail(1); po.update(dt); ui.update(dt); return; }
      const f = detailAt(ctx.dist);
      if (f !== po.state.detail) po.setDetail(f);
      po.update(dt);
    },
    enter(env) {
      ui = mountUI({ core: po, THREE, camera: env.camera, controls: env.controls, host: 'world', onExit: env.onExit });
    },
    exit() { if (ui) { ui.destroy(); ui = null; } },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); po.dispose(); },
  };
}
