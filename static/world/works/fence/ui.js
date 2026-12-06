// 路邊的交叉鐵柵欄 · 介面（標題、控制列、原文面板、摸柵欄、聲音）
//   const ui = mountUI({ core, THREE, camera, controls, center, host: 'page' | 'world', onExit });
//   每幀 ui.update(dt, info)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
import { AIM, fit } from './core.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { isSheet, sheetHeights, sheetGrip, shareButton } from '../../panel-kit.js?v=__BUILD__';
import { createSound } from './sound.js?v=__BUILD__';

const CSS = `
.fe{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.fe *{box-sizing:border-box;min-width:0}
.fe .fe-plate{position:fixed;left:max(14px,3vw);top:max(14px,3vh);max-width:min(420px,calc(100vw - 28px));padding:14px 16px;background:var(--plate);backdrop-filter:blur(6px);border-radius:12px;z-index:4}
.fe h1{font:600 clamp(22px,3vw,30px)/1.15 "Noto Serif TC",serif;margin:0 0 6px}
.fe .fe-plate p{margin:0;color:var(--mute);font-size:14px}
.fe .fe-lv{display:block;margin-top:8px;color:var(--acc);font-size:15px;font-variant-numeric:tabular-nums}
.fe .fe-back{display:inline-flex;align-items:center;min-height:36px;margin-top:6px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:13px;text-decoration:none;cursor:pointer}
.fe .fe-back:hover{color:var(--ink)}
.fe .fe-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px);z-index:4}
.fe button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.fe button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.fe button:focus-visible,.fe a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.fe .fe-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.fe .fe-story.open{transform:none}
.fe .fe-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.fe .fe-tag{color:var(--acc);font-size:13px}
.fe h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.fe .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--mute);opacity:.5;border-left:2px solid transparent;padding-left:12px;transition:opacity .6s,color .6s,border-color .6s}
.fe .st.on{opacity:1;color:var(--ink);border-left-color:var(--acc)}
.fe a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.fe .fe-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.fe .fe-tab[aria-expanded=true]{color:var(--acc)}
/* 配樂：文字分頁下方的小音符；播放器放在文字面板最上方 */
.fe .fe-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.fe .fe-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.fe .fe-mic svg{width:20px;height:20px}
.fe .fe-mic.hint{animation:fe-hint 1.3s ease-in-out 2}
@keyframes fe-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.fe .fe-mic.hint{animation:none}}
.fe .fe-pcard{margin:16px 16px 0;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}
.fe .fe-pcard[hidden]{display:none}
/* 打開／收起：「文字」分頁上方的箭頭，收起時 ‹（打開）、打開時 ›（收起） */
.fe .fe-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.fe .fe-chev:hover{color:var(--ink)}
.fe .fe-chev svg{transition:transform .35s ease}
.fe .fe-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.fe .fe-pcard{flex:none;padding:0;background:none;border:0} /* 佔位：共用播放器（player.js）蓋在這一格上 */
.fe .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer}
.fe .song svg{width:14px;height:14px}
@media(max-width:600px){.fe .fe-plate p{display:none}.fe .fe-bar{gap:6px;padding:6px}.fe button{padding:0 10px;font-size:14px}}
@media(prefers-reduced-motion:reduce){.fe .fe-story,.fe .st{transition:none}}
/* 分享（標題卡裡、「回到世界」旁邊） */
.fe .fe-share{display:inline-flex;align-items:center;min-height:36px;margin:6px 0 0 16px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:13px;cursor:pointer}
.fe .fe-share:hover{color:var(--ink)}
/* 窄螢幕（<760px）：文字面板改成從下面拉上來的半版，可以邊看作品邊讀；把手往上滑拉滿、往下滑收起 */
.fe .fe-grip{display:none;flex:none;height:24px;touch-action:none;cursor:grab}
.fe .fe-grip::before{content:'';display:block;width:40px;height:4px;margin:10px auto;border-radius:2px;background:rgba(255,255,255,.32)}
@media(max-width:759px){
.fe .fe-story{top:auto;left:0;right:0;width:auto;height:var(--sh,42vh);border-radius:16px 16px 0 0;transform:translateY(calc(100% + 2px));transition:transform .35s ease,height .3s ease}
.fe .fe-story.open{transform:none}
.fe .fe-story.full{height:var(--shf,88vh)}
.fe .fe-grip{display:block}
.fe .fe-tab,.fe .fe-mic,.fe .fe-chev{left:auto;top:-44px;height:44px;min-height:44px;transform:none;border:1px solid rgba(255,255,255,.14);border-bottom:0;border-radius:12px 12px 0 0}
.fe .fe-tab{right:64px;width:88px;padding:0;writing-mode:horizontal-tb;letter-spacing:.15em}
.fe .fe-mic{right:10px;width:48px}
.fe .fe-chev{right:158px}
.fe .fe-chev svg{transform:rotate(90deg)}
.fe .fe-chev[aria-expanded=true] svg{transform:rotate(-90deg)}
.fe .fe-bar{bottom:calc(max(12px,2.5vh) + var(--ph,0px));transition:opacity .25s ease,transform .3s ease,visibility 0s}
.fe.fe-nobar .fe-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.fe .fe-story,.fe .fe-bar,.fe .fe-chev svg{transition:none!important}}
`;

