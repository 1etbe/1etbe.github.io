// 莫斯科藍孔雀魚 · 放進世界的版本（格式見 typhoon/work.js 與技能說明）
// 住在散篇島上（config：onIsland）：一個木櫃上放著水草缸，六條孔雀魚（三公三母）在游。
// world.island = { R, top, scale, angle, stretch }；沒有 island 時就當成海上的作品。
import { createGuppy, VIEWS } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const isl = world.island;
  const s = isl ? isl.scale : 1;
  const g = createGuppy(THREE, { scale: s, stand: true });
  if (isl) g.group.position.y = isl.top + 0.004;
  let ui = null;
  // LOD（ctx.dist 是到作品上方 8 單位那一點的距離）：更遠時魚缸只剩十幾個像素寬，換成合成的樣子（三個網格、不動）
  const NEAR = 45;
  const rel = (a) => { g.group.updateMatrixWorld(true); return g.toWorld(a).sub(g.group.position).toArray(); };
  return {
    object: g.group,
    hitRadius: 0.5 * s,
    hitHeight: 1.1 * s,
    seaHole: 0,
    labelY: 4,
    focusDistance: isl ? 8 : 12,
    boundRadius: 0.8 * s + 0.5,
    // 進入時才算：看全缸（作品的縮放與方向換成世界座標；直式螢幕退後一點）
    get view() {
      const v = VIEWS.all(innerWidth / innerHeight < 0.9);
      return { side: rel(v.p), aim: rel(v.t), minDistance: 0.06 * s, maxDistance: 3 * s };
    },
    update(dt, ctx) {
      g.setLight(0.3 + 0.7 * ctx.day);   // 粒子水草、小點、飼料跟著天色
      if (ui) { g.setDetail(1); g.update(dt, ctx.camera, ctx.pointScale); ui.update(dt); return; }
      g.setDetail(ctx.dist < NEAR ? 1 : 0);
      if (ctx.inView && ctx.dist < NEAR) g.update(dt, ctx.camera, ctx.pointScale);
    },
    enter(env) {
      ui = mountUI({ core: g, THREE, camera: env.camera, controls: env.controls, host: 'world', onExit: env.onExit });
    },
    exit() { if (ui) { ui.destroy(); ui = null; } },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); g.dispose(); },
  };
}
