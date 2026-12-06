// 紅茶茶包 & 柚香 · 介面（標題、控制列、原文面板、配樂、段落鏡頭、小船）
//   const ui = mountUI({ core, THREE, camera, controls, host: 'page' | 'world', onExit });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
import { VIEWS, ORDER, STANZA_VIEW } from './core.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { isSheet, sheetHeights, sheetGrip, shareButton } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.te{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.te *{box-sizing:border-box;min-width:0}
.te .te-plate{position:fixed;left:max(14px,3vw);top:max(14px,3vh);max-width:min(420px,calc(100vw - 28px));padding:14px 16px;background:var(--plate);backdrop-filter:blur(6px);border-radius:12px;z-index:4}
.te h1{font:600 clamp(22px,3vw,30px)/1.15 "Noto Serif TC",serif;margin:0 0 6px}
.te .te-plate p{margin:0;color:var(--mute);font-size:14px}
.te .te-back{display:inline-flex;align-items:center;min-height:36px;margin-top:6px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:13px;text-decoration:none;cursor:pointer}
.te .te-back:hover{color:var(--ink)}
.te .te-share{display:inline-flex;align-items:center;min-height:36px;margin:6px 0 0 16px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:13px;cursor:pointer}
.te .te-share:hover{color:var(--ink)}
.te .te-mic.hint{animation:te-hint 1.3s ease-in-out 2}
@keyframes te-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.te .te-mic.hint{animation:none}}
.te .te-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px - var(--pw,0px));z-index:4}
.te button,.te .rng{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.te button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.te button:focus-visible,.te a:focus-visible,.te input:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.te .te-step{display:flex;gap:0;align-items:center}
.te .te-step button{border-radius:0;padding:0 12px}
.te .te-step button:first-child{border-radius:10px 0 0 10px}
.te .te-step button:last-child{border-radius:0 10px 10px 0}
.te .te-step .lbl{display:flex;align-items:center;justify-content:center;min-width:6.5em;text-align:center;border-left:0;border-right:0;cursor:default;color:var(--acc)}
.te .te-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.te .te-story.open{transform:none}
.te .te-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.te .te-tag{color:var(--acc);font-size:13px}
.te h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.te .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--mute);opacity:.5;border-left:2px solid transparent;padding-left:12px;transition:opacity .6s,color .6s,border-color .6s;cursor:pointer}
.te .st.on,.te .all .st{opacity:1;color:var(--ink)}
.te .st.on{border-left-color:var(--acc)}
.te .st:hover{opacity:.85}
.te a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.te .te-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.te .te-tab[aria-expanded=true]{color:var(--acc)}
.te .te-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.te .te-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.te .te-mic svg{width:20px;height:20px}
.te .te-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.te .te-chev:hover{color:var(--ink)}
.te .te-chev svg{transition:transform .35s ease}
.te .te-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.te .te-pcard{flex:none;margin:16px 16px 0;padding:0;background:none;border:0}
.te .te-pcard[hidden]{display:none}
.te .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.te .song svg{width:14px;height:14px;flex:none}
.te .te-grip{display:none;flex:none;height:24px;touch-action:none;cursor:grab}
.te .te-grip::before{content:'';display:block;width:40px;height:4px;margin:10px auto;border-radius:2px;background:rgba(255,255,255,.32)}
@media(max-width:600px){.te .te-plate p{display:none}.te .te-bar{gap:6px;padding:6px}.te button,.te .rng{padding:0 10px;font-size:14px}.te .te-step .lbl{min-width:4.5em}}
@media(max-width:759px){
.te .te-story{top:auto;left:0;right:0;width:auto;height:var(--sh,42vh);border-radius:16px 16px 0 0;transform:translateY(calc(100% + 2px));transition:transform .35s ease,height .3s ease}
.te .te-story.open{transform:none}
.te .te-story.full{height:var(--shf,88vh)}
.te .te-grip{display:block}
.te .te-tab,.te .te-mic,.te .te-chev{left:auto;top:-44px;height:44px;min-height:44px;transform:none;border:1px solid rgba(255,255,255,.14);border-bottom:0;border-radius:12px 12px 0 0}
.te .te-tab{right:64px;width:88px;padding:0;writing-mode:horizontal-tb;letter-spacing:.15em}
.te .te-mic{right:10px;width:48px}
.te .te-chev{right:158px}
.te .te-chev svg{transform:rotate(90deg)}
.te .te-chev[aria-expanded=true] svg{transform:rotate(-90deg)}
.te .te-bar{bottom:calc(max(12px,2.5vh) + var(--ph,0px));transition:opacity .25s ease,transform .3s ease,visibility 0s}
.te.te-nobar .te-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.te .te-story,.te .te-bar,.te .te-chev svg,.te .st{transition:none!important}}
`;

// 原文照搬（0005），不可改寫
const STANZAS = [
  '茶包在紅棕色的水池上飄浮\nPET纖維編成的 白色軟金字塔\n分成三層',
  '由頂端尖角的空氣 如 冰山 般\n又像船一樣停留在水面上',
  '空氣下方有一層泡泡\n由近百顆 小氣球 聚集而成\n下面的泡泡較大\n而越往上 越細小\n小氣球 也都反射著 小彩虹',
  '然後是由無數茶葉碎末\n小葉梗 堆積而成的地基',
  '吸著熱燙的水\n又把水和著自己的精華\n流瀉回去\n好像無數的 小茶匠\n不斷忙著與熱交換\n自己的所有',
  '熱夾帶著\n茶的香\n水果的甜\n在杯子裡繞出洋流',
  '只需一小口\n就能感受到 全部的畫面',
  '柚子香 微酸甜 與 暖熱',
];
const NUM = '0005', TITLE = '紅茶茶包 & 柚香';
const SONG = { id: 'QMtnZLWB608', url: 'https://music.youtube.com/watch?v=QMtnZLWB608', name: "Far Caspian - Let's Go Outside" };
let origUrl = null, origLoaded = null;
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';

export function mountUI({ core, THREE, camera, controls, host = 'page', onExit }) {
  if (!document.getElementById('te-css')) { const s = document.createElement('style'); s.id = 'te-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce;
  const root = document.createElement('div'); root.className = 'te';
  root.innerHTML = `
