// 颱風誕生 · 介面（標題、控制列、五階段文字面板、配樂）
//   const ui = mountUI({ core, THREE, camera, controls, center, host: 'page' | 'world', onExit, onLite });
//   每幀 ui.update(dt, moved)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
import { LBL, SIDE, TOP, AIM } from './core.js?v=__BUILD__';
import * as player from '../../player.js?v=__BUILD__';
import { isSheet, sheetHeights, sheetGrip, shareButton } from '../../panel-kit.js?v=__BUILD__';

const CSS = `
.ty{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(6,10,22,.64);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.ty *{box-sizing:border-box;min-width:0}
.ty .ty-plate{position:fixed;left:max(14px,3vw);top:max(14px,3vh);max-width:min(315px,calc(100vw - 28px));padding:10px 12px;background:var(--plate);backdrop-filter:blur(6px);border-radius:10px;z-index:4}
.ty h1{font:600 clamp(17px,2.3vw,23px)/1.15 "Noto Serif TC",serif;margin:0 0 4px}
.ty .ty-plate p{margin:0;color:var(--mute);font-size:12px}
.ty .ty-lv{display:block;margin-top:6px;color:var(--acc);font-size:13px;font-variant-numeric:tabular-nums}
.ty .ty-back{display:inline-flex;align-items:center;min-height:30px;margin-top:4px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;text-decoration:none;cursor:pointer}
.ty .ty-back:hover{color:var(--ink)}
.ty .ty-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px);z-index:4}
.ty button,.ty .ty-rng{min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:var(--ink);font:inherit;cursor:pointer;white-space:nowrap}
.ty button[aria-pressed=true]{background:var(--acc);color:#241a05;border-color:transparent}
.ty button:disabled{opacity:.45;cursor:default}
.ty button:focus-visible,.ty input:focus-visible,.ty a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.ty .ty-rng{display:flex;gap:8px;align-items:center;cursor:default}
.ty input[type=range]{width:170px;accent-color:var(--acc)}
.ty .ty-story{position:fixed;top:0;right:0;bottom:0;width:min(380px,86vw);display:flex;flex-direction:column;background:var(--plate);backdrop-filter:blur(8px);transform:translateX(100%);transition:transform .35s ease;z-index:5}
.ty .ty-story.open{transform:none}
.ty .ty-inner{flex:1;min-height:0;overflow:auto;padding:20px 20px 24px;transition:opacity .35s}
.ty .ty-inner.out{opacity:0}
.ty .ty-tag{color:var(--acc);font-size:13px}
.ty h2{font:600 20px/1.3 "Noto Serif TC",serif;margin:4px 0 12px}
.ty .ty-inner p{margin:0 0 14px;white-space:pre-line;font:16px/1.9 "Noto Serif TC",serif} /* 原文的字和柵欄、盆栽、日晷同一套 */
.ty .ty-inner .song{display:inline-flex;align-items:center;gap:6px;min-height:36px;margin:14px 0 6px;padding:0;border:0;background:none;color:var(--acc);font-size:13px;cursor:pointer;white-space:normal;text-align:left}
.ty .ty-inner .song svg{width:14px;height:14px;flex:none}
.ty a.orig{display:inline-block;margin:6px 0 0;color:var(--acc);font-size:13px}
.ty .ty-tab{position:absolute;left:-44px;top:50%;transform:translateY(-50%);width:44px;min-height:150px;padding:14px 0;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);writing-mode:vertical-rl;letter-spacing:.25em;display:flex;align-items:center;justify-content:center;gap:12px}
.ty .ty-tab[aria-expanded=true]{color:var(--acc)}
.ty .ty-tab .n{color:var(--acc);font-size:13px;letter-spacing:0}
.ty .ty-tab.ping .n{animation:typing 1.2s 2}
@keyframes typing{50%{opacity:.15}}
.ty .ty-mic{position:absolute;left:-44px;top:calc(50% + 86px);width:44px;height:48px;min-height:48px;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--acc);padding:0}
.ty .ty-mic[aria-pressed=true]{background:var(--acc);color:#241a05}
.ty .ty-mic svg{width:20px;height:20px}
.ty .ty-mic.hint{animation:ty-hint 1.3s ease-in-out 2}
@keyframes ty-hint{0%,100%{box-shadow:0 0 0 0 rgba(242,193,78,0)}50%{box-shadow:0 0 16px 3px rgba(242,193,78,.5);color:#fff3c4}}
@media(prefers-reduced-motion:reduce){.ty .ty-mic.hint{animation:none}}
.ty .ty-pcard{margin:16px 16px 0;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}
.ty .ty-pcard[hidden]{display:none}
/* 打開／收起：「文字」分頁上方的箭頭，收起時 ‹（打開）、打開時 ›（收起） */
.ty .ty-chev{position:absolute;left:-44px;top:calc(50% - 127px);width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;border-radius:12px 0 0 12px;border:1px solid rgba(255,255,255,.14);border-right:0;background:var(--plate);backdrop-filter:blur(8px);color:var(--mute)}
.ty .ty-chev:hover{color:var(--ink)}
.ty .ty-chev svg{transition:transform .35s ease}
.ty .ty-chev[aria-expanded=true] svg{transform:rotate(180deg)}
.ty .ty-pcard{flex:none;padding:0;background:none;border:0} /* 佔位：共用播放器（player.js）蓋在這一格上 */
@media(max-width:600px){.ty .ty-plate p{display:none}.ty .ty-bar{gap:6px;padding:6px}.ty button,.ty .ty-rng{padding:0 10px;font-size:14px}.ty input[type=range]{width:90px}}
@media(prefers-reduced-motion:reduce){.ty .ty-story,.ty .ty-inner{transition:none}.ty .ty-tab.ping .n{animation:none}}
/* 分享（標題卡裡、「回到世界」旁邊） */
.ty .ty-share{display:inline-flex;align-items:center;min-height:30px;margin:4px 0 0 14px;padding:0;border:0;background:none;color:var(--mute);font:inherit;font-size:12px;cursor:pointer}
.ty .ty-share:hover{color:var(--ink)}
/* 窄螢幕（<760px）：文字面板改成從下面拉上來的半版，可以邊看作品邊讀；把手往上滑拉滿、往下滑收起 */
.ty .ty-grip{display:none;flex:none;height:24px;touch-action:none;cursor:grab}
.ty .ty-grip::before{content:'';display:block;width:40px;height:4px;margin:10px auto;border-radius:2px;background:rgba(255,255,255,.32)}
@media(max-width:759px){
.ty .ty-story{top:auto;left:0;right:0;width:auto;height:var(--sh,42vh);border-radius:16px 16px 0 0;transform:translateY(calc(100% + 2px));transition:transform .35s ease,height .3s ease}
.ty .ty-story.open{transform:none}
.ty .ty-story.full{height:var(--shf,88vh)}
.ty .ty-grip{display:block}
.ty .ty-tab,.ty .ty-mic,.ty .ty-chev{left:auto;top:-44px;height:44px;min-height:44px;transform:none;border:1px solid rgba(255,255,255,.14);border-bottom:0;border-radius:12px 12px 0 0}
.ty .ty-tab{right:64px;width:112px;padding:0;writing-mode:horizontal-tb;letter-spacing:.15em}
.ty .ty-mic{right:10px;width:48px}
.ty .ty-chev{right:182px}
.ty .ty-chev svg{transform:rotate(90deg)}
.ty .ty-chev[aria-expanded=true] svg{transform:rotate(-90deg)}
.ty .ty-bar{bottom:calc(max(12px,2.5vh) + var(--ph,0px));transition:opacity .25s ease,transform .3s ease,visibility 0s}
.ty.ty-nobar .ty-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.ty .ty-story,.ty .ty-bar,.ty .ty-chev svg{transition:none!important}}
`;

