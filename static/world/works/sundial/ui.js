// 日晷 · 介面（標題、控制列、原文面板、配樂、空氣聲、鏡頭）
//   const ui = mountUI({ core: sd, THREE, camera, controls, host: 'page' | 'world', onExit });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
import * as player from '../../player.js?v=__BUILD__';
import { isSheet, sheetHeights, sheetGrip, shareButton } from '../../panel-kit.js?v=__BUILD__';
const CSS = `
/* 介面和柵欄、盆栽統一（同一套顏色、字、面板、按鈕） */
.sd{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.sd *{box-sizing:border-box;min-width:0}
.sd .sd-plate{position:fixed;left:max(14px,3vw);top:max(14px,3vh);max-width:min(315px,calc(100vw - 28px));padding:10px 12px;background:var(--plate);backdrop-filter:blur(6px);border-radius:10px;z-index:4}
.sd h1{font:600 clamp(17px,2.3vw,23px)/1.15 "Noto Serif TC",serif;margin:0 0 4px}
.sd .sd-plate p{margin:0;color:var(--mute);font-size:12px}
.sd .sd-lv{display:block;margin-top:6px;color:var(--acc);font-size:13px}
.sd .sd-back{display:inline-flex;align-items:center;min-height:30px;margin-top:4px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;text-decoration:none;cursor:pointer}
.sd .sd-back:hover{color:var(--ink)}
.sd .sd-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px);z-index:4;transition:left .35s ease}
.sd button{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.sd button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.sd button:focus-visible,.sd a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.sd .sd-story{position:fixed;top:0;right:0;bottom:0;width:min(340px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.sd .sd-story.open{transform:none}
.sd .sd-inner{flex:1;min-height:0;overflow:auto;padding:22px 22px 26px}
.sd .sd-tag{color:var(--acc);font-size:13px}
.sd h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 14px;cursor:pointer}
.sd .sd-post{margin:0 0 30px}
.sd .st{margin:0 0 18px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif;color:var(--mute);opacity:.5;border-left:2px solid transparent;padding-left:12px;transition:opacity 1.4s,color 1.4s,border-color 1.4s}
.sd .st.on{opacity:1;color:var(--ink);border-left-color:var(--acc)}
.sd .sd-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:120px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center}
.sd .sd-tab[aria-expanded=true]{color:var(--acc)}
/* 配樂：文字分頁下方的小音符；播放器放在文字面板最上方 */
.sd .sd-mic{position:absolute;left:-44px;top:calc(50% + 68px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.sd .sd-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.sd .sd-mic svg{width:20px;height:20px}
.sd .sd-mic.hint{animation:sd-hint 1.3s ease-in-out 2}
@keyframes sd-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.sd .sd-mic.hint{animation:none}}
.sd .sd-pcard{margin:16px 16px 0;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}
.sd .sd-pcard[hidden]{display:none}
/* 打開／收起：「文字」分頁上方的箭頭，收起時 ‹（打開）、打開時 ›（收起） */
.sd .sd-chev{position:absolute;left:-44px;top:calc(50% - 112px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.sd .sd-chev:hover{color:var(--ink)}
.sd .sd-chev svg{transition:transform .35s ease}
.sd .sd-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.sd .sd-pcard{flex:none;padding:0;background:none;border:0} /* 佔位：共用播放器（player.js）蓋在這一格上 */
.sd .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:0 0 14px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.sd .song svg{width:14px;height:14px;flex:none}

@media(max-width:600px){.sd .sd-plate p{display:none}.sd .sd-bar{gap:6px;padding:6px}.sd button{padding:0 10px;font-size:14px}}
@media(prefers-reduced-motion:reduce){.sd .sd-story,.sd .st,.sd .sd-bar{transition:none}}
/* 分享（標題卡裡、「回到世界」旁邊） */
.sd .sd-share{display:inline-flex;align-items:center;min-height:30px;margin:4px 0 0 14px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;cursor:pointer}
.sd .sd-share:hover{color:var(--ink)}
/* 窄螢幕（<760px）：文字面板改成從下面拉上來的半版，可以邊看作品邊讀；把手往上滑拉滿、往下滑收起 */
.sd .sd-grip{display:none;flex:none;height:24px;touch-action:none;cursor:grab}
.sd .sd-grip::before{content:'';display:block;width:40px;height:4px;margin:10px auto;border-radius:2px;background:rgba(255,255,255,.32)}
@media(max-width:759px){
.sd .sd-story{top:auto;left:0;right:0;width:auto;height:var(--sh,42vh);border-radius:16px 16px 0 0;transform:translateY(calc(100% + 2px));transition:transform .35s ease,height .3s ease}
.sd .sd-story.open{transform:none}
.sd .sd-story.full{height:var(--shf,88vh)}
.sd .sd-grip{display:block}
.sd .sd-tab,.sd .sd-mic,.sd .sd-chev{left:auto;top:-44px;height:44px;min-height:44px;transform:none;border:1px solid rgba(255,255,255,.14);border-bottom:0;border-radius:12px 12px 0 0}
.sd .sd-tab{right:64px;width:88px;padding:0;writing-mode:horizontal-tb;letter-spacing:.15em}
.sd .sd-mic{right:10px;width:48px}
.sd .sd-chev{right:158px}
.sd .sd-chev svg{transform:rotate(90deg)}
.sd .sd-chev[aria-expanded=true] svg{transform:rotate(-90deg)}
.sd .sd-bar{bottom:calc(max(12px,2.5vh) + var(--ph,0px));transition:opacity .25s ease,transform .3s ease,visibility 0s}
.sd.sd-nobar .sd-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.sd .sd-story,.sd .sd-bar,.sd .sd-chev svg{transition:none!important}}
`;

