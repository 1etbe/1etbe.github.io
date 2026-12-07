// 共用的配樂播放器（YouTube 嵌入）：一首歌從作品裡開始播，回到世界、進入別的作品都不中斷。
//
// 播放器的 DOM 掛在 <body> 上，不在作品自己的介面裡，所以作品收掉介面時不會被拆掉。
// （iframe 一旦從 DOM 拿下來或搬位置，就會重新載入、歌從頭開始，所以只能一直放在同一個地方，用位置去「跟」。）
//
// 作品：  import * as player from '../../player.js?v=__BUILD__';
//         const undock = player.dock(pcard, { avoid: plate });  // pcard＝文字面板最上方那一格；plate＝左上標題卡
//         player.play({ id, name, url });              // 同一首正在播就不重播
//         player.stop(); player.current();             // current() → { id, name, url } 或 null
//         const off = player.onChange((song) => …);    // 換歌／停止時通知（用來更新音符按鈕的亮暗）
//         destroy 時 undock(); off();
//   寬螢幕：播放器蓋在 pcard 那一格上（每幀跟著那一格的位置與寬度），pcard 的高度跟著播放器。
//   窄螢幕（< 760，文字面板是下方半版時）：播放器浮在標題卡下面、整個畫面寬，pcard 收起，面板只放文字；
//         「收起」後縮成右上角一顆音符小按鈕，點了再打開；文字面板拉高碰到播放器時，也先縮成小按鈕。
//
// YouTube 嵌入的畫面至少要 200×200，太小會按不了播放（Instagram 這類 App 內建瀏覽器不會自動播放，一定要點），
// 所以 iframe 一律 min-height:200px，手機上也不能縮成小卡。
// 世界：  player.mountButton(bar)；沒有停靠時，播放器浮在右下角，可以用控制列上的音符按鈕收起／打開。
//
// 注意：這裡的 class 一律加 wp- 前綴。世界的 index.html 有一個 .dock（底部控制列），
// 以前播放器停靠時也叫 .dock，被套上 translateX(-50%)、bottom、pointer-events:none，整個跑位又點不到。
import { isSheet } from './panel-kit.js?v=__BUILD__';

const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';

const CSS = `
.wp{--ink:#eef1f6;--mute:#b8c2d6;--acc:#f2c14e;position:fixed;z-index:6;padding:10px 12px;border-radius:12px;color:var(--ink);font:13px/1.5 "Noto Sans TC",system-ui,sans-serif;box-sizing:border-box}
.wp[hidden]{display:none!important}
.wp *{box-sizing:border-box}
.wp.wp-docked{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}
.wp.wp-float,.wp.wp-top{background:rgba(8,10,14,.78);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.12);transition:transform .35s ease}
.wp.wp-float{right:max(14px,3vw);bottom:calc(max(12px,2.5vh) + 72px);width:min(340px,calc(100vw - 28px))}
.wp.wp-float.wp-hide{transform:translateY(calc(100% + max(12px,2.5vh) + 90px));pointer-events:none}
.wp .wp-row{display:flex;justify-content:space-between;align-items:center;gap:8px;color:var(--mute);margin-bottom:6px}
.wp .wp-cap{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wp .wp-acts{display:flex;gap:6px;flex:none}
.wp button{min-height:36px;padding:0 10px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.wp button:focus-visible,.wp a:focus-visible,.wp-btn:focus-visible,.wp-chip:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.wp.wp-docked .wp-min{display:none}
.wp iframe{display:block;width:100%;aspect-ratio:16/9;min-height:200px;border:0;border-radius:10px}
.wp .wp-alt{display:block;margin:6px 0 0;font-size:12px;color:var(--mute)}
.wp.wp-top{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"n b" "a b" "v v";gap:2px 8px;align-items:center;padding:7px 8px;border-radius:10px}
.wp.wp-top .wp-row{display:contents}
.wp.wp-top .wp-cap{grid-area:n;font-size:13px;line-height:1.35}
.wp.wp-top .wp-cap .wp-pre{display:none}
.wp.wp-top .wp-acts{grid-area:b;gap:6px}
.wp.wp-top button{min-height:34px;padding:0 12px;border-radius:9px}
.wp.wp-top iframe{grid-area:v;margin-top:5px;border-radius:6px}
.wp.wp-top .wp-alt{grid-area:a;margin:0;font-size:11px;line-height:1.35}
.wp.wp-top.wp-hide{transform:translateX(calc(100% + 40px));pointer-events:none}
.wp-chip{position:fixed;z-index:6;width:44px;height:44px;min-height:44px;display:grid;place-items:center;padding:0;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(8,10,14,.62);backdrop-filter:blur(6px);color:#f2c14e;cursor:pointer}
.wp-chip[hidden]{display:none!important}
.wp-chip svg,.wp-btn svg{width:20px;height:20px}
.wp-btn[hidden]{display:none!important}
.wp-btn[aria-pressed=false]{color:var(--acc)}
body.bg .wp,body.bg .wp-btn,body.bg .wp-chip{display:none!important}
@media(max-width:600px){.wp.wp-float{right:10px;left:10px;width:auto;bottom:calc(max(12px,2.5vh) + 64px)}}
@media(prefers-reduced-motion:reduce){.wp.wp-float,.wp.wp-top{transition:none}}
`;

