// 莫斯科藍孔雀魚 · 介面（標題、控制列、原文面板、配樂、鏡頭、撒飼料／點魚缸讓魚散開）
//   const ui = mountUI({ core, THREE, camera, controls, host: 'page' | 'world', onExit });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
import { VIEWS } from './core.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { shareButton } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.gp{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.gp *{box-sizing:border-box;min-width:0}
.gp .gp-plate{position:fixed;left:max(14px,3vw);top:max(14px,3vh);max-width:min(315px,calc(100vw - 28px));padding:10px 12px;background:var(--plate);backdrop-filter:blur(6px);border-radius:10px;z-index:4}
.gp h1{font:600 clamp(17px,2.3vw,23px)/1.15 "Noto Serif TC",serif;margin:0 0 4px}
.gp .gp-plate p{margin:0;color:var(--mute);font-size:12px}
.gp .gp-plate .gp-status{color:var(--acc);font-size:13px;margin-top:3px}
.gp .gp-plate .gp-status:empty{display:none}
.gp .gp-back{display:inline-flex;align-items:center;min-height:30px;margin-top:4px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;text-decoration:none;cursor:pointer}
.gp .gp-back:hover{color:var(--ink)}
.gp .gp-share{display:inline-flex;align-items:center;min-height:30px;margin:4px 0 0 14px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;cursor:pointer}
.gp .gp-share:hover{color:var(--ink)}
.gp .gp-mic.hint{animation:gp-hint 1.3s ease-in-out 2}
@keyframes gp-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.gp .gp-mic.hint{animation:none}}
.gp .gp-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px - var(--pw,0px));z-index:4}
.gp button,.gp .rng{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.gp button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.gp button:focus-visible,.gp a:focus-visible,.gp input:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.gp .gp-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.gp .gp-story.open{transform:none}
.gp .gp-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.gp .gp-tag{color:var(--acc);font-size:13px}
.gp h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.gp .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--ink)}
.gp a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.gp .gp-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.gp .gp-tab[aria-expanded=true]{color:var(--acc)}
.gp .gp-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.gp .gp-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.gp .gp-mic svg{width:20px;height:20px}
.gp .gp-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.gp .gp-chev:hover{color:var(--ink)}
.gp .gp-chev svg{transition:transform .35s ease}
.gp .gp-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.gp .gp-pcard{flex:none;margin:16px 16px 0;padding:0;background:none;border:0}
.gp .gp-pcard[hidden]{display:none}
.gp .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.gp .song svg{width:14px;height:14px;flex:none}
/* 窄螢幕（<760px）：側邊文字面板打開時蓋住大半個畫面，底部控制列先藏起來，收起面板再出現 */
@media(max-width:759px){
.gp .gp-bar{transition:opacity .25s ease,transform .3s ease,visibility 0s}
.gp.gp-nobar .gp-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.gp .gp-story,.gp .gp-bar,.gp .gp-chev svg{transition:none!important}}
`;


// 原文照搬（0017），不可改寫
const STANZAS = [
  '魚 水中移動流下的幻影',
  '在孔雀魚這種品種 (Guppy) 的擴散培育下\n發展了無數的色種',
  '莫斯科藍\n一股帶著俄羅斯寒氣的顏色\n接近黑的金屬質地\n黑鐵的鱗\n附著淬火處理後的虹藍',
  '那是展品\n其上還附著一層的黏液層\n像油畫保存處理用的蛋白霜\n護著\n同時讓孔雀魚交換水中的水壓\n這是頭部至身體的部分',
  '在魚缸外看著\n則是一種細打磨的\n黑藍耳環的一邊\n他會在缸中尋找\n適配這對耳環的\n另一隻對件',
  '遊立於水中時\n黑鐵的頭部\n以點式穿劃了流體\n水中的小點碰到了鐵體\n在魚稍停時\n緩掉到了底部',
  '鰭(尾鰭)\n在左右晃動下\n像是一面60度開扇的柔旗\n在我們的選擇下\n設計了這種\n不太正相關於流體力學的\n美麗結構',
];
const NUM = '0017', TITLE = '莫斯科藍孔雀魚(Moscow Blue Guppy)';
const SONG = { id: 'c41a2plXLU4', url: 'https://music.youtube.com/watch?v=c41a2plXLU4', name: 'Brian Stiroh - Field Of Daisies' };
let origUrl = null, origLoaded = null;
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';

export function mountUI({ core, THREE, camera, controls, host = 'page', onExit }) {
  if (!document.getElementById('gp-css')) { const s = document.createElement('style'); s.id = 'gp-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce, s = core.scale;
  const root = document.createElement('div'); root.className = 'gp';
  root.innerHTML = `
