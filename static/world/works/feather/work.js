// 自由落體 鵝毛 · 放進世界的版本（格式見 typhoon/work.js 與技能說明）
// 自由落體島的中央（config：onIsland）：這座島只有這一件，兩篇文章（0065、0067）都在裡面。
import { createFeather, VIEWS } from './core.js?v=__BUILD__';
import { mountUI, viewFor } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const isl = world.island, s = isl ? isl.scale : 1, ang = isl ? (isl.angle * Math.PI) / 180 : 0;
  const q = createFeather(THREE, { scale: s });
  if (isl) q.group.position.y = isl.top;
  let ui = null;
  const sun = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  // LOD（ctx.dist 是到作品上方 8 單位那一點的距離）：<34 全部；<110 沒有粒子與細線；更遠四次繪製（羽毛、書、屋頂、地面），鵝毛照樣慢慢落
  const detailAt = (d) => (d < 34 ? 2 : d < 110 ? 1 : 0);
  return {
    object: q.group,
    hitRadius: 10 * s, hitHeight: 20 * s, seaHole: 0, labelY: 24,
    focusDistance: 62,
    boundRadius: 18,
    // 進入時才算：從塔頂、鵝毛要落下的地方開始
    get view() {
      q.goto(0); const v = viewFor(THREE, q, VIEWS.follow, innerWidth / innerHeight);
      return { side: v.p.sub(q.group.position).toArray(), aim: v.t.sub(q.group.position).toArray(), minDistance: 0.3 * s, maxDistance: 46 * s };
    },
    update(dt, ctx) {
      sun.copy(ctx.sun).applyAxisAngle(Y, -ang);
      q.setLight(ctx.day, ctx.dusk, sun, ctx.pointScale);
      if (ui) { q.setDetail(2); q.update(dt, ctx.camera); ui.update(dt); }
      else { q.setDetail(detailAt(ctx.dist)); if (ctx.inView) q.update(dt, ctx.camera); }
      q.events.length = 0;   // 聲音事件只有進入後才會被 ui 播
    },
    enter(env) { q.setDetail(2); q.begin(); ui = mountUI({ core: q, THREE, camera: env.camera, controls: env.controls, onExit: env.onExit, setTime: env.setTime }); },
    exit() { if (ui) { ui.destroy(); ui = null; } },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); q.dispose(); },
  };
}
