// 日晷 · 介面（標題、控制列、原文面板、配樂、空氣聲、鏡頭）
//   const ui = mountUI({ core: sd, THREE, camera, controls, host: 'page' | 'world', onExit });
//   每幀 ui.update(dt)；視窗大小改變時 ui.resize()；離開時 ui.destroy()
import * as player from '../../player.js?v=__BUILD__';
import { titleBar } from '../../panel-kit.js?v=__BUILD__';
const CSS = `
/* 介面和柵欄、盆栽統一（同一套顏色、字、面板、按鈕） */
.sd{--ink:#eef1f6;--mute:#b8c2d6;--plate:rgba(8,10,14,.62);--acc:#f2c14e;color:var(--ink);font:15px/1.5 "Noto Sans TC",system-ui,sans-serif}
.sd *{box-sizing:border-box;min-width:0}
.sd .sd-bar{position:fixed;left:calc((100% - var(--pw,0px))/2);transform:translateX(-50%);bottom:max(12px,2.5vh);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:8px;background:var(--plate);backdrop-filter:blur(6px);border-radius:14px;width:max-content;max-width:calc(100vw - 20px - var(--pw,0px));z-index:4;transition:left .35s ease}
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
.sd .song.also{display:flex;margin-top:-14px;text-decoration:none} /* 第二首：接在第一首下面一行 */

@media(max-width:600px){.sd .sd-bar{gap:6px;padding:6px}.sd button{padding:0 10px;font-size:14px}}
@media(prefers-reduced-motion:reduce){.sd .sd-story,.sd .st,.sd .sd-bar{transition:none}}
/* 夕：盯著太陽看久了的刺眼、移開後的殘影、太陽眼鏡（疊在畫面上的色片，不用後製） */
.sd .sd-glare,.sd .sd-after,.sd .sd-shade{position:fixed;inset:0;pointer-events:none;opacity:0;z-index:1}
.sd .sd-glare{background:radial-gradient(circle at var(--sx,50%) var(--sy,40%),rgba(255,246,220,.96) 0,rgba(255,214,140,.62) 16vmin,rgba(255,170,80,.25) 46vmin,rgba(255,150,60,.10) 100%)}
.sd .sd-after{inset:auto;left:var(--ax,50%);top:var(--ay,40%);width:15vmin;height:15vmin;margin:-7.5vmin;border-radius:50%;background:radial-gradient(circle,rgba(40,120,110,.62) 0 52%,rgba(40,120,110,0) 72%);mix-blend-mode:multiply}
.sd .sd-shade{background:linear-gradient(#4a2a14,#7d4b22 45%,#a8753f);mix-blend-mode:multiply;transition:opacity .5s ease}
.sd.sd-shaded .sd-shade{opacity:.80}
.sd button[hidden]{display:none}
/* 窄螢幕（<760px）：側邊文字面板打開時蓋住大半個畫面，底部控制列先藏起來，收起面板再出現 */
@media(max-width:759px){
.sd .sd-bar{transition:opacity .25s ease,transform .3s ease,visibility 0s}
.sd.sd-nobar .sd-bar{opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,24px);transition:opacity .2s ease,transform .3s ease,visibility 0s linear .3s}
}
@media(prefers-reduced-motion:reduce){.sd .sd-story,.sd .sd-bar,.sd .sd-chev svg{transition:none!important}}
`;

