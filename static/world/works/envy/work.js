// 害怕別人嫉妒的心情 · 放進世界的版本（格式見 typhoon/work.js 與技能說明）
// 住在散篇島上（config：onIsland）：路南側右半邊的草地上，一個鏡子做的倉鼠輪和五盞像眼睛的探照燈。
import { createEnvy, VIEWS } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const isl = world.island, s = isl ? isl.scale : 1, ang = isl ? (isl.angle * Math.PI) / 180 : 0;
  const q = createEnvy(THREE, { scale: s, world });
  if (isl) q.group.position.y = isl.top;
  let ui = null;
  const sun = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  // LOD（ctx.dist 是到作品上方 8 單位那一點的距離）：<32 全部；<95 沒有光束、鏈子、光暈，鏡子裡只有兩個像；更遠三次繪製，什麼都不動
  const detailAt = (d) => (d < 32 ? 2 : d < 95 ? 1 : 0);
  const rel = (a) => q.toWorld(a).sub(q.group.position).toArray();
  return {
    object: q.group,
    hitRadius: 5 * s, hitHeight: 7 * s, seaHole: 0, labelY: 4,
    focusDistance: isl ? 17 : 20,
    boundRadius: 11,
    // 進入時才算（作品的縮放與方向換成世界座標；直式螢幕退後、站高一點）
    get view() {
      const v = VIEWS.all(innerWidth / innerHeight < 0.9);
      return { side: rel(v.p), aim: rel(v.t), minDistance: 1.2 * s, maxDistance: 30 * s };
    },
    update(dt, ctx) {
      sun.copy(ctx.sun).applyAxisAngle(Y, -ang);
      q.setLight(sun, ctx.pointScale);
      if (ui) { q.setDetail(2); q.update(dt, ctx.camera); ui.update(dt); }
      else {
        const l = detailAt(ctx.dist); q.setDetail(l);
        if (ctx.inView) { if (l > 0) q.update(dt, ctx.camera); else q.look(ctx.camera); }   // 遠看只更新眼睛的位置（鏡子裡的樣子跟著看的角度變）
      }
      q.events.length = 0;   // 聲音事件只有進入後才會被 ui 播
    },
    enter(env) { q.begin(); ui = mountUI({ core: q, THREE, camera: env.camera, controls: env.controls, onExit: env.onExit, setTime: env.setTime }); },
    exit() { if (ui) { ui.destroy(); ui = null; } q.begin(); q.events.length = 0; },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); q.dispose(); },
  };
}
