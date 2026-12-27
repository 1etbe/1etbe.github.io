// 排隊的人潮 · 介面（標題、控制列、原文面板、鏡頭、點人）
//   const ui = mountUI({ core, THREE, camera, controls, onExit, setTime });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
//   這件沒有獨立頁（config 寫 page: false），只在世界裡進入。
import { VIEWS } from './core.js?v=__BUILD__';
import { createSound } from './sound.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { shareButton } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.qu{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.qu *{box-sizing:border-box;min-width:0}
.qu .qu-plate{position:fixed;left:max(14px,3vw);top:max(14px,3vh);max-width:min(315px,calc(100vw - 28px));padding:10px 12px;background:var(--plate);backdrop-filter:blur(6px);border-radius:10px;z-index:4}
.qu h1{font:600 clamp(17px,2.3vw,23px)/1.15 "Noto Serif TC",serif;margin:0 0 4px}
.qu .qu-plate p{margin:0;color:var(--mute);font-size:12px}
.qu .qu-plate .qu-status{color:var(--acc);font-size:13px;margin-top:3px}
.qu .qu-plate .qu-status:empty{display:none}
.qu .qu-back{display:inline-flex;align-items:center;min-height:30px;margin-top:4px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;text-decoration:none;cursor:pointer}
.qu .qu-back:hover{color:var(--ink)}
.qu .qu-share{display:inline-flex;align-items:center;min-height:30px;margin:4px 0 0 14px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;cursor:pointer}
.qu .qu-share:hover{color:var(--ink)}
.qu .qu-mic.hint{animation:qu-hint 1.3s ease-in-out 2}
@keyframes qu-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.qu .qu-mic.hint{animation:none}}
.qu .qu-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.qu .qu-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.qu .qu-mic svg{width:20px;height:20px}
.qu .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.qu .song svg{width:14px;height:14px;flex:none}
.qu .qu-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px - var(--pw,0px));z-index:4}
.qu button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.qu button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.qu button:focus-visible,.qu a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.qu .qu-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.qu .qu-story.open{transform:none}
.qu .qu-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.qu .qu-tag{color:var(--acc);font-size:13px}
.qu h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.qu .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--ink)}
.qu a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.qu .qu-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.qu .qu-tab[aria-expanded=true]{color:var(--acc)}
.qu .qu-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.qu .qu-chev:hover{color:var(--ink)}
.qu .qu-chev svg{transition:transform .35s ease}
.qu .qu-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.qu .qu-pcard{flex:none;margin:16px 16px 0;padding:0;background:none;border:0}
.qu .qu-pcard[hidden]{display:none}
@media(max-width:600px){.qu .qu-plate p{display:none}.qu .qu-bar{gap:6px;padding:6px}.qu button{padding:0 10px;font-size:14px}}
@media(max-width:420px){.qu button{padding:0 8px}}
/* 窄螢幕（<760px）：側邊文字面板打開時蓋住大半個畫面，底部控制列先藏起來，收起面板再出現 */
@media(max-width:759px){
.qu .qu-bar{transition:opacity .25s ease,transform .3s ease,visibility 0s}
.qu.qu-nobar .qu-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.qu .qu-story,.qu .qu-bar,.qu .qu-chev svg{transition:none!important}}
`;

// 原文照搬（0018），不可改寫
const STANZAS = [
  '在一間咖啡廳裡\n各式各樣的人\n延著有利整體的規則\n像被線串起來一樣的排隊\n像流水線上的珠子一樣緩慢滾動著自己的腳步',
  '隨著終點的繁忙聲\n咖啡機沖泡的機械嗡鳴\n混和龐克般的蒸氣\n將咖啡轉手給隊首\n不斷輪轉\n新的隊首填上空位\n也像上膛的子彈\n發射後便再無干係',
  '大家踩著微小的腳步聲\n待機中整理自身\n幫自己理毛的窸窣聲\n撥動頭髮的窸窣聲\n人聲在空氣中飛梭的聲音',
  '各式各樣的人穿著西裝\n藍白細線鋪成的襯衫\n咖啡廳的串吊燈在隊伍之上 之間',
  '亮出了人臉上的膚\n輪廓由光影合手構畫了出來\n由左到右的黃光\n將空間與外側的白亮車站走廊隔離開來',
];
const NUM = '0018', TITLE = '排隊的人潮';
// 配樂：網站主人 2026-12-27 指定的〈平安夜〉，一個人彈的鋼琴版
const SONG = { id: 'iGKXxaqdDMw', url: 'https://music.youtube.com/watch?v=iGKXxaqdDMw', name: 'Arelius - Silent Night' };
let origUrl = null, origLoaded = null;
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';

export function mountUI({ core, THREE, camera, controls, onExit, setTime }) {
  if (!document.getElementById('qu-css')) { const s = document.createElement('style'); s.id = 'qu-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce, s = core.scale;
  const root = document.createElement('div'); root.className = 'qu';
  root.innerHTML = `