// 原文照搬（0004），不可改寫
const STANZAS = [
  '路邊的柵欄\n像從黑實的瀝青\n一條條竄出來',
  '慢慢在太陽下\n交互擊掌\n鏗鏘的穿過對方後\n依著對方讓自己身體轉彎',
  '在迴旋般的舞蹈中\n長出了透明的灰線棋盤\n慢得慢得',
  '長出的新部分\n一開始散著白鐵亮的光芒\n好像空中的白線\n接著又慢慢的黯淡\n羽化後的硬化',
  '摸著\n手指在線上滑過\n發出空洞的嘶嘶聲\n安靜卻又具體告訴我\n它的存在',
  '瀝青混著路邊機車排氣的味道\n風吹過羽化後的柵欄\n發出微微的沙沙聲\n又有晃動的嘎啦聲',
];
const NUM = '0004';
// 配樂
const SONG = { id: 'QqZAedwzxSs', url: 'https://music.youtube.com/watch?v=QqZAedwzxSs', name: 'liana flores - Hello again' };
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';
let origUrl = null, origLoaded = null;

export function mountUI({ core, THREE, camera, controls, center, host = 'page', onExit }) {
  if (!document.getElementById('fe-css')) { const s = document.createElement('style'); s.id = 'fe-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce;
  const root = document.createElement('div');
  root.className = 'fe';
  root.innerHTML = `
<div class="fe-plate"><h1>路邊的交叉鐵柵欄</h1><p>${NUM} · writing<br>柵欄長好之後，按住一條鐵線慢慢滑過去。</p><span class="fe-lv" aria-live="polite"></span>${host === 'world' ? '<button class="fe-back" type="button">← 回到世界</button>' : '<a class="fe-back" href="../../#fence">← 回到世界</a>'}<button class="fe-share" type="button">分享</button></div>
<aside class="fe-story" aria-label="原文"><button class="fe-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="fe-tab" aria-expanded="false">文字</button><button class="fe-mic" aria-pressed="false" title="${SONG.name}" aria-label="播放 ${SONG.name}">${NOTE}</button><div class="fe-grip" aria-hidden="true"></div><div class="fe-pcard" hidden></div><div class="fe-inner"><div class="fe-tag">${NUM} · writing</div><h2>路邊的交叉鐵柵欄</h2><button class="song" type="button">${NOTE}《${SONG.name}》</button><div class="fe-body"></div></div></aside>
<div class="fe-bar" role="toolbar" aria-label="柵欄控制">
<button class="b-grow">重新生長</button><button class="b-fast" aria-pressed="false">快轉</button><button class="b-snd" aria-pressed="true">聲音</button><button class="b-top" aria-pressed="false">正面</button><button class="b-spin" aria-pressed="false">自動環繞</button>
</div>`;
  document.body.append(root);
  const q = (s) => root.querySelector(s);
  const lv = q('.fe-lv'), story = q('.fe-story'), inner = q('.fe-inner'), tab = q('.fe-tab'), body = q('.fe-body');
  if (host === 'world') q('.fe-back').onclick = () => onExit && onExit();

  const stEls = STANZAS.map((t) => { const p = document.createElement('p'); p.className = 'st'; p.textContent = t; return p; });
  body.append(...stEls);
  const orig = document.createElement('a'); orig.className = 'orig'; orig.textContent = `閱讀原文 ${NUM} →`; orig.hidden = true; body.append(orig);
  if (!origLoaded) origLoaded = fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const p of j.pages) if (String(p.number).slice(0, 4) === NUM) origUrl = p.url; }).catch(() => {});
  origLoaded.then(() => { if (origUrl) { orig.href = origUrl; orig.hidden = false; } });

  // ── 聲音 ──
  const snd = createSound();
  snd.start();                                   // 從點擊進來時就能出聲；不行的話，第一次按下畫面時再開
  const sndBtn = q('.b-snd');
  sndBtn.onclick = () => { const v = !snd.on; snd.setOn(v); sndBtn.setAttribute('aria-pressed', v); };

  // ── 配樂（共用播放器 player.js：回到世界、進別的作品都繼續播）──
  const mic = q('.fe-mic'), pcard = q('.fe-pcard');
  const undock = player.dock(pcard);
  const mine = () => player.current()?.id === SONG.id;
  const syncMic = () => mic.setAttribute('aria-pressed', String(mine()));
  const offSong = player.onChange(syncMic); syncMic();
  // 正在播別件作品的歌：不換歌，只讓音符分頁輕輕亮兩下，提示這件有自己的歌
  let hintT = 0;
  function hintMic() { clearTimeout(hintT); hintT = setTimeout(() => { if (!mic.isConnected) return; mic.classList.remove('hint'); void mic.offsetWidth; mic.classList.add('hint'); }, 1200); }
  mic.addEventListener('animationend', () => mic.classList.remove('hint'));
  if (player.current() && !mine()) hintMic();
  function stopPlay() { player.stop(); }
  function play() { player.play(SONG); if (!open) setOpen(true); }
  mic.onclick = () => (mine() ? stopPlay() : play());
  q('.song').onclick = () => (mine() ? null : play());

  // ── 文字面板（打開時把畫面中心往左挪）──
  let open = false, offT = 0, offC = 0, cur = -1;
  let vert = false, full = false;
  function setFull(f) { full = f; story.classList.toggle('full', f); }
  function layoutOffset() {
    vert = isSheet();
    if (!vert || !open) setFull(false);
    const H = sheetHeights(q('.fe-plate').getBoundingClientRect().bottom);
    root.style.setProperty('--sh', H.half + 'px'); root.style.setProperty('--shf', H.full + 'px');
    const ph = vert ? 44 : 0;          // 半版：控制列只讓出上面那排分頁；面板拉起來時控制列先藏起來，收起再出現
    root.style.setProperty('--ph', ph + 'px');
    offT = vert ? (open ? H.half + ph : 0) : (open && innerWidth >= 760 ? story.offsetWidth : 0);
    const hideBar = vert && open; root.classList.toggle('fe-nobar', hideBar); q('.fe-bar').inert = hideBar;
    root.style.setProperty('--pw', (vert ? 0 : offT) + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, P = offC;
    if (P < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else if (vert) { camera.aspect = W / (H + P); camera.setViewOffset(W, H + P, 0, P, W, H); }   // 半版面板：畫面中心往上挪
    else { camera.aspect = (W + P) / H; camera.setViewOffset(W + P, H, P, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.fe-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open);
  // 打開／收起：「文字」分頁上方的箭頭；Esc（面板開著時先收面板，再按一次才離開作品）；側邊面板往右滑收起；半版面板用把手
  q('.fe-chev').onclick = () => setOpen(!open);
  sheetGrip(q('.fe-grip'), { isOpen: () => open, isFull: () => full, setFull, close: () => setOpen(false) });
  shareButton(q('.fe-share'), { id: 'fence', title: q('.fe-plate h1').textContent });
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY;
    if (open && !vert && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false);
  }, { passive: true });
  // 讀者自己捲動過（滾輪、手指、鍵盤）就先不自動捲，8 秒後再恢復
  let userScroll = -1e9;
  const markUser = () => { userScroll = performance.now(); };
  ['wheel', 'touchmove', 'keydown'].forEach((ev) => inner.addEventListener(ev, markUser, { passive: true }));
  function showStanza(i) {
    if (i === cur) return; cur = i;
    stEls.forEach((e, k) => e.classList.toggle('on', k === i));
    if (open && performance.now() - userScroll > 8000) stEls[i].scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }

  // ── 控制列 ──
  q('.b-grow').onclick = () => { core.regrow(); touched = false; };
  const fast = q('.b-fast');
  fast.onclick = () => { const v = core.state.speed === 1; core.state.speed = v ? 5 : 1; fast.setAttribute('aria-pressed', v); };
  const tp = q('.b-top');
  tp.onclick = () => {
    const on = tp.getAttribute('aria-pressed') !== 'true'; tp.setAttribute('aria-pressed', on);
    const aim = core.aim || AIM;
    camera.position.copy(core.toWorld(fit(on ? core.views.front : core.views.side, undefined, aim))); controls.target.copy(core.toWorld(aim)); controls.update();
  };
  const sp = q('.b-spin');
  controls.autoRotate = false; controls.autoRotateSpeed = 0.3;
  sp.onclick = () => { controls.autoRotate = !controls.autoRotate; sp.setAttribute('aria-pressed', controls.autoRotate); };

  // ── 摸柵欄：在鐵線上按下就是「摸」，按在空白處就是轉視角 ──
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let touching = false, touched = false, released = 0, last = null, lastT = 0, speed = 0, spinWas = false;
  function pick(e) {
    if (!(e.target instanceof HTMLCanvasElement)) return null;
    const rc = e.target.getBoundingClientRect();
    ndc.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(core.hitPlane, false)[0];
    if (!hit) return null;
    const local = core.group.worldToLocal(hit.point.clone());
    const [x, y] = core.toFence(local);
    const near = core.nearBar(x, y);
    const tol = Math.max(0.16, camera.position.distanceTo(hit.point) * 0.012 / core.scale);   // 柵欄座標
    return { local, near: near && near.d < tol ? near : null };
  }
  function onDown(e) {
    if (e.button !== 0 || touching) return;
    const p = pick(e); if (!p || !p.near) return;
    snd.start();
    touching = true; touched = true; controls.enabled = false; spinWas = controls.autoRotate; controls.autoRotate = false;
    last = p.local; lastT = performance.now(); speed = 0;
    core.setTouch(p.near.local, 1); core.ring(p.near.local);
  }
  function onMove(e) {
    if (!touching) { const p = e.pointerType === 'mouse' && pick(e); if (e.target instanceof HTMLCanvasElement) e.target.style.cursor = p && p.near ? 'pointer' : ''; return; }
    const p = pick(e); const now = performance.now();
    if (!p) { core.setTouch(null, 0); speed = 0; return; }
    const dtm = Math.max(1, now - lastT) / 1000;
    speed = Math.min(1, p.local.distanceTo(last) / dtm / 3.5) * (p.near ? 1 : 0);
    last = p.local; lastT = now;
    core.setTouch(p.near ? p.near.local : null, p.near ? 1 : 0);
  }
  function onUp() {
    if (!touching) return;
    touching = false; controls.enabled = true; controls.autoRotate = spinWas; speed = 0; released = 0;
    core.setTouch(null, 0); snd.hiss(0);
  }
  addEventListener('pointerdown', onDown, true);
  addEventListener('pointermove', onMove, true);
  addEventListener('pointerup', onUp, true);
  addEventListener('pointercancel', onUp, true);

  setOpen(innerWidth >= 1000);
  offC = offT; applyView();

  const camRight = new THREE.Vector3(), tmp = new THREE.Vector3();
  const panOf = (local) => {
    core.group.localToWorld(tmp.copy(local)).sub(camera.position);
    camRight.setFromMatrixColumn(camera.matrixWorld, 0);
    const d = tmp.length() / core.scale; return { pan: camRight.dot(tmp) / core.scale / Math.max(4, d), far: Math.min(1, 14 / Math.max(6, d)) };
  };
  let hissLv = 0;

  return {
    update(dt, info) {
      // 聲音
      for (const ev of info.fired.slice(0, 3)) { const { pan, far } = panOf(ev.local); snd.clang(pan, ev.big, far); }
      if (info.pass) snd.scooter(info.pass);
      if (info.rattle) snd.rattle(info.rattle, (Math.random() - 0.5) * 0.8);
      snd.wind(info.gust);
      hissLv += ((touching ? speed : 0) - hissLv) * Math.min(1, dt * 12);
      if (touching) speed *= Math.max(0, 1 - dt * 6);  // 手停住，聲音就停
      snd.hiss(hissLv);
      // 文字
      if (!touching) released += dt;
      const p = info.progress;
      let i = p < 0.12 ? 0 : p < 0.45 ? 1 : p < 0.85 ? 2 : !info.settled ? 3 : 4;
      if (info.settled && !touching && ((touched && released > 1.5) || info.sinceSettled > 25)) i = 5;
      showStanza(i);
      lv.textContent = info.settled ? (touching ? '摸著' : '已經長好了 · 按住一條鐵線滑過去') : `生長中 ${Math.floor(p * 100)}%`;
      if (offC !== offT) { offC = Math.abs(offT - offC) < 0.5 ? offT : offC + (offT - offC) * Math.min(1, dt * 8); applyView(); }
    },
    resize() { layoutOffset(); offC = offT; applyView(); },
    destroy() {
      undock(); offSong(); clearTimeout(hintT);
      removeEventListener('keydown', onKey, true);
      removeEventListener('pointerdown', onDown, true); removeEventListener('pointermove', onMove, true);
      removeEventListener('pointerup', onUp, true); removeEventListener('pointercancel', onUp, true);
      if (touching) onUp();
      snd.destroy(); root.remove(); controls.autoRotate = false; controls.enabled = true;
      document.querySelectorAll('canvas').forEach((c) => { c.style.cursor = ''; });
      camera.clearViewOffset(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    },
  };
}
