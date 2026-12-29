// 憤怒的氣味 · 介面（標題、控制列、原文面板、鏡頭、點鼻子、點管子）
//   const ui = mountUI({ core, THREE, camera, controls, onExit, setTime });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
//   這件沒有獨立頁（config 寫 page: false），只在世界裡進入。
import { VIEWS } from './core.js?v=__BUILD__';
import { createSound } from './sound.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { titleBar } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.sm{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.sm *{box-sizing:border-box;min-width:0}
.sm .sm-mic.hint{animation:sm-hint 1.3s ease-in-out 2}
@keyframes sm-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.sm .sm-mic.hint{animation:none}}
.sm .sm-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.sm .sm-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.sm .sm-mic svg{width:20px;height:20px}
.sm .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.sm .song svg{width:14px;height:14px;flex:none}
.sm .sm-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px - var(--pw,0px));z-index:4}
.sm button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.sm button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.sm button:focus-visible,.sm a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.sm .sm-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.sm .sm-story.open{transform:none}
.sm .sm-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.sm .sm-tag{color:var(--acc);font-size:13px}
.sm h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.sm .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--ink)}
.sm a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.sm .sm-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.sm .sm-tab[aria-expanded=true]{color:var(--acc)}
.sm .sm-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.sm .sm-chev:hover{color:var(--ink)}
.sm .sm-chev svg{transition:transform .35s ease}
.sm .sm-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.sm .sm-pcard{flex:none;margin:16px 16px 0;padding:0;background:none;border:0}
.sm .sm-pcard[hidden]{display:none}
@media(max-width:600px){.sm .sm-bar{gap:6px;padding:6px}.sm button{padding:0 10px;font-size:14px}}
@media(max-width:420px){.sm button{padding:0 8px}}
/* 窄螢幕（<760px）：側邊文字面板打開時蓋住大半個畫面，底部控制列先藏起來，收起面板再出現 */
@media(max-width:759px){
.sm .sm-bar{transition:opacity .25s ease,transform .3s ease,visibility 0s}
.sm.sm-nobar .sm-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.sm .sm-story,.sm .sm-bar,.sm .sm-chev svg{transition:none!important}}
`;

// 原文照搬（0020），不可改寫
const STANZAS = [
  '憤怒聞起來有硫磺混著鐵的味道\n當人聞到時\n很像憤怒噴衝進了鼻子裡\n然後在鼻腔黏膜冷脹\n帶刺 金屬流星錘',
  '它來得很快\n如果這個人只是經過一下的話\n但大腦會記得 留意\n我們還有原始人的記憶',
  '所以我們甚至其實很清楚\n在沒有鋼筋水泥 法律\n甚或 DNA 還原鑑定的年代\n不 在時間不被數字禁錮之前\n這有可能是死亡的前置訊號',
  '精神上 憤怒被裝進一根管裡\n跟子彈被填塞進槍管裡一樣\n槍管則每個人都不一樣\n可能是毛瑟槍\n沙漠之鷹\nStreet Sweeper\nMP5\n或是 CheyTac M200',
  '有些人不一定有機會擊發\n事實上 現代大部分人都不會有機會\n通常要嘛動能沒那麼大\n要嘛化學能或動能被轉向 導流',
  '又或許 它成了個人病症\n已成慣性的神經傳導',
];
const NUM = '0020', TITLE = '憤怒的氣味';
// 配樂：網站主人 2026-12-30 換成這首（之前是《Kanye West - No More Parties In LA》）
const SONG = { id: 'CtHkAMutZO8', url: 'https://music.youtube.com/watch?v=CtHkAMutZO8', name: 'The Notorious B.I.G. - Things Done Changed' };
let origUrl = null, origLoaded = null;
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';

export function mountUI({ core, THREE, camera, controls, onExit, setTime }) {
  if (!document.getElementById('sm-css')) { const s = document.createElement('style'); s.id = 'sm-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce, s = core.scale;
  const root = document.createElement('div'); root.className = 'sm';
  root.innerHTML = `
