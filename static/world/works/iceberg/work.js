// 憤怒 · 放進世界的版本（格式見 typhoon/work.js 與技能說明）
// 住在憤怒島中央（config：onIsland）：左邊是憤怒的氣味，右邊留給憤怒的聲音。
import { createIceberg, VIEWS } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const isl = world.island, s = isl ? isl.scale : 1, ang = isl ? (isl.angle * Math.PI) / 180 : 0;
  const q = createIceberg(THREE, { scale: s });
  if (isl) q.group.position.y = isl.top;
  let ui = null;
  const sun = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  // LOD（ctx.dist 是到作品上方 8 單位那一點的距離）：<36 全部；<120 沒有霧、水滴、碎屑；更遠合成兩次繪製，什麼都不動
  const detailAt = (d) => (d < 36 ? 2 : d < 120 ? 1 : 0);
  const rel = (a) => q.toWorld(a).sub(q.group.position).toArray();
  return {
    object: q.group,
    hitRadius: 7 * s, hitHeight: 8 * s, seaHole: 0, labelY: 4,
    focusDistance: isl ? 21 : 24,
    boundRadius: 14,
    // 進入時才算（作品的縮放與方向換成世界座標；直式螢幕退後、站高一點）
    get view() {
      const v = VIEWS.all(innerWidth / innerHeight < 0.9);
      return { side: rel(v.p), aim: rel(v.t), minDistance: 0.3 * s, maxDistance: 32 * s };
    },
    update(dt, ctx) {
      sun.copy(ctx.sun).applyAxisAngle(Y, -ang);
      q.setLight(ctx.day, ctx.dusk, sun, ctx.pointScale);
      if (ui) { q.setDetail(2); q.update(dt, ctx.camera); ui.update(dt); }
      else {
        const l = detailAt(ctx.dist); q.setDetail(l);
        if (ctx.inView && l > 0) q.update(dt, ctx.camera);
      }
      q.events.length = 0;   // 聲音事件只有進入後才會被 ui 播
    },
    enter(env) { q.begin(); ui = mountUI({ core: q, THREE, camera: env.camera, controls: env.controls, onExit: env.onExit, setTime: env.setTime }); },
    exit() { if (ui) { ui.destroy(); ui = null; } if (q.crying) { q.setCry(false); q.events.length = 0; } },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); q.dispose(); },
  };
}
