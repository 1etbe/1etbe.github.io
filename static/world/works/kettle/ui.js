// 憤怒的聲音 · 介面（標題、控制列、原文面板、鏡頭、點嘴、點耳朵、點透膜、敲牆、點裡面的人）
//   const ui = mountUI({ core, THREE, camera, controls, onExit, setTime });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
//   這件沒有獨立頁（config 寫 page: false），只在世界裡進入。
import { VIEWS } from './core.js?v=__BUILD__';
import { createSound } from './sound.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { titleBar } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.kt{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.kt *{box-sizing:border-box;min-width:0}
.kt .kt-mic.hint{animation:kt-hint 1.3s ease-in-out 2}
@keyframes kt-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.kt .kt-mic.hint{animation:none}}
.kt .kt-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.kt .kt-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.kt .kt-mic svg{width:20px;height:20px}
.kt .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.kt .song svg{width:14px;height:14px;flex:none}
.kt .kt-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px - var(--pw,0px));z-index:4}
.kt button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.kt button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.kt button:focus-visible,.kt a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.kt .kt-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.kt .kt-story.open{transform:none}
.kt .kt-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.kt .kt-tag{color:var(--acc);font-size:13px}
.kt h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.kt .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--ink)}
.kt a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.kt .kt-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.kt .kt-tab[aria-expanded=true]{color:var(--acc)}
.kt .kt-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.kt .kt-chev:hover{color:var(--ink)}
.kt .kt-chev svg{transition:transform .35s ease}
.kt .kt-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.kt .kt-pcard{flex:none;margin:16px 16px 0;padding:0;background:none;border:0}
.kt .kt-pcard[hidden]{display:none}
@media(max-width:600px){.kt .kt-bar{gap:6px;padding:6px}.kt button{padding:0 10px;font-size:14px}}
@media(max-width:420px){.kt button{padding:0 8px}}
/* 窄螢幕（<760px）：側邊文字面板打開時蓋住大半個畫面，底部控制列先藏起來，收起面板再出現 */
@media(max-width:759px){
.kt .kt-bar{transition:opacity .25s ease,transform .3s ease,visibility 0s}
.kt.kt-nobar .kt-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.kt .kt-story,.kt .kt-bar,.kt .kt-chev svg{transition:none!important}}
`;

// 原文照搬（0026），不可改寫
const STANZAS = [
  '憤怒的聲音像燒開的水壺\n高頻的呼鳴\n從我的耳垂劃過\n緊貼著破音的顆粒',
  '咿嗚聲頻率降低\n先滑到女聲的尖叫\n再滑到中性聲\n然後是男人的聲音\n頻率越低\n聲音整體就越大\n像武士刀尖\n轉成騎士騎馬對決用的長矛\n轉成坦克彈頭',
  '聲音存在於整個房間\n它們互相反彈\n波幅因為它們之間的相互爭吵而更加增強\n連聲音間的間隔都很擁擠\n波線長出了血絲\n血絲下的透膜也暈成了血粉色',
  '房間從水泥化為了更冷的金屬\n鐵牆\n完全是平的\n沒有地方可以躲\n房體與憤怒共振\n身體也受影響\n憤怒得抖動著',
  '”轟” ”轟” ”轟”\n原本的冷鐵加熱\n熱\n轟鳴\n抖動\n三者加成下讓其中一面牆裂了一道裂口\n所有憤怒聲高速衝離了房間\n然後一切都……破碎的鐵聲',
];
const NUM = '0026', TITLE = '憤怒的聲音';
// 這篇原文沒有寫曲名，所以先沒有配樂（曲名按鈕和音符分頁不出現；正在播別件作品的歌時，播放器照樣停靠在面板最上方）。
// 之後要加（sound.js 的 KEY 也要跟著改成那首歌的主音）：把 null 換成 { id: 'YouTube 影片編號', url: 'https://music.youtube.com/watch?v=…', name: '歌手 - 歌名' } 就好，其他都接好了
const SONG = null;
let origUrl = null, origLoaded = null;
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';

export function mountUI({ core, THREE, camera, controls, onExit, setTime }) {
  if (!document.getElementById('kt-css')) { const s = document.createElement('style'); s.id = 'kt-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce, s = core.scale;
  const root = document.createElement('div'); root.className = 'kt';
  root.innerHTML = `
