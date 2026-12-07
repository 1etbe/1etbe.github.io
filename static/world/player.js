// 共用的配樂播放器（YouTube 嵌入）：一首歌從作品裡開始播，回到世界、進入別的作品都不中斷。
//
// 播放器的 DOM 掛在 <body> 上，不在作品自己的介面裡，所以作品收掉介面時不會被拆掉。
// （iframe 一旦從 DOM 拿下來或搬位置，就會重新載入、歌從頭開始，所以只能一直放在同一個地方，用位置去「跟」。）
//
// 作品：  import * as player from '../../player.js?v=__BUILD__';
//         const undock = player.dock(pcard);           // 停靠在文字面板最上方那一格（每幀跟著那一格的位置與寬度）
//         player.play({ id, name, url });              // 同一首正在播就不重播
//         player.stop(); player.current();             // current() → { id, name, url } 或 null
//         const off = player.onChange((song) => …);    // 換歌／停止時通知（用來更新音符按鈕的亮暗）
//         destroy 時 undock(); off();
//         pcard 的高度跟著播放器；電腦、手機都一樣，在右側文字面板的最上方。
// 世界：  player.mountButton(bar)；沒有停靠時，播放器浮在右下角，可以用控制列上的音符按鈕收起／打開。
//
// 注意：這裡的 class 一律加 wp- 前綴。世界的 index.html 有一個 .dock（底部控制列），
// 以前播放器停靠時也叫 .dock，被套上 translateX(-50%)、bottom、pointer-events:none，整個跑位又點不到。
//
// YouTube 嵌入的畫面至少要 200×200，太小會按不了播放（Instagram 這類 App 內建瀏覽器不會自動播放，一定要點），
// 所以 iframe 一律 min-height:200px，寬度也不要小於 200。

const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';

const CSS = `
.wp{--ink:#eef1f6;--mute:#b8c2d6;--acc:#f2c14e;position:fixed;z-index:6;padding:10px 12px;border-radius:12px;color:var(--ink);font:13px/1.5 "Noto Sans TC",system-ui,sans-serif;box-sizing:border-box}
.wp[hidden]{display:none!important}
.wp *{box-sizing:border-box}
.wp.wp-docked{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}
.wp.wp-float{background:rgba(8,10,14,.78);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.12);transition:transform .35s ease}
.wp.wp-float{right:max(14px,3vw);bottom:calc(max(12px,2.5vh) + 72px);width:min(340px,calc(100vw - 28px))}
.wp.wp-float.wp-hide{transform:translateY(calc(100% + max(12px,2.5vh) + 90px));pointer-events:none}
.wp .wp-row{display:flex;justify-content:space-between;align-items:center;gap:8px;color:var(--mute);margin-bottom:6px}
.wp .wp-cap{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wp .wp-acts{display:flex;gap:6px;flex:none}
.wp button{min-height:36px;padding:0 10px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.wp button:focus-visible,.wp a:focus-visible,.wp-btn:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.wp.wp-docked .wp-min{display:none}
.wp iframe{display:block;width:100%;aspect-ratio:16/9;min-height:200px;border:0;border-radius:10px}
.wp .wp-alt{display:block;margin:6px 0 0;font-size:12px;color:var(--mute)}
.wp-btn svg{width:20px;height:20px}
.wp-btn[hidden]{display:none!important}
.wp-btn[aria-pressed=false]{color:var(--acc)}
body.bg .wp,body.bg .wp-btn{display:none!important}
@media(max-width:600px){.wp.wp-float{right:10px;left:10px;width:auto;bottom:calc(max(12px,2.5vh) + 64px)}}
@media(prefers-reduced-motion:reduce){.wp.wp-float{transition:none}}
`;

let el = null, cap, nm, frame, alt, song = null, slot = null, raf = 0, btn = null, expanded = false;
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
  document.body.append(el);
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
  alt.href = song.url;
  el.hidden = false;
  if (!slot) setExpanded(true);
  place(); emit();
}

export function stop() {
  if (!song) return;
  song = null;
  if (frame) { frame.remove(); frame = null; }
  el.hidden = true; expanded = false; if (!slot) el.classList.add('wp-hide');
  place(); emit();
}

// 停靠：播放器蓋在作品文字面板裡的那一格上，那一格的高度跟著播放器
export function dock(s) {
  build(); slot = s;
  el.classList.remove('wp-float', 'wp-hide'); el.classList.add('wp-docked'); el.inert = false;
  place(); syncButton();
  return () => {
    if (slot !== s) return;
    slot = null; cancelAnimationFrame(raf); raf = 0;
    el.classList.remove('wp-docked'); el.classList.add('wp-float');
    el.style.left = el.style.top = el.style.width = '';
    setExpanded(false);   // 回到世界時先收起來，歌繼續播；按控制列的音符再打開
  };
}

function place() {
  cancelAnimationFrame(raf); raf = 0;
  if (!slot) return;
  slot.hidden = !song;
  if (!song) return;
  const tick = () => {
    if (!slot) return;
    slot.style.height = el.offsetHeight + 'px';
    const r = slot.getBoundingClientRect();
    el.style.left = r.left + 'px'; el.style.top = r.top + 'px'; el.style.width = r.width + 'px';
    el.inert = r.left >= innerWidth - 1 || r.top >= innerHeight - 1;      // 面板收起時（在畫面外）不能被 Tab 到
    raf = requestAnimationFrame(tick);
  };
  tick();
}

function setExpanded(v) {
  expanded = v;
  if (!el || slot) { syncButton(); return; }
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
