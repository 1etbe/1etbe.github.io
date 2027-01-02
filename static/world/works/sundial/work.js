// 日晷 · 放進世界的版本（格式見 typhoon/work.js 與技能說明）
// 整座島就是日晷廣場：作品自己帶著島（地面、岩壁、日晷、邊樹與鳥），用 config 的 at 放在海上，不挖海洞。
// 朝、午、夕都在這裡，之後的夜也做在這件作品裡（core.js 的段落時間軸、ui.js 的原文與按鈕；夕專用的東西在 dusk.js）。
// 進入後，整個世界的時間跟著段落走（朝：凌晨 → 日出 → 早上；夕：日落前一小時 → 日落），離開時還給世界。
import { createSundial, R } from './core.js?v=__BUILD__';
import { mountUI } from './ui.js?v=__BUILD__';

const SCALE = 0.25;     // 作品座標（島半徑 90）縮成世界大小（島半徑約 22）
const TOP = 1.95;       // 和其他島一樣高出海面

export function mount(THREE, world) {
  // 太陽和世界共用 sun.js（高雄真實的路徑）：光線從今天日出的方位射來
  const sd = createSundial(THREE, { world: true, beamFar: 1700 / SCALE });
  sd.group.scale.setScalar(SCALE);
  sd.group.position.y = TOP;
  const sh = world.shared;
  let ui = null, env = null, level = 0;
  // LOD：旗子很細，遠了就只畫一部分（地面那層珠光會補上整片的感覺）
  // 第三個數：換成遠看用的旗子（每支 4 個三角形，近看 22 個）。50 單位外一面布只有兩三個像素；從散篇島看過來（約 100）不到 1.5 個像素
  const LOD = [[50, 1, false], [90, 1, true], [140, 0.8, true], [320, 0.35, true], [700, 0.15, true], [Infinity, 0.06, true]];
  const levelAt = (d) => LOD.findIndex(([max]) => d < max);
  const rel = (a) => sd.toWorld(a).sub(sd.group.position).toArray();
  return {
    object: sd.group,
    hitRadius: R * SCALE,
    hitHeight: 10,
    seaHole: 0,
    labelY: 12,
    focusDistance: 80,
    boundRadius: R * SCALE + 6,
    // 進入時的鏡頭＝朝的鏡頭（作品座標換成相對作品中心的世界座標）
    get view() { const v = sd.views[1](); return { side: rel(v.pos), aim: rel(v.aim), minDistance: 0.05, maxDistance: 320 }; },
    update(dt, ctx) {
      if (ui) {
        const hour = sd.step(dt);
        if (env.setTime) env.setTime(hour);
        if (env.setWarm) env.setWarm(sd.state.eve);   // 夕：天空和海變成昔橘
        if (level !== 0) { level = 0; sd.setDetail(1); }
        sd.setProps(true, true);
        sd.light(sh.uSun.value);
        sd.update(dt, env.camera, hour, ui.aspect());
        ui.update(dt);
        return;
      }
      const l = levelAt(ctx.dist);
      if (l !== level) { level = l; sd.setDetail(LOD[l][1], LOD[l][2]); }
      sd.setProps(ctx.dist < 100, ctx.dist < 190);   // 鳥在 100 外不到 2 像素、早餐在 190 外約 2 像素
      sd.light(sh.uSun.value);
      if (ctx.inView) sd.update(dt, ctx.camera, ctx.time);
      else sd.U.time.value += dt;
    },
    enter(e) {
      env = e;
      ui = mountUI({ core: sd, THREE, camera: e.camera, controls: e.controls, host: 'world', onExit: e.onExit });
    },
    exit() {
      if (ui) { ui.destroy(); ui = null; }
      if (env && env.setTime) env.setTime(null);
      if (env && env.setWarm) env.setWarm(0);
      env = null;
      sd.setStage(0);
    },
    resize() { if (ui) ui.resize(); },
    dispose() { this.exit(); sd.dispose(); },
  };
}