const STAGES = [{ "h": "風 颱風 誕生", "p": ["我是風，我是自然的偉力，我的生存意義和目標，就是由高往低跑。", "太平洋的熱帶暖池，地球最大、且最狂暴的熱水池，宛如孕育毀滅重生的濕婆子宮。", "高能海水在分子層級把自己碰離母親懷抱，嬰兒般小小的我向上升昇，享受著營養與關愛的我，在這時便明暸自己的不凡。", "天下、天空中、天上。", "我把目標轉向低壓中心，直線衝刺。", "科氏力則不斷將我轉向，使我無法回歸至中心，沒關係，我喜歡挑戰，加速之下再加速，像賽車手玩命般的油門到底。", "科氏力也提高了他的出力，巨獸般的引擎聲，在太平洋賽道上越來越大，直至最後形成了一股亂中有序的白噪音。", "暖池為呼嘯的我直接插上了一把油槍，讓我能在瘋狂中，逼近某種極值。"] }, { "h": "風 颱風 開眼 眼牆", "p": ["刺鼻的輪胎味，上面刺著針一樣的電磁味沖進我鼻子。輪胎味消失後，留下電磁與空間乾淨的味道在我的鼻腔、鼻孔裡。", "座位邊，四周有噴槍刮聲，隱約的讓我擔心是否引擎會運轉過熱。念頭被掃過後又被拋開，像擋風玻璃上的小蟲，白噪音中響起了管弦樂", "長而拖曳，撞上弦樂，弦樂往後飛，接著新一段的弦樂。", "轉速表小黃線飆轉，快得形成殘影分身\n在 FPS 下 16、8、4、2、1。分身對齊合體，然後又分身，合體。", "賽車輪胎，胎體在極速轉速下爆破，四輪胎都沒了。", "但我依然高速前進。事實上，我更快了。", "傳動軸沒了四輪的負重，每秒轉速再度飆升，向兩側延伸。依然快得像是靜止，此時的傳動軸發出了液態金屬的尖叫，強行被拉成了機翼，極密、極薄的刀鋒。", "眼牆像是個流體羅馬競技場，囚禁著數千隻海鳥。如嬰兒床鈴般繞在這圈子裡，其中一隻海鳥滑過了我的刀鋒。"] }, { "h": "風 颱風 開眼 千隻海鳥", "p": ["《Yung Lean - Kyoto》", "其中一隻海鳥，已經飛到破破爛爛了，也不算飛，牠像是在流體力學實驗室裡被架起的標本，隨著競技場轉動，慢速的向後。", "風速強大到，幾千隻海鳥，以戈爾孔達的方式，陳列在一整圈的競技場內，緩慢地倒著飛行。", "刀尖如線，又像帶鋸台，海鳥倒帶從身體中線穿過了帶鋸的線，氣嘶聲。", "——牠甚至沒有意識到自己已經死了，牠依然在飛，只是左邊的翅膀和右邊的翅膀，突然決定飛往不同的方向，直到血霧在空氣中炸開，被離心力甩成一條完美的圓弧。", "灰、白、透明、灰、紅 (甜！) 幾千隻海鳥，在風暴中一隻一隻地被斬分成兩半。", "噴射機中的我，心臟劇烈跳動，跟轉速表一樣，BPM 從 144, 233, 377, 610, 987。", "電磁味在我口中成為 Soma。", "心臟的跳動聲 Kick，機關槍般的 hihat roll，直升機的螺旋槳聲 brrrrr，工業馬達聲，地鳴，天鳴。"] }, { "h": "風 颱風 開眼 成神前 臨界點", "p": ["我駕駛的戰機碎裂了，銀金屬蒙皮 像狂風中碎裂的葉子，留在了我的腦後，只剩我赤身裸體在平流層飛行。", "但我依然高速前進。 事實上， 我更快了。", "我並不感到痛，而是一股麻癢的嗡震。1200 BPM。", "穿越撞擊了的物理之壁 原本的轟鳴，Pop。 被拉成一條平滑的線，SINE。", "我像是被倒入熱水中的即溶粉，徹底溶在空氣中。", "黑線般的 SINE 波， 被電熱成發光的鎢絲線，BPM 1597。 金色的正弦波。", "我不再需要心臟了，我自己就是那個頻率。", "雜訊歸零。", "雲牆退散。", "我無須用手去撥開雲霧。", "我只要對著天空說一個字：", "開"] }, { "h": "風 颱風 寧靜", "p": ["我在風暴眼中，眼裡只有寧靜 BPM0。", "我俯瞰著藍天，享受著這片只有我能看到的極簡藝術，像是一大塊巨型波斯深藍磁磚，又或是數以億計的小深藍磁磚，空氣中夾帶著電磁、金屬與生物泡沫的味道，他們被點在剛印出來的純白影印紙上，多巴胺。", "而我的手腳，此時是極速輪轉的千手千腳，BPM 2584，同時撫摸了我存在的所有地方，以各種角度鑽入，不只是上下前後左右，都得受我的權勢賦能 → 動能，而你沒有退回的權利。", "我看起來像是個無以名狀的幽浮，又像是個氣象級的吸管，大陸板塊外最大的物理結構，萬里長城與我的國度相比，就是條小線罷了。", "雲城砌滿了浮雕，外圍的手腳將水蒸氣如荷官掃籌碼一般有秩序、優雅的畫弧，收入我的城下，這是維持我運作所需的稅收。", "雲城不斷稅取能量為建材，同時又將建材拋射出去，維護成本高昂，這很符合我的身份。"] }];
const RANGES = ['0–20%', '21–40%', '41–60%', '61–80%', '81–100%'];
const NUMS = ['0056', '0058', '0060', '0061', '0063'];
const KY = { id: 'CdcbdHvhqc8', url: 'https://music.youtube.com/watch?v=CdcbdHvhqc8', name: 'Yung Lean — Kyoto' };
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 18.5a3 3 0 1 1-2-2.83V5l12-2v12.5a3 3 0 1 1-2-2.83V7.4L9 8.9z"/></svg>';
const ORIG = {};
let origLoaded = null;