<aside class="kt-story" aria-label="原文"><button class="kt-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="kt-tab" aria-expanded="false">文字</button><button class="kt-mic" aria-pressed="false" aria-label="播放配樂"></button><div class="kt-pcard" hidden></div><div class="kt-inner"><div class="kt-tag">${NUM} · writing</div><h2></h2><button class="song" type="button"></button><div class="kt-body"></div></div></aside>
<div class="kt-bar" role="toolbar" aria-label="場景控制">
<button class="b-low">降低</button><button class="b-boom">轟</button><button class="b-view">看嘴</button><button class="b-time" aria-pressed="false">入夜</button><button class="b-snd" aria-pressed="true">聲音</button><button class="b-spin" aria-pressed="false">自動環繞</button>
</div>`;
  document.body.append(root);
  const q = (sel) => root.querySelector(sel);
  q('.kt-inner h2').textContent = TITLE;
  const statusEl = titleBar(root, { id: 'kettle', title: TITLE, note: NUM + ' · writing\n壺就是那個房間：壺嘴是嘴、壺耳是耳朵。\n降低：哨音、女聲、中性聲、男人的聲音，一級一級往下。轟：三下之後牆會裂。\n點嘴：喊一聲。點耳朵：抖一下。點透膜：像鼓一樣彈一下。敲牆：變成鐵之後，沙子會換一個圖形。點裡面的人：他會跟你揮手。', onExit });   // 左上的小標題列；statusEl 是下面那行狀態
  const story = q('.kt-story'), inner = q('.kt-inner'), tab = q('.kt-tab'), body = q('.kt-body');

  // 原文整篇照常顯示，讀者自己捲著讀
  body.append(...STANZAS.map((t) => { const p = document.createElement('p'); p.className = 'st'; p.textContent = t; return p; }));
  const orig = document.createElement('a'); orig.className = 'orig'; orig.textContent = `閱讀原文 ${NUM} →`; orig.hidden = true; body.append(orig);
  if (!origLoaded) origLoaded = fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const p of j.pages) if (String(p.number).slice(0, 4) === NUM) origUrl = p.url; }).catch(() => {});
  origLoaded.then(() => { if (origUrl) { orig.href = origUrl; orig.hidden = false; } });
  const mic = q('.kt-mic'), songBtn = q('.song');
  if (SONG) { mic.innerHTML = NOTE; mic.title = SONG.name; mic.setAttribute('aria-label', '播放 ' + SONG.name); songBtn.innerHTML = NOTE; songBtn.append(`《${SONG.name}》`); }
  else { mic.style.display = songBtn.style.display = 'none'; }

  // 聲音：從點擊進來時就能出聲；不行的話，第一次按下畫面時再開。有歌在播時放小聲，不蓋過歌
  const snd = createSound(), sb = q('.b-snd'); snd.start();
  sb.setAttribute('aria-pressed', snd.on); sb.onclick = () => { snd.setOn(!snd.on); sb.setAttribute('aria-pressed', snd.on); };

  // 配樂
  const undock = player.dock(q('.kt-pcard')), mine = () => !!SONG && player.current()?.id === SONG.id;
  const syncMic = () => { mic.setAttribute('aria-pressed', String(mine())); snd.duck(!!player.current()); };
  const offSong = player.onChange(syncMic); syncMic();
  // 正在播別件作品的歌：不換歌，只讓音符分頁輕輕亮兩下，提示這件有自己的歌
  let hintT = 0;
  function hintMic() { clearTimeout(hintT); hintT = setTimeout(() => { if (!mic.isConnected) return; mic.classList.remove('hint'); void mic.offsetWidth; mic.classList.add('hint'); }, 1200); }
  mic.addEventListener('animationend', () => mic.classList.remove('hint'));
  if (SONG && player.current() && !mine()) hintMic();
  function play() { player.play(SONG); if (!open) setOpen(true); }
  mic.onclick = () => (mine() ? player.stop() : play());
  songBtn.onclick = () => (mine() ? null : play());

  // 文字面板（打開時把畫面中心挪開）
  let open = false, offT = 0, offC = 0;
  function layoutOffset() {
    offT = open && innerWidth >= 760 ? story.offsetWidth : 0;
    const hideBar = open && innerWidth < 760;   // 窄螢幕：面板蓋住大半個畫面，控制列先藏起來
    root.classList.toggle('kt-nobar', hideBar); q('.kt-bar').inert = hideBar;
    root.style.setProperty('--pw', offT + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, Pp = offC;
    if (Pp < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else { camera.aspect = (W + Pp) / H; camera.setViewOffset(W + Pp, H, Pp, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.kt-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open); q('.kt-chev').onclick = () => setOpen(!open);
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY; if (open && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false); }, { passive: true });

  // ── 鏡頭：看全部 → 嘴 → 耳垂 → 房間裡 → 鐵牆 → 背後 → 看全部 ──
  const near0 = camera.near, far0 = camera.far, spd0 = controls.autoRotateSpeed;
  const limits = () => { controls.minDistance = 0.3 * s; controls.maxDistance = 32 * s; };
  const portrait = () => camera.aspect < 0.9;
  let vi = -1, tw = null, spin = false;
  const target = () => { const v = vi < 0 ? VIEWS.all(portrait()) : VIEWS.list[vi], t = core.toWorld(v.t), p = core.toWorld(v.p); if (portrait() && vi >= 0) p.sub(t).multiplyScalar([1.25, 1.35, 1.7, 1.75, 1.6][vi]).add(t); return { t, p }; };
  function go() {
    const v = target();
    if (reduce) { controls.target.copy(v.t); camera.position.copy(v.p); tw = null; controls.update(); return; }
    // 繞著壺走過去（角度、半徑、高度各自內插），不然從正面看到背後會直直穿過壺身
    const c = core.toWorld([0, 0, 0]), cyl = (p) => [Math.atan2(p.x - c.x, p.z - c.z), Math.hypot(p.x - c.x, p.z - c.z), p.y], a = cyl(camera.position), b = cyl(v.p); b[0] = a[0] + ((((b[0] - a[0] + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
    tw = { k: 0, ft: controls.target.clone(), t: v.t, c, a, b, L: Math.max(1.4, Math.abs(b[0] - a[0]) * 0.9) };
  }
  const vb = q('.b-view');
  vb.onclick = () => { vi = vi >= VIEWS.list.length - 1 ? -1 : vi + 1; go(); const n = VIEWS.list[vi + 1]; vb.textContent = n ? '看' + n.n : '看全部'; };
  const spb = q('.b-spin'); spb.onclick = () => { spin = !spin; spb.setAttribute('aria-pressed', spin); };
  // 頻率降低一級；轟：三下之後牆會裂
  q('.b-low').onclick = () => { snd.start(); core.lower(); };
  q('.b-boom').onclick = () => { snd.start(); core.pound(); };
  // 入夜：暫時接管世界的時間，瓦斯火、透膜、燒紅的鐵看得最清楚；本來就是晚上時，這顆按鈕換成「白天」
  const tb = q('.b-time'), dark = core.U.uDay.value < 0.35; let shifted = false; tb.textContent = dark ? '白天' : '入夜';
  tb.onclick = () => { shifted = !shifted; tb.setAttribute('aria-pressed', shifted); setTime && setTime(shifted ? (dark ? 14.5 : 19.1) : null); };
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);

  // 點嘴：喊一聲；點耳朵：抖一下；點透膜：像鼓一樣彈一下；點牆：敲一下；點裡面的人：揮手（滑過點得到的東西時游標變手指）
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), cv = controls.domElement;
  let down = null, hovT = 0;
  function hitAt(e) {
    const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); return core.pick(ray);
  }
  const onDown = (e) => { snd.start(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 600) { down = null; return; }
    down = null; const h = hitAt(e); if (!h) return; if (h.kind === 'mouth') core.shout(); else if (h.kind === 'ear') core.flick(); else if (h.kind === 'skin') core.pluck(h.p); else if (h.kind === 'wall') core.knock(h.p); else core.wave();
  };
  const onMove = (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; const now = performance.now(); if (now - hovT < 80) return; hovT = now; cv.style.cursor = hitAt(e) ? 'pointer' : ''; };
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointermove', onMove);

  // 聲音的左右：那個位置在畫面的哪一邊
  const pv = new THREE.Vector3();
  const panOf = (a) => { core.group.localToWorld(pv.set(...a)).project(camera); return Math.max(-0.9, Math.min(0.9, pv.x * 0.8)); };

  setOpen(innerWidth >= 1000);
  offC = offT; applyView();
  // 世界會先飛到看全部（作品的 view）；鏡頭限制等飛完再套
  let settle = 1.5, said = null;

  return {
    update(dt) {
      if (settle > 0) { settle -= dt; if (settle <= 0) limits(); }
      if (tw) {
        tw.k = Math.min(1, tw.k + dt / tw.L); const k = tw.k, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        controls.target.lerpVectors(tw.ft, tw.t, e); const [g, q, y] = tw.a.map((x, i) => x + (tw.b[i] - x) * e); camera.position.set(tw.c.x + Math.sin(g) * q, y, tw.c.z + Math.cos(g) * q);
        if (k >= 1) tw = null;
      }
      controls.autoRotate = spin && !tw && settle <= 0; controls.autoRotateSpeed = 0.5;
      if (core.say !== said) { said = core.say; statusEl.textContent = said; }   // 狀態列：這一刻對應的原文
      for (const e of core.events) snd.play(e, panOf(core.placeOf(e)));
      // 貼近看：近裁切面跟著距離
      const d = camera.position.distanceTo(controls.target), n = Math.min(0.16 * s, Math.max(0.03 * s, d * 0.03));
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