let el = null, cap, nm, frame, alt, chip, song = null, slot = null, avoid = null, raf = 0, btn = null, expanded = false, mode = '', force = false;
const subs = new Set();

function build() {
  if (el) return;
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  el = document.createElement('div'); el.className = 'wp wp-float wp-hide'; el.hidden = true;
  el.setAttribute('role', 'region'); el.setAttribute('aria-label', '配樂');
  const row = document.createElement('div'); row.className = 'wp-row';
  cap = document.createElement('span'); cap.className = 'wp-cap';
  const pre = document.createElement('span'); pre.className = 'wp-pre'; pre.textContent = '正在播放：';
  nm = document.createElement('span'); cap.append(pre, nm);
  const acts = document.createElement('div'); acts.className = 'wp-acts';
  const mn = document.createElement('button'); mn.type = 'button'; mn.className = 'wp-min'; mn.textContent = '收起'; mn.onclick = () => setExpanded(false);
  const x = document.createElement('button'); x.type = 'button'; x.textContent = '關閉'; x.onclick = stop;
  acts.append(mn, x); row.append(cap, acts);
  alt = document.createElement('a'); alt.className = 'wp-alt'; alt.target = '_blank'; alt.rel = 'noopener'; alt.innerHTML = '<span class="wp-pre">播放器沒出現？</span>在 YouTube Music 開啟';
  el.append(row, alt);
  // 手機作品裡，播放器收起後留在右上角的音符小按鈕
  chip = document.createElement('button'); chip.type = 'button'; chip.className = 'wp-chip'; chip.innerHTML = NOTE; chip.hidden = true;
  chip.onclick = () => { force = true; setExpanded(true); };
  document.body.append(el, chip);
}

function emit() { for (const f of subs) f(song); syncButton(); }

export function current() { return song; }
export function onChange(f) { subs.add(f); return () => subs.delete(f); }

export function play(s) {
  build();
  if (song && song.id === s.id) return;
  song = { id: s.id, name: s.name, url: s.url || `https://music.youtube.com/watch?v=${s.id}` };
  const f = document.createElement('iframe'); f.title = song.name; f.allowFullscreen = true;
  f.allow = 'autoplay; encrypted-media; picture-in-picture';
  f.src = `https://www.youtube-nocookie.com/embed/${song.id}?autoplay=1&rel=0`;
  if (frame) frame.replaceWith(f); else alt.before(f);
  frame = f;
  nm.textContent = song.name; cap.title = song.name;
  chip.title = '打開播放器：' + song.name; chip.setAttribute('aria-label', '打開播放器：' + song.name);
  alt.href = song.url;
  el.hidden = false; force = true;      // 讀者自己按的歌：先整張打開，讓他按得到播放（面板拉高時也是）
  setExpanded(true);
  place(); emit();
}

export function stop() {
  if (!song) return;
  song = null;
  if (frame) { frame.remove(); frame = null; }
  el.hidden = true; expanded = false; if (!slot) el.classList.add('wp-hide');
  place(); emit();
}

