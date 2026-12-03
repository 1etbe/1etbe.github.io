// 路邊的交叉鐵柵欄 · 放進世界的版本（格式見 typhoon/work.js 與 README）
// 住在散篇島上（config：onIsland），縮小成一條橫貫島的破爛柏油路，柵欄立在路邊。
// world.island = { R: 島半徑, top: 島頂草地高度, scale, angle, stretch: 島沿長軸拉長的倍數 }；沒有 island 時就當成海上的作品。
import { createFence, fit } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

export function mount(THREE, world) {
  const isl = world.island;
  const s = isl ? isl.scale : 1;
  // 路長：橫貫島頂（島頂草地半徑約 0.78R，兩端留一點參差）；島被拉長時（stretch，沿路的方向）路也跟著變長
  const roadLength = isl ? (2 * 0.74 * isl.R * (isl.stretch || 1)) / s : undefined;
  // 在世界裡遠遠看到的是已經長好的柵欄；走進去時才從瀝青重新長出來
  // config 的 fenceSpan：[起, 迄]，柵欄沿著路從哪裡到哪裡（世界單位，島中心是 0）；fenceHeight（選填，世界單位）：等比例縮小到這個高度
  const cfg = world.cfg || {};
  let k, cx, fenceLength;
  if (isl && (cfg.fenceHeight || cfg.fenceSpan)) {
    k = cfg.fenceHeight ? cfg.fenceHeight / (5 * s) : 1;   // 5 = 柵欄原本的高度（柵欄座標）；不寫就是原本的大小
    const [a, b] = cfg.fenceSpan || [-8.25, 8.25];
    cx = (a + b) / 2 / s; fenceLength = (b - a) / s / k;
  }
  // config 的 lookToward（世界的 [x, z]）：進入時鏡頭朝那裡看，換成路自己的座標方向
  let lookDir;
  if (isl && cfg.lookToward && isl.pos) {
    const th = ((isl.angle || 0) * Math.PI) / 180, wx = cfg.lookToward[0] - isl.pos[0], wz = cfg.lookToward[1] - isl.pos[1];
    lookDir = [wx * Math.cos(th) - wz * Math.sin(th), wx * Math.sin(th) + wz * Math.cos(th)];
  }
  const fe = createFence(THREE, { grown: true, island: !!isl, scale: s, roadLength, k, cx, fenceLength, lookDir, shared: { uDay: world.shared.uDay } });
  // 土面比島的草地高一點點，路緣沉下去就像埋進土裡
  if (isl) fe.group.position.y = isl.top + 0.03 - fe.SOIL * s;
  let ui = null;
  // LOD：鐵線和草很細，太遠只會閃爍，所以遠處只留路面
  const far = isl ? 420 : 700;
  const rel = (a) => fe.toWorld(a).sub(fe.group.position).toArray();
  return {
    object: fe.group,
    hitRadius: isl ? 4 : 20,
    hitHeight: isl ? 5 : 16,
    seaHole: 0,
    labelY: 13,
    focusDistance: isl ? 48 : 70,
    boundRadius: isl ? 20 : 24,
    // 進入時才算：依螢幕直橫、作品的縮放與方向
    get view() { return { side: rel(fit(fe.views.side, undefined, fe.aim)), aim: rel(fe.aim), minDistance: (k && k < 1 ? 1.2 : 3) * s, maxDistance: 70 * s }; },
    update(dt, ctx) {
      fe.U.uScale.value = ctx.pointScale;
      if (ui) { if (fe.state.detail !== 1) fe.setDetail(1); ui.update(dt, fe.update(dt)); return; }
      const f = ctx.dist < far ? 1 : 0;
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
