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
  // config 的 enterView：進入時的鏡頭（世界單位，沿島的長軸／橫過長軸，島中心是 0；高度從路面算）
  //   from: [沿長軸, 橫過長軸, 高度]  鏡頭站的地方；at: [沿長軸, 高度]  看柵欄上的哪一點
  //   narrow（選填）：{ from, at }，畫面窄（手機、或文字面板打開後剩下的寬度不夠）時改用這個
  let view, narrow;
  if (isl && cfg.enterView) {
    const Y0 = 0.8, ZF = -2;   // 路面高度、柵欄所在（路的座標）
    const cv = (v) => ({ from: [v.from[0] / s, Y0 + v.from[2] / s, v.from[1] / s], at: [v.at[0] / s, Y0 + v.at[1] / s, ZF] });
    view = cv(cfg.enterView);
    if (cfg.enterView.narrow) narrow = cv(cfg.enterView.narrow);
  }
  // 畫面扣掉文字面板（寬螢幕進來時面板會打開）後的寬高比
  const visibleAspect = () => { const W = innerWidth, P = W >= 1000 ? Math.min(340, W * 0.86) : 0; return (W - P) / innerHeight; };
  const fe = createFence(THREE, { grown: true, island: !!isl, scale: s, roadLength, k, cx, fenceLength, view, shared: { uDay: world.shared.uDay } });
  // 土面比島的草地高一點點，路緣沉下去就像埋進土裡
  if (isl) fe.group.position.y = isl.top + 0.03 - fe.SOIL * s;
  let ui = null, cam = null, fov0 = 0, isNear = false;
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
    get view() {
      const md = (k && k < 1 ? 1.2 : 3) * s;
      if (narrow && visibleAspect() < 1.5) return { side: rel(narrow.from), aim: rel(narrow.at), minDistance: md, maxDistance: 70 * s };
      return { side: rel(fit(fe.views.side, undefined, fe.aim)), aim: rel(fe.aim), minDistance: md, maxDistance: 70 * s };
    },
    update(dt, ctx) {
      fe.U.uScale.value = ctx.pointScale;
      const d = fe.distTo(ctx.camera.position); isNear = isNear ? d < 9 : d < 7.5; fe.setNear(isNear);   // 鐵條的粗細網格：約 5 個像素寬以下就用三角形的細桿
      if (ui) { if (fe.state.detail !== 1) fe.setDetail(1); ui.update(dt, fe.update(dt)); return; }
      const f = ctx.dist < far ? 1 : 0;
      if (f !== fe.state.detail) fe.setDetail(f);
      if (ctx.inView && f > 0) fe.update(dt);
      else fe.U.uTime.value += dt;
    },
    enter(env) {
      // 手機直式用 narrow 鏡頭時，畫面太窄放不下大樓和颱風：暫時把視角放寬，離開時還原
      if (narrow && visibleAspect() < 0.75) { fov0 = env.camera.fov; env.camera.fov = 80; env.camera.updateProjectionMatrix(); cam = env.camera; }
      fe.regrow();
      ui = mountUI({ core: fe, THREE, camera: env.camera, controls: env.controls, center: env.center, host: 'world', onExit: env.onExit });
    },
    exit() {
      if (ui) { ui.destroy(); ui = null; }
      if (cam && fov0) { cam.fov = fov0; cam.updateProjectionMatrix(); fov0 = 0; }
      fe.state.speed = 1;
    },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); fe.dispose(); },
  };
}
