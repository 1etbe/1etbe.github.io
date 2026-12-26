// 瑪西亞斯 · 介面（標題、段落按鈕、原文面板、三首配樂、鏡頭、吹／掃／走上去、倒過來看、音效）
//   const ui = mountUI({ core, THREE, camera, controls, onExit });
//   每幀 ui.update(dt, events)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
//   換篇的做法和日晷一樣（按鈕切換的多篇、多首歌）。這件沒有獨立頁（config 寫 page: false）
import { VIEWS } from './core.js?v=__BUILD__';
import { createSound } from './sound.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { shareButton } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.ms{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.ms *{box-sizing:border-box;min-width:0}
.ms .ms-plate{position:fixed;left:max(14px,3vw);top:max(14px,3vh);max-width:min(315px,calc(100vw - 28px));padding:10px 12px;background:var(--plate);backdrop-filter:blur(6px);border-radius:10px;z-index:4}
.ms h1{font:600 clamp(17px,2.3vw,23px)/1.15 "Noto Serif TC",serif;margin:0 0 4px}
.ms .ms-plate p{margin:0;color:var(--mute);font-size:12px}
.ms .ms-plate .ms-status{color:var(--acc);font-size:13px;margin-top:3px}
.ms .ms-plate .ms-status:empty{display:none}
.ms .ms-back{display:inline-flex;align-items:center;min-height:30px;margin-top:4px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;text-decoration:none;cursor:pointer}
.ms .ms-back:hover{color:var(--ink)}
.ms .ms-share{display:inline-flex;align-items:center;min-height:30px;margin:4px 0 0 14px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;cursor:pointer}
.ms .ms-share:hover{color:var(--ink)}
.ms .ms-mic.hint{animation:ms-hint 1.3s ease-in-out 2}
@keyframes ms-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.ms .ms-mic.hint{animation:none}}
.ms .ms-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px - var(--pw,0px));z-index:4}
.ms button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.ms button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.ms button:focus-visible,.ms a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.ms .ms-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.ms .ms-story.open{transform:none}
.ms .ms-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.ms .ms-tag{color:var(--acc);font-size:13px}
.ms h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.ms h2{cursor:pointer}
.ms .ms-post{margin:0 0 34px}
.ms .b-act{touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;position:relative;overflow:hidden}
.ms .b-act i{position:absolute;left:0;bottom:0;height:3px;width:100%;background:var(--acc);transform-origin:0 50%;transform:scaleX(0)}
.ms [data-stage].next{border-color:var(--acc);color:var(--acc)}
.ms .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--ink)}
.ms a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.ms .ms-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.ms .ms-tab[aria-expanded=true]{color:var(--acc)}
.ms .ms-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.ms .ms-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.ms .ms-mic svg{width:20px;height:20px}
.ms .ms-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.ms .ms-chev:hover{color:var(--ink)}
.ms .ms-chev svg{transition:transform .35s ease}
.ms .ms-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.ms .ms-pcard{flex:none;margin:16px 16px 0;padding:0;background:none;border:0}
.ms .ms-pcard[hidden]{display:none}
.ms .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.ms .song svg{width:14px;height:14px;flex:none}
@media(max-width:600px){.ms .ms-plate p{display:none}.ms .ms-bar{gap:6px;padding:6px}.ms button{padding:0 10px;font-size:14px}}
@media(max-width:420px){.ms button{padding:0 8px}}
/* 窄螢幕（<760px）：側邊文字面板打開時蓋住大半個畫面，底部控制列先藏起來，收起面板再出現 */
@media(max-width:759px){
.ms .ms-bar{transition:opacity .25s ease,transform .3s ease,visibility 0s}
.ms.ms-nobar .ms-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.ms .ms-story,.ms .ms-bar,.ms .ms-chev svg{transition:none!important}}
`;

// 原文照搬（0001／0002／0003），不可改寫；曲名那一行照標準移到每篇開頭（做成音符按鈕）
export const TEXT = {
  '0001': [
    "阿波羅 (Sun-0)：\n這樣吧\n你現在倒著吹奏\n你超越極限的話\n我就承認你贏了！\n我放你走！",
    "瑪西雅斯被倒吊在他們\n白天比賽的松樹上",
    "阿波羅把​半人羊的樂器\n塞到​半人羊嘴裡\n阿波羅希望\n把這個聲音 拿來自己用",
    "他會知道\n這個音波 獨特的地方 好在哪裡",
    "但那是以 AI聲學 (AI Acoustics)\n的角度來看",
    "​半人羊的喉結共振\n具有獨特的波形\n這會產生 非線性諧波\n導致瑪西雅斯吹奏上\n本身就是不完美的",
    "但瑪西雅斯將吹奏技巧\n練到了極致\n這正好吻合了\n神笛-奧洛斯管 的最佳共振",
    "所以他聽起來具有：\n精準的旋律\n顆粒感\n泛音\n破音",
  ],
  '0002': [
    "在看到​半人羊達成了不可能後\n阿波羅：\n\"Genius.\"\n\"For your age... I must admit.\"\n\"You are such... a Young Kid.\"",
    "阿波羅將自己的古典袍子\n變換成 企業家西裝\n戴上了墨鏡",
    "瑪西雅斯仍倒吊在樹上",
    "阿波羅的光\n從身體腳尖的最尖端\n開始掃描\n像是在 掃影印機 一樣\n身體被掃描後\n產生海綿性的出血",
    "每次只要掃一點點\n​半人羊就會大叫\n但嘴裡的樂器\n將 大叫 強制變成\n驚笛聲",
    "雷射光\n影印掃描聲\n驚笛聲",
    "瑪西雅斯發出大叫\n這是他這輩子碰過\n最大最大最大的痛\n這三層最大，每層都被拉抽走\n拉抽完的下一層，連著的是另一個最大\n這個最大也痛苦的抓連著最後一層。\n直到最內層露了出來。",
    "驚笛聲\n如合成器般的\n從低頻\n至瞬間 Attack 像 Pluck 的高頻\n接著變成 Lead\n在混亂震盪後\n抖著...... Release",
    "[ 掃 ]\n阿波羅腦中\n正在快速解析\n共振頻率\n音高\n音高間差距\n顫音\n破音的多寡\n適合的壓縮器比率",
    "[ 驚笛聲 ]\n瑪西雅斯腦中\n他還記得 初次吹笛子時的快樂\n他練習了很久 就為了給他的老婆聽\n他也讓孩子 聽他的笛聲",
    "[ 掃 ]\n阿波羅腦中\n正將笛聲整合成\n可以 完美 掌握的\n聲音指紋\n[ 驚笛聲 ]",
    "瑪西雅斯腦中\n快樂記憶逐漸模糊",
    "掃....\n掃....\n掃....",
    "阿波羅還沒意識到\n他腦中還在整合資料\n才發現​半人羊\n已經被格式化了",
    "而瑪西雅斯 ....\n已經死了",
    "他把剩下的掃完\n像撕滑開高質感膠卷",
    "瑪西雅斯的聲音\n掉到地上\n濕潤毛皮\n混著 天然乳膠 的質地",
  ],
  '0003': [
    "瑪西雅斯的身體晃動\n隨著月風吹拂\n吹出了\n最後一口笛聲\n清脆 如新生嬰兒般脆弱",
    "3：33...",
    "月光重力下...\n奇蹟發生了...",
    "阿波羅驚怒的摘下他的墨鏡",
    "瑪西雅斯的骨肉化為一具月白梯子",
    "毛絨軟暖的類比飽和\nAnalog Saturation 是梯子的觸感",
    "這具梯子帶著\n瑪西雅斯的聲音與痛苦\n走上了阿波羅無法走的樓梯",
    "阿波羅站在樓梯口\n瑪西雅斯的聲音與痛苦\n則在一步步之間走上去\n每走一步\n留下足跡就產生\n一種介於\n煙 光 鑽石塵 的東西",
    "他們構成了小小的幻日\n與混合電訊號 生物電信號的聲音",
    "一種永久性的\n諧波失真\nPermanent Harmonic Distortion",
    "”完美”耳中的耳鳴\n阿波羅無能的證據",
    "一具不完美的 完美階梯",
  ],
};
// 曲名照原文的 BGM 行（歌手在前）；第三篇原文寫「Debussy: Rêverie」
export const POSTS = [
  { num: '0001', title: '瑪西雅斯 第一部 倒置的極限 -> 8', song: { id: 'JQvc-Gkwhow', name: 'John Coltrane - My Favorite Things' } },
  { num: '0002', title: '瑪西亞斯 第二部 掃描', song: { id: 'x3FSHrr35Bg', name: 'Ivoxygen - Young Kid' } },
  { num: '0003', title: '瑪西亞斯 第三部 幻日階梯', song: { id: 'D5Ypbt_USRg', name: 'Debussy - Rêverie' } },
];
const TITLE = '瑪西亞斯';
// 中間那顆按鈕：每一部不一樣
const ACT = { 1: ['吹（按住）', '按住：把氣吹到極限'], 2: ['掃', '掃一點點'], 3: ['走上去', '跟著足跡走上階梯'] };
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';
let origUrls = null;

export function mountUI({ core, THREE, camera, controls, onExit }) {
  if (!document.getElementById('ms-css')) { const s = document.createElement('style'); s.id = 'ms-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce, sc = core.scale, S = core.state, snd = createSound();
  const root = document.createElement('div'); root.className = 'ms';
  root.innerHTML = `