// 原文照搬（0028／0031／0032），不可改寫；《曲名》那一行做成音符按鈕
export const TEXT = {
 "0028": [
  "《The Beatles - Here Comes The Sun》",
  "凌晨的時分\n日晷靜謐於城鎮廣場中\n邊樹與鳥兒跟他一樣酣睡在朦朧的夢境中\n他石製的體表帶著像人類貧血雙手的冰涼",
  "接著\n一道揭示命運的微光從肉眼的角落\n地平上的串金手的位置射出\n有種絕對的程度\n遠超二十一世紀工業化所能呈現的直\n將日晷附近的第一塊磁磚連起\n象徵著接下來一天的連續性\n線在掃動後\n擴展了領地",
  "這塊地盤在很長的\n又或是不長的時間內都是他的了\n而這條線掃動後打開的面\n正把宇宙距離外的宏偉熱能\n轉譯成凡人凡物能接受\n聽得懂的溫柔\n在跨度的馬車裡\n率先的插起一面又一面的熱力旗"
 ],
 "0031": [
  "《Mk.gee - How many miles》",
  "以超微觀來看的話\n此時的中央廣場已經被熱力旗海所佔滿\n數以億計的小旗子在晨風中飄呀飄的\n你可以由旗子擺動的程度來觀察哪一區的風比較大、哪一區的擺動比較小",
  "風的形狀被拓印在這片旗海上\n微風吹拂在我的皮膚上\n也吹拂在廣場間\n旗子們開心的玩著波浪舞\n看起來有實體旗布的窸窣聲或旗布因擺動而回撣的啪咑聲\n但沒有\n除了耳中的空氣聲\n偶爾風大點的風切聲",
  "整片旗海是無聲的",
  "但它們的飄揚是有活力的齊整\n看了賞心悅目\n很適合熱杯咖啡或茶\n坐在草地上\n配點小餅乾",
  "旗子本身分成旗布與旗桿\n旗桿的部分發出微黃的螢光\n本身是能看透過去的\n你可以在旗桿內看到另一支旗桿\n如果角度剛好的話",
  "桿身外圍的那層殼跟桿子內可能是氣體的空間\n互相呼應\n讓人感覺這種黃\n應該叫\"善淡黃\"\n好像它會接納你\n不管你是誰"
 ],
 "0032": [
  "《Mk.gee - Are U Looking Up》",
  "旗布在清晰的空氣裡飄揚著\n一面接著一面\n如此往後連環的接著",
  "從我坐著的草地上\n（此時我已吃完早餐）\n（紅茶剩一半）\n到廣場的石地縫隙\n跨過縫隙後的磁磚\n宏大的日晷本體\n日晷身後的地平線\n都像花海或麥田般的蓋滿了小旗子們",
  "再往後\n是邊樹與覓食的鳥兒\n可視面積裡最大的這片旗海 它們的覆蓋讓整片\n地方毛茸茸的",
  "第二大的是溫涼 爽朗的藍天 乾刷出的一點點白雲 光撒在旗布上\n單拿其中一面旗布來看\n透明 乾淨 無塵",
  "風吹時做出俐落的甩動\n風動時產生的曲面 有著一瞬的虹彩\n虹彩隨旗布消失在旗尾\n材料上像極薄的虹彩膜 因薄膜干涉而產生了\n要仔細看才能抓到的亮",
  "單面的虹彩幻動著\n整片旗海\n（或是說山？因為日晷是像巨型大山的）\n則在風吹拂下 相互呼應\n閃動了數億道小小虹彩",
  "風\n好像是低空的飛滑過 背躺在這些旗上 旗子們則一路把風運到遙遠的地平線外"
 ]
};
export const POSTS = [
  { num: '0028', title: '日晷 朝', song: 'xUNqsfFUwhY' },
  { num: '0031', title: '日晷 朝 2', song: 'xVsa7whnDfU' },
  { num: '0032', title: '日晷 朝 3', song: 'DxdKr5PmlPw' },
];
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';
const SONG_RE = /^《\s*(.+?)\s*》$/;
const songOf = (num) => { for (const t of TEXT[num]) { const m = SONG_RE.exec(t); if (m) return m[1]; } return ''; };
let origUrls = null;