<div class="te-plate"><h1></h1><p>${NUM} · writing<br>拖曳旋轉，滾輪或雙指縮放；點茶杯靠近。</p>${host === 'world' ? '<button class="te-back" type="button">← 回到世界</button>' : '<a class="te-back" href="../../#tea">← 回到世界</a>'}<button class="te-share" type="button">分享</button></div>
<aside class="te-story" aria-label="原文"><button class="te-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="te-tab" aria-expanded="false">文字</button><button class="te-mic" aria-pressed="false" aria-label="播放配樂"></button><div class="te-grip" aria-hidden="true"></div><div class="te-pcard" hidden></div><div class="te-inner"><div class="te-tag">${NUM} · writing</div><h2></h2><button class="song" type="button"></button><div class="te-body"></div></div></aside>
<div class="te-bar" role="toolbar" aria-label="場景控制">
<button class="b-room">全景</button><div class="te-step"><button class="b-prev" aria-label="上一段">‹</button><span class="rng lbl" aria-live="polite"></span><button class="b-next" aria-label="下一段">›</button></div><button class="b-cut" aria-pressed="true">透視杯身</button><button class="b-spin" aria-pressed="false">自動環繞</button><button class="b-boat" aria-pressed="false">小船</button>
</div>`;
  document.body.append(root);
  const q = (s) => root.querySelector(s);
  q('.te-plate h1').textContent = TITLE; q('.te-inner h2').textContent = TITLE;
  const story = q('.te-story'), inner = q('.te-inner'), tab = q('.te-tab'), body = q('.te-body');
  if (host === 'world') q('.te-back').onclick = () => onExit && onExit();
  const mic = q('.te-mic'), songBtn = q('.song');
  mic.innerHTML = NOTE; mic.title = SONG.name; mic.setAttribute('aria-label', '播放 ' + SONG.name);
  songBtn.innerHTML = NOTE; songBtn.append(`《${SONG.name}》`);

  // 原文：點一段，鏡頭就到那一段的畫面
  const stEls = STANZAS.map((t, i) => { const p = document.createElement('p'); p.className = 'st'; p.textContent = t; p.tabIndex = 0; p.onclick = () => { go(ORDER[STANZA_VIEW[i]]); }; p.onkeydown = (e) => { if (e.key === 'Enter') { go(ORDER[STANZA_VIEW[i]]); } }; return p; });
  body.append(...stEls);
  const orig = document.createElement('a'); orig.className = 'orig'; orig.textContent = `閱讀原文 ${NUM} →`; orig.hidden = true; body.append(orig);
  if (!origLoaded) origLoaded = fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const p of j.pages) if (String(p.number).slice(0, 4) === NUM) origUrl = p.url; }).catch(() => {});
  origLoaded.then(() => { if (origUrl) { orig.href = origUrl; orig.hidden = false; } });

  // 配樂
  const pcard = q('.te-pcard'), undock = player.dock(pcard);
  const mine = () => player.current()?.id === SONG.id;
  const syncMic = () => mic.setAttribute('aria-pressed', String(mine()));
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
  let open = false, offT = 0, offC = 0, vert = false, full = false;
  function setFull(f) { full = f; story.classList.toggle('full', f); }
  function layoutOffset() {
    vert = isSheet(); if (!vert || !open) setFull(false);
    const pb = q('.te-plate').getBoundingClientRect().bottom, H = sheetHeights(pb);
    root.style.setProperty('--sh', H.half + 'px'); root.style.setProperty('--shf', H.full + 'px');
    const ph = vert ? 44 : 0; root.style.setProperty('--ph', ph + 'px');   // 半版：控制列只讓出上面那排分頁；面板拉起來時控制列先藏起來，收起再出現
    offT = vert ? (open ? H.half + ph : 0) : (open && innerWidth >= 760 ? story.offsetWidth : 0);
    const hideBar = vert && open; root.classList.toggle('te-nobar', hideBar); q('.te-bar').inert = hideBar;
    root.style.setProperty('--pw', (vert ? 0 : offT) + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, Pp = offC;
    if (Pp < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else if (vert) { camera.aspect = W / (H + Pp); camera.setViewOffset(W, H + Pp, 0, Pp, W, H); }
    else { camera.aspect = (W + Pp) / H; camera.setViewOffset(W + Pp, H, Pp, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.te-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open); q('.te-chev').onclick = () => setOpen(!open);
  sheetGrip(q('.te-grip'), { isOpen: () => open, isFull: () => full, setFull, close: () => setOpen(false) });
  shareButton(q('.te-share'), { id: 'tea', title: TITLE });
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY; if (open && !vert && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false); }, { passive: true });
  // 讀者自己捲過之後 8 秒內不自動捲
  let userScroll = -1e9; const markUser = () => { userScroll = performance.now(); };
  for (const ev of ['wheel', 'touchmove', 'keydown']) inner.addEventListener(ev, markUser, { passive: true });

  // ── 鏡頭：段落 ──
  const near0 = camera.near, far0 = camera.far, s = core.scale;
  const spd0 = controls.autoRotateSpeed;
  const limits = () => { controls.minDistance = 0.025 * s; controls.maxDistance = 3.4 * s; };
  let view = 'room', tw = null, spin = false;
  const lbl = q('.lbl');
  function mark() {
    const i = ORDER.indexOf(view);
    lbl.textContent = i < 0 ? `— / ${ORDER.length}` : `${i + 1} / ${ORDER.length} ${VIEWS[view].name}`;
    body.classList.toggle('all', i < 0);
    stEls.forEach((el, k) => el.classList.toggle('on', STANZA_VIEW[k] === i));
    const first = STANZA_VIEW.indexOf(i);
    if (first >= 0 && open && performance.now() - userScroll > 8000) stEls[first].scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    q('.b-room').setAttribute('aria-pressed', String(view === 'room'));
  }
  function target(name) {
    const v = VIEWS[name], t = core.toWorld(v.t), p = core.toWorld(v.p);
    if (camera.aspect < 0.85) p.sub(t).multiplyScalar(name === 'room' ? 1.5 : 1.35).add(t);   // 直式螢幕：退後一點
    return { t, p };
  }
  function go(name, instant) {
    view = name; core.setView(name); mark();
    const { t, p } = target(name);
    if (instant || reduce) { controls.target.copy(t); camera.position.copy(p); tw = null; controls.update(); return; }
    const far = camera.position.distanceTo(p) / s, dur = Math.min(3.2, 1.4 + far * 0.9);
    tw = { k: 0, dur, ft: controls.target.clone(), fp: camera.position.clone(), t, p };
  }
  const step = (d) => { let i = ORDER.indexOf(view); i = i < 0 ? (d > 0 ? 0 : ORDER.length - 1) : (i + d + ORDER.length) % ORDER.length; go(ORDER[i]); };
  q('.b-prev').onclick = () => { step(-1); };
  q('.b-next').onclick = () => { step(1); };
  q('.b-room').onclick = () => { go('room'); };
  const cutB = q('.b-cut'); cutB.onclick = () => { const on = cutB.getAttribute('aria-pressed') !== 'true'; cutB.setAttribute('aria-pressed', on); core.setManualCut(on); };
  const sp = q('.b-spin'); sp.onclick = () => { spin = !spin; sp.setAttribute('aria-pressed', spin); };
  // 小船：派一艘摺紙小船到茶面上，跟著漩渦繞
  const bb = q('.b-boat');
  bb.onclick = () => { const on = bb.getAttribute('aria-pressed') !== 'true'; bb.setAttribute('aria-pressed', on); core.setBoat(on); };
  cutB.setAttribute('aria-pressed', String(!!core.state.manualCut));
  bb.setAttribute('aria-pressed', String(!!core.state.boat.on));
  function onKey(e) {
    if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (e.target.closest && e.target.closest('input')) return;
    if (e.key === 'ArrowRight') { step(1); } else if (e.key === 'ArrowLeft') { step(-1); }
  }
  addEventListener('keydown', onKey, true);

  // 點茶杯：靠近（滑過茶杯時游標變手指）
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), cv = controls.domElement;
  let down = null;
  const hit = (e) => { const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObjects(core.pick, false).length > 0; };
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY }; if (tw) { tw = null; } };
  const onUp = (e) => { if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null; if (moved < 6 && hit(e) && ORDER.indexOf(view) < 0) go('cup'); };
  const onMove = (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; cv.style.cursor = ORDER.indexOf(view) < 0 && hit(e) ? 'pointer' : ''; };
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointermove', onMove);

  setOpen(innerWidth >= 1000);
  offC = offT; applyView();
  // 世界會先飛到全景（作品的 view）；鏡頭限制等飛完再套。獨立頁直接套。
  let settle = host === 'world' ? 1.5 : 0;
  if (settle) { view = 'room'; core.setView('room'); mark(); } else { go('room', true); limits(); }

  return {
    go,
    update(dt) {
      if (settle > 0) { settle -= dt; if (settle <= 0) limits(); }
      if (tw) {
        tw.k = Math.min(1, tw.k + dt / tw.dur); const k = tw.k, e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        controls.target.lerpVectors(tw.ft, tw.t, e); camera.position.lerpVectors(tw.fp, tw.p, e);
        if (k >= 1) tw = null;
      }
      controls.autoRotate = spin && !tw && settle <= 0; controls.autoRotateSpeed = view === 'room' ? 0.5 : 0.9;
      // 貼近看：近裁切面跟著距離
      const d = camera.position.distanceTo(controls.target);
      const n = Math.min(0.05 * s, Math.max(0.0008 * s, d * 0.03));
      if (Math.abs(n - camera.near) > n * 0.05) { camera.near = n; camera.updateProjectionMatrix(); }
      if (offC !== offT) { offC = Math.abs(offT - offC) < 0.5 ? offT : offC + (offT - offC) * Math.min(1, dt * 8); applyView(); }
    },
    resize() { layoutOffset(); offC = offT; applyView(); },
    destroy() {
      undock(); offSong(); clearTimeout(hintT); removeEventListener('keydown', onKey, true);
      cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointerup', onUp); cv.removeEventListener('pointermove', onMove);
      root.remove(); controls.autoRotate = false; controls.autoRotateSpeed = spd0; cv.style.cursor = '';
      camera.near = near0; camera.far = far0; camera.clearViewOffset(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    },
  };
}

