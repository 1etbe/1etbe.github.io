// 害怕別人嫉妒的心情 · 介面（標題、控制列、原文面板、鏡頭、點玻璃、點他、點燈）
//   const ui = mountUI({ core, THREE, camera, controls, onExit, setTime });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
//   這件沒有獨立頁（config 寫 page: false），只在世界裡進入。
import { VIEWS } from './core.js?v=__BUILD__';
import { createSound } from './sound.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { titleBar } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.en{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.en *{box-sizing:border-box;min-width:0}
.en .en-mic.hint{animation:en-hint 1.3s ease-in-out 2}
@keyframes en-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.en .en-mic.hint{animation:none}}
.en .en-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.en .en-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.en .en-mic svg{width:20px;height:20px}
.en .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.en .song svg{width:14px;height:14px;flex:none}
.en .en-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px - var(--pw,0px));z-index:4}
.en button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.en button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.en button:focus-visible,.en a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.en .en-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.en .en-story.open{transform:none}
.en .en-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.en .en-tag{color:var(--acc);font-size:13px}
.en h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.en .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--ink)}
.en a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.en .en-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.en .en-tab[aria-expanded=true]{color:var(--acc)}
.en .en-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.en .en-chev:hover{color:var(--ink)}
.en .en-chev svg{transition:transform .35s ease}
.en .en-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.en .en-pcard{flex:none;margin:16px 16px 0;padding:0;background:none;border:0}
.en .en-pcard[hidden]{display:none}
@media(max-width:600px){.en .en-bar{gap:6px;padding:6px}.en button{padding:0 10px;font-size:14px}}
@media(max-width:420px){.en button{padding:0 8px}}
/* 窄螢幕（<760px）：側邊文字面板打開時蓋住大半個畫面，底部控制列先藏起來，收起面板再出現 */
@media(max-width:759px){
.en .en-bar{transition:opacity .25s ease,transform .3s ease,visibility 0s}
.en.en-nobar .en-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.en .en-story,.en .en-bar,.en .en-chev svg{transition:none!important}}
`;

// 原文照搬（0025），不可改寫
const STANZAS = [
  '我害怕他人的嫉妒\n我怕我的優勢\n讓他人也想跟著模仿',
  '我覺得我不是那種優秀的人\n但我也還是想展示我自己\n在這方面我為我施加了很多牽鎖\n在一個理由之後總還有另一個\n無盡的鏡中鏡',
  '反射出我害怕的樣子\n而在不斷的向前奔跑後\n仍留在原地\n宛如倉鼠的輪子',
  '在這個輪鏡之外\n則永遠存在著他人目光\n黑色的光穿透鏡子描準\n掃描了我',
  '有時是被嫉妒我的吸引力\n有時是被嫉妒我的能力\n音樂才華\n我的形象\n我跟他人的關係',
  '有時是\n我知道我贏了\n但我感受到了他人的痛苦\n這讓我無法自由施展手腳\n讓我習慣了無限收起自己的鋒芒\n我的言語被永遠僵固住',
  '我想一頭撞破\n或是用榔頭錘破\n這個禁錮我的牢籠',
];
const NUM = '0025', TITLE = '害怕別人嫉妒的心情';
// 配樂：網站主人 2026-12-30 指定的；sound.js 的聲音都沒有音高，不用跟著調性
const SONG = { id: '8HA6kS5WeYw', url: 'https://music.youtube.com/watch?v=8HA6kS5WeYw', name: 'M83 - Solitude' };
let origUrl = null, origLoaded = null;
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';

export function mountUI({ core, THREE, camera, controls, onExit, setTime }) {
  if (!document.getElementById('en-css')) { const s = document.createElement('style'); s.id = 'en-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce, s = core.scale;
  const root = document.createElement('div'); root.className = 'en';
  root.innerHTML = `