export function mountUI({ core, THREE, camera, controls, host = 'page', onExit }) {
  if (!document.getElementById('sd-css')) { const s = document.createElement('style'); s.id = 'sd-css'; s.textContent = CSS; document.head.append(s); }
  const reduce = core.reduce, S = core.state;
  const root = document.createElement('div');
  root.className = 'sd';
  root.innerHTML = `
<div class="sd-plate"><h1>日晷</h1><p>0028 · 0031 · 0032 · writing<br>天亮之前的廣場。等那道光，看熱力旗一面一面插滿。</p><span class="sd-lv" aria-live="polite"></span>${host === 'world' ? '<button class="sd-back" type="button">← 回到世界</button>' : '<a class="sd-back" href="../../#sundial">← 回到世界</a>'}<button class="sd-share" type="button">分享</button></div>
<aside class="sd-story" aria-label="原文"><button class="sd-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="sd-tab" aria-expanded="false">文字</button><button class="sd-mic" type="button" aria-pressed="false">${NOTE}</button><div class="sd-grip" aria-hidden="true"></div><div class="sd-pcard" hidden></div><div class="sd-inner"></div></aside>
<div class="sd-bar" role="toolbar" aria-label="日晷控制">
<button data-stage="1">朝</button><button data-stage="2">朝 2</button><button data-stage="3">朝 3</button><button class="b-all">全景</button><button class="b-bird">看鳥</button><button class="b-air" aria-pressed="false">空氣聲</button>
</div>`;
  document.body.append(root);
  const q = (s) => root.querySelector(s);
  const lv = q('.sd-lv'), story = q('.sd-story'), inner = q('.sd-inner'), tab = q('.sd-tab'), pcard = q('.sd-pcard'), mic = q('.sd-mic');
  if (host === 'world') q('.sd-back').onclick = () => onExit && onExit();
  // 世界裡要能貼近旗子和早餐：暫時把相機的 near 調小，離開時還原
  const near0 = camera.near;
  if (camera.near > 0.02) { camera.near = 0.02; camera.updateProjectionMatrix(); }

  // ── 原文 ──
  const paraEls = {};
  POSTS.forEach((post, pi) => {
    const sec = document.createElement('section'); sec.className = 'sd-post';
    const tag = document.createElement('div'); tag.className = 'sd-tag'; tag.textContent = `${post.num} · writing`;
    const h2 = document.createElement('h2'); h2.textContent = post.title; h2.onclick = () => setStage(pi + 1);
    sec.append(tag, h2);
    paraEls[post.num] = TEXT[post.num].map((t) => {
      const m = SONG_RE.exec(t);
      if (m) { const b = document.createElement('button'); b.className = 'song'; b.type = 'button'; b.innerHTML = NOTE; b.append(t); b.onclick = () => play(post.num); sec.append(b); return b; }
      const p = document.createElement('p'); p.className = 'st'; p.textContent = t; sec.append(p); return p;
    });
    const orig = document.createElement('a'); orig.className = 'song'; orig.hidden = true; orig.textContent = `閱讀原文 ${post.num} →`; sec.append(orig);
    post.origEl = orig;
    inner.append(sec);
  });
  (origUrls ||= fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { const m = {}; if (j) for (const p of j.pages) m[String(p.number).slice(0, 4)] = p.url; return m; }).catch(() => ({})))
    .then((m) => POSTS.forEach((p) => { if (m[p.num] && p.origEl.isConnected) { p.origEl.href = m[p.num]; p.origEl.hidden = false; } }));

  // ── 配樂（共用播放器 player.js：回到世界、進別的作品都繼續播）──
  const undock = player.dock(pcard, { avoid: q('.sd-plate') });
  const songAt = (num) => ({ id: POSTS.find((p) => p.num === num).song, name: songOf(num) });
  const playingNum = () => { const s = player.current(), p = s && POSTS.find((q) => q.song === s.id); return p ? p.num : null; };   // 別件作品的歌 → null
  function stopSong() { player.stop(); }
  function play(num) { player.play(songAt(num)); if (!open && !isSheet()) setOpen(true); }   // 手機：播放器在右上角，不必拉起文字面板
  const cur = () => POSTS[Math.max(1, S.stage) - 1];
  function updateMic() { const n = songOf(cur().num); mic.title = n; mic.setAttribute('aria-label', '播放 ' + n); mic.setAttribute('aria-pressed', String(playingNum() === cur().num)); }
  const offSong = player.onChange(updateMic);
  // 正在播別件作品的歌：不換歌，只讓音符分頁輕輕亮兩下，提示這件有自己的歌
  let hintT = 0;
  function hintMic() { clearTimeout(hintT); hintT = setTimeout(() => { if (!mic.isConnected) return; mic.classList.remove('hint'); void mic.offsetWidth; mic.classList.add('hint'); }, 1200); }
  mic.addEventListener('animationend', () => mic.classList.remove('hint'));
  mic.onclick = () => (playingNum() === cur().num ? stopSong() : play(cur().num));
  // 切到某一段時，文字面板跳到那一段的曲名
  let lastJump = 0;
  function jumpToSong(instant) {
    const el = paraEls[cur().num].find((e) => e.classList.contains('song'));
    if (!el) return;
    inner.scrollTo({ top: inner.scrollTop + el.getBoundingClientRect().top - inner.getBoundingClientRect().top - 16, behavior: instant || reduce ? 'auto' : 'smooth' });
    lastJump = performance.now();
  }

  // ── 文字面板（打開時把畫面中心往左挪）──
  let open = false, offT = 0, offC = 0;
  let vert = false, full = false;
  function setFull(f) { full = f; story.classList.toggle('full', f); }
  function layoutOffset() {
    vert = isSheet();
    if (!vert || !open) setFull(false);
    const H = sheetHeights(q('.sd-plate').getBoundingClientRect().bottom);
    root.style.setProperty('--sh', H.half + 'px'); root.style.setProperty('--shf', H.full + 'px');
    const ph = vert ? 44 : 0;          // 半版：控制列只讓出上面那排分頁；面板拉起來時控制列先藏起來，收起再出現
    root.style.setProperty('--ph', ph + 'px');
    offT = vert ? (open ? H.half + ph : 0) : (open && innerWidth >= 760 ? story.offsetWidth : 0);
    const hideBar = vert && open; root.classList.toggle('sd-nobar', hideBar); q('.sd-bar').inert = hideBar;
    root.style.setProperty('--pw', (vert ? 0 : offT) + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, P = offC;
    if (P < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else if (vert) { camera.aspect = W / (H + P); camera.setViewOffset(W, H + P, 0, P, W, H); }   // 半版面板：畫面中心往上挪
    else { camera.aspect = (W + P) / H; camera.setViewOffset(W + P, H, P, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.sd-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open);
  // 打開／收起：「文字」分頁上方的箭頭；Esc（面板開著時先收面板，再按一次才離開作品）；側邊面板往右滑收起；半版面板用把手
  q('.sd-chev').onclick = () => setOpen(!open);
  sheetGrip(q('.sd-grip'), { isOpen: () => open, isFull: () => full, setFull, close: () => setOpen(false) });
  shareButton(q('.sd-share'), { id: 'sundial', title: q('.sd-plate h1').textContent });
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY;
    if (open && !vert && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false);
  }, { passive: true });
  setOpen(innerWidth > 900);

  // ── 段落與鏡頭 ──
  let fly = null;
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function flyTo(key, instant) {
    const v = core.views[key]();
    if (innerWidth < innerHeight && (key === 1 || key === 'all')) { // 直式手機：退遠一點
      const d = new THREE.Vector3(...v.pos).sub(new THREE.Vector3(...v.aim)); v.pos = new THREE.Vector3(...v.aim).addScaledVector(d, 1.5).toArray();
    }
    const p1 = core.toWorld(v.pos), a1 = core.toWorld(v.aim);
    if (instant || reduce) { camera.position.copy(p1); controls.target.copy(a1); fly = null; return; }
    fly = { t: 0, p0: camera.position.clone(), a0: controls.target.clone(), p1, a1 };
  }
  let lastHi = '';
  function highlight() {
    // 每一段（朝、朝 2、朝 3）都整篇一起亮，不照時間一段一段換；只有左上的狀態字跟著朝的畫面走
    const T = core.T, num = cur().num, on = TEXT[num].map((_, i) => [num, i]);
    const lvT = S.stage === 1 ? (S.t < T.night ? '凌晨的時分' : S.t < T.sweep ? '一道微光從地平射出' : S.sweep < Math.PI * 2 ? '線在掃動後，擴展了領地' : '熱力旗插滿了廣場') : S.stage === 2 ? '風的形狀被拓印在旗海上' : '從我坐著的草地上';
    const key = JSON.stringify(on) + lvT; if (key === lastHi) return; lastHi = key;
    for (const num in paraEls) paraEls[num].forEach((el) => el.classList.remove('on'));
    for (const [num, i] of on) paraEls[num][i].classList.add('on');
    lv.textContent = lvT;
  }
  function setStage(n, { instant = false, flyCam = true } = {}) {
    core.setStage(n);
    root.querySelectorAll('[data-stage]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.stage === n)));
    if (flyCam) flyTo(n, instant);
    highlight(); updateMic(); jumpToSong(instant);
    const pn = playingNum();
    if (pn && pn !== cur().num) play(cur().num);                              // 正在播日晷的歌時，切段落跟著換歌
    else if (!pn && player.current()) hintMic();                               // 正在播別件作品的歌 → 不換歌，音符分頁亮一下
  }
  root.querySelectorAll('[data-stage]').forEach((b) => (b.onclick = () => setStage(+b.dataset.stage)));
  q('.b-all').onclick = () => flyTo('all');
  q('.b-bird').onclick = () => flyTo('bird');
  controls.addEventListener('start', stopFly);
  function stopFly() { fly = null; }

  // ── 空氣聲：耳中的空氣聲，時大時小，偶爾一陣風切聲（Web Audio 即時合成）──
  let audio = null;
  const bAir = q('.b-air');
  bAir.onclick = () => {
    if (!audio) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const buf = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = buf.getChannelData(0); let last = 0;
      for (let i = 0; i < d.length; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.8;
      const g1 = ctx.createGain(), g2 = ctx.createGain(), out = ctx.createGain(); g1.gain.value = 0.5; g2.gain.value = 0; out.gain.value = 0;
      src.connect(lp).connect(g1).connect(out); src.connect(bp).connect(g2).connect(out); out.connect(ctx.destination); src.start();
      audio = { ctx, lp, g1, g2, out, on: false };
    }
    audio.on = !audio.on; audio.ctx.resume(); bAir.setAttribute('aria-pressed', String(audio.on));
  };
  let tAir = 0;

  // 開場：獨立頁直接跳到朝的鏡頭；世界裡由世界飛過來
  setStage(1, { instant: true, flyCam: host !== 'world' });

  return {
    update(dt) {
      if (S.stage === 1) highlight();
      if (audio) {
        tAir += dt;
        const t = tAir, w = Math.max(0.15, core.P.wind), now = audio.ctx.currentTime;
        const swell = Math.max(0, 0.5 + 0.3 * Math.sin(t * 0.21) + 0.2 * Math.sin(t * 0.53 + 1.1) + 0.15 * Math.sin(t * 0.097 + 2.3));
        const gust = Math.pow(Math.max(0, Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1.3)), 3);
        audio.out.gain.setTargetAtTime((audio.on ? 1 : 0) * 0.32, now, 0.4);
        audio.lp.frequency.setTargetAtTime(220 + 520 * swell + 500 * gust * w, now, 0.4);
        audio.g1.gain.setTargetAtTime((0.08 + 0.5 * swell * swell) * (0.6 + w), now, 0.5);
        audio.g2.gain.setTargetAtTime(gust * w * 0.35, now, 0.3);
      }
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / 2.4); const k = ease(fly.t);
        camera.position.lerpVectors(fly.p0, fly.p1, k); controls.target.lerpVectors(fly.a0, fly.a1, k);
        if (fly.t >= 1) fly = null;
      }
      if (Math.abs(offT - offC) > 0.5) { offC += (offT - offC) * Math.min(1, dt * 6); applyView(); } else if (offC !== offT) { offC = offT; applyView(); }
    },
    resize() { layoutOffset(); offC = offT; applyView(); },
    setStage,
    destroy() {
      undock(); offSong(); clearTimeout(hintT);
      removeEventListener('keydown', onKey, true);
      controls.removeEventListener('start', stopFly);
      if (audio) { audio.ctx.close().catch(() => {}); audio = null; }
      root.remove();
      camera.near = near0; camera.clearViewOffset(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    },
  };
}
