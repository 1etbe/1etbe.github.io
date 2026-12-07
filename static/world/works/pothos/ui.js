// 窗台上的盆栽 · 介面（標題、控制列、原文面板、配樂、兩種鏡頭）
//   const ui = mountUI({ core, THREE, camera, controls, host: 'page' | 'world', onExit });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
import { VIEWS } from './core.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { isSheet, sheetHeights, sheetGrip, shareButton } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.po{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.po *{box-sizing:border-box;min-width:0}
.po .po-plate{position:fixed;left:max(14px,3vw);top:max(14px,3vh);max-width:min(315px,calc(100vw - 28px));padding:10px 12px;background:var(--plate);backdrop-filter:blur(6px);border-radius:10px;z-index:4}
.po h1{font:600 clamp(17px,2.3vw,23px)/1.15 "Noto Serif TC",serif;margin:0 0 4px}
.po .po-plate p{margin:0;color:var(--mute);font-size:12px}
.po .po-back{display:inline-flex;align-items:center;min-height:30px;margin-top:4px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;text-decoration:none;cursor:pointer}
.po .po-back:hover{color:var(--ink)}
.po .po-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px);z-index:4}
.po button,.po .rng{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.po button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.po button:focus-visible,.po a:focus-visible,.po input:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.po .rng{display:flex;gap:8px;align-items:center;cursor:default}
.po input[type=range]{width:100px;accent-color:var(--acc)}
.po .po-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.po .po-story.open{transform:none}
.po .po-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.po .po-tag{color:var(--acc);font-size:13px}
.po h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.po .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--ink)}
.po a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.po .po-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.po .po-tab[aria-expanded=true]{color:var(--acc)}
.po .po-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.po .po-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.po .po-mic svg{width:20px;height:20px}
.po .po-mic.hint{animation:po-hint 1.3s ease-in-out 2}
@keyframes po-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.po .po-mic.hint{animation:none}}
.po .po-pcard{margin:16px 16px 0;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}
.po .po-pcard[hidden]{display:none}
/* 打開／收起：「文字」分頁上方的箭頭，收起時 ‹（打開）、打開時 ›（收起） */
.po .po-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.po .po-chev:hover{color:var(--ink)}
.po .po-chev svg{transition:transform .35s ease}
.po .po-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.po .po-pcard{flex:none;padding:0;background:none;border:0} /* 佔位：共用播放器（player.js）蓋在這一格上 */
.po .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.po .song svg{width:14px;height:14px;flex:none}
@media(max-width:600px){.po .po-plate p{display:none}.po .po-bar{gap:6px;padding:6px}.po button,.po .rng{padding:0 10px;font-size:14px}.po input[type=range]{width:64px}}
@media(prefers-reduced-motion:reduce){.po .po-story{transition:none}}
/* 分享（標題卡裡、「回到世界」旁邊） */
.po .po-share{display:inline-flex;align-items:center;min-height:30px;margin:4px 0 0 14px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;cursor:pointer}
.po .po-share:hover{color:var(--ink)}
/* 窄螢幕（<760px）：文字面板改成從下面拉上來的半版，可以邊看作品邊讀；把手往上滑拉滿、往下滑收起 */
.po .po-grip{display:none;flex:none;height:24px;touch-action:none;cursor:grab}
.po .po-grip::before{content:'';display:block;width:40px;height:4px;margin:10px auto;border-radius:2px;background:rgba(255,255,255,.32)}
@media(max-width:759px){
.po .po-story{top:auto;left:0;right:0;width:auto;height:var(--sh,42vh);border-radius:16px 16px 0 0;transform:translateY(calc(100% + 2px));transition:transform .35s ease,height .3s ease}
.po .po-story.open{transform:none}
.po .po-story.full{height:var(--shf,88vh)}
.po .po-grip{display:block}
.po .po-tab,.po .po-mic,.po .po-chev{left:auto;top:-44px;height:44px;min-height:44px;transform:none;border:1px solid rgba(255,255,255,.14);border-bottom:0;border-radius:12px 12px 0 0}
.po .po-tab{right:64px;width:88px;padding:0;writing-mode:horizontal-tb;letter-spacing:.15em}
.po .po-mic{right:10px;width:48px}
.po .po-chev{right:158px}
.po .po-chev svg{transform:rotate(90deg)}
.po .po-chev[aria-expanded=true] svg{transform:rotate(-90deg)}
.po .po-bar{bottom:calc(max(12px,2.5vh) + var(--ph,0px));transition:opacity .25s ease,transform .3s ease,visibility 0s}
.po.po-nobar .po-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.po .po-story,.po .po-bar,.po .po-chev svg{transition:none!important}}
`;

// 原文照搬（0006），不可改寫
const STANZAS = [
  '清晨時的太陽光\n照在淺綠混著淺黃\n微綠的透明葉面上',
  '光照過了葉片再射入\n盆栽的 小石子 土壤\n只有非常淡透的微光\n影子也因為這樣\n映襯得很淺',
  '除此之外也有\n葉影之間\n優雅滑順竄入的 影間光',
  '有點像他們精準的\n看到了他們之間的空隙',
  '像是水流入沙粒間\n也像進入了滿是人群的電梯\n卻仍然找得到位子站一樣神奇',
  '盆栽的微土味\n從小石子之間滲了出來\n又像飄了出來',
  '混著像表面光滑的樹葉\n有與塑膠相似的光滑質地\n卻又代表截然相反的元素',
  '兩者與清晨的 冷 靜 空氣\n一同緩緩的 散入剛醒的鼻子',
];
const NUM = '0006', TITLE = '窗台上的盆栽';
// 配樂
const SONG = { id: 'BswuwCn1hBo', url: 'https://music.youtube.com/watch?v=BswuwCn1hBo', name: "Air - La femme d'argent" };
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';
let origUrl = null, origLoaded = null;

export function mountUI({ core, THREE, camera, controls, host = 'page', onExit }) {
  if (!document.getElementById('po-css')) { const s = document.createElement('style'); s.id = 'po-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce;
  const root = document.createElement('div');
  root.className = 'po';
  root.innerHTML = `