// 原文照搬（朝 0028／0031／0032、午 0051／0053／0055、夕 0034／0035／0038），不可改寫；《曲名》那一行做成音符按鈕，一律放在開頭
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
 ],
 "0051": [
  "《Fred again.. - Victory Lap》",
  "《Towa - Move Mf》",
  "時至正午，太陽與地球之面達到了一天中所最能垂直的程度",
  "唯一較溫熱的熱影拖曳到了盤面 12:00 的刻度\n正午，除了這片熱影外，廣場上完全沒有活物的蹤跡，除了一些為了確認時間而抵達的視線外",
  "它們快速掃過，免得熱力旗過強的灼射力暫時也印上他們的標記",
  "旗子從「朝」時，透著霓虹黃的桿子，帶著透明，透明上又炫著泡沫般的虹彩，轉為了別的型態。",
  "受熱後的旗布，具有形狀記憶合金的特性，旗布因高熱塑型",
  "先是變成完全直平的狀態\n接著旗尾不再自由的飄揚，接過指令，上半部變得水平，陽光彷彿大雨般，有重力性的作用，使旗布 360 度轉動。",
  "每轉 60 度會開展出一扇如雨傘部分的軟膜。\n一開始是軟的，接觸熱後隨即硬化。\n其中也受旗轉的張力作用，拉緊了 60 度，便由軟膜轉成硬板，能聽到膠膜受張力拉緊的聲音，接著無阻的硬化。"
 ],
 "0053": [
  "《Moby - My Weakness》",
  "旗布每向左轉動60度，膠膜就會延展，硬化後再轉動，延展出新的膠膜",
  "陽光的熱力穩定的在作用，如落雲般慢，落至旗子上時散出的熱力卻又有巨大的能量，讓它總完成六次轉動。",
  "完成的階段看起來像是接收信號的衛星圓盤，也像暴風中被吹翻轉的傘",
  "遠看的話，這樣的接收器有數以億支，每一支都是垂直的插在地上，且整齊的排列著，間隔全都一樣，分成六等分的盤。",
  "在完成開展的指令後，要做的就是將太陽傾瀉的熱能傳導至地上、至日晷上、至整個中央廣場上。",
  "六等分盤的中心，也就是旗桿的部分最熱\n桿子從「朝」的螢光黃，深化成紅，最後被烤成了白，一種代表了絕對權力的白。",
  "熱能由白桿底接地處向下散射，土地、石材、磚紅色磁磚，無一倖免的轉收了這種如白噪音般的純熱。"
 ],
 "0055": [
  "《Massive Attack - Angel》",
  "\u200b中午時段的增溫還在持續。",
  "陽光仍如落雪般降落著，降到了六等分盤上便化成水滴，往旗桿中心集中。",
  "導向地面的熱太多，地底接收不住，便在桿子與地表接觸的那層溢出。",
  "一樣是中心最高溫，而高溫延地表發散。\n旗之間排列是正方形。\n發散的熱烤出的弧線是圓形。\n兩者的邊剛好相碰。",
  "所有的旗子整支都是白色，它們卻不留下讓人遮陰的影子。",
  "這時的日晷，在精神上全被熱、旗子、與重力填滿，它感覺要吐了，但尖角還是標出了時間。\n12：15 分。",
  "聽得出來有電吉它 Fuzz 的破音。\n如工業機吼叫，刮磨出熱鐵顆粒，顆粒本身也是燙的，聽久了會麻，接著是耳鳴，分貝可能有過 80。",
  "我不禁懷疑，聖經裡的天使降下時也是這種聲音嗎？",
  "分貝顆粒飛往空中，其中一粒穿過了我的胸膛，在我的後背處擊打我，從內而外的，內收的一陣震動。",
  "我的身體吸了一部分的聲音，肺有點停住的感覺，接著顆粒就以較小的形態穿離我的後背口。",
  "那不是我能待的地方，我得離開。"
 ],
 "0034": [
  "《Joni Mitchell - Down to You》",
  "太陽接近下山的時候\n“朝”的清亮\n“午”的摧白\n輪轉到了“夕”的昔橘\n又到了能出來散步、坐著的時候了",
  "我坐回朝時的那片草地\n太陽正對著我\n明亮的大橘子\n仍然放著看久了會不適的光線\n眼睛真的別盯著太陽\n記得戴太陽眼鏡\n不過\n不直視太陽\n只看光照的地方\n就沒什麼關係吧？",
  "此時的熱力旗型變回了\n原本軟旗布跟旗桿的型態\n風又從遠方溜了回來\n不過風沒有早上這麼大、順\n出力小了一點\n稍微多了點冷\n大概少一度而已\n所以我不至於把薄外套穿上\n又能聽到風聲\n空氣聲\n舒服得令人想睡覺\n不只是風捎來的皮膚觸感\n而是整幅景色\n以及這時候大家的狀態\n一天又結束了\n發生了很多事\n然後還會發生很多事吧？",
  "風提供動態的壓覺\n不斷像爵士樂手般做令人驚喜的變換\n從一個調慢走到另一個\n然後又兜轉回來"
 ],
 "0035": [
  "《Yes - Roundabout》",
  "黃昏聽起來有吉他聲\n木吉他所彈出的泛音\n我覺得黃昏不知為何\n帶給人許多感覺\n它是日與夜的交接處\n開始的結束\n也是結束的開始",
  "時間感因為\"夕\"是短暫的\n所以過的每一秒感覺都特別大\n說著\n太陽又跟地平線持續相切著\n一刀一刀的切著這顆大橘子\n噴濺的果汁\n化成光\n浸到了白雲上\n化成跟同學回家的路上\n化成那個說好的約定\n化成西部牛仔電影的結尾\n主角騎著馬背對著我們離開\n化成Kim在機車上吻著Kanye\n化成颱風來的前一天",
  "紅可能代表危險\n但你加入黃\n它就變成了無害的橘",
  "此時旗桿也是橘的\n桿子裡的空間：透明橘\n像是裝了橘子汁\n有幾顆圓圓的橘色彩蠟\n像熔岩燈飄浮著",
  "旗桿沒影子\n但這些彩蠟球有\n每支旗桿的蠟球影堆疊成一個巨影\n影子隨著夕陽滾動越來越大\n也越靠近我",
  "巨影有時分裂成幾塊\n在裂與裂間，球影互相快速移動\n然後隙縫就被黏合了\n邊邊、隙縫間\n影子本體造成的半影、全影\n都因巨大的數量\n及夕陽的逐漸消逝",
  "在我的身邊及眼睛裡形成"
 ],
 "0038": [
  "《Joni Mitchell - Car on a Hill》",
  "一幅難以捉補的黑、灰、黃、橘，還有我說不明顏色的動態畫。",
  "這幅畫則畫在\n光與影所能照到的地方\n畫在 風順過邊樹的 冷聲上\n畫在 鳥兒輕微的 睏倦感上\n球影群與光在我身上不斷變化，我也在畫中。",
  "遠方的旗海，由旗布構成的光，我看得到\n但光沒有照到這來。\n旗布的虹彩增溫成了暖橘，布上的橘色又分成了暗橘、淡橘、亮橘、光橘\n風曲彎著旗布，背著我的曲面帶暗橘，隨著擺動轉淡、轉亮、又轉光\n而光只透過曲率最高的那條線通過，形成了一條直線。",
  "旗海在遠方動態的分離、結合\n只是跟球影的分合不同，旗海間隙動得更快\n像海面上的波浪\n在快速返動間，承載著這段稍縱即逝的時間。",
  "旗子之間的陰影與旗子本身互補，\n旗子的橘，陰影中的冷藍，共同迷幻著我。\n好像世界也覺得這是一個值得紀錄的時刻，用\n球影的黑，旗布的光\n圓與直線，寫下了存檔的二進制代碼。"
 ]
};
export const POSTS = [
  { num: '0028', title: '日晷 朝', song: 'xUNqsfFUwhY' },
  { num: '0031', title: '日晷 朝 2', song: 'xVsa7whnDfU' },
  { num: '0032', title: '日晷 朝 3', song: 'DxdKr5PmlPw' },
  { num: '0051', title: '日晷 午', song: 'mKy6HWc9AnI', also: 'kofrPBBmpqU' },   // 播放器放第一首；also：第二首有年齡限制、嵌入播不了，點了到 YouTube 開
  { num: '0053', title: '日晷 午 2', song: '8miMg3xBN2s' },
  { num: '0055', title: '日晷 午 3', song: 'hbe3CQamF8k' },
  { num: '0034', title: '日晷 夕', song: 'e62Jy4nkmm8' },
  { num: '0035', title: '日晷 夕 2', song: 'cPCLFtxpadE' },
  { num: '0038', title: '日晷 夕 3', song: 'WlAZ_eN7ymk' },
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
<aside class="sd-story" aria-label="原文"><button class="sd-chev" type="button" aria-expanded="false" aria-label="打開文字" title="打開"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><button class="sd-tab" aria-expanded="false">文字</button><button class="sd-mic" type="button" aria-pressed="false">${NOTE}</button><div class="sd-pcard" hidden></div><div class="sd-inner"></div></aside>
<div class="sd-glare" aria-hidden="true"></div><div class="sd-after" aria-hidden="true"></div><div class="sd-shade" aria-hidden="true"></div>
<div class="sd-bar" role="toolbar" aria-label="日晷控制">
${POSTS.map((p, i) => `<button data-stage="${i + 1}">${p.title.slice(3)}</button>`).join('')}<button class="b-cut" hidden>切一刀</button><button class="b-shade" aria-pressed="false" hidden>太陽眼鏡</button><button class="b-all">全景</button><button class="b-bird">看鳥</button><button class="b-air" aria-pressed="false">空氣聲</button>
</div>`;
  document.body.append(root);
  const q = (s) => root.querySelector(s);
  core.setCode(new TextEncoder().encode(TEXT['0038'].slice(1).join('\n')));   // 夕 3 地上的 0 與 1：0038 的原文（UTF-8）
  const lv = titleBar(root, { id: 'sundial', title: '日晷', note: '0028 · 0031 · 0032 · 0051 · 0053 · 0055 · 0034 · 0035 · 0038 · writing\n朝：天亮之前的廣場。等那道光，看熱力旗一面一面插滿。\n午：旗布受熱轉開六次，張成六等分的圓盤，把太陽導到地上。\n夕：坐在草地上看大橘子落下；旗桿裝滿橘子汁，彩蠟球的影子越來越靠近我。', host, onExit });   // 左上的小標題列；lv 是下面那行狀態
  const story = q('.sd-story'), inner = q('.sd-inner'), tab = q('.sd-tab'), pcard = q('.sd-pcard'), mic = q('.sd-mic');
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
      if (m && post.also && m[1] !== songOf(post.num)) { const a = document.createElement('a'); a.className = 'song also'; a.href = `https://www.youtube.com/watch?v=${post.also}`; a.target = '_blank'; a.rel = 'noopener'; a.title = '在 YouTube 開啟'; a.innerHTML = NOTE; a.append(t + ' ↗'); sec.append(a); return a; }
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
  const undock = player.dock(pcard);
  const songAt = (num) => ({ id: POSTS.find((p) => p.num === num).song, name: songOf(num) });
  const playingNum = () => { const s = player.current(), p = s && POSTS.find((q) => q.song === s.id); return p ? p.num : null; };   // 別件作品的歌 → null
  function stopSong() { player.stop(); }
  function play(num) { player.play(songAt(num)); if (!open) setOpen(true); }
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
  function layoutOffset() {
    offT = open && innerWidth >= 760 ? story.offsetWidth : 0;
    const hideBar = open && innerWidth < 760;   // 窄螢幕：面板蓋住大半個畫面，控制列先藏起來
    root.classList.toggle('sd-nobar', hideBar); q('.sd-bar').inert = hideBar;
    root.style.setProperty('--pw', offT + 'px');
  }
  function applyView() {
    const W = innerWidth, H = innerHeight, P = offC;
    if (P < 0.5) { camera.clearViewOffset(); camera.aspect = W / H; }
    else { camera.aspect = (W + P) / H; camera.setViewOffset(W + P, H, P, 0, W, H); }
    camera.updateProjectionMatrix();
  }
  function setOpen(o) { open = o; const ch = q('.sd-chev'); ch.setAttribute('aria-expanded', o); ch.setAttribute('aria-label', o ? '收起文字' : '打開文字'); ch.title = o ? '收起' : '打開'; story.classList.toggle('open', o); tab.setAttribute('aria-expanded', o); inner.inert = !o; layoutOffset(); }
  tab.onclick = () => setOpen(!open);
  // 打開／收起：「文字」分頁上方的箭頭；Esc（面板開著時先收面板，再按一次才離開作品）；面板往右滑收起
  q('.sd-chev').onclick = () => setOpen(!open);
  function onKey(e) { if (e.key === 'Escape' && open) { setOpen(false); e.preventDefault(); e.stopImmediatePropagation(); } }
  addEventListener('keydown', onKey, true);
  let swX = 0, swY = 0, swN = 0;
  story.addEventListener('touchstart', (e) => { const t = e.touches[0]; swX = t.clientX; swY = t.clientY; swN = e.touches.length; }, { passive: true });
  story.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0], dx = t.clientX - swX, dy = t.clientY - swY;
    if (open && swN === 1 && dx > 60 && dx > Math.abs(dy) * 1.5) setOpen(false);
  }, { passive: true });
  setOpen(innerWidth > 900);

  // ── 段落與鏡頭 ──
  let fly = null;
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function flyTo(key, instant) {
    const v = core.views[key]((innerWidth - offT) / innerHeight);
    if (innerWidth < innerHeight && (key === 1 || (key === 'all' && S.stage < 7) || key === 5)) { // 直式手機：退遠一點
      const d = new THREE.Vector3(...v.pos).sub(new THREE.Vector3(...v.aim)); v.pos = new THREE.Vector3(...v.aim).addScaledVector(d, key === 5 ? 1.25 : 1.5).toArray();
    }
    const p1 = core.toWorld(v.pos), a1 = core.toWorld(v.aim);
    if (instant || reduce) { camera.position.copy(p1); controls.target.copy(a1); fly = null; return; }
    fly = { t: 0, p0: camera.position.clone(), a0: controls.target.clone(), p1, a1 };
  }
  // 午：這一刻對應的原文
  function noonLine() {
    const N = core.NOON_T, t = S.t;
    if (S.stage === 4) return t < N.grid + .9 ? '時至正午' : t < N.level ? '先是變成完全直平的狀態' : t < N.turn ? '上半部變得水平' : S.open < 7.9 ? '每轉 60 度會開展出一扇如雨傘部分的軟膜。' : '接著無阻的硬化。';
    if (S.stage === 5) return S.open < 8 ? '讓它總完成六次轉動。' : t < 11 ? '像是接收信號的衛星圓盤' : t < 15 ? '深化成紅' : t < 21 ? '最後被烤成了白' : '無一倖免的轉收了這種如白噪音般的純熱。';
    return S.hero >= 0 ? '其中一粒穿過了我的胸膛' : t < 4 ? '陽光仍如落雪般降落著' : t < 8 ? '兩者的邊剛好相碰。' : t < 12 ? '所有的旗子整支都是白色' : t < 15 ? '12：15 分。' : '聽得出來有電吉它 Fuzz 的破音。';
  }
  // 夕：同樣照搬原文
  const DUSK2 = ['浸到了白雲上', '化成跟同學回家的路上', '化成那個說好的約定', '化成西部牛仔電影的結尾', '時間感因為"夕"是短暫的', '化成颱風來的前一天'];
  const DUSK3 = ['我也在畫中', '球影群與光在我身上不斷變化', '旗海在遠方動態的分離、結合', '光只透過曲率最高的那條線通過', '寫下了存檔的二進制代碼', '旗子的橘，陰影中的冷藍', '稍縱即逝的時間'];
  function duskLine() {
    const t = S.t; if (shade && t - shadeT < 5 && t >= shadeT) return '記得戴太陽眼鏡';
    if (S.stage === 7) return glare > .12 ? '眼睛真的別盯著太陽' : t < 4 ? '輪轉到了“夕”的昔橘' : t < 9 ? '太陽正對著我' : t < 14 ? '明亮的大橘子' : ['風又從遠方溜了回來', '從一個調慢走到另一個', '然後又兜轉回來', '舒服得令人想睡覺'][Math.floor((t - 14) / 7) % 4];
    if (S.stage === 8) { const C = core.CUT, c = S.cut, i = Math.floor(c / C.every); return c < 0 ? '太陽又跟地平線持續相切著' : i >= C.n ? '它是日與夜的交接處' : c - i * C.every < 1.5 ? '一刀一刀的切著這顆大橘子' : DUSK2[i]; }
    return DUSK3[Math.floor(t / 6) % DUSK3.length];
  }
  let lastHi = '';
  function highlight() {
    // 每一段（朝、朝 2、朝 3）都整篇一起亮，不照時間一段一段換；只有左上的狀態字跟著朝的畫面走
    const T = core.T, num = cur().num, on = TEXT[num].map((_, i) => [num, i]);
    const lvT = S.stage === 1 ? (S.t < T.night ? '凌晨的時分' : S.t < T.sweep ? '一道微光從地平射出' : S.sweep < Math.PI * 2 ? '線在掃動後，擴展了領地' : '熱力旗插滿了廣場') : S.stage === 2 ? '風的形狀被拓印在旗海上' : S.stage === 3 ? '從我坐著的草地上' : S.stage >= 7 ? duskLine() : noonLine();
    const key = JSON.stringify(on) + lvT; if (key === lastHi) return; lastHi = key;
    for (const num in paraEls) paraEls[num].forEach((el) => el.classList.remove('on'));
    for (const [num, i] of on) paraEls[num][i].classList.add('on');
    lv.textContent = lvT;
  }
  function setStage(n, { instant = false, flyCam = true } = {}) {
    core.setStage(n);
    // 朝、午、夕各一組：只攤開目前這一組（朝、朝 2、朝 3），其他組收成一顆，手機才不會排成好幾列
    root.querySelectorAll('[data-stage]').forEach((b) => { const k = +b.dataset.stage; b.setAttribute('aria-pressed', String(k === n)); b.hidden = k % 3 !== 1 && Math.floor((k - 1) / 3) !== Math.floor((n - 1) / 3); });
    q('.b-cut').hidden = n !== 8; q('.b-shade').hidden = n < 7; if (n < 7) setShade(false);
    // 夕要仰頭看太陽和雲：鏡頭可以低於目標（碰到地面就停，見 update）
    controls.maxPolarAngle = Math.PI * (n >= 7 ? 0.62 : 0.495);
    if (flyCam) flyTo(n, instant);
    highlight(); updateMic(); jumpToSong(instant);
    const pn = playingNum();
    if (pn && pn !== cur().num) play(cur().num);                              // 正在播日晷的歌時，切段落跟著換歌
    else if (!pn && player.current()) hintMic();                               // 正在播別件作品的歌 → 不換歌，音符分頁亮一下
  }
  root.querySelectorAll('[data-stage]').forEach((b) => (b.onclick = () => setStage(+b.dataset.stage)));
  q('.b-all').onclick = () => flyTo('all');
  q('.b-cut').onclick = () => core.cutNow();
  // 太陽眼鏡、盯著太陽看
  let shade = false, shadeT = -99, gaze = 0, glare = 0, after = 0, sx = 0, sy = 0;
  function setShade(v) { if (v && !shade) shadeT = S.t; shade = v; root.classList.toggle('sd-shaded', v); q('.b-shade').setAttribute('aria-pressed', String(v)); }
  q('.b-shade').onclick = () => setShade(!shade);
  const vS = new THREE.Vector3(), glareEl = q('.sd-glare'), afterEl = q('.sd-after');
  function lookSun(dt) {
    let on = false;
    if (S.stage === 7 && !shade) { core.sunPos(vS).project(camera); const x = (vS.x * .5 + .5) * innerWidth, y = (.5 - vS.y * .5) * innerHeight; on = vS.z < 1 && Math.hypot(x - (innerWidth - offC) / 2, y - innerHeight / 2) < innerHeight * .13; if (on) { sx = x; sy = y; } }
    gaze = on ? gaze + dt : 0; const g0 = glare, want = on ? Math.min(1, Math.max(0, (gaze - 3.5) / 5)) : 0; glare += (want - glare) * Math.min(1, dt * (on ? 2 : 5));
    if (!on && g0 > .25 && after < .05) { after = Math.min(1, g0 * 1.2); afterEl.style.setProperty('--ax', sx + 'px'); afterEl.style.setProperty('--ay', sy + 'px'); } after = Math.max(0, after - dt / 4);
    glareEl.style.opacity = glare < .01 ? 0 : (glare * .62).toFixed(3); afterEl.style.opacity = after < .01 ? 0 : (after * .8).toFixed(3); if (glare > .01) { glareEl.style.setProperty('--sx', sx + 'px'); glareEl.style.setProperty('--sy', sy + 'px'); }
  }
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
  let tAir = 0, nA = null, lastStep = 0, lastHit = 0;
  // 午的聲音（同一顆「空氣聲」按鈕）：膠膜拉緊、硬化（沒有音高）；熱像白噪音；午 3 的 Fuzz 破音跟著《Massive Attack - Angel》的主音 C（Hooktheory：C Phrygian、Klang：C 小調），只用 C 和五度 G
  function noonSound() {
    const c = audio.ctx, now = c.currentTime, on = audio.on ? 1 : 0;
    if (!nA) {
      if (S.stage < 4) return; nA = { heat: c.createGain(), fuzz: c.createGain(), ring: c.createGain() }; nA.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = nA.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(); src.buffer = nA.noise; src.loop = true; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900; src.connect(hp).connect(nA.heat).connect(c.destination); src.start();
      const ws = c.createWaveShaper(), lp = c.createBiquadFilter(), cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; cv[i] = Math.sign(x) * (1 - Math.exp(-Math.abs(x) * 9)); } ws.curve = cv; lp.type = 'lowpass'; lp.frequency.value = 1900; lp.Q.value = .8; ws.connect(lp).connect(nA.fuzz).connect(c.destination);
      for (const [f, a] of [[32.703, .5], [65.406, .5], [65.8, .35], [98.1, .3]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = a; o.connect(g).connect(ws); o.start(); } const gr = c.createBufferSource(), gg = c.createGain(); gr.buffer = nA.noise; gr.loop = true; gg.gain.value = .10; gr.connect(gg).connect(ws); gr.start();
      const o = c.createOscillator(); o.frequency.value = 4186; o.connect(nA.ring).connect(c.destination); o.start();   // 耳鳴：很高的 C
      for (const k of ['heat', 'fuzz', 'ring']) nA[k].gain.value = 0; lastStep = S.steps; lastHit = S.hits;
    }
    const song = player.current() ? .35 : 1, sw = .75 + .25 * Math.sin(now * .7); nA.heat.gain.setTargetAtTime(on * song * .030 * Math.min(1, S.heat * .5) * (S.stage === 6 ? .5 : 1) * sw, now, .3); nA.fuzz.gain.setTargetAtTime(on * song * .070 * S.fuzz * (.8 + .2 * Math.sin(now * 2.1)), now, .3); nA.ring.gain.setTargetAtTime(on * song * .004 * S.fuzz * Math.max(0, Math.sin(now * .23)), now, .6);
    const hit = (f0, f1, dur, q, g, at = 0, type = 'bandpass') => { const t = now + at, s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(); s.buffer = nA.noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(g * song, t + Math.min(.02, dur * .3)); e.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(e).connect(c.destination); s.start(t, Math.random()); s.stop(t + dur + .05); };
    if (S.steps !== lastStep) { if (on && S.steps > lastStep) { for (let i = 0; i < 9; i++) hit(300 + 60 * i, 480 + 90 * i, .09, 7, .16, i * .07); hit(1900, 1200, .05, 2, .22, .72); hit(260, 120, .16, 1, .35, .72, 'lowpass'); } lastStep = S.steps; }   // 膠膜拉緊 → 硬化
    if (S.hits !== lastHit) { if (on) { hit(2400, 300, .5, .9, .30); hit(110, 45, .6, .8, .9, .03, 'lowpass'); } lastHit = S.hits; }   // 一粒穿過胸膛
  }

  // 夕的聲音：夕 2 是木吉他的泛音，跟著《Yes - Roundabout》的 E 小調（Hooktheory），每一句都從 E 或 B 開始、落在 E；只用吉他第 12、7 格彈得出來的泛音，句子是自己排的，不是那首歌的前奏
  //   切一刀＝一聲俐落的劃開加水珠；夕 3＝風順過邊樹的冷聲、寫 0 與 1 的輕響，都沒有音高
  const HZ = { E3: 164.81, B3: 246.94, E4: 329.63, G4: 392, A4: 440, B4: 493.88, D5: 587.33, E5: 659.26, B5: 987.77 };
  const PHRASE = [['E3', 'G4', 'B4', 0, 'E5'], ['B4', 'D5', 0, 'B4', 'G4', 'E4'], ['E4', 'B4', 'E5', 0, 'D5', 'B4', 'E4'], ['B3', 'A4', 'G4', 0, 0, 'E4'], ['E3', 'B5', 0, 'G4', 'B4', 'E5']];
  let nD = null, tPh = 1.5, iPh = 0, lastCut = 0, lastBit = 0;
  function duskSound(dt) {
    const c = audio.ctx, now = c.currentTime, on = audio.on && S.stage >= 7 ? 1 : 0, song = player.current() ? .35 : 1;
    if (!nD) {
      if (S.stage < 7) return; nD = { leaf: c.createGain() }; nD.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = nD.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(), bp = c.createBiquadFilter(); src.buffer = nD.noise; src.loop = true; bp.type = 'bandpass'; bp.frequency.value = 4300; bp.Q.value = .7; src.connect(bp).connect(nD.leaf).connect(c.destination); nD.leaf.gain.value = 0; src.start(); lastCut = S.cuts; lastBit = Math.floor(S.head);
    }
    const t = S.t; nD.leaf.gain.setTargetAtTime(on * song * (S.stage === 9 ? .020 : .007) * (.35 + .65 * Math.max(0, Math.sin(t * .6) * Math.sin(t * .23 + 1))) * (.4 + S.wind), now, .25);
    const hit = (f0, f1, dur, Q, g, at = 0, type = 'bandpass') => { const t = now + at, s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(); s.buffer = nD.noise; s.loop = true; b.type = type; b.Q.value = Q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(g * song, t + Math.min(.02, dur * .3)); e.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(e).connect(c.destination); s.start(t, Math.random()); s.stop(t + dur + .05); };
    const harm = (f, at, g) => { const t = now + at; for (const [k, a, d] of [[1, 1, 2.6], [2, .26, 1.1], [3, .09, .5]]) { const o = c.createOscillator(), e = c.createGain(); o.frequency.value = f * k; e.gain.setValueAtTime(.0001, t); e.gain.linearRampToValueAtTime(a * g * song, t + .005); e.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(e).connect(c.destination); o.start(t); o.stop(t + d + .05); } hit(2600, 1500, .018, 1.2, g * .5, at); };
    if (S.stage === 8 && on) { tPh -= dt; if (tPh < 0) { const B = 60 / 132, P = PHRASE[iPh++ % PHRASE.length]; let at = .03; P.forEach((n, i) => { if (n) harm(HZ[n], at, i ? .050 : .062); at += B * (i % 2 ? .67 : 1.33); }); tPh = at + 2.4 + Math.random() * 2; } }
    if (S.cuts !== lastCut) { if (on && S.cuts > lastCut) { hit(6800, 1300, .20, 1.1, .16); for (let i = 0; i < 11; i++) hit(1500 + Math.random() * 2600, 700, .05, 7, .07 * (1 - i / 13), .16 + i * .045 + Math.random() * .04); } lastCut = S.cuts; }
    const b = Math.floor(S.head); if (b !== lastBit) { lastBit = b; if (on && S.stage === 9 && b % 2 === 0) (core.bitAt(b) ? hit(5200, 3800, .014, 2, .045) : hit(210, 120, .06, .8, .11, 0, 'lowpass')); }
  }

  // 開場：獨立頁直接跳到朝的鏡頭；世界裡由世界飛過來
  setStage(1, { instant: true, flyCam: host !== 'world' });

  return {
    update(dt) {
      if (S.stage === 1 || S.stage >= 4) highlight();
      if (audio) { noonSound(dt); duskSound(dt); }
      lookSun(dt);
      if (audio) {
        tAir += dt;
        const t = tAir, w = Math.max(0.15, core.P.wind), now = audio.ctx.currentTime;
        const swell = Math.max(0, 0.5 + 0.3 * Math.sin(t * 0.21) + 0.2 * Math.sin(t * 0.53 + 1.1) + 0.15 * Math.sin(t * 0.097 + 2.3));
        const gust = Math.pow(Math.max(0, Math.sin(t * 0.31) * Math.sin(t * 0.17 + 1.3)), 3);
        audio.out.gain.setTargetAtTime((audio.on ? 1 : 0) * 0.32, now, 0.4);
        audio.lp.frequency.setTargetAtTime(220 + 520 * swell + 500 * gust * w, now, 0.4);
        const jz = S.stage >= 7 ? S.wind : 1;   // 夕的風照搖擺的節奏一下重一下輕
        audio.g1.gain.setTargetAtTime((0.08 + 0.5 * swell * swell) * (0.6 + w) * (S.stage >= 7 ? .35 + .8 * jz : 1), now, 0.5);
        audio.g2.gain.setTargetAtTime(gust * w * 0.35 + (S.stage >= 7 ? .05 * Math.max(0, jz - .6) : 0), now, 0.3);
      }
      if (fly) {
        fly.t = Math.min(1, fly.t + dt / 2.4); const k = ease(fly.t);
        camera.position.lerpVectors(fly.p0, fly.p1, k); controls.target.lerpVectors(fly.a0, fly.a1, k);
        if (fly.t >= 1) fly = null;
      }
      if (S.stage >= 7) { const g = core.group, y = (camera.position.y - g.position.y) / g.scale.y; if (y < .7) camera.position.y = g.position.y + .7 * g.scale.y; }   // 仰頭時鏡頭碰到地面就停
      if (Math.abs(offT - offC) > 0.5) { offC += (offT - offC) * Math.min(1, dt * 6); applyView(); } else if (offC !== offT) { offC = offT; applyView(); }
    },
    resize() { layoutOffset(); offC = offT; applyView(); },
    setStage,
    aspect: () => (innerWidth - offC) / innerHeight,   // 扣掉文字面板以後看得到的寬高比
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
