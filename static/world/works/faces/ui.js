// 臉 · 介面（標題、控制列、原文面板、配樂、鏡頭、點臉換天氣、換材質／換位置／重新生成）
//   const ui = mountUI({ core, THREE, camera, controls, onExit });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
//   這件沒有獨立頁（config 寫 page: false），只在世界裡進入
import { VIEWS } from './core.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { shareButton } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.fc{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.fc *{box-sizing:border-box;min-width:0}
.fc .fc-plate{position:fixed;left:max(14px,3vw);top:max(14px,3vh);max-width:min(315px,calc(100vw - 28px));padding:10px 12px;background:var(--plate);backdrop-filter:blur(6px);border-radius:10px;z-index:4}
.fc h1{font:600 clamp(17px,2.3vw,23px)/1.15 "Noto Serif TC",serif;margin:0 0 4px}
.fc .fc-plate p{margin:0;color:var(--mute);font-size:12px}
.fc .fc-plate .fc-status{color:var(--acc);font-size:13px;margin-top:3px}
.fc .fc-plate .fc-status:empty{display:none}
.fc .fc-back{display:inline-flex;align-items:center;min-height:30px;margin-top:4px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;text-decoration:none;cursor:pointer}
.fc .fc-back:hover{color:var(--ink)}
.fc .fc-share{display:inline-flex;align-items:center;min-height:30px;margin:4px 0 0 14px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;cursor:pointer}
.fc .fc-share:hover{color:var(--ink)}
.fc .fc-mic.hint{animation:fc-hint 1.3s ease-in-out 2}
@keyframes fc-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.fc .fc-mic.hint{animation:none}}
.fc .fc-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px - var(--pw,0px));z-index:4}
.fc button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.fc button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.fc button:focus-visible,.fc a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.fc .fc-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.fc .fc-story.open{transform:none}
.fc .fc-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.fc .fc-tag{color:var(--acc);font-size:13px}
.fc h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.fc .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--ink)}
.fc a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.fc .fc-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.fc .fc-tab[aria-expanded=true]{color:var(--acc)}
.fc .fc-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.fc .fc-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.fc .fc-mic svg{width:20px;height:20px}
.fc .fc-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.fc .fc-chev:hover{color:var(--ink)}
.fc .fc-chev svg{transition:transform .35s ease}
.fc .fc-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.fc .fc-pcard{flex:none;margin:16px 16px 0;padding:0;background:none;border:0}
.fc .fc-pcard[hidden]{display:none}
.fc .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.fc .song svg{width:14px;height:14px;flex:none}
@media(max-width:600px){.fc .fc-plate p{display:none}.fc .fc-bar{gap:6px;padding:6px}.fc button{padding:0 10px;font-size:14px}}
@media(max-width:420px){.fc button{padding:0 8px}}
/* 窄螢幕（<760px）：側邊文字面板打開時蓋住大半個畫面，底部控制列先藏起來，收起面板再出現 */
@media(max-width:759px){
.fc .fc-bar{transition:opacity .25s ease,transform .3s ease,visibility 0s}
.fc.fc-nobar .fc-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.fc .fc-story,.fc .fc-bar,.fc .fc-chev svg{transition:none!important}}
`;

// 原文照搬（0015），不可改寫
const STANZAS = [
  '人人皆有 百面百相\n臉是有一定微量標準的\n基底變形蟲',
  '賦於我們的肌理凡生窗上\n協作出我們的表像',
  '鈣化黏土般的觸摸質地\n能被喜怒哀樂\n腦內的風暴支配\n時而降雨\n時而春風拂面\n偶有驚雷\n抑或 慘霧斑白',
  '奇特的點在於\n蟲本無相\n然觀者念動',
  '使少數有特定排列 編號的個體\n與其寄主被列為特席上賓\n劣階下囚\n無數億萬寄主 在漫長歲月中',
  '僅因蟲體相佳 相差\n便定立其往後宿命\n燃香聲 火燭聲 鮮花露雨\n永生烈日 輕風吹拂\n魚肆 人之竊耳\n紅點 嗚咽 鳥鳴 樹火',
  '皆在其從今爾後的無限輪迴中\n如輕吻又或重拳\n祝福與詛咒於他的族群',
];
const NUM = '0015', TITLE = '臉';
// 配樂：網站主人在收件匣 notes.md 給的（原文裡沒有曲名，照標準放在開頭）
const SONG = { id: 'ztxsa6Hdels', url: 'https://music.youtube.com/watch?v=ztxsa6Hdels&list=PLp29oCzJXeh5kpLJOjuFlymiLuPQJHzKp', name: 'Svperior Dwells - Lead in Ur Eyes' };
let origUrl = null, origLoaded = null;
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';

export function mountUI({ core, THREE, camera, controls, onExit }) {
  if (!document.getElementById('fc-css')) { const s = document.createElement('style'); s.id = 'fc-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce, s = core.scale;
  const root = document.createElement('div'); root.className = 'fc';
  root.innerHTML = `