<div class="po-plate"><h1>${TITLE}</h1><p>${NUM} · writing<br>拖曳旋轉，滾輪或雙指縮放。</p>${host === 'world' ? '<button class="po-back" type="button">← 回到世界</button>' : '<a class="po-back" href="../../#pothos">← 回到世界</a>'}<button class="po-share" type="button">分享</button></div>
<aside class="po-story" aria-label="原文"><button class="po-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="po-tab" aria-expanded="false">文字</button><button class="po-mic" aria-pressed="false" aria-label="播放配樂"></button><div class="po-grip" aria-hidden="true"></div><div class="po-pcard" hidden></div><div class="po-inner"><div class="po-tag">${NUM} · writing</div><h2>${TITLE}</h2><button class="song" type="button"></button><div class="po-body"></div></div></aside>
<div class="po-bar" role="toolbar" aria-label="場景控制">
<label class="rng">風<input class="b-wind" type="range" min="0" max="2" step="0.05" value="${core.U.uWind.value}" aria-label="風力"></label><button class="b-view">看整棟</button><button class="b-spin" aria-pressed="false">自動環繞</button><button class="b-seed">重新生成</button>
</div>`;
  document.body.append(root);
  const q = (s) => root.querySelector(s);
  const story = q('.po-story'), inner = q('.po-inner'), tab = q('.po-tab'), body = q('.po-body');
  if (host === 'world') q('.po-back').onclick = () => onExit && onExit();
  // 曲名用 textContent 放進去（裡面有撇號）
  const mic = q('.po-mic'), songBtn = q('.song');
  mic.innerHTML = NOTE; mic.title = SONG.name; mic.setAttribute('aria-label', '播放 ' + SONG.name);
  songBtn.innerHTML = NOTE; songBtn.append(`《${SONG.name}》`);

  body.append(...STANZAS.map((t) => { const p = document.createElement('p'); p.className = 'st'; p.textContent = t; return p; }));
  const orig = document.createElement('a'); orig.className = 'orig'; orig.textContent = `閱讀原文 ${NUM} →`; orig.hidden = true; body.append(orig);
  if (!origLoaded) origLoaded = fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const p of j.pages) if (String(p.number).slice(0, 4) === NUM) origUrl = p.url; }).catch(() => {});
  origLoaded.then(() => { if (origUrl) { orig.href = origUrl; orig.hidden = false; } });

  // ── 配樂（共用播放器 player.js：回到世界、進別的作品都繼續播）──
  const pcard = q('.po-pcard');
  const undock = player.dock(pcard, { avoid: q('.po-plate') });
  const mine = () => player.current()?.id === SONG.id;
  const syncMic = () => mic.setAttribute('aria-pressed', String(mine()));
  const offSong = player.onChange(syncMic); syncMic();
  // 正在播別件作品的歌：不換歌，只讓音符分頁輕輕亮兩下，提示這件有自己的歌
  let hintT = 0;
  function hintMic() { clearTimeout(hintT); hintT = setTimeout(() => { if (!mic.isConnected) return; mic.classList.remove('hint'); void mic.offsetWidth; mic.classList.add('hint'); }, 1200); }
  mic.addEventListener('animationend', () => mic.classList.remove('hint'));
  if (player.current() && !mine()) hintMic();
  function stopPlay() { player.stop(); }
  function play() { player.play(SONG); if (!open && !isSheet()) setOpen(true); }   // 手機：播放器在右上角，不必拉起文字面板
  mic.onclick = () => (mine() ? stopPlay() : play());
  songBtn.onclick = () => (mine() ? null : play());

  // ── 文字面板（打開時把畫面中心往左挪）──
  let open = false, offT = 0, offC = 0;
  let vert = false, full = false;
  function setFull(f) { full = f; story.classList.toggle('full', f); }
  function layoutOffset() {
    vert = isSheet();
    if (!vert || !open) setFull(false);
    const H = sheetHeights(q('.po-plate').getBoundingClientRect().bottom);
    root.style.setProperty('--sh', H.half + 'px'); root.style.setProperty('--shf', H.full + 'px');
    const ph = vert ? 44 : 0;          // 半版：控制列只讓出上面那排分頁；面板拉起來時控制列先藏起來，收起再出現
    root.style.setProperty('--ph', ph + 'px');
    offT = vert ? (open ? H.half + ph : 0) : (open && innerWidth >= 760 ? story.offsetWidth : 0);
    const hideBar = vert && open; root.classList.toggle('po-nobar', hideBar); q('.po-bar').inert = hideBar;
    root.style.setProperty('--pw', (vert ? 0 : offT) + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, P = offC;
    if (P < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else if (vert) { camera.aspect = W / (H + P); camera.setViewOffset(W, H + P, 0, P, W, H); }   // 半版面板：畫面中心往上挪
    else { camera.aspect = (W + P) / H; camera.setViewOffset(W + P, H, P, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.po-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open);
  // 打開／收起：「文字」分頁上方的箭頭；Esc（面板開著時先收面板，再按一次才離開作品）；側邊面板往右滑收起；半版面板用把手
  q('.po-chev').onclick = () => setOpen(!open);
  sheetGrip(q('.po-grip'), { isOpen: () => open, isFull: () => full, setFull, close: () => setOpen(false) });
  shareButton(q('.po-share'), { id: 'pothos', title: q('.po-plate h1').textContent });
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY;
    if (open && !vert && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false);
  }, { passive: true });

  // ── 鏡頭：近看盆栽／看整棟 ──
  // 在世界裡鏡頭離盆栽很近，暫時把相機的近裁切面調小，離開時還原
  const near0 = camera.near;
  if (camera.near > 0.02) { camera.near = 0.02; camera.updateProjectionMatrix(); }
  const s = core.scale;
  const front = core.toWorld([0, 0, 1]).sub(core.toWorld([0, 0, 0]));
  const phi = Math.atan2(front.x, front.z);   // 陽台朝外的方位角（世界座標）
  const spd0 = controls.autoRotateSpeed;
  let view = 'near', tw = null, spin = false;
  const mid = (v) => { const c = phi + (v.back ? Math.PI : 0); return Math.atan2(Math.sin(c), Math.cos(c)); };   // 可以擺動的方位中心
  function limits(v) {
    controls.minDistance = v.min * s; controls.maxDistance = v.max * s; controls.minPolarAngle = v.minPol;
    controls.minAzimuthAngle = isFinite(v.az) ? mid(v) - v.az : -Infinity; controls.maxAzimuthAngle = isFinite(v.az) ? mid(v) + v.az : Infinity;
    controls.autoRotateSpeed = v.spd;
  }
  function freeLimits() { controls.minDistance = 0.001; controls.maxDistance = 1e4; controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; controls.minPolarAngle = 0; }
  function go(name, instant) {
    view = name; const v = VIEWS[name];
    const t = core.toWorld(v.t), p = core.toWorld(v.p);
    if (instant || reduce) { controls.target.copy(t); camera.position.copy(p); limits(v); controls.update(); return; }
    freeLimits(); tw = { k: 0, ft: controls.target.clone(), fp: camera.position.clone(), t, p, v };
  }
  const vb = q('.b-view');
  vb.onclick = () => { const n = view === 'near' ? 'far' : 'near'; go(n); vb.textContent = n === 'near' ? '看整棟' : '看盆栽'; };
  const sp = q('.b-spin');
  controls.autoRotate = false;
  sp.onclick = () => { spin = !spin; sp.setAttribute('aria-pressed', spin); };
  q('.b-wind').oninput = (e) => { core.U.uWind.value = +e.target.value; };
  q('.b-seed').onclick = () => core.regrow();

  setOpen(innerWidth >= 1000);
  offC = offT; applyView();
  // 世界會先飛到 view.side（＝近看）；限制等飛完再套。獨立頁直接套。
  let settle = host === 'world' ? 1.5 : 0;
  if (!settle) go('near', true);

  return {
    update(dt) {
      if (settle > 0) { settle -= dt; if (settle <= 0) limits(VIEWS.near); }
      if (tw) {
        tw.k = Math.min(1, tw.k + dt / 1.6); const k = tw.k, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        controls.target.lerpVectors(tw.ft, tw.t, e); camera.position.lerpVectors(tw.fp, tw.p, e);
        if (k >= 1) { limits(tw.v); tw = null; }
      }
      controls.autoRotate = spin && !tw && settle <= 0;
      if (controls.autoRotate && view === 'near') {
        const az = controls.getAzimuthalAngle(), v = VIEWS.near;
        let d = az - mid(v); d = Math.atan2(Math.sin(d), Math.cos(d));
        if (d > v.az - 0.04) controls.autoRotateSpeed = Math.abs(v.spd); else if (d < -v.az + 0.04) controls.autoRotateSpeed = -Math.abs(v.spd);
      }
      if (offC !== offT) { offC = Math.abs(offT - offC) < 0.5 ? offT : offC + (offT - offC) * Math.min(1, dt * 8); applyView(); }
    },
    resize() { layoutOffset(); offC = offT; applyView(); },
    destroy() {
      undock(); offSong(); clearTimeout(hintT);
      removeEventListener('keydown', onKey, true);
      root.remove(); controls.autoRotate = false; controls.autoRotateSpeed = spd0; controls.enabled = true; freeLimits();
      camera.near = near0; camera.clearViewOffset(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    },
  };
}
