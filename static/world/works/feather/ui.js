// 自由落體 鵝毛 · 介面（標題、控制列、兩篇原文、鏡頭跟著鵝毛往下落、吹一口氣、抽一本書、揚沙）
//   const ui = mountUI({ core, THREE, camera, controls, onExit, setTime });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
//   這件沒有獨立頁（config 寫 page: false），只在世界裡進入。
//   兩篇、兩首歌：照日晷的做法，一個面板依序放兩篇，控制列的「鵝毛」「落地」切換（時間軸跳到那一段、文字跳到那篇的曲名、歌跟著換）。
import { VIEWS } from './core.js?v=__BUILD__';
import { createSound } from './sound.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { titleBar } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.ft{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.ft *{box-sizing:border-box;min-width:0}
.ft .ft-mic.hint{animation:ft-hint 1.3s ease-in-out 2}
@keyframes ft-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.ft .ft-mic.hint{animation:none}}
.ft .ft-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.ft .ft-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.ft .ft-mic svg{width:20px;height:20px}
.ft .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.ft .song svg{width:14px;height:14px;flex:none}
.ft .ft-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px - var(--pw,0px));z-index:4}
.ft button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.ft button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.ft button:focus-visible,.ft a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.ft .ft-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.ft .ft-story.open{transform:none}
.ft .ft-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.ft .ft-tag{color:var(--acc);font-size:13px}
.ft h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px}
.ft .ft-post{margin:0 0 34px}
.ft .st{margin:0 0 14px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--ink)}
.ft a.orig{display:inline-block;margin:4px 0 0;color:var(--acc);font-size:13px}
.ft .ft-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.ft .ft-tab[aria-expanded=true]{color:var(--acc)}
.ft .ft-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.ft .ft-chev:hover{color:var(--ink)}
.ft .ft-chev svg{transition:transform .35s ease}
.ft .ft-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.ft .ft-pcard{flex:none;margin:16px 16px 0;padding:0;background:none;border:0}
.ft .ft-pcard[hidden]{display:none}
@media(max-width:600px){.ft .ft-bar{gap:6px;padding:6px}.ft button{padding:0 10px;font-size:14px}}
@media(max-width:420px){.ft button{padding:0 8px}}
/* 窄螢幕（<760px）：側邊文字面板打開時蓋住大半個畫面，底部控制列先藏起來，收起面板再出現 */
@media(max-width:759px){
.ft .ft-bar{transition:opacity .25s ease,transform .3s ease,visibility 0s}
.ft.ft-nobar .ft-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.ft .ft-story,.ft .ft-bar,.ft .ft-chev svg{transition:none!important}}
`;

// 原文照搬（0065／0067），不可改寫（\u200b 是原文裡就有的零寬空格）
const POSTS = [
  { num: '0065', title: '自由落體 鵝毛', song: { id: 'QTwgW7rKE4I', url: 'https://music.youtube.com/watch?v=QTwgW7rKE4I', name: 'Nujabes - Kumomi' }, text: [
    '一根鵝毛從約 20 公尺的地方落下，鵝毛落，羽根似乎是最重的，但羽毛整體的重心其實差不多。',
    '羽根本身是空心的，裡面有空氣流動。根外百來根的白光透細毛，像無數細小的實體羽根，重力拉，\n浮力往上托著，兩者簽了合同，取消又締結。',
    '\u200b空氣分子包著羽毛，滑過了它，在它身上做了點導覽，接著便以此為跳板向上躍遷。',
    '它與其它空氣是朋友，疊在一起、換位置。偶爾，羽毛的電磁力會跟絲：蜘蛛絲一樣抓黏住一團空氣，讓重力這邊的合同更晚交貨。',
    '羽\u200b毛如同落下的人，手腳反重力的左抓一點、右抓一點，它知道它的終速。',
    '跟其它落下者不同，它是安全的，這讓它的操作更穩定，也更隨心所欲。',
    '鋼琴鍵聲與灰塵的點聲在它的耳邊，飛遠。\n這些聲音也在抗重。',
    '耳朵跟羽根一樣是空的。',
    '重心在它的背，背往一個區域移動，轉點彎後，滑著、撇著，看狀況，手腳與背之間也有一個在談的協議。',
  ] },
  { num: '0067', title: '自由落體 鵝毛 落地', song: { id: 'hfEO0bkoKPc', url: 'https://music.youtube.com/watch?v=hfEO0bkoKPc', name: 'BLU-SWING - FALLIN\'' }, text: [
    '鵝毛從畫面中由上往下經過，靠近空羽根的羽絮\n像頭髮般在半空中流甩著，慌亂的快速晃動後，回復些微平整的規律，接著又慌了起來。',
    '從羽根頭到羽毛尖端則像一把刀，蛋白構成的刀齒把氣體像奶油切開，但空氣不是奶油抹醬，刀齒上乾淨，除了幾粒灰塵外沒有不該留的東西留下。',
    '拉遠點看，刀齒像緊身褲上的縫線邊，貼在軟而實的女性大腿上，兩腿並攏，一根的兩片就是兩條腿。',
    '腳尖到利羽切風的部分跟其它部分的混亂達成了平衡。蛋白的氣味，是蛋白的白，外面包著一層古書城的古。',
    '終於，羽尖落地，但腳尖馬上順勢溜著氣層走，重心來到大腿接近臀大肌的地方，在最接近落地的時候反而還反重的向上滑了一下，接著回盪回地。',
    '鵝毛與地隔著一層空間，沙塵與影子隔著它。',
    '力線在空氣中抓著腳尖向上拖浮著。舌尖有股初澀的輕隱，從乾到溼。',
  ] },
];
const ID = 'feather', TITLE = '自由落體 鵝毛', PART = ['鵝毛', '落地'];
let origUrls = null;
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';

// 一個視角現在該在哪裡（世界座標）：f 是跟著鵝毛的哪一點；直式螢幕退遠一點
export function viewFor(THREE, core, v, aspect) {
  const a = v.f ? core.anchor(v.f) : new THREE.Vector3(), t = core.toWorld([a.x + v.t[0], a.y + v.t[1], a.z + v.t[2]]), b = v.f === 'up' ? [0, 0, 0] : [a.x, a.y + (v.f === 'body' ? core.rise : 0), a.z], p = core.toWorld([b[0] + v.p[0], b[1] + v.p[1], b[2] + v.p[2]]);
  if (aspect < 0.9 && v.f !== 'up') { if (v.f === 'body') t.x += 0.55, p.x += 0.55; p.sub(t).multiplyScalar(v.f === 'body' ? 1.85 : v.f ? 1.25 : 1.45).add(t); }
  return { t, p };
}

export function mountUI({ core, THREE, camera, controls, onExit, setTime }) {
  if (!document.getElementById('ft-css')) { const s = document.createElement('style'); s.id = 'ft-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce, s = core.scale;
  const root = document.createElement('div'); root.className = 'ft';
  root.innerHTML = `