<aside class="en-story" aria-label="原文"><button class="en-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="en-tab" aria-expanded="false">文字</button><button class="en-mic" aria-pressed="false" aria-label="播放配樂"></button><div class="en-pcard" hidden></div><div class="en-inner"><div class="en-tag">${NUM} · writing</div><h2></h2><button class="song" type="button"></button><div class="en-body"></div></div></aside>
<div class="en-bar" role="toolbar" aria-label="場景控制">
<button class="b-butt">一頭撞破</button><button class="b-ham">榔頭</button><button class="b-view"></button><button class="b-time" aria-pressed="false">入夜</button><button class="b-snd" aria-pressed="true">聲音</button><button class="b-spin" aria-pressed="false">自動環繞</button>
</div>`;
  document.body.append(root);
  const q = (sel) => root.querySelector(sel);
  q('.en-inner h2').textContent = TITLE;
  const statusEl = titleBar(root, { id: 'envy', title: TITLE, note: NUM + ' · writing\n點玻璃：拿榔頭敲那裡一下，敲夠了會破。點他：讓他展示一下自己。點任何一盞燈：它會看過去。', onExit });   // 左上的小標題列；statusEl 是下面那行狀態
  const story = q('.en-story'), inner = q('.en-inner'), tab = q('.en-tab'), body = q('.en-body');

  // 原文整篇照常顯示，讀者自己捲著讀
  body.append(...STANZAS.map((t) => { const p = document.createElement('p'); p.className = 'st'; p.textContent = t; return p; }));
  const orig = document.createElement('a'); orig.className = 'orig'; orig.textContent = `閱讀原文 ${NUM} →`; orig.hidden = true; body.append(orig);
  if (!origLoaded) origLoaded = fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const p of j.pages) if (String(p.number).slice(0, 4) === NUM) origUrl = p.url; }).catch(() => {});
  origLoaded.then(() => { if (origUrl) { orig.href = origUrl; orig.hidden = false; } });
  const mic = q('.en-mic'), songBtn = q('.song');
  if (SONG) { mic.innerHTML = NOTE; mic.title = SONG.name; mic.setAttribute('aria-label', '播放 ' + SONG.name); songBtn.innerHTML = NOTE; songBtn.append(`《${SONG.name}》`); }
  else { mic.style.display = songBtn.style.display = 'none'; }

  // 聲音：從點擊進來時就能出聲；不行的話，第一次按下畫面時再開。有歌在播時放小聲，不蓋過歌
  const snd = createSound(), sb = q('.b-snd'); snd.start();
  sb.setAttribute('aria-pressed', snd.on); sb.onclick = () => { snd.setOn(!snd.on); sb.setAttribute('aria-pressed', snd.on); };

  // 配樂
  const undock = player.dock(q('.en-pcard')), mine = () => !!SONG && player.current()?.id === SONG.id;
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
    root.classList.toggle('en-nobar', hideBar); q('.en-bar').inert = hideBar;
    root.style.setProperty('--pw', offT + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, Pp = offC;
    if (Pp < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else { camera.aspect = (W + Pp) / H; camera.setViewOffset(W + Pp, H, Pp, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.en-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open); q('.en-chev').onclick = () => setOpen(!open);
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY; if (open && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false); }, { passive: true });

  // ── 鏡頭：看全部 → 鏡中鏡 → 腳步 → 別人的目光 → 背面 → 看全部 ──
  const near0 = camera.near, far0 = camera.far, spd0 = controls.autoRotateSpeed;
  const limits = () => { controls.minDistance = 1.2 * s; controls.maxDistance = 30 * s; };
  const portrait = () => camera.aspect < 0.9;
  let vi = -1, tw = null, spin = false;
  const target = () => { const v = vi < 0 ? VIEWS.all(portrait()) : VIEWS.list[vi], t = core.toWorld(v.t), p = core.toWorld(v.p); if (portrait() && vi >= 0) p.sub(t).multiplyScalar([1.25, 1.5, 1.25, 1.7][vi]).add(t); return { t, p }; };
  function go() {
    const v = target();
    if (reduce) { controls.target.copy(v.t); camera.position.copy(v.p); tw = null; controls.update(); return; }
    tw = { k: 0, ft: controls.target.clone(), fp: camera.position.clone(), t: v.t, p: v.p };
  }
  const vb = q('.b-view'); vb.textContent = '看' + VIEWS.list[0].n;
  vb.onclick = () => { vi = vi >= VIEWS.list.length - 1 ? -1 : vi + 1; go(); const n = VIEWS.list[vi + 1]; vb.textContent = n ? '看' + n.n : '看全部'; };
  const spb = q('.b-spin'); spb.onclick = () => { spin = !spin; spb.setAttribute('aria-pressed', spin); };
  q('.b-butt').onclick = () => { snd.start(); core.butt(); };
  q('.b-ham').onclick = () => { snd.start(); core.hammer(); };
  // 入夜：暫時接管世界的時間，燈泡、鏡中鏡、眼睛最好看；本來就是晚上時，這顆按鈕換成「白天」
  const tb = q('.b-time'), dark = core.U.uDay.value < 0.35; let shifted = false; tb.textContent = dark ? '白天' : '入夜';
  tb.onclick = () => { shifted = !shifted; tb.setAttribute('aria-pressed', shifted); setTime && setTime(shifted ? (dark ? 14.5 : 19.1) : null); };
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);

  // 點玻璃：榔頭敲那裡；點他：展示一下自己；點燈：它看過來（滑過點得到的東西時游標變手指）
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), cv = controls.domElement;
  let down = null, hovT = 0;
  function hitAt(e) {
    const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); return core.pick(ray);
  }
  const onDown = (e) => { snd.start(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 600) { down = null; return; }
    down = null; const h = hitAt(e); if (!h) return; if (h.kind === 'glass') core.hammer(h.p); else if (h.kind === 'man') core.show(); else core.stare(h.k);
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
      for (const e of core.events) snd.play(e, panOf(e.p));
      snd.roll(core.speed);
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