<aside class="sm-story" aria-label="原文"><button class="sm-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="sm-tab" aria-expanded="false">文字</button><button class="sm-mic" aria-pressed="false" aria-label="播放配樂"></button><div class="sm-pcard" hidden></div><div class="sm-inner"><div class="sm-tag">${NUM} · writing</div><h2></h2><button class="song" type="button"></button><div class="sm-body"></div></div></aside>
<div class="sm-bar" role="toolbar" aria-label="場景控制">
<button class="b-sniff">聞一下</button><button class="b-fire">試著擊發</button><button class="b-view">看流星錘</button><button class="b-time" aria-pressed="false">入夜</button><button class="b-snd" aria-pressed="true">聲音</button><button class="b-spin" aria-pressed="false">自動環繞</button>
</div>`;
  document.body.append(root);
  const q = (sel) => root.querySelector(sel);
  q('.sm-inner h2').textContent = TITLE;
  const statusEl = titleBar(root, { id: 'smell', title: TITLE, note: NUM + ' · writing\n點鼻子：再聞一次。點後面任何一根管：試著擊發。點路人：他會跟你揮手。', onExit });   // 左上的小標題列；statusEl 是下面那行狀態
  const story = q('.sm-story'), inner = q('.sm-inner'), tab = q('.sm-tab'), body = q('.sm-body');

  // 原文整篇照常顯示，讀者自己捲著讀
  body.append(...STANZAS.map((t) => { const p = document.createElement('p'); p.className = 'st'; p.textContent = t; return p; }));
  const orig = document.createElement('a'); orig.className = 'orig'; orig.textContent = `閱讀原文 ${NUM} →`; orig.hidden = true; body.append(orig);
  if (!origLoaded) origLoaded = fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const p of j.pages) if (String(p.number).slice(0, 4) === NUM) origUrl = p.url; }).catch(() => {});
  origLoaded.then(() => { if (origUrl) { orig.href = origUrl; orig.hidden = false; } });
  const mic = q('.sm-mic'), songBtn = q('.song');
  mic.innerHTML = NOTE; mic.title = SONG.name; mic.setAttribute('aria-label', '播放 ' + SONG.name);
  songBtn.innerHTML = NOTE; songBtn.append(`《${SONG.name}》`);

  // 聲音：從點擊進來時就能出聲；不行的話，第一次按下畫面時再開。有歌在播時風聲與鐵聲放小聲，不蓋過歌
  const snd = createSound(), sb = q('.b-snd'); snd.start();
  sb.setAttribute('aria-pressed', snd.on); sb.onclick = () => { snd.setOn(!snd.on); sb.setAttribute('aria-pressed', snd.on); };

  // 配樂
  const undock = player.dock(q('.sm-pcard')), mine = () => player.current()?.id === SONG.id;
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
    root.classList.toggle('sm-nobar', hideBar); q('.sm-bar').inert = hideBar;
    root.style.setProperty('--pw', offT + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, Pp = offC;
    if (Pp < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else { camera.aspect = (W + Pp) / H; camera.setViewOffset(W + Pp, H, Pp, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.sm-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open); q('.sm-chev').onclick = () => setOpen(!open);
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY; if (open && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false); }, { passive: true });

  // ── 鏡頭：看全部 → 流星錘 → 壁畫 → 管子 → 神經 → 從鼻孔裡往外看 → 看全部 ──
  const near0 = camera.near, far0 = camera.far, spd0 = controls.autoRotateSpeed;
  const limits = () => { controls.minDistance = 0.3 * s; controls.maxDistance = 30 * s; };
  const portrait = () => camera.aspect < 0.9;
  let vi = -1, tw = null, spin = false;
  const target = () => { const v = vi < 0 ? VIEWS.all(portrait()) : VIEWS.list[vi], t = core.toWorld(v.t), p = core.toWorld(v.p); if (portrait() && vi >= 0) p.sub(t).multiplyScalar([1.15, 1.5, 1.9, 1.5, 1.3][vi]).add(t); return { t, p }; };
  function go() {
    const v = target();
    if (reduce) { controls.target.copy(v.t); camera.position.copy(v.p); tw = null; controls.update(); return; }
    tw = { k: 0, ft: controls.target.clone(), fp: camera.position.clone(), t: v.t, p: v.p };
  }
  const vb = q('.b-view');
  vb.onclick = () => { vi = vi >= VIEWS.list.length - 1 ? -1 : vi + 1; go(); const n = VIEWS.list[vi + 1]; vb.textContent = n ? '看' + n.n : '看全部'; };
  const spb = q('.b-spin'); spb.onclick = () => { spin = !spin; spb.setAttribute('aria-pressed', spin); };
  q('.b-sniff').onclick = () => { snd.start(); core.sniff(); };
  q('.b-fire').onclick = () => { snd.start(); core.fire(); };
  // 入夜：暫時接管世界的時間，地縫、壁畫、神經的光看得最清楚；本來就是晚上時，這顆按鈕換成「白天」
  const tb = q('.b-time'), dark = core.U.uDay.value < 0.35; let shifted = false; tb.textContent = dark ? '白天' : '入夜';
  tb.onclick = () => { shifted = !shifted; tb.setAttribute('aria-pressed', shifted); setTime && setTime(shifted ? (dark ? 14.5 : 19.1) : null); };
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);

  // 點鼻子：聞一下；點管子：試著擊發那一根；點路人：揮手（滑過點得到的東西時游標變手指）
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), cv = controls.domElement;
  let down = null, hovT = 0;
  function hitAt(e) {
    const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); return core.pick(ray);
  }
  const onDown = (e) => { snd.start(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 600) { down = null; return; }
    down = null; const h = hitAt(e); if (!h) return; if (h.kind === 'nose') core.sniff(); else if (h.kind === 'tube') core.fire(h.k); else core.wave();
  };
  const onMove = (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; const now = performance.now(); if (now - hovT < 80) return; hovT = now; cv.style.cursor = hitAt(e) ? 'pointer' : ''; };
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointermove', onMove);

  // 聲音的左右：那個位置在畫面的哪一邊
  const pv = new THREE.Vector3();
  const panOf = (x, z) => { core.group.localToWorld(pv.set(x, 1.2, z)).project(camera); return Math.max(-0.9, Math.min(0.9, pv.x * 0.8)); };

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
      for (const e of core.events) snd.play(e, e.x === undefined ? panOf(0.9, 1.5) : panOf(e.x, -4.8));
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
