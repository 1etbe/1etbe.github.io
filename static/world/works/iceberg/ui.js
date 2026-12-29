// 憤怒 · 介面（標題、控制列、原文面板、鏡頭、點淚柱、點冰山、點鍊金師）
//   const ui = mountUI({ core, THREE, camera, controls, onExit, setTime });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
//   這件沒有獨立頁（config 寫 page: false），只在世界裡進入。
import { VIEWS } from './core.js?v=__BUILD__';
import { createSound } from './sound.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { titleBar } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.ic{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.ic *{box-sizing:border-box;min-width:0}
.ic .ic-mic.hint{animation:ic-hint 1.3s ease-in-out 2}
@keyframes ic-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.ic .ic-mic.hint{animation:none}}
.ic .ic-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.ic .ic-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.ic .ic-mic svg{width:20px;height:20px}
.ic .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.ic .song svg{width:14px;height:14px;flex:none}
.ic .ic-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px - var(--pw,0px));z-index:4}
.ic button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.ic button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.ic button:focus-visible,.ic a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.ic .ic-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.ic .ic-story.open{transform:none}
.ic .ic-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.ic .ic-tag{color:var(--acc);font-size:13px}
.ic h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.ic .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--ink)}
.ic a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.ic .ic-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.ic .ic-tab[aria-expanded=true]{color:var(--acc)}
.ic .ic-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.ic .ic-chev:hover{color:var(--ink)}
.ic .ic-chev svg{transition:transform .35s ease}
.ic .ic-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.ic .ic-pcard{flex:none;margin:16px 16px 0;padding:0;background:none;border:0}
.ic .ic-pcard[hidden]{display:none}
@media(max-width:600px){.ic .ic-bar{gap:6px;padding:6px}.ic button{padding:0 10px;font-size:14px}}
@media(max-width:420px){.ic button{padding:0 8px}}
/* 窄螢幕（<760px）：側邊文字面板打開時蓋住大半個畫面，底部控制列先藏起來，收起面板再出現 */
@media(max-width:759px){
.ic .ic-bar{transition:opacity .25s ease,transform .3s ease,visibility 0s}
.ic.ic-nobar .ic-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.ic .ic-story,.ic .ic-bar,.ic .ic-chev svg{transition:none!important}}
`;

// 原文照搬（0023），不可改寫
const STANZAS = [
  '心理學中\n憤怒像是某種"次級情緒"\n憤怒是一整塊不可言說的情緒\n不公\n瘋\n悲傷\n恐懼\n羞恥\n無力感\n也就是脆弱的"初級情緒"',
  '一塊冰得燙白的冰山\n其質量能摧毀鐵達尼號\n無敵般的堅硬\n不可拒絕\n卻是由軟的\n脆得像餅乾糊的淚水支撐著\n我覺得這才是最奇妙的',
  '我們能假設那些堅強的憤怒者\n其實是愛哭鬼嗎？\n我們能把他們的咒罵聽成啼哭嗎？\n我們能假設\n有勇氣哭的人比憤怒的人\n心理上更堅強嗎？',
  'Bill Burr曾說過一個我很喜歡的比喻\n"瓶裝火焰"\n我覺得他更像是\n情緒的反熵鍊金師\n他把當下巨大無比的\n爆裂\n燒燃\n能量\n裝進瓶子裡\n反向的\n把它們反凝建成\n類似火藥或C4的化合物\n能量間重構\n架接上了化學鍵\n然後...\n他把這些東西\n放在架子上',
];
const NUM = '0023', TITLE = '憤怒';
// 這篇原文沒有寫曲名，所以先沒有配樂（曲名按鈕和音符分頁不出現；正在播別件作品的歌時，播放器照樣停靠在面板最上方）。
// 之後要加：把 null 換成 { id: 'YouTube 影片編號', url: 'https://music.youtube.com/watch?v=…', name: '歌手 - 歌名' } 就好，其他都接好了
const SONG = null;
let origUrl = null, origLoaded = null;
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';

export function mountUI({ core, THREE, camera, controls, onExit, setTime }) {
  if (!document.getElementById('ic-css')) { const s = document.createElement('style'); s.id = 'ic-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce, s = core.scale;
  const root = document.createElement('div'); root.className = 'ic';
  root.innerHTML = `
