// 臉 · 放進世界的版本（格式見 typhoon/work.js 與技能說明）
// 住在散篇島上（config：onIsland）：路南側草地上空飄著九張各不相同的面具，正面朝南；地上一個量測用的圓。
// world.island = { R, top, scale, angle, stretch }；沒有 island 時就當成海上的作品。
import { createFaces, VIEWS } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const isl = world.island;
  const s = isl ? isl.scale : 1;
  const f = createFaces(THREE, { scale: s });
  if (isl) f.group.position.y = isl.top;
  let ui = null;
  // LOD（ctx.dist 是到作品上方 8 單位那一點的距離）：<35 全部；<140 拿掉描邊、角、天氣、高度虛線；更遠只剩九張面具
  const detailAt = (d) => (d < 35 ? 2 : d < 140 ? 1 : 0);
  const rel = (a) => f.toWorld(a).sub(f.group.position).toArray();
  return {
    object: f.group,
    hitRadius: 1.7 * s,
    hitHeight: 3.2 * s,
    seaHole: 0,
    labelY: 4,
    focusDistance: isl ? 9 : 12,
    // 世界判斷「在不在畫面裡」的球心在 y = 8；面具飄在島頂上方 0.7–3 公尺，球要大到往下包住它們
    boundRadius: 6.6,
    // 進入時才算：看整群（作品的縮放與方向換成世界座標；直式螢幕退後一點）
    get view() {
      const v = VIEWS.all(innerWidth / innerHeight < 0.9);
      return { side: rel(v.p), aim: rel(v.t), minDistance: 0.3 * s, maxDistance: 7 * s };
    },
    update(dt, ctx) {
      f.setLight(ctx.day, ctx.pointScale * 2 * Math.tan(((ctx.camera.fov || 50) * Math.PI) / 360));
      if (ui) { f.setDetail(2); f.update(dt, true); ui.update(dt); return; }
      f.setDetail(detailAt(ctx.dist));
      // 看得到、而且不太遠才飄動；走近了（<35）腦內的天氣才會自己來
      if (ctx.inView && ctx.dist < 60) f.update(dt, ctx.dist < 35);
    },
    enter(env) {
      ui = mountUI({ core: f, THREE, camera: env.camera, controls: env.controls, onExit: env.onExit });
    },
    exit() { if (ui) { ui.destroy(); ui = null; } },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); f.dispose(); },
  };
}