<div class="fc-plate"><h1></h1><p>${NUM} · writing<br>點一張臉：腦內的天氣會變（降雨、春風、驚雷、慘霧）。下面的按鈕換材質、換位置、重新捏一次。</p><div class="fc-status" role="status"></div><button class="fc-back" type="button">← 回到世界</button><button class="fc-share" type="button">分享</button></div>
<aside class="fc-story" aria-label="原文"><button class="fc-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="fc-tab" aria-expanded="false">文字</button><button class="fc-mic" aria-pressed="false" aria-label="播放配樂"></button><div class="fc-pcard" hidden></div><div class="fc-inner"><div class="fc-tag">${NUM} · writing</div><h2></h2><button class="song" type="button"></button><div class="fc-body"></div></div></aside>
<div class="fc-bar" role="toolbar" aria-label="場景控制">
<button class="b-mat">換材質</button><button class="b-pos">換位置</button><button class="b-new">重新生成</button><button class="b-view">近看</button><button class="b-spin" aria-pressed="false">自動環繞</button>
</div>`;
  document.body.append(root);
  const q = (sel) => root.querySelector(sel);
  q('.fc-plate h1').textContent = TITLE; q('.fc-inner h2').textContent = TITLE;
  const story = q('.fc-story'), inner = q('.fc-inner'), tab = q('.fc-tab'), body = q('.fc-body'), statusEl = q('.fc-status');
  q('.fc-back').onclick = () => onExit && onExit();
  const mic = q('.fc-mic'), songBtn = q('.song');
  mic.innerHTML = NOTE; mic.title = SONG.name; mic.setAttribute('aria-label', '播放 ' + SONG.name);
  songBtn.innerHTML = NOTE; songBtn.append(`《${SONG.name}》`);

  // 原文整篇照常顯示，讀者自己捲著讀
  body.append(...STANZAS.map((t) => { const p = document.createElement('p'); p.className = 'st'; p.textContent = t; return p; }));
  const orig = document.createElement('a'); orig.className = 'orig'; orig.textContent = `閱讀原文 ${NUM} →`; orig.hidden = true; body.append(orig);
  if (!origLoaded) origLoaded = fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const p of j.pages) if (String(p.number).slice(0, 4) === NUM) origUrl = p.url; }).catch(() => {});
  origLoaded.then(() => { if (origUrl) { orig.href = origUrl; orig.hidden = false; } });

  // 配樂
  const pcard = q('.fc-pcard'), undock = player.dock(pcard);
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
    root.classList.toggle('fc-nobar', hideBar); q('.fc-bar').inert = hideBar;
    root.style.setProperty('--pw', offT + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, Pp = offC;
    if (Pp < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else { camera.aspect = (W + Pp) / H; camera.setViewOffset(W + Pp, H, Pp, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.fc-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open); q('.fc-chev').onclick = () => setOpen(!open);
  shareButton(q('.fc-share'), { id: 'faces', title: TITLE });
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY; if (open && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false); }, { passive: true });

  // ── 鏡頭：看整面 → 近看（一張一張看過去）→ 看整面 ──
  const near0 = camera.near, far0 = camera.far, spd0 = controls.autoRotateSpeed;
  const az0 = [controls.minAzimuthAngle, controls.maxAzimuthAngle];
  // 只在面具的正面這一側轉（面具的正面朝向，換成 OrbitControls 的方位角）
  const nrm = core.toWorld([0, 0, 1]).sub(core.toWorld([0, 0, 0])), azC = Math.atan2(nrm.x, nrm.z), AZ = 1.2;
  const limits = () => { controls.minDistance = 0.3 * s; controls.maxDistance = 7 * s; controls.minAzimuthAngle = azC - AZ; controls.maxAzimuthAngle = azC + AZ; };
  const portrait = () => camera.aspect < 0.9;
  let view = 'all', tw = null, spin = false, faceI = -1, spinDir = 1;
  const target = (name) => { if (name === 'face') return core.faceView(faceI, portrait()); const v = VIEWS.all(portrait()); return { t: core.toWorld(v.t), p: core.toWorld(v.p) }; };
  function go(name, instant) {
    view = name; const v = target(name);
    if (instant || reduce) { controls.target.copy(v.t); camera.position.copy(v.p); tw = null; controls.update(); return; }
    tw = { k: 0, ft: controls.target.clone(), fp: camera.position.clone(), t: v.t, p: v.p };
  }
  const vb = q('.b-view');
  const label = () => { vb.textContent = view === 'all' ? '近看' : faceI < core.faces.length - 1 ? '下一張' : '看整面'; };
  vb.onclick = () => { if (view === 'face' && faceI >= core.faces.length - 1) { faceI = -1; go('all'); } else { faceI++; go('face'); } label(); };
  const spb = q('.b-spin'); spb.onclick = () => { spin = !spin; spb.setAttribute('aria-pressed', spin); };
  q('.b-mat').onclick = () => core.shuffleMats();
  q('.b-pos').onclick = () => { core.shuffleSlots(); if (view === 'face') setTimeout(() => { if (view === 'face') go('face'); }, 400); };
  q('.b-new').onclick = () => core.regenerate();
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);

  // 點臉：換下一種天氣（滑過臉時游標變手指）
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), cv = controls.domElement;
  let down = null, hovT = 0;
  function faceAt(e) {
    const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); return core.pick(ray);
  }
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 600) { down = null; return; }
    down = null; const F = faceAt(e); if (F) core.tap(F);
  };
  const onMove = (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; const now = performance.now(); if (now - hovT < 80) return; hovT = now; cv.style.cursor = faceAt(e) ? 'pointer' : ''; };
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointermove', onMove);

  setOpen(innerWidth >= 1000);
  offC = offT; applyView();
  // 世界會先飛到看整面（作品的 view）；鏡頭限制等飛完再套
  let settle = 1.5, said = null;

  return {
    update(dt) {
      if (settle > 0) { settle -= dt; if (settle <= 0) limits(); }
      if (tw) {
        tw.k = Math.min(1, tw.k + dt / 1.2); const k = tw.k, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        controls.target.lerpVectors(tw.ft, tw.t, e); camera.position.lerpVectors(tw.fp, tw.p, e);
        if (k >= 1) tw = null;
      }
      // 自動環繞：在面具的正面來回轉（轉到邊就折回來）
      if (spin && !tw && settle <= 0) {
        const a = controls.getAzimuthalAngle() - azC, da = Math.atan2(Math.sin(a), Math.cos(a));   // 離正面幾度
        if (da > AZ - 0.08) spinDir = 1; else if (da < -AZ + 0.08) spinDir = -1;   // 速度為正時方位角變小
        controls.autoRotate = true; controls.autoRotateSpeed = 0.8 * spinDir;
      } else controls.autoRotate = false;
      // 狀態列：腦內的天氣（原文的句子）
      if (core.say !== said) { said = core.say; statusEl.textContent = said; }
      // 貼近看：近裁切面跟著距離
      const d = camera.position.distanceTo(controls.target);
      const n = Math.min(0.1 * s, Math.max(0.01 * s, d * 0.03));
      if (Math.abs(n - camera.near) > n * 0.05) { camera.near = n; camera.updateProjectionMatrix(); }
      if (offC !== offT) { offC = Math.abs(offT - offC) < 0.5 ? offT : offC + (offT - offC) * Math.min(1, dt * 8); applyView(); }
    },
    resize() { layoutOffset(); offC = offT; applyView(); },
    destroy() {
      undock(); offSong(); clearTimeout(hintT); removeEventListener('keydown', onKey, true);
      cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointerup', onUp); cv.removeEventListener('pointermove', onMove);
      root.remove(); controls.autoRotate = false; controls.autoRotateSpeed = spd0; cv.style.cursor = '';
      controls.minAzimuthAngle = az0[0]; controls.maxAzimuthAngle = az0[1];
      camera.near = near0; camera.far = far0; camera.clearViewOffset(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    },
  };
}