<div class="ms-plate"><h1></h1><p>0001 · 0002 · 0003 · writing<br>倒吊在松樹上的半人羊。按住「吹」把氣吹到極限；第二部按「掃」；第三部跟著足跡走上階梯。</p><div class="ms-status" role="status"></div><button class="ms-back" type="button">← 回到世界</button><button class="ms-share" type="button">分享</button></div>
<aside class="ms-story" aria-label="原文"><button class="ms-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="ms-tab" aria-expanded="false">文字</button><button class="ms-mic" type="button" aria-pressed="false">${NOTE}</button><div class="ms-pcard" hidden></div><div class="ms-inner"></div></aside>
<div class="ms-bar" role="toolbar" aria-label="場景控制">
<button data-stage="1">第一部</button><button data-stage="2">第二部</button><button data-stage="3">第三部</button><button class="b-act"><span></span><i></i></button><button class="b-flip" aria-pressed="false">倒過來看</button><button class="b-spin" aria-pressed="false">自動環繞</button><button class="b-snd" aria-pressed="true">音效</button>
</div>`;
  document.body.append(root);
  const q = (x) => root.querySelector(x);
  q('.ms-plate h1').textContent = TITLE;
  const story = q('.ms-story'), inner = q('.ms-inner'), tab = q('.ms-tab'), statusEl = q('.ms-status'), mic = q('.ms-mic'), pcard = q('.ms-pcard'), bar = q('.ms-bar'), act = q('.b-act'), actT = q('.b-act span'), meter = q('.b-act i');
  q('.ms-back').onclick = () => onExit && onExit();
  shareButton(q('.ms-share'), { id: 'marsyas', title: TITLE });

  // ── 原文：三篇依序，整篇照常顯示 ──
  const songEl = {};
  POSTS.forEach((p, i) => {
    const sec = document.createElement('section'); sec.className = 'ms-post';
    const tag = document.createElement('div'); tag.className = 'ms-tag'; tag.textContent = `${p.num} · writing`;
    const h2 = document.createElement('h2'); h2.textContent = p.title; h2.onclick = () => setStage(i + 1);
    const b = document.createElement('button'); b.className = 'song'; b.type = 'button'; b.innerHTML = NOTE; b.append(`《${p.song.name}》`); b.onclick = () => { if (playing() !== p) play(p); }; songEl[p.num] = b;
    sec.append(tag, h2, b, ...TEXT[p.num].map((t) => { const e = document.createElement('p'); e.className = 'st'; e.textContent = t; return e; }));
    const o = document.createElement('a'); o.className = 'orig'; o.hidden = true; o.textContent = `閱讀原文 ${p.num} →`; sec.append(o); p.origEl = o;
    inner.append(sec);
  });
  (origUrls ||= fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { const m = {}; if (j) for (const p of j.pages) m[String(p.number).slice(0, 4)] = p.url; return m; }).catch(() => ({})))
    .then((m) => POSTS.forEach((p) => { if (m[p.num] && p.origEl.isConnected) { p.origEl.href = m[p.num]; p.origEl.hidden = false; } }));

  // ── 配樂（共用播放器：回到世界、進別的作品都繼續播）──
  const undock = player.dock(pcard), cur = () => POSTS[Math.max(1, S.stage) - 1];
  const playing = () => { const c = player.current(); return (c && POSTS.find((p) => p.song.id === c.id)) || null; };
  function play(p) { player.play(p.song); if (!open) setOpen(true); }
  function syncMic() { const p = cur(); mic.title = p.song.name; mic.setAttribute('aria-label', '播放 ' + p.song.name); mic.setAttribute('aria-pressed', String(playing() === p)); }
  const offSong = player.onChange(syncMic);
  let hintT = 0;
  function hintMic() { clearTimeout(hintT); hintT = setTimeout(() => { if (!mic.isConnected) return; mic.classList.remove('hint'); void mic.offsetWidth; mic.classList.add('hint'); }, 1200); }
  mic.addEventListener('animationend', () => mic.classList.remove('hint'));
  mic.onclick = () => (playing() === cur() ? player.stop() : play(cur()));

  // ── 文字面板（打開時把畫面中心挪開）──
  let open = false, offT = 0, offC = 0;
  function layoutOffset() {
    offT = open && innerWidth >= 760 ? story.offsetWidth : 0;
    const hideBar = open && innerWidth < 760;   // 窄螢幕：面板蓋住大半個畫面，控制列先藏起來
    root.classList.toggle('ms-nobar', hideBar); bar.inert = hideBar;
    root.style.setProperty('--pw', offT + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, P = offC;
    if (P < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else { camera.aspect = (W + P) / H; camera.setViewOffset(W + P, H, P, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.ms-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open); q('.ms-chev').onclick = () => setOpen(!open);
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY; if (open && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false); }, { passive: true });
  function jump(instant) { const el = songEl[cur().num]; inner.scrollTo({ top: inner.scrollTop + el.getBoundingClientRect().top - inner.getBoundingClientRect().top - 78, behavior: instant || reduce ? 'auto' : 'smooth' }); }

  // ── 鏡頭 ──
  const near0 = camera.near, far0 = camera.far, up0 = camera.up.clone(), rot0 = controls.rotateSpeed, spd0 = controls.autoRotateSpeed, portrait = () => innerWidth / innerHeight < 0.9;
  let tw = null, spin = false, climb = false, climbK = 0, settle = 1.5;
  const d3 = new THREE.Vector3();
  controls.maxPolarAngle = Math.PI * 0.66;                     // 可以從下面往上看階梯（離地面多低由 update 擋住）
  function flyTo(v) {
    const t = core.toWorld(v.t), p = core.toWorld(v.p);
    if (reduce) { controls.target.copy(t); camera.position.copy(p); tw = null; return; }
    tw = { k: 0, ft: controls.target.clone(), fp: camera.position.clone(), t, p };
  }
  // 走上去：鏡頭跟在足跡後面，一階一階往上
  const climbAt = (k) => { const [x, y, z, h] = core.stairAt(k), dx = Math.sin(h), dz = -Math.cos(h); return { t: [x + dx * 0.9, y + 0.75, z + dz * 0.9], p: [x - dx * 1.9 + dz * 0.35, y + 1.35, z - dz * 1.9 - dx * 0.35] }; };
  function setClimb(v) { if (v === climb) return; climb = v; act.setAttribute('aria-pressed', String(v)); if (v) { climbK = Math.max(0, S.walk); flyTo(climbAt(climbK)); } else if (S.stage === 3) flyTo(VIEWS[3](portrait())); }
  // 倒過來看：把鏡頭慢慢滾 180 度（瑪西雅斯看到的世界）
  let flip = false, roll = 0; const flb = q('.b-flip');
  flb.onclick = () => { flip = !flip; flb.setAttribute('aria-pressed', flip); };
  const spb = q('.b-spin'); spb.onclick = () => { spin = !spin; spb.setAttribute('aria-pressed', spin); };
  const sb = q('.b-snd'); sb.onclick = () => { snd.setOn(!snd.on); sb.setAttribute('aria-pressed', snd.on); };
  const stopTw = () => { tw = null; }; controls.addEventListener('start', stopTw);

  // ── 段落 ──
  const stageBtns = [...root.querySelectorAll('[data-stage]')];
  function setStage(n, { first = false } = {}) {
    if (climb) { climb = false; act.setAttribute('aria-pressed', 'false'); }
    core.setStage(n); core.push(false);
    stageBtns.forEach((b) => { b.setAttribute('aria-pressed', String(+b.dataset.stage === n)); b.classList.remove('next'); });
    actT.textContent = ACT[n][0]; act.title = ACT[n][1]; act.removeAttribute('aria-pressed'); if (n === 3) act.setAttribute('aria-pressed', 'false');
    if (!first) flyTo(VIEWS[n](portrait()));
    syncMic(); jump(first);
    const p = playing(); if (p && p !== cur()) play(cur()); else if (!p && player.current()) hintMic();   // 正在播這件的歌：跟著換；播別件的歌：只提示
  }
  stageBtns.forEach((b) => (b.onclick = () => { snd.start(); setStage(+b.dataset.stage); }));
  const hintNext = (n) => stageBtns[n - 1]?.classList.add('next');

  // ── 中間那顆按鈕 ＋ 直接碰作品 ──
  let holding = false, heldAt = 0;
  function hold(v) { if (v === holding) return; holding = v; if (v) { heldAt = performance.now(); snd.start(); } else if (performance.now() - heldAt < 260) core.puff(); core.push(v); }
  function doAct() { snd.start(); if (S.stage === 2) core.strokeNow(); else if (S.stage === 3) setClimb(!climb); }
  act.addEventListener('pointerdown', (e) => { if (S.stage === 1 && e.button === 0) { act.setPointerCapture(e.pointerId); hold(true); } });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) act.addEventListener(k, () => hold(false));
  act.addEventListener('keydown', (e) => { if (S.stage === 1 && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) hold(true); } });
  act.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') hold(false); });
  act.addEventListener('contextmenu', (e) => e.preventDefault());
  act.addEventListener('click', () => { if (S.stage !== 1) doAct(); });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), cv = controls.domElement; let down = null, hovT = 0;
  function at(e) { const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(core.picks.filter((m) => m.visible), false)[0]; return h ? h.object.userData : null; }
  const useful = (u) => u && ((S.stage < 3 && u.kind === 'marsyas') || (S.stage === 3 && u.kind === 'step'));
  const onDown = (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => { // 點他：第一部吹一口、第二部掃一下；點階梯：踩那一階
    const d = down; down = null; if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 600) return;
    const u = at(e); if (!useful(u)) return; snd.start(); if (u.kind === 'step') core.hit(u.k); else if (S.stage === 1) { core.puff(); blowT = 0.7; } else core.strokeNow();
  };
  let blowT = 0;
  const onMove = (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; const n = performance.now(); if (n - hovT < 90) return; hovT = n; cv.style.cursor = useful(at(e)) ? 'pointer' : ''; };
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointermove', onMove);
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);

  setOpen(innerWidth >= 1000); offC = offT; applyView();
  setStage(1, { first: true });
  if (navigator.userActivation?.hasBeenActive) snd.start();     // 從世界點進來的，已經有使用者動作，可以出聲
  let said = null, m0 = -1;

  return {
    setStage,
    update(dt, events) {
      for (const e of events) {
        snd.event(e);
        if (e.k === 'peak') hintNext(2); else if (e.k === 'drop') hintNext(3); else if (e.k === 'top' && climb) setClimb(false);
      }
      if (blowT > 0) blowT -= dt;
      snd.update(dt, S.breath, S.stage === 1 && (holding || blowT > 0), S.won);
      if (settle > 0) { settle -= dt; if (settle <= 0) { controls.minDistance = 0.5 * sc; controls.maxDistance = 16 * sc; } }
      if (tw) {
        tw.k = Math.min(1, tw.k + dt / 1.8); const k = tw.k, e = k * k * k * (k * (k * 6 - 15) + 10);
        controls.target.lerpVectors(tw.ft, tw.t, e); camera.position.lerpVectors(tw.fp, tw.p, e); if (k >= 1) tw = null;
        if (climb) climbK = Math.max(0, S.walk);
      } else if (climb) {
        const want = Math.max(0, S.walk + (S.walk >= 0 ? 1 - Math.max(0, S.walkT) / 0.82 : 0)), k = climbK + (Math.max(climbK, want) - climbK) * Math.min(1, dt * 2.2);
        const a = climbAt(climbK), b = climbAt(k); climbK = k; d3.copy(core.toWorld(b.t)).sub(core.toWorld(a.t)); controls.target.add(d3); d3.copy(core.toWorld(b.p)).sub(core.toWorld(a.p)); camera.position.add(d3);
      }
      controls.autoRotate = spin && !tw && !climb && settle <= 0; controls.autoRotateSpeed = 0.7;
      // 鏡頭不鑽進地裡
      const fl = core.group.position.y + 0.22 * sc; if (camera.position.y < fl) camera.position.y = fl;
      // 滾動：up 繞著視線轉
      const want = flip ? Math.PI : 0; if (roll !== want) { const d = want - roll; roll = Math.abs(d) < 0.004 || reduce ? want : roll + d * Math.min(1, dt * 2.6); }
      if (roll > 0) { d3.copy(controls.target).sub(camera.position).normalize(); camera.up.set(0, 1, 0).applyAxisAngle(d3, roll); } else camera.up.copy(up0);
      controls.rotateSpeed = rot0 * (Math.cos(roll) < 0 ? -1 : 1);
      if (core.say !== said) { said = core.say; statusEl.textContent = said; }
      const m = S.stage === 1 ? S.breath : S.stage === 2 ? S.scan : Math.max(0, S.walk + 1) / core.steps; if (Math.abs(m - m0) > 0.004) { m0 = m; meter.style.transform = `scaleX(${m.toFixed(3)})`; }
      const d = camera.position.distanceTo(controls.target), n = Math.min(0.12 * sc, Math.max(0.02 * sc, d * 0.03));
      if (Math.abs(n - camera.near) > n * 0.05) { camera.near = n; camera.updateProjectionMatrix(); }
      if (offC !== offT) { offC = Math.abs(offT - offC) < 0.5 ? offT : offC + (offT - offC) * Math.min(1, dt * 8); applyView(); }
    },
    resize() { layoutOffset(); offC = offT; applyView(); },
    destroy() {
      undock(); offSong(); clearTimeout(hintT); removeEventListener('keydown', onKey, true); controls.removeEventListener('start', stopTw);
      cv.removeEventListener('pointerdown', onDown); cv.removeEventListener('pointerup', onUp); cv.removeEventListener('pointermove', onMove);
      snd.destroy(); root.remove(); core.push(false); controls.autoRotate = false; controls.autoRotateSpeed = spd0; controls.rotateSpeed = rot0; cv.style.cursor = '';
      camera.up.copy(up0); camera.near = near0; camera.far = far0; camera.clearViewOffset(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    },
  };
}