export function mountUI({ core, THREE, camera, controls, center, host = 'page', onExit, onLite }) {
  if (!document.getElementById('ty-css')) { const s = document.createElement('style'); s.id = 'ty-css'; s.textContent = CSS; document.head.append(s); }
  const C = center || new THREE.Vector3();
  const reduce = core.reduce;
  const root = document.createElement('div');
  root.className = 'ty';
  root.innerHTML = `
<div class="ty-plate"><h1>颱風誕生</h1><p>Let the wind cut those wings.<br>藝術化示意，不是氣象模擬。</p><span class="ty-lv"></span>${host === 'world' ? '<button class="ty-back" type="button">← 回到世界</button>' : '<a class="ty-back" href="../../#typhoon">← 回到世界</a>'}<button class="ty-share" type="button">分享</button></div>
<aside class="ty-story" aria-label="五個階段的文字"><button class="ty-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="ty-tab" aria-expanded="false"><span>文字</span><span class="n">1/5</span></button><div class="ty-grip" aria-hidden="true"></div><div class="ty-pcard" hidden></div><div class="ty-inner" aria-live="polite"><div class="ty-tag"></div><h2></h2><div class="ty-body"></div></div></aside>
<div class="ty-bar" role="toolbar" aria-label="颱風控制">
<label class="ty-rng">強度<input type="range" min="0" max="100" step="0.1" aria-label="颱風強度 0 到 100%"></label>
<button class="b-birth">誕生</button><button class="b-cont" aria-pressed="false">繼續</button><button class="b-top" aria-pressed="false">俯視</button><button class="b-spin" aria-pressed="true">自動環繞</button><button class="b-lite" aria-pressed="false">輕量模式</button>
</div>`;
  document.body.append(root);
  const q = (s) => root.querySelector(s);
  const lv = q('.ty-lv'), sl = q('.ty-rng input'), story = q('.ty-story'), inner = q('.ty-inner'), tab = q('.ty-tab'), tabN = q('.ty-tab .n');
  const stTag = q('.ty-tag'), stH = q('.ty-inner h2'), stB = q('.ty-body'), pcard = q('.ty-pcard');
  const bt = q('.b-birth'), ct = q('.b-cont'), tp = q('.b-top'), sp = q('.b-spin'), lt = q('.b-lite');
  if (host === 'world') q('.ty-back').onclick = () => onExit && onExit();

  // 配樂：放在文字面板最上方，不擋颱風
  const mic = document.createElement('button'); mic.className = 'ty-mic'; mic.setAttribute('aria-pressed', 'false'); mic.title = KY.name; mic.setAttribute('aria-label', '播放 ' + KY.name); mic.innerHTML = NOTE; story.append(mic);
  const undock = player.dock(pcard, { avoid: q('.ty-plate') });
  const mine = () => player.current()?.id === KY.id;
  const syncMic = () => mic.setAttribute('aria-pressed', String(mine()));
  const offSong = player.onChange(syncMic); syncMic();
  // 正在播別件作品的歌：不換歌，只讓音符分頁輕輕亮兩下，提示這件有自己的歌
  let hintT = 0;
  function hintMic() { clearTimeout(hintT); hintT = setTimeout(() => { if (!mic.isConnected) return; mic.classList.remove('hint'); void mic.offsetWidth; mic.classList.add('hint'); }, 1200); }
  mic.addEventListener('animationend', () => mic.classList.remove('hint'));
  if (player.current() && !mine()) hintMic();
  function stopPlay() { player.stop(); }
  function play() { player.play(KY); if (!open && !isSheet()) setOpen(true); }   // 手機：播放器在右上角，不必拉起文字面板
  mic.onclick = () => (mine() ? stopPlay() : play());

  // 五階段文字
  let curStage = -1, stTimer = 0, open = false, offT = 0, offC = 0;
  // 原文裡的《曲名》：做成和柵欄一樣的音符按鈕，點了播放配樂（文字照原文，不改）
  function para(t) {
    if (t.startsWith('《')) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'song'; b.innerHTML = NOTE;
      b.append(t); b.setAttribute('aria-label', '播放 ' + KY.name);
      b.onclick = () => (mine() ? null : play());
      return [b];
    }
    const e = document.createElement('p'); e.textContent = t; return [e];
  }
  function showStage(i, force) {
    if (i === curStage && !force) return; curStage = i; tabN.textContent = `${i + 1}/5`;
    if (!open) { tab.classList.remove('ping'); void tab.offsetWidth; tab.classList.add('ping'); }
    inner.classList.add('out'); clearTimeout(stTimer);
    stTimer = setTimeout(() => {
      stTag.textContent = `階段 ${i + 1} / 5 · ${RANGES[i]}`; stH.textContent = STAGES[i].h;
      stB.replaceChildren(...STAGES[i].p.flatMap(para));
      const u = ORIG[NUMS[i]];
      if (u) { const a = document.createElement('a'); a.className = 'orig'; a.href = u; a.textContent = `閱讀原文 ${NUMS[i]} →`; stB.append(a); }
      inner.scrollTop = 0; inner.classList.remove('out');
    }, reduce ? 0 : 280);
  }
  if (!origLoaded) origLoaded = fetch('/writing/index.json').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) for (const p of j.pages) ORIG[String(p.number).slice(0, 4)] = p.url; }).catch(() => {});
  origLoaded.then(() => { if (curStage >= 0) showStage(curStage, true); });

  // 文字面板打開時，把畫面中心往左挪，颱風不會被蓋住
  let vert = false, full = false;
  function setFull(f) { full = f; story.classList.toggle('full', f); }
  function layoutOffset() {
    vert = isSheet();
    if (!vert || !open) setFull(false);
    const H = sheetHeights(q('.ty-plate').getBoundingClientRect().bottom);
    root.style.setProperty('--sh', H.half + 'px'); root.style.setProperty('--shf', H.full + 'px');
    const ph = vert ? 44 : 0;          // 半版：控制列只讓出上面那排分頁；面板拉起來時控制列先藏起來，收起再出現
    root.style.setProperty('--ph', ph + 'px');
    offT = vert ? (open ? H.half + ph : 0) : (open && innerWidth >= 760 ? story.offsetWidth : 0);
    const hideBar = vert && open; root.classList.toggle('ty-nobar', hideBar); q('.ty-bar').inert = hideBar;
    root.style.setProperty('--pw', (vert ? 0 : offT) + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, P = offC;
    if (P < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else if (vert) { camera.aspect = W / (H + P); camera.setViewOffset(W, H + P, 0, P, W, H); }   // 半版面板：畫面中心往上挪
    else { camera.aspect = (W + P) / H; camera.setViewOffset(W + P, H, P, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.ty-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open);
  // 打開／收起：「文字」分頁上方的箭頭；Esc（面板開著時先收面板，再按一次才離開作品）；側邊面板往右滑收起；半版面板用把手
  q('.ty-chev').onclick = () => setOpen(!open);
  sheetGrip(q('.ty-grip'), { isOpen: () => open, isFull: () => full, setFull, close: () => setOpen(false) });
  shareButton(q('.ty-share'), { id: 'typhoon', title: q('.ty-plate h1').textContent });
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY;
    if (open && !vert && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false);
  }, { passive: true });

  const stageOf = (pct) => (pct <= 20 ? 0 : pct <= 40 ? 1 : pct <= 60 ? 2 : pct <= 80 ? 3 : 4);
  // 80–83%：風暴眼裡的寂靜 BPM 0；再往上是千手千腳的 2584
  const bpmOf = (pct) => (pct <= 40 ? '—' : pct <= 60 ? [144, 233, 377, 610, 987][Math.min(4, Math.floor((pct - 40) / 4))] : pct <= 70 ? 1200 : pct < 80 ? 1597 : pct <= 83 ? 0 : 2584);
  function label() {
    const sv = (core.state.Lt - 1) / 4, i = Math.min(4, Math.floor(sv * 5)), pct = Math.round(sv * 1000) / 10;
    lv.textContent = `強度 ${pct.toFixed(1)}% · ${LBL[i]} · BPM ${bpmOf(pct)}`; showStage(stageOf(pct));
  }
  function syncRun() { const b = core.state.birth; ct.textContent = b ? '暫停' : '繼續'; ct.setAttribute('aria-pressed', b); ct.disabled = !b && core.state.Lt >= 5; }
  sl.value = ((core.state.Lt - 1) * 25).toFixed(1);
  sl.oninput = () => { core.state.Lt = 1 + 4 * (+sl.value / 100); core.state.birth = false; syncRun(); label(); };
  bt.onclick = () => { core.state.birth = true; core.state.Lt = core.state.Lc = 1; sl.value = 0; label(); syncRun(); };
  ct.onclick = () => { if (!core.state.birth && core.state.Lt >= 5) return; core.state.birth = !core.state.birth; syncRun(); };
  const V = (a) => new THREE.Vector3(...a).add(C);
  tp.onclick = () => { const on = tp.getAttribute('aria-pressed') !== 'true'; tp.setAttribute('aria-pressed', on); camera.position.copy(V(on ? TOP : SIDE)); controls.target.copy(V(AIM)); controls.update(); };
  controls.autoRotate = !reduce; controls.autoRotateSpeed = 0.25;
  sp.setAttribute('aria-pressed', controls.autoRotate);
  sp.onclick = () => { controls.autoRotate = !controls.autoRotate; sp.setAttribute('aria-pressed', controls.autoRotate); };
  lt.setAttribute('aria-pressed', core.state.lite);
  lt.onclick = () => { const l = !core.state.lite; lt.setAttribute('aria-pressed', l); core.build(l); onLite && onLite(l); };

  setOpen(innerWidth >= 1000); label(); syncRun();
  offC = offT; applyView();

  return {
    update(dt, moved) {
      if (moved) { sl.value = ((core.state.Lt - 1) * 25).toFixed(1); label(); if (!core.state.birth) syncRun(); }
      if (offC !== offT) { offC = Math.abs(offT - offC) < 0.5 ? offT : offC + (offT - offC) * Math.min(1, dt * 8); applyView(); }
    },
    resize() { layoutOffset(); offC = offT; applyView(); },
    destroy() {
      undock(); offSong(); clearTimeout(hintT);
      removeEventListener('keydown', onKey, true);
      clearTimeout(stTimer); root.remove(); controls.autoRotate = false;
      camera.clearViewOffset(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    },
  };
}
