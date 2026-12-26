// 瑪西亞斯 · 放進世界的版本（格式見 typhoon/work.js 與技能說明）
// 住在自己系列的島上（config：onIsland，島中心）：松樹、倒吊的半人羊、阿波羅、神殿的殘柱、月白階梯。
// 沒進入時照世界的時間換樣子：白天倒著吹、入夜掃描、凌晨 0–5 點半階梯發光（core.idle）。
// 進入後，整個世界的時間跟著段落走（黃昏 → 入夜 → 3：33），離開時還給世界。
import { createMarsyas, VIEWS } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const isl = world.island, s = isl ? isl.scale : 1;
  const m = createMarsyas(THREE, { scale: s, skyGLSL: world.skyGLSL, shared: world.shared });
  if (isl) m.group.position.y = isl.top;
  let ui = null, env = null;
  // LOD（ctx.dist 是到島心上方那一點的距離）：<48 全部（這時才開始刻細的雕像）；<190 粗的雕像、沒有粒子；更遠只剩樹、柱子、雕像
  const detailAt = (d) => (d < 48 ? 2 : d < 190 ? 1 : 0);
  const rel = (a) => m.toWorld(a).sub(m.group.position).toArray();
  return {
    object: m.group,
    hitRadius: 6 * s,
    hitHeight: 10 * s,
    seaHole: 0,
    labelY: 12,
    focusDistance: 28,
    boundRadius: 17,          // 球心在 y = 8：要包住樹、柱子和往後走上天的階梯
    get view() { const v = VIEWS[1](innerWidth / innerHeight < 0.9); return { side: rel(v.p), aim: rel(v.t), minDistance: 0.5 * s, maxDistance: 60 * s }; },
    update(dt, ctx) {
      m.setLight(ctx.day, ctx.pointScale);
      if (ui) {
        const ev = m.step(dt);
        if (env.setTime) env.setTime(m.hour);
        m.setDetail(2); m.update(dt, ctx.camera, 11); ui.update(dt, ev);
        return;
      }
      m.idle(ctx.time);
      m.setDetail(detailAt(ctx.dist));
      if (ctx.inView && (ctx.dist < 420 || m.building)) m.update(dt, ctx.camera, ctx.dist < 48 ? 6 : 3);
    },
    enter(e) { env = e; ui = mountUI({ core: m, THREE, camera: e.camera, controls: e.controls, onExit: e.onExit }); },
    exit() { if (ui) { ui.destroy(); ui = null; } if (env && env.setTime) env.setTime(null); env = null; m.leave(); },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); m.dispose(); },
  };
}