<aside class="ft-story" aria-label="原文"><button class="ft-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="ft-tab" aria-expanded="false">文字</button><button class="ft-mic" type="button" aria-pressed="false">${NOTE}</button><div class="ft-pcard" hidden></div><div class="ft-inner"></div></aside>
<div class="ft-bar" role="toolbar" aria-label="場景控制">
<button data-part="0">鵝毛</button><button data-part="1">落地</button><button class="b-drop">丟一個</button><button class="b-view">看羽根</button><button class="b-time" aria-pressed="false">入夜</button><button class="b-snd" aria-pressed="true">聲音</button><button class="b-spin" aria-pressed="false">自動環繞</button>
</div>`;
  document.body.append(root);
  const q = (sel) => root.querySelector(sel);
  const statusEl = titleBar(root, { id: ID, title: TITLE, note: '0065 · 0067 · writing\n一根鵝毛從 20 公尺高的古書塔頂落下，到羽尖落地。\n點鵝毛：吹它一口氣。丟一個：石頭、蘋果、書，跟它比誰先到地上。\n點書：抽出來一點。點地面：揚起沙。', onExit });   // 左上的小標題列；statusEl 是下面那行狀態
  const story = q('.ft-story'), inner = q('.ft-inner'), tab = q('.ft-tab'), mic = q('.ft-mic');

  // ── 原文：兩篇依序放，整篇照常顯示，讀者自己捲著讀 ──
  const songBtns = POSTS.map((post) => {
    const sec = document.createElement('section'); sec.className = 'ft-post';
    const tag = document.createElement('div'); tag.className = 'ft-tag'; tag.textContent = `${post.num} · writing`; const h2 = document.createElement('h2'); h2.textContent = post.title;
    const b = document.createElement('button'); b.className = 'song'; b.type = 'button'; b.innerHTML = NOTE; b.append(`《${post.song.name}》`); b.onclick = () => (mine(post) ? null : play(post)); sec.append(tag, h2, b);
    for (const t of post.text) { const p = document.createElement('p'); p.className = 'st'; p.textContent = t; sec.append(p); }
    const orig = document.createElement('a'); orig.className = 'orig'; orig.hidden = true; orig.textContent = `閱讀原文 ${post.num} →`; sec.append(orig); inner.append(sec);
    (origUrls ||= fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { const m = {}; if (j) for (const p of j.pages) m[String(p.number).slice(0, 4)] = p.url; return m; }).catch(() => ({}))).then((m) => { if (m[post.num]) { orig.href = m[post.num]; orig.hidden = false; } });
    return b;
  });

  // 聲音：從點擊進來時就能出聲；不行的話，第一次按下畫面時再開。有歌在播時放小聲，不蓋過歌
  const snd = createSound(), sb = q('.b-snd'); snd.start();
  sb.setAttribute('aria-pressed', snd.on); sb.onclick = () => { snd.setOn(!snd.on); sb.setAttribute('aria-pressed', snd.on); };

  // ── 配樂：音符分頁播目前這一段的歌；正在播這件作品的歌時，按下去就停 ──
  const undock = player.dock(q('.ft-pcard')), mine = (p) => player.current()?.id === p.song.id, ours = () => POSTS.find(mine);
  const syncMic = () => { const on = ours(), p = on || POSTS[core.part]; mic.title = p.song.name; mic.setAttribute('aria-label', (on ? '停止 ' : '播放 ') + p.song.name); mic.setAttribute('aria-pressed', String(!!on)); snd.duck(!!player.current()); };
  const offSong = player.onChange(syncMic);
  // 正在播別件作品的歌：不換歌，只讓音符分頁輕輕亮兩下，提示這件有自己的歌
  let hintT = 0;
  function hintMic() { clearTimeout(hintT); hintT = setTimeout(() => { if (!mic.isConnected) return; mic.classList.remove('hint'); void mic.offsetWidth; mic.classList.add('hint'); }, 1200); }
  mic.addEventListener('animationend', () => mic.classList.remove('hint'));
  if (player.current() && !ours()) hintMic();
  function play(p) { player.play(p.song); if (!open) setOpen(true); }
  mic.onclick = () => (ours() ? player.stop() : play(POSTS[core.part]));

  // 文字面板（打開時把畫面中心挪開）
  let open = false, offT = 0, offC = 0;
  function layoutOffset() {
    offT = open && innerWidth >= 760 ? story.offsetWidth : 0;
    const hideBar = open && innerWidth < 760;   // 窄螢幕：面板蓋住大半個畫面，控制列先藏起來
    root.classList.toggle('ft-nobar', hideBar); q('.ft-bar').inert = hideBar;
    root.style.setProperty('--pw', offT + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, Pp = offC;
    if (Pp < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else { camera.aspect = (W + Pp) / H; camera.setViewOffset(W + Pp, H, Pp, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.ft-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open); q('.ft-chev').onclick = () => setOpen(!open);
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => { const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY; if (open && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false); }, { passive: true });
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);

  // ── 鏡頭：跟著鵝毛往下落（讀者照樣可以轉、可以拉近）→ 羽根 → 刀齒 → 從地上仰望 → 落地的地方 → 古書城 → 又跟著 ──
  const near0 = camera.near, far0 = camera.far, spd0 = controls.autoRotateSpeed;
  const limits = () => { controls.minDistance = 0.3 * s; controls.maxDistance = 46 * s; };
  let vi = -1, tw = null, spin = false, settle = 1.5, rise = core.rise; const cur = () => (vi < 0 ? VIEWS.follow : VIEWS.list[vi]);
  // 跟著的那一點：慢半拍追上去，搖擺時畫面才不會晃
  const at = new THREE.Vector3(), to = new THREE.Vector3(), dv = new THREE.Vector3(); const aim = (o) => (cur().f ? o.copy(core.toWorld(core.anchor(cur().f))) : o.set(0, 0, 0)); aim(at);
  // 從下往上看時鏡頭會低於目標：放寬角度，但不讓鏡頭鑽到地裡
  controls.maxPolarAngle = Math.PI * 0.93; const floorY = core.toWorld([0, 0.22, 0]).y;
  function go(instant) { aim(at); const v = viewFor(THREE, core, cur(), camera.aspect); if (reduce || instant) { controls.target.copy(v.t); camera.position.copy(v.p); tw = null; controls.update(); return; } tw = { k: 0, ft: controls.target.clone(), fp: camera.position.clone() }; }
  const vb = q('.b-view');
  vb.onclick = () => { vi = vi >= VIEWS.list.length - 1 ? -1 : vi + 1; go(); const n = VIEWS.list[vi + 1]; vb.textContent = n ? (n.n === '仰望' ? '仰望' : '看' + n.n) : '跟著它'; };
  const spb = q('.b-spin'); spb.onclick = () => { spin = !spin; spb.setAttribute('aria-pressed', spin); };

  // ── 段落：鵝毛／落地 ──
  const pbs = [...root.querySelectorAll('[data-part]')]; let part = -1;
  function mark() { const p = core.part; if (p === part) return; part = p; pbs.forEach((b, i) => b.setAttribute('aria-pressed', String(i === p))); syncMic(); }
  pbs.forEach((b, i) => { b.setAttribute('aria-label', '從「' + PART[i] + '」開始'); b.onclick = () => {
    snd.start(); core.goto(i); part = -1; mark(); if (cur().f) go();
    inner.scrollTo({ top: inner.scrollTop + songBtns[i].parentElement.getBoundingClientRect().top - inner.getBoundingClientRect().top - 16, behavior: reduce ? 'auto' : 'smooth' });
    const on = ours(); if (on && on !== POSTS[i]) play(POSTS[i]); else if (!on && player.current()) hintMic();   // 正在播這件的歌時，切段落跟著換歌
  }; });
  q('.b-drop').onclick = () => { snd.start(); core.drop(); };
  // 入夜：暫時接管世界的時間，書的窗都亮起來；本來就是晚上時，這顆按鈕換成「白天」
  const tb = q('.b-time'), dark = core.U.uDay.value < 0.35; let shifted = false; tb.textContent = dark ? '白天' : '入夜';
  tb.onclick = () => { shifted = !shifted; tb.setAttribute('aria-pressed', shifted); setTime && setTime(shifted ? (dark ? 14.5 : 19.1) : null); };

  // 點鵝毛：吹一口氣（從點的那一邊往另一邊）；點書：抽出來一點；點地面：揚沙（滑過點得到的東西時游標變手指）
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), cv = controls.domElement;
  let down = null, hovT = 0;
  function hitAt(e) { const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); return core.pick(ray); }
  const onDown = (e) => { snd.start(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || performance.now() - down.t > 600) { down = null; return; }
    down = null; const h = hitAt(e); if (!h) return; if (h.kind === 'feather') core.blow(Math.sign(core.U.uC.value.x - h.p.x) || 0); else if (h.kind === 'book') core.pull(h.id, h.p); else core.poke(h.p);
  };
  const onMove = (e) => { if (e.pointerType !== 'mouse' || e.buttons) return; const now = performance.now(); if (now - hovT < 80) return; hovT = now; cv.style.cursor = hitAt(e) ? 'pointer' : ''; };
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointermove', onMove);

  // 聲音的左右：那個位置在畫面的哪一邊
  const pv = new THREE.Vector3();
  const panOf = (a) => { core.group.localToWorld(pv.set(...a)).project(camera); return Math.max(-0.9, Math.min(0.9, pv.x * 0.8)); };

  setOpen(innerWidth >= 1000);
  offC = offT; applyView(); mark(); syncMic();
  let said = null;

  return {
    update(dt) {
      if (settle > 0) { settle -= dt; aim(at); if (settle <= 0) limits(); }   // 世界會先飛到「跟著」的位置，飛完才開始跟
      else if (tw) {
        // 飛過去的途中鵝毛還在落：目的地每幀重算
        tw.k = Math.min(1, tw.k + dt / 1.7); const k = tw.k, e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, v = viewFor(THREE, core, cur(), camera.aspect); aim(at);
        controls.target.lerpVectors(tw.ft, v.t, e); camera.position.lerpVectors(tw.fp, v.p, e); if (k >= 1) tw = null;
      } else if (cur().f) {
        aim(to); dv.copy(to).sub(at).multiplyScalar(1 - Math.exp(-dt * (cur().f === 'body' ? 2.2 : 6))); at.add(dv); controls.target.add(dv); if (cur().f !== 'up') camera.position.add(dv);
        if (cur().f === 'body') camera.position.y += core.rise - rise;   // 快落地時慢慢抬高，看得到躺平的羽面
      }
      rise = core.rise; if (camera.position.y < floorY) camera.position.y = floorY;
      controls.autoRotate = spin && !tw && settle <= 0; controls.autoRotateSpeed = 0.5;
      if (core.say !== said) { said = core.say; statusEl.textContent = said; }   // 狀態列：這一刻對應的原文
      mark(); snd.wind(Math.min(1, core.U.uPanic.value));
      for (const e of core.events) snd.play(e, panOf(core.placeOf(e)));
      // 貼近看：近裁切面跟著距離
      const d = camera.position.distanceTo(controls.target), n = Math.min(0.16 * s, Math.max(0.02 * s, d * 0.03));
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