<div class="gp-plate"><h1></h1><p>${NUM} · writing<br>點魚缸：魚會散開。按「撒飼料」再點魚缸，魚會過去吃。</p><div class="gp-status" role="status"></div>${host === 'world' ? '<button class="gp-back" type="button">← 回到世界</button>' : '<a class="gp-back" href="../../#guppy">← 回到世界</a>'}<button class="gp-share" type="button">分享</button></div>
<aside class="gp-story" aria-label="原文"><button class="gp-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="gp-tab" aria-expanded="false">文字</button><button class="gp-mic" aria-pressed="false" aria-label="播放配樂"></button><div class="gp-pcard" hidden></div><div class="gp-inner"><div class="gp-tag">${NUM} · writing</div><h2></h2><button class="song" type="button"></button><div class="gp-body"></div></div></aside>
<div class="gp-bar" role="toolbar" aria-label="場景控制">
<button class="b-feed" aria-pressed="false">撒飼料</button><button class="b-view">近看魚</button><button class="b-top">俯看</button><button class="b-spin" aria-pressed="false">自動環繞</button>
</div>`;
  document.body.append(root);
  const q = (sel) => root.querySelector(sel);
  q('.gp-plate h1').textContent = TITLE; q('.gp-inner h2').textContent = TITLE;
  const story = q('.gp-story'), inner = q('.gp-inner'), tab = q('.gp-tab'), body = q('.gp-body'), statusEl = q('.gp-status');
  if (host === 'world') q('.gp-back').onclick = () => onExit && onExit();
  const mic = q('.gp-mic'), songBtn = q('.song');
  mic.innerHTML = NOTE; mic.title = SONG.name; mic.setAttribute('aria-label', '播放 ' + SONG.name);
  songBtn.innerHTML = NOTE; songBtn.append(`《${SONG.name}》`);

  // 原文整篇照常顯示，讀者自己捲著讀
  body.append(...STANZAS.map((t) => { const p = document.createElement('p'); p.className = 'st'; p.textContent = t; return p; }));
  const orig = document.createElement('a'); orig.className = 'orig'; orig.textContent = `閱讀原文 ${NUM} →`; orig.hidden = true; body.append(orig);
  if (!origLoaded) origLoaded = fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const p of j.pages) if (String(p.number).slice(0, 4) === NUM) origUrl = p.url; }).catch(() => {});
  origLoaded.then(() => { if (origUrl) { orig.href = origUrl; orig.hidden = false; } });

  // 配樂
  const pcard = q('.gp-pcard'), undock = player.dock(pcard);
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
  let open = false, offT = 0, offC = 0;
  function layoutOffset() {
    offT = open && innerWidth >= 760 ? story.offsetWidth : 0;
    const hideBar = open && innerWidth < 760;   // 窄螢幕：面板蓋住大半個畫面，控制列先藏起來
    root.classList.toggle('gp-nobar', hideBar); q('.gp-bar').inert = hideBar;
    root.style.setProperty('--pw', offT + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, Pp = offC;
    if (Pp < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else { camera.aspect = (W + Pp) / H; camera.setViewOffset(W + Pp, H, Pp, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.gp-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open); q('.gp-chev').onclick = () => setOpen(!open);
  shareButton(q('.gp-share'), { id: 'guppy', title: TITLE });
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY; if (open && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false); }, { passive: true });

  // ── 鏡頭：看全缸（正面）→ 近看魚（跟著一條）→ 俯看 ──
  const near0 = camera.near, far0 = camera.far, spd0 = controls.autoRotateSpeed;
  const limits = () => { controls.minDistance = 0.06 * s; controls.maxDistance = 3 * s; };
  const portrait = () => camera.aspect < 0.9;
  let view = 'all', tw = null, spin = false, followI = 0;
  const fishView = () => { const F = core.fish[followI % core.fish.length], t = core.tank.localToWorld(F.pos.clone()); return { t, p: core.toWorld([F.pos.x + 0.03, F.pos.y + 0.025, F.pos.z + (portrait() ? 0.16 : 0.12)]) }; };
  const target = (name) => { if (name === 'fish') return fishView(); const v = VIEWS[name](portrait()); return { t: core.toWorld(v.t), p: core.toWorld(v.p) }; };
  function go(name, instant) {
    view = name; const v = target(name);
    if (instant || reduce) { controls.target.copy(v.t); camera.position.copy(v.p); tw = null; controls.update(); return; }
    tw = { k: 0, ft: controls.target.clone(), fp: camera.position.clone(), t: v.t, p: v.p };
  }
  const vb = q('.b-view'), tb = q('.b-top');
  const label = () => { vb.textContent = view === 'fish' ? '看全缸' : '近看魚'; tb.textContent = view === 'top' ? '看全缸' : '俯看'; };
  vb.onclick = () => { if (view === 'fish') go('all'); else { followI = (followI + 1) % core.fish.length; go('fish'); } label(); };
  tb.onclick = () => { go(view === 'top' ? 'all' : 'top'); label(); };
  const spb = q('.b-spin'); spb.onclick = () => { spin = !spin; spb.setAttribute('aria-pressed', spin); };
  let feed = false, stT = 0;
  const status = (t) => { statusEl.textContent = t || ''; };
  const fb = q('.b-feed'); fb.onclick = () => { feed = !feed; fb.setAttribute('aria-pressed', feed); status(feed ? '撒飼料：點魚缸' : ''); };
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);

  // 點魚缸：散開／撒飼料（滑過魚缸時游標變手指）
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), cv = controls.domElement, inv = new THREE.Matrix4(), hitP = new THREE.Vector3();
  let down = null;
  function tankHit(e) {
    const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); core.tank.updateMatrixWorld(); inv.copy(core.tank.matrixWorld).invert();
    const lr = ray.ray.clone().applyMatrix4(inv); lr.direction.normalize();
    return lr.intersectBox(core.tankBox, hitP) ? lr : null;
  }
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 600) { down = null; return; }
    down = null; const lr = tankHit(e); if (!lr) return;
    const { TW, TD } = { TW: core.tankBox.max.x * 2, TD: core.tankBox.max.z * 2 };
    if (feed) {
      const ok = core.sprinkle(THREE.MathUtils.clamp(hitP.x, -TW / 2 + 0.02, TW / 2 - 0.02), THREE.MathUtils.clamp(hitP.z, -TD / 2 + 0.02, TD / 2 - 0.02));
      status(ok ? `飼料散在水中（${core.handsInWater()}／${core.HANDMAX} 把）` : `水裡已經有 ${core.HANDMAX} 把了，等魚吃完再撒`);
    } else {
      core.scatter(lr); status('散開');
      clearTimeout(stT); stT = setTimeout(() => status(feed ? '撒飼料：點魚缸' : ''), 1600);
    }
  };
  const onMove = (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; cv.style.cursor = tankHit(e) ? 'pointer' : ''; };
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointermove', onMove);

  setOpen(innerWidth >= 1000);
  offC = offT; applyView();
  // 世界會先飛到全景（作品的 view）；鏡頭限制等飛完再套。獨立頁直接套。
  let settle = host === 'world' ? 1.5 : 0;
  if (!settle) { go('all', true); limits(); }

  return {
    update(dt) {
      if (settle > 0) { settle -= dt; if (settle <= 0) limits(); }
      if (tw) {
        tw.k = Math.min(1, tw.k + dt / 1.4); const k = tw.k, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        if (view === 'fish') tw.t.copy(fishView().t);
        controls.target.lerpVectors(tw.ft, tw.t, e); camera.position.lerpVectors(tw.fp, tw.p, e);
        if (k >= 1) tw = null;
      } else if (view === 'fish') {   // 跟著那條魚
        const d = fishView().t.sub(controls.target).multiplyScalar(Math.min(1, dt * 3)); controls.target.add(d); camera.position.add(d);
      }
      controls.autoRotate = spin && !tw && settle <= 0; controls.autoRotateSpeed = 0.8;
      // 貼近看：近裁切面跟著距離
      const d = camera.position.distanceTo(controls.target);
      const n = Math.min(0.05 * s, Math.max(0.002 * s, d * 0.03));
      if (Math.abs(n - camera.near) > n * 0.05) { camera.near = n; camera.updateProjectionMatrix(); }
      if (offC !== offT) { offC = Math.abs(offT - offC) < 0.5 ? offT : offC + (offT - offC) * Math.min(1, dt * 8); applyView(); }
    },
    resize() { layoutOffset(); offC = offT; applyView(); },
    destroy() {
      undock(); offSong(); clearTimeout(hintT); clearTimeout(stT); removeEventListener('keydown', onKey, true);
      cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointerup', onUp); cv.removeEventListener('pointermove', onMove);
      root.remove(); controls.autoRotate = false; controls.autoRotateSpeed = spd0; cv.style.cursor = '';
      camera.near = near0; camera.far = far0; camera.clearViewOffset(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    },
  };
}