// 停靠：寬螢幕時蓋在作品文字面板裡的那一格上；窄螢幕時浮在右上角（避開 avoid，也就是標題卡）
export function dock(s, opts = {}) {
  build(); slot = s; avoid = opts.avoid || null; mode = '';
  el.classList.remove('wp-float', 'wp-hide');
  place(); syncButton();
  return () => {
    if (slot !== s) return;
    slot = null; avoid = null; mode = ''; cancelAnimationFrame(raf); raf = 0;
    el.classList.remove('wp-docked', 'wp-top', 'wp-hide'); el.classList.add('wp-float');
    el.style.left = el.style.top = el.style.width = el.style.right = '';
    chip.hidden = true;
    setExpanded(false);   // 回到世界時先收起來，歌繼續播；按控制列的音符再打開
  };
}

function place() {
  cancelAnimationFrame(raf); raf = 0;
  if (!slot) { chip.hidden = true; return; }
  if (!song) { slot.hidden = true; chip.hidden = true; return; }
  const tick = () => {
    if (!slot || !song) return;
    setMode(isSheet() ? 'top' : 'docked');
    if (mode === 'top') placeTop(); else placeDocked();
    raf = requestAnimationFrame(tick);
  };
  tick();
}

function setMode(m) {
  if (m === mode) return;
  mode = m;
  el.classList.toggle('wp-docked', m === 'docked'); el.classList.toggle('wp-top', m === 'top');
  el.style.left = el.style.top = el.style.width = el.style.right = '';
  slot.hidden = m === 'top';
  if (m === 'docked') { el.classList.remove('wp-hide'); chip.hidden = true; }
}

function placeDocked() {
  slot.style.height = el.offsetHeight + 'px';
  const r = slot.getBoundingClientRect();
  el.style.left = r.left + 'px'; el.style.top = r.top + 'px'; el.style.width = r.width + 'px';
  el.inert = r.left >= innerWidth - 1 || r.top >= innerHeight - 1;      // 面板收起時（在畫面外）不能被 Tab 到
}

function placeTop() {
  const m = Math.max(14, innerWidth * 0.03);                            // 和標題卡左邊一樣的邊距
  // 卡片放在標題卡下面、整個畫面寬（YouTube 至少 200×200，標題卡旁邊放不下）；收起後的音符小按鈕在標題卡右邊
  let top = Math.max(14, innerHeight * 0.03), cardTop = top, chipTop = top;
  const w = innerWidth - 2 * m;
  if (avoid) {
    const a = avoid.getBoundingClientRect(), room = innerWidth - a.right - 10 - m;
    top = a.top; cardTop = a.bottom + 8;
    chipTop = room >= 44 ? top : a.bottom + 8;
  }
  el.style.right = m + 'px'; el.style.top = cardTop + 'px'; el.style.width = w + 'px';
  chip.style.right = m + 'px'; chip.style.top = chipTop + 'px';
  // 文字面板（連同上緣那排 44px 的分頁）拉高到碰到播放器時，先縮成小按鈕；讀者自己點開就照他的
  const panel = slot.parentElement, pt = panel ? panel.getBoundingClientRect().top - 44 : innerHeight;
  const clash = cardTop + el.offsetHeight > pt;
  if (!clash) force = false;
  const show = expanded && (!clash || force);
  el.classList.toggle('wp-hide', !show); el.inert = !show;
  chip.hidden = show;
}

function setExpanded(v) {
  expanded = v;
  if (!el || slot) { syncButton(); return; }      // 作品裡由 place() 每幀處理
  el.classList.toggle('wp-hide', !v); el.inert = !v;
  syncButton();
}
export function collapse() { if (!slot) setExpanded(false); }

// 世界控制列上的音符按鈕：有歌在播、而且不在作品裡時才出現
export function mountButton(bar) {
  build();
  btn = document.createElement('button'); btn.type = 'button'; btn.className = 'wp-btn'; btn.innerHTML = NOTE; btn.hidden = true;
  btn.onclick = () => setExpanded(!expanded);
  bar.append(btn);
  syncButton();
}
function syncButton() {
  if (!btn) return;
  btn.hidden = !song || !!slot;
  btn.setAttribute('aria-pressed', String(!!song && expanded));
  const n = song ? song.name : '';
  btn.title = expanded ? '收起播放器' : '正在播放：' + n;
  btn.setAttribute('aria-label', (expanded ? '收起播放器：' : '打開播放器：') + n);
}