<aside class="ic-story" aria-label="原文"><button class="ic-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="ic-tab" aria-expanded="false">文字</button><button class="ic-mic" aria-pressed="false" aria-label="播放配樂"></button><div class="ic-pcard" hidden></div><div class="ic-inner"><div class="ic-tag">${NUM} · writing</div><h2></h2><button class="song" type="button"></button><div class="ic-body"></div></div></aside>
<div class="ic-bar" role="toolbar" aria-label="場景控制">
<button class="b-burst">爆裂</button><button class="b-cry" aria-pressed="false">聽成啼哭</button><button class="b-view">看淚柱</button><button class="b-time" aria-pressed="false">入夜</button><button class="b-snd" aria-pressed="true">聲音</button><button class="b-spin" aria-pressed="false">自動環繞</button>
</div>`;
  document.body.append(root);
  const q = (sel) => root.querySelector(sel);
  q('.ic-inner h2').textContent = TITLE;
  const statusEl = titleBar(root, { id: 'iceberg', title: TITLE, note: NUM + ' · writing\n點水面下任何一根淚柱：是哪一種情緒。點冰山：罵一聲。點架子上的瓶子：搖一搖。點鍊金師：他會跟你揮手。', onExit });   // 左上的小標題列；statusEl 是下面那行狀態
  const story = q('.ic-story'), inner = q('.ic-inner'), tab = q('.ic-tab'), body = q('.ic-body');

  // 原文整篇照常顯示，讀者自己捲著讀
  body.append(...STANZAS.map((t) => { const p = document.createElement('p'); p.className = 'st'; p.textContent = t; return p; }));
  const orig = document.createElement('a'); orig.className = 'orig'; orig.textContent = `閱讀原文 ${NUM} →`; orig.hidden = true; body.append(orig);
  if (!origLoaded) origLoaded = fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const p of j.pages) if (String(p.number).slice(0, 4) === NUM) origUrl = p.url; }).catch(() => {});
  origLoaded.then(() => { if (origUrl) { orig.href = origUrl; orig.hidden = false; } });
  const mic = q('.ic-mic'), songBtn = q('.song');
  if (SONG) { mic.innerHTML = NOTE; mic.title = SONG.name; mic.setAttribute('aria-label', '播放 ' + SONG.name); songBtn.innerHTML = NOTE; songBtn.append(`《${SONG.name}》`); }
  else { mic.style.display = songBtn.style.display = 'none'; }

  // 聲音：從點擊進來時就能出聲；不行的話，第一次按下畫面時再開。有歌在播時放小聲，不蓋過歌
  const snd = createSound(), sb = q('.b-snd'); snd.start();
  sb.setAttribute('aria-pressed', snd.on); sb.onclick = () => { snd.setOn(!snd.on); sb.setAttribute('aria-pressed', snd.on); };

  // 配樂
  const undock = player.dock(q('.ic-pcard')), mine = () => !!SONG && player.current()?.id === SONG.id;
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
    root.classList.toggle('ic-nobar', hideBar); q('.ic-bar').inert = hideBar;
    root.style.setProperty('--pw', offT + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, Pp = offC;
    if (Pp < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else { camera.aspect = (W + Pp) / H; camera.setViewOffset(W + Pp, H, Pp, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.ic-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open); q('.ic-chev').onclick = () => setOpen(!open);
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY; if (open && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false); }, { passive: true });

  // ── 鏡頭：看全部 → 淚柱 → 船 → 裂縫 → 鍊金師 → 架子 → 看全部 ──
  const near0 = camera.near, far0 = camera.far, spd0 = controls.autoRotateSpeed;
  const limits = () => { controls.minDistance = 0.3 * s; controls.maxDistance = 32 * s; };
  const portrait = () => camera.aspect < 0.9;
  let vi = -1, tw = null, spin = false;
  const target = () => { const v = vi < 0 ? VIEWS.all(portrait()) : VIEWS.list[vi], t = core.toWorld(v.t), p = core.toWorld(v.p); if (portrait() && vi >= 0) p.sub(t).multiplyScalar([1.75, 1.5, 1.45, 1.0, 1.45][vi]).add(t); return { t, p }; };
  function go() {
    const v = target();
    if (reduce) { controls.target.copy(v.t); camera.position.copy(v.p); tw = null; controls.update(); return; }
    tw = { k: 0, ft: controls.target.clone(), fp: camera.position.clone(), t: v.t, p: v.p };
  }
  const vb = q('.b-view');
  vb.onclick = () => { vi = vi >= VIEWS.list.length - 1 ? -1 : vi + 1; go(); const n = VIEWS.list[vi + 1]; vb.textContent = n ? '看' + n.n : '看全部'; };
  const spb = q('.b-spin'); spb.onclick = () => { spin = !spin; spb.setAttribute('aria-pressed', spin); };
  q('.b-burst').onclick = () => { snd.start(); core.burst(); };
  // 把咒罵聽成啼哭：同一個節奏，尖刺變成水滴、裂縫往外斜、淚柱站穩
  const cb = q('.b-cry'); cb.onclick = () => { snd.start(); core.setCry(!core.crying); cb.setAttribute('aria-pressed', core.crying); };
  // 入夜：暫時接管世界的時間，裂縫、火團、架子上的瓶子看得最清楚；本來就是晚上時，這顆按鈕換成「白天」
  const tb = q('.b-time'), dark = core.U.uDay.value < 0.35; let shifted = false; tb.textContent = dark ? '白天' : '入夜';
  tb.onclick = () => { shifted = !shifted; tb.setAttribute('aria-pressed', shifted); setTime && setTime(shifted ? (dark ? 14.5 : 19.1) : null); };
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);

  // 點淚柱：那是哪一種情緒；點冰山：罵一聲（或哭一聲）；點水面：漣漪；點架子：瓶子搖一搖；點鍊金師：揮手（滑過點得到的東西時游標變手指）
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), cv = controls.domElement;
  let down = null, hovT = 0;
  function hitAt(e) {
    const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); return core.pick(ray);
  }
  const onDown = (e) => { snd.start(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 600) { down = null; return; }
    down = null; const h = hitAt(e); if (!h) return; if (h.kind === 'berg') core.curse(); else if (h.kind === 'tear') core.touch(h.k); else if (h.kind === 'water') core.splash(h.p); else if (h.kind === 'shelf') core.rattle(); else core.wave();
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
        tw.k = Math.min(1, tw.k + dt / 1.4); const k = tw.k, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        controls.target.lerpVectors(tw.ft, tw.t, e); camera.position.lerpVectors(tw.fp, tw.p, e);
        if (k >= 1) tw = null;
      }
      controls.autoRotate = spin && !tw && settle <= 0; controls.autoRotateSpeed = 0.5;
      if (core.say !== said) { said = core.say; statusEl.textContent = said; }   // 狀態列：這一刻對應的原文
      for (const e of core.events) snd.play(e, panOf(core.placeOf(e)));
      core.relight(dt);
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