<div class="qu-plate"><h1></h1><p>${NUM} · writing<br>點一個人：他會跟你揮手，或整理一下自己。「下一杯」催咖啡機快一點。</p><div class="qu-status" role="status"></div><button class="qu-back" type="button">← 回到世界</button><button class="qu-share" type="button">分享</button></div>
<aside class="qu-story" aria-label="原文"><button class="qu-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="qu-tab" aria-expanded="false">文字</button><button class="qu-mic" aria-pressed="false" aria-label="播放配樂"></button><div class="qu-pcard" hidden></div><div class="qu-inner"><div class="qu-tag">${NUM} · writing</div><h2></h2><button class="song" type="button"></button><div class="qu-body"></div></div></aside>
<div class="qu-bar" role="toolbar" aria-label="場景控制">
<button class="b-next">下一杯</button><button class="b-view">看隊首</button><button class="b-time" aria-pressed="false">入夜</button><button class="b-snd" aria-pressed="true">聲音</button><button class="b-spin" aria-pressed="false">自動環繞</button>
</div>`;
  document.body.append(root);
  const q = (sel) => root.querySelector(sel);
  q('.qu-plate h1').textContent = TITLE; q('.qu-inner h2').textContent = TITLE;
  const story = q('.qu-story'), inner = q('.qu-inner'), tab = q('.qu-tab'), body = q('.qu-body'), statusEl = q('.qu-status');
  q('.qu-back').onclick = () => onExit && onExit();

  // 原文整篇照常顯示，讀者自己捲著讀
  body.append(...STANZAS.map((t) => { const p = document.createElement('p'); p.className = 'st'; p.textContent = t; return p; }));
  const orig = document.createElement('a'); orig.className = 'orig'; orig.textContent = `閱讀原文 ${NUM} →`; orig.hidden = true; body.append(orig);
  if (!origLoaded) origLoaded = fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const p of j.pages) if (String(p.number).slice(0, 4) === NUM) origUrl = p.url; }).catch(() => {});
  origLoaded.then(() => { if (origUrl) { orig.href = origUrl; orig.hidden = false; } });
  const mic = q('.qu-mic'), songBtn = q('.song');
  mic.innerHTML = NOTE; mic.title = SONG.name; mic.setAttribute('aria-label', '播放 ' + SONG.name);
  songBtn.innerHTML = NOTE; songBtn.append(`《${SONG.name}》`);

  // 聲音：從點擊進來時就能出聲；不行的話，第一次按下畫面時再開。有歌在播時機器與人聲放小聲，不蓋過歌
  const snd = createSound(), sb = q('.b-snd'); snd.start();
  sb.setAttribute('aria-pressed', snd.on); sb.onclick = () => { snd.setOn(!snd.on); sb.setAttribute('aria-pressed', snd.on); };

  // 配樂
  const undock = player.dock(q('.qu-pcard')), mine = () => player.current()?.id === SONG.id;
  const syncMic = () => { mic.setAttribute('aria-pressed', String(mine())); snd.duck(!!player.current()); };
  const offSong = player.onChange(syncMic); syncMic();
  // 正在播別件作品的歌：不換歌，只讓音符分頁輕輕亮兩下，提示這件有自己的歌
  let hintT = 0;
  function hintMic() { clearTimeout(hintT); hintT = setTimeout(() => { if (!mic.isConnected) return; mic.classList.remove('hint'); void mic.offsetWidth; mic.classList.add('hint'); }, 1200); }
  mic.addEventListener('animationend', () => mic.classList.remove('hint'));
  if (player.current() && !mine()) hintMic();
  function play() { player.play(SONG); if (!open) setOpen(true); }
  mic.onclick = () => (mine() ? player.stop() : play());
  songBtn.onclick = () => (mine() ? null : play());

  // 文字面板（打開時把畫面中心挪開）
  let open = false, offT = 0, offC = 0;
  function layoutOffset() {
    offT = open && innerWidth >= 760 ? story.offsetWidth : 0;
    const hideBar = open && innerWidth < 760;   // 窄螢幕：面板蓋住大半個畫面，控制列先藏起來
    root.classList.toggle('qu-nobar', hideBar); q('.qu-bar').inert = hideBar;
    root.style.setProperty('--pw', offT + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, Pp = offC;
    if (Pp < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else { camera.aspect = (W + Pp) / H; camera.setViewOffset(W + Pp, H, Pp, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.qu-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open); q('.qu-chev').onclick = () => setOpen(!open);
  shareButton(q('.qu-share'), { id: 'queue', title: TITLE });
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY; if (open && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false); }, { passive: true });

  // ── 鏡頭：看全部 → 隊首 → 臉上的光 → 腳步 → 白亮走廊 → 整條線 → 看全部 ──
  const near0 = camera.near, far0 = camera.far, spd0 = controls.autoRotateSpeed;
  const limits = () => { controls.minDistance = 0.5 * s; controls.maxDistance = 22 * s; };
  const portrait = () => camera.aspect < 0.9;
  let vi = -1, tw = null, spin = false;
  const target = () => { const v = vi < 0 ? VIEWS.all(portrait()) : VIEWS.list[vi], t = core.toWorld(v.t), p = core.toWorld(v.p); if (vi >= 0 && portrait()) p.sub(t).multiplyScalar(vi === 4 ? 1.7 : 1.25).add(t); return { t, p }; };
  function go() {
    const v = target();
    if (reduce) { controls.target.copy(v.t); camera.position.copy(v.p); tw = null; controls.update(); return; }
    tw = { k: 0, ft: controls.target.clone(), fp: camera.position.clone(), t: v.t, p: v.p };
  }
  const vb = q('.b-view');
  vb.onclick = () => { vi = vi >= VIEWS.list.length - 1 ? -1 : vi + 1; go(); const n = VIEWS.list[vi + 1]; vb.textContent = n ? '看' + n.n : '看全部'; };
  const spb = q('.b-spin'); spb.onclick = () => { spin = !spin; spb.setAttribute('aria-pressed', spin); };
  q('.b-next').onclick = () => { snd.start(); core.next(); };
  // 入夜：暫時接管世界的時間，吊燈與白亮走廊看得最清楚；本來就是晚上時，這顆按鈕換成「白天」
  const tb = q('.b-time'), dark = core.U.uDay.value < 0.35; let shifted = false; tb.textContent = dark ? '白天' : '入夜';
  tb.onclick = () => { shifted = !shifted; tb.setAttribute('aria-pressed', shifted); setTime && setTime(shifted ? (dark ? 14.5 : 19.1) : null); };
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);

  // 點人：揮手、整理自己（滑過人時游標變手指）
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), cv = controls.domElement;
  let down = null, hovT = 0;
  function manAt(e) {
    const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); return core.pick(ray);
  }
  const onDown = (e) => { snd.start(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 600) { down = null; return; }
    down = null; const p = manAt(e); if (p) core.tap(p);
  };
  const onMove = (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; const now = performance.now(); if (now - hovT < 80) return; hovT = now; cv.style.cursor = manAt(e) ? 'pointer' : ''; };
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointermove', onMove);

  // 聲音的左右：那個位置在畫面的哪一邊
  const pv = new THREE.Vector3();
  const panOf = (x, z) => { core.group.localToWorld(pv.set(x, 1.2, z)).project(camera); return Math.max(-0.9, Math.min(0.9, pv.x * 0.8)); };

  setOpen(innerWidth >= 1000);
  offC = offT; applyView();
  // 世界會先飛到看全部（作品的 view）；鏡頭限制等飛完再套
  let settle = 1.5, said = null;

  return {
    get close() { return camera.position.distanceTo(controls.target) < 4.2 * s; },   // 手機：貼近看人時換成細的網格
    update(dt) {
      if (settle > 0) { settle -= dt; if (settle <= 0) limits(); }
      if (tw) {
        tw.k = Math.min(1, tw.k + dt / 1.4); const k = tw.k, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        controls.target.lerpVectors(tw.ft, tw.t, e); camera.position.lerpVectors(tw.fp, tw.p, e);
        if (k >= 1) tw = null;
      }
      controls.autoRotate = spin && !tw && settle <= 0; controls.autoRotateSpeed = 0.5;
      if (core.say !== said) { said = core.say; statusEl.textContent = said; }   // 狀態列：這一刻對應的原文
      for (const e of core.events) snd.play(e.k === 'voice' ? { ...e, p2: panOf(e.x2, e.z) } : e, e.x === undefined ? panOf(-3.4, -1.3) : panOf(e.x, e.z));
      // 貼近看：近裁切面跟著距離
      const d = camera.position.distanceTo(controls.target), n = Math.min(0.12 * s, Math.max(0.03 * s, d * 0.04));
      if (Math.abs(n - camera.near) > n * 0.05) { camera.near = n; camera.updateProjectionMatrix(); }
      if (offC !== offT) { offC = Math.abs(offT - offC) < 0.5 ? offT : offC + (offT - offC) * Math.min(1, dt * 8); applyView(); }
    },
    resize() { layoutOffset(); offC = offT; applyView(); },
    destroy() {
      undock(); offSong(); clearTimeout(hintT); snd.destroy(); removeEventListener('keydown', onKey, true);
      cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointerup', onUp); cv.removeEventListener('pointermove', onMove);
      root.remove(); controls.autoRotate = false; controls.autoRotateSpeed = spd0; cv.style.cursor = '';
      camera.near = near0; camera.far = far0; camera.clearViewOffset(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    },
  };
}
