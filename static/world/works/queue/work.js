// 排隊的人潮 · 放進世界的版本（格式見 typhoon/work.js 與技能說明）
// 住在散篇島上（config：onIsland）：路北側的草地上，一條流水線上的隊伍、一台蒸汽咖啡機、外側的白亮走廊。
import { createQueue, VIEWS } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const isl = world.island, s = isl ? isl.scale : 1, ang = isl ? (isl.angle * Math.PI) / 180 : 0;
  const q = createQueue(THREE, { scale: s });
  if (isl) q.group.position.y = isl.top;
  let ui = null;
  const sun = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  // LOD（ctx.dist 是到作品上方 8 單位那一點的距離）：<26 全部；<95 粗的人、沒有小零件；更遠只剩機器、燈、白框和錐形小人，也不動
  const detailAt = (d) => (d < 26 ? 2 : d < 95 ? 1 : 0);
  const rel = (a) => q.toWorld(a).sub(q.group.position).toArray();
  return {
    object: q.group,
    hitRadius: 5 * s, hitHeight: 3 * s, seaHole: 0, labelY: 4,
    focusDistance: isl ? 13 : 16,
    boundRadius: 11,
    // 進入時才算（作品的縮放與方向換成世界座標；直式螢幕退後、站高一點）
    get view() {
      const v = VIEWS.all(innerWidth / innerHeight < 0.9);
      return { side: rel(v.p), aim: rel(v.t), minDistance: 0.5 * s, maxDistance: 22 * s };
    },
    update(dt, ctx) {
      sun.copy(ctx.sun).applyAxisAngle(Y, -ang);
      q.setLight(ctx.day, ctx.dusk, sun, ctx.pointScale);
      if (ui) { q.setDetail(2, !q.phone || ui.close); q.update(dt, ctx.camera); ui.update(dt); return; }
      const l = detailAt(ctx.dist);
      q.setDetail(ctx.inView || l === 0 ? l : 1);
      if (ctx.inView && l > 0) q.update(dt, ctx.camera, l === 2 || ctx.dist < 60);
    },
    enter(env) { q.load(); ui = mountUI({ core: q, THREE, camera: env.camera, controls: env.controls, onExit: env.onExit, setTime: env.setTime }); },
    exit() { if (ui) { ui.destroy(); ui = null; } },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); q.dispose(); },
  };
}
