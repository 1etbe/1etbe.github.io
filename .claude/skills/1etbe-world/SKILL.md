---
name: 1etbe-world
description: 1etbe.com 的 /world/ 3D 世界：島嶼與石碑、活在世界裡的作品（work.js）、世界時間、遠近分級、版本號與測試方法。修改 static/world/ 或新增 3D 作品之前先讀。
---

# 1etbe 世界（static/world/）

一片海上的群島。島＝一個系列，石碑＝一篇 writing 文章（自動讀取），活在世界裡的是 3D 作品（海上：颱風誕生、日晷（自帶整座島）；散篇島上：路邊的交叉鐵柵欄、窗台上的盆栽）。
Three.js 0.170.0（jsdelivr importmap）、純 ES modules、沒有打包工具。

## 做一件新作品的流程（和網站主人約好的，照這個順序走）

1. **收素材，先問清楚**：網站主人會上傳手稿、參考圖片、自己畫的草圖（作品大概的樣子），有時還有之前完成的 JS。動手前確認這幾件（素材裡沒寫的才問）：
   - 對應哪一篇文章（編號）
   - 放海上（`at`），還是哪個系列的島上（`onIsland`）
   - 配樂連結（YouTube Music）與曲名寫法——曲名照網站主人給的或文章裡的寫法，一字不改
   - 風格（粒子／實體 3D／漫畫線條⋯）、想要的互動（摸、拉、按住、聲音⋯）
2. **第一版＝測試頁**：先做成單一個能直接打開的網頁（發佈成 artifact 給連結，電腦和手機都能開），不進 repo。
   - 測試版加一個**臨時調整面板**（拉桿：大小、速度、顏色、粒子數、變形程度等關鍵數值），讓網站主人邊看邊拉，把滿意的數字或截圖回傳。
   - 新增特點、互動、粒子、材質都在這一步來回改。
3. **定稿後一次進世界**：把定稿數值寫死、拿掉調整面板，拆成世界格式（`core.js`／`ui.js`／`work.js`／`index.html`，有聲音就加 `sound.js`），放進世界、決定位置與大小。
   - 本機建置＋瀏覽器測試，**也看手機尺寸順不順**（作品越來越多，效能越來越重要），截圖給網站主人確認位置與大小。
   - 網站主人確認後才發 PR；他合併後一次上線（避免上線後又改位置、再上線一次）。
4. **上線後交付**：把完成的檔案傳給網站主人，附上作品獨立頁網址（`/world/works/<id>/`）。提醒：剛上線時舊分頁可能被快取最多約 10 分鐘，用無痕視窗確認。

省 token 的約定：
- 每件新作品開一個新對話（這份技能和 `CLAUDE.md` 會自動讀進來，不靠長對話記憶）。
- `config.js` 的小改動（`scale`、`angle`、`series`、`at`）網站主人可以自己在 GitHub 網頁上改，不用找 Claude。
- 測試截圖只拍需要確認的畫面，不要每一步都拍。

## 檔案

| 檔案 | 作用 |
|---|---|
| `index.html` | 外框、樣式、控制列（目錄、時間拉桿、現在、全景） |
| `world.js` | 天空、海、島、石碑、卡片、鏡頭飛行、進入／離開作品、世界時間、LOD、自動解析度 |
| `config.js` | **網站主人平常唯一要改的檔案**：`SERIES`（分島規則）、`MISC`（散篇島）、`WORKS`（3D 作品）、`SECTIONS` |
| `works/<id>/` | 一件作品一個資料夾 |
| `README.md` | 給網站主人看的說明（改了架構要同步更新） |

## 資料流

1. Hugo 輸出 `/writing/index.json`（`pages: [{title, number, date, url}]`）。
2. `world.js` 讀它；`num` = `number` 前四碼。
2a. `config.js` 的 `HIDE`（編號清單）裡的文章直接跳過，不當石碑（目前：日晷的午、夕、夜——之後收進日晷作品——和 0048 Well）。
3. 標題以 `SERIES[].match` 任一字串開頭 → 那座島；否則 → 散篇。
4. 列在「有 `at` 的作品」`posts` 裡的文章不當石碑（「搬進」作品）；沒有文章也沒有島上作品的島不建。
5. 島上文章的順序在 `groupIslands` 用 `sortPosts(posts, order)` 排好一次：系列有 `order`（標題開頭清單）就先依它分組、組內照編號；沒有就照編號。石碑繞圈（`buildIsland`）與島卡片清單都直接用 `i.posts` 的順序。日晷用 `order` 排成朝→午→夕→夜。

## 作品的三種放法

（A 和 A′ 都用 `work.js`，都能原地進入；`world.js` 用 `inWorld(w)` = `w.at || w.onIsland` 判斷。）

### A. 活在世界裡（`config.js` 寫 `at: [x, z]`）——例如颱風

`works/<id>/work.js`：

```js
export function mount(THREE, world) {   // world = { skyGLSL, shared: { uSun, uDay, uDusk } }
  return {
    object,            // 世界擺到 at；Y=0 是海平面
    hitRadius,         // 點選圓柱半徑
    view: { side: [x,y,z], aim: [x,y,z], minDistance, maxDistance },  // 進入時鏡頭（相對中心）
    update(dt, ctx),   // ctx: time(0–24), day, dusk, sun, pointScale, reduce, dist, inView, camera
    enter(env),        // env: camera, controls, center, onExit, setLite(bool), setTime(h | null)；掛上作品自己的介面
                       // setTime：進入後暫時接管世界的時間（天空、海、光都跟著），null 還給世界；exitWork 也會自動清掉
    exit(), resize(),
    dispose(),         // 把自己清乾淨：geometry／material／texture 全部 .dispose()、移除 DOM 與事件；
                       // 世界之後「走遠就卸載」會呼叫它（見擴充計畫第 1 項）
    // 以下選填（不寫就用預設值）：
    seaHole,           // 在世界的海挖洞的半徑，預設 110；0 = 不挖（作品不畫自己的海時，例如柵欄）
    labelY,            // 名牌高度，預設 24
    hitHeight,         // 點選圓柱高度，預設 16
    focusDistance,     // 點名牌時鏡頭飛過去的距離，預設 150
    boundRadius,       // 判斷「在不在畫面裡」的球半徑，預設 70
  };
}
```

- **每件新作品都要實作 `dispose()`**（即使世界目前還不會呼叫）。颱風與柵欄都已經有了。
- `view` 可以寫成 getter（`get view() { ... }`），進入時才算——柵欄用它在直式螢幕改鏡頭角度。

- 進入時世界會隱藏自己的介面、改 controls 限制、飛到 `view.side`；離開時還原。Esc 也會離開。
- 網址 `#<id>` 飛到作品、`#<id>/in` 直接進入。
- **海**：世界的海用 `uHoles`（最多 4 個，`(x, z, 半徑)`）在作品位置挖洞並讓周圍浪變平；作品自己的海要畫滿到那個半徑、邊緣顏色漸變成世界的海（颱風 `core.js` 的 `#ifdef WORLD` 區塊是範例）。
- **天空與光**：用 `world.skyGLSL`（提供 `uSun`、`uDay`、`uDusk`、`skyCol()`），作品的光就會跟世界時間同步。
  世界的天空（2026-12 起）和日晷獨立頁同一套：日出前的紫、地平線的暖光、點狀星星、乾刷白雲；`skyRaw()` 算線性顏色，`skyOut()` 在 shader 裡做 ACES（曝光 0.95）＋ sRGB，`skyCol(v) = skyOut(skyRaw(v))` 回傳可以直接顯示的顏色（世界的 renderer 沒有開色調映射，所以其他東西不受影響）。
- **LOD 規則**：用 `ctx.dist` 決定細節（颱風：<260 → 1、<600 → 0.3、<1100 → 0.1、更遠 → 0 只留海面）；`!ctx.inView` 時跳過昂貴的更新；進入後一律完整。粒子作品給 geometry 手動 `boundingSphere` 並開 `frustumCulled`。
- **建議結構**（颱風的做法）：`core.js`（本體，不碰 DOM）＋ `ui.js`（介面）＋ `work.js`（世界接頭）＋ `index.html`（獨立頁，同一份 core/ui）。

### A′. 住在系列的島上、可以原地進入（`config.js` 寫 `onIsland: true`）——例如柵欄

- config 另外可寫 `scale`（縮放）、`angle`（方向，度）、`clear`（這個半寬內不放石碑，給路用）、`spot`（`[沿長軸, 橫過長軸]`，相對島中心；不寫就在島中心）。
- 島的形狀：`SERIES`／`MISC` 可寫 `size`（R 乘上去）、`stretch`＋`axis`（沿 axis 度方向拉長，石碑仍排在中間的圓上）。`world.island` 會多給 `stretch`。
- 粒子草地：島寫 `grass: true`（目前只有散篇島）→ `world.js` 的 `grassField()`：每根草一串點（高 0.17–0.42、約 0.026 一點、每平方單位 28 根），枯黃區用低頻雜訊決定，路（`clear` 帶＋0.6）與石碑旁不長；遠一點的草混一點天空色（朦朧）。柔光層拿掉了（網站主人不要）。遠近用 `setDrawRange`（草的順序本來就隨機）：<70 全部、<160 一半、<320 四分之一、更遠 12%。顏色跟 `uDay`／`uDusk`，點大小用 `grassU.uScale`（每幀設成 pointScale）。手機（pointer: coarse 或螢幕短邊 < 700）草只長一半。
- `mount(THREE, world)` 會多收到 `world.island = { R, top, scale, angle }`（`top` 是島頂草地高度 `ISLAND_TOP` = 1.95）。作品自己縮放、決定高度；世界把它放到島中心、轉到 `angle`，`w.center` 就是作品物件的位置。
- 不挖海洞、不掛自己的名牌（島的名牌顯示「· N 件 3D」，點島的卡片有進入按鈕）。島上的石碑排在 `clear` 帶的兩側。
- `view` 用 getter 在進入時算，把作品座標換成相對 `w.center` 的世界座標（見 `fence/work.js` 的 `rel()`）。

### B. 放在島上的小模型（不寫 `at`、不寫 `onIsland`）

島中央放 `works/<id>/preview.js`（`export function create(THREE) { return { object, update(dt, ctx) } }`），點進去開 `works/<id>/index.html`；沒有 preview 就是一座發光的塔。作品頁要有 `<a href="../../#<id>">← 回到世界</a>`。

## 必守的細節

- **版本號**：`/world/` 裡所有相對路徑的 import／`<script src>`／動態 `import()` 都要寫 `?v=__BUILD__`（例如 `'./core.js?v=__BUILD__'`），同一個模組在各處的網址要完全一樣，否則會載入兩份。部署時會被換成 commit 版本號，避免瀏覽器用到舊快取。
- **世界時間**：`localStorage` 的 `world.time`（0–24）與 `world.live`（'1' 跟著現實時間、'0' 手動）。讀寫要包 try/catch。
- **太陽**：`sun.js`（高雄北緯 22.6° 真實的路徑：`sunDir(hour, dec)`、`declination(date)`、`sunriseHour(dec)`；座標 +x 東、+y 上、+z 南）。`world.js` 的 `applyTime` 用它，日晷也用它（朝的時間軸從今天的日出算起、光線從日出方位射來、盤面刻度照這支晷針在春分秋分的影子畫）。冬天日出約 6:35、夏天約 5:20。
- **鍵盤**：目前沒有鍵盤移動（保留給之後的角色）；滑鼠：左鍵轉、右鍵平移、滾輪縮放。
- **手機**：版面最多兩欄、按鈕 ≥44px、卡片在下方；`flyTo` 在窄螢幕會拉遠並把目標往上挪。
- **自動解析度**：`quality` 0.55–1，每 2 秒依平均幀時間調整；`applyPR()` 統一設定（輕量模式固定 1）。
- **背景模式 `?bg=1`**：首頁用 iframe 嵌入 `/world/?bg=1` 當背景（`layouts/partials/extend-head-uncached.html`，只在首頁；不支援 WebGL 就不加）。背景模式下：`body.bg` 隱藏所有介面、`controls.enabled=false`、鏡頭以 0.12 速度自動環繞（減少動態時不轉）、不讀網址 hash、不畫島名標籤、解析度再乘 0.8（窄螢幕 0.6）。iframe 是 `pointer-events:none`，前面有一層半透明遮罩（深色／淺色模式各一）。世界的任何改動首頁背景都會自動跟著變。

## 颱風（works/typhoon/）

- `core.js`：雲、海、海鳥、血霧、強度邏輯（`state.Lt` 目標、`state.Lc` 目前、`state.birth`）；`setDetail(0–1)`；`seaRadius` 有值＝世界模式。
- `ui.js`：標題、控制列、五階段文字（`STAGES`，原文照搬，不可改寫）、配樂（YouTube nocookie 嵌入，在文字面板頂端；原文裡的《曲名》行做成音符按鈕，點了播放，和柵欄一樣）、BPM 對照：≤40% 「—」、41–60% 144/233/377/610/987、≤70% 1200、<80% 1597、80–83% 0、>83% 2584。
- 五階段對應文章：0056、0058、0060、0061、0063（0062 也列在 posts 裡）。

## 路邊的交叉鐵柵欄（works/fence/）

- 對應文章 0004（散篇，`series: 'misc'`），`onIsland: true, scale: 0.55, angle: 20, clear: 3.2`：一條橫貫散篇島的破爛柏油路。路長依島的大小（`2 × 0.74R × stretch / scale`）。
- 島上的柵欄可以拉長、等比例縮小：config 的 `fenceSpan`（沿路的起迄，世界單位，目前 [-8.3, 13]）與選填的 `fenceHeight`（世界單位，目前 0.7；原本 2.75）。`work.js` 換算成 `createFence` 的 `k`（只縮鐵條與火花，路不縮）、`cx`、`fenceLength`；`core.aim`／`core.views` 跟著換，`fit(v, aspect, aim)`。獨立頁不受影響（k=1）。 config 的 `enterView`（`from: [沿長軸, 橫過長軸, 離路面高度]`、`at: [沿長軸, 高度]`、選填 `narrow: { from, at }`，世界單位）→ 進入時的鏡頭；寬畫面在路上低低地往北看（左颱風、右大樓），扣掉文字面板後寬高比 < 1.5（手機、窄筆電）改用 narrow：退到路南邊草地站高一點，大樓和颱風靠在一起。
- 路面是格網：`m(x, z)` = 離路緣的距離（加上咬缺和坑洞），邊緣格點往下沉進土裡；底下一層土（`SOIL`）比島的草地高一點點。裂縫、碎石、小草、咸豐草（白花瓣黃花心）都是程式產生的，草會隨風擺。獨立頁用 `ground: true` 墊一塊和島一樣的土丘。
- 配樂：Hello again - liana flores（YouTube 嵌入，和颱風同一種做法），文字分頁下方的音符按鈕。
- `core.js`：路（見上）、鐵條（兩族 45° 斜線 x−y=c、x+y=c，間距 S=2.5、高 H=5、長 FL=30；到頂端繞著對方捲一圈半）、交會火花、機車排氣、風。全部鐵條合成一個網格，生長用 shader 的 `uG`（生長時鐘）裁切，新長的部分白亮、`AGE` 秒後暗成灰。
- 交會事件（`events`）＝兩根鐵條相交、第二根抵達的時刻；頂端的交會是大的一聲。`update()` 回傳這一幀發生的事件，聲音由 `ui.js` 播。
- `sound.js`：Web Audio 即時合成（鏗、嘶嘶、沙沙、嘎啦、機車經過），沒有音檔。
- `ui.js`：原文六段（照搬 0004，不可改寫），依生長進度亮起對應的一段；在鐵線上按住拖曳是「摸」（會暫停 OrbitControls），按在空白處才轉視角。
- 世界裡遠看是長好的；進入時重新從瀝青長出來。鏡頭距離 >700 只留瀝青（鐵線太細會閃）。

## 窗台上的盆栽（works/pothos/）

- 對應文章 0006（散篇），`onIsland: true, scale: 0.5, angle: 183, spot: [16, -6.5]`：路北側、柵欄盡頭的一棟破損大樓；陽台在頂樓（那一戶一路完整到屋頂，其他部分塌了），朝北面向颱風；前面開放、左右兩側是白鐵窗（拉長六角格），盆栽放在陽台前緣，兩條藤垂到外面。
- 大樓、陽台、鐵窗、瓦礫是**實體網格**（自己堆的方塊，合成兩個 Mesh：混凝土、鐵窗），受世界的燈照；黃金葛、盆、土、浮塵是**點**。
- 葉影／盆影／鐵窗格影：建置時用 CPU 算（`shadeAt`），烘進葉子的點（`aLit`）和地磚、陽台後牆的 canvas 貼圖（牆的門窗用 alphaTest 挖空）。
- `ui.js`：原文八段（照搬 0006）、配樂 La femme d'argent - Air、近看盆栽（站在盆栽後面越過它往外看，遠處就是颱風；只在牆這一側擺動、不會穿牆）／看整棟、風、自動環繞。進入時把相機 `near` 暫時調成 0.02，離開還原。LOD：距離 <90 才畫點，大樓一直都在。

## 日晷（works/sundial/）

- 整座島就是日晷廣場：作品自己帶著島（`core.js` 的地面貼圖：草地 → 石地縫隙 → 磁磚 → 日晷石台、岩壁、岩石），config 用 `at: [-95, -30]`、`seaHole: 0`；作品座標島半徑 R = 90，`work.js` 縮成 `SCALE = 0.25`、抬到 1.95。`series: 'sundial'`，日晷系列的島不會另外出現（午、夕、夜還在 HIDE）。
- 晷針斜邊約 34°（高 27，網站主人要保留），不等於緯度 22.6°，所以刻度只有春分秋分最準，冬夏最多差約 18 分鐘。
- 對應文章：朝 0028、0031、0032。**之後的午、夕、夜直接做在這件作品裡**：`core.js` 的 `step()`（段落時間軸，回傳幾點）與 `views`、`ui.js` 的 `TEXT`／`POSTS`（原文照搬、配樂 YouTube id）與段落按鈕；做好後把那幾篇從 config 的 `HIDE` 移到作品的 `posts`。
- 段落（`state.stage`）：0 閒置（在世界裡沒進入：旗子插滿、時間跟世界）；1 朝（凌晨 4.8 點 → 光線從日出方位射到第一塊磁磚 → 繞日晷掃一圈插旗，`sweepSec` 27 秒）；2 朝 2（7.3 點、旗桿亮黃色螢光，鏡頭從西邊看晷針的三角面）；3 朝 3（8.4 點、沿用黃色旗桿，鏡頭坐在草地上的早餐旁）。
- 進入後用 `env.setTime(hour)` 讓整個世界跟著段落的時間走；離開時 `setTime(null)`、回到 stage 0。
- 熱力旗：一個 `InstancedBufferGeometry`（桿＝面向鏡頭的細片、布＝5×2 格），shader 裡算風（雜訊的風形）、擺動、虹彩薄膜（曲面越彎越亮、到旗尾淡掉）、插旗的彈出（`uSweep`）、朝 2·3 的黃色螢光（`uFluor`，只有近處 12–40 單位的桿子加寬畫光暈，省填色）。數量：電腦 3 萬、手機 2 萬。shader 用作品座標，鏡頭位置用 `uCamL`（每幀把相機換到作品座標）。遠看時地面材質（`sheenify`）補上一層會閃的珠光與暖黃光。
- LOD（世界裡）：距離 <140 全部、<320 45%、<700 20%、更遠 8%（`setDetail` 改 instanceCount；旗子順序本來就隨機）。
- 晷針是素面的灰色三角板（網站主人試過鏽鐵紋飾、方塊材質，都不要）；日晷盤的時刻線照高雄緯度畫。
- 邊樹（三裂葉）＋樹梢一根細枝，停著一隻藍鳥（大琉璃配色、照網站主人給的小鳥捏成圓水滴身體、圓眼睛）：凌晨縮著睡，日出後抬頭張嘴唱；地上幾隻鳥在覓食。
- `ui.js`：介面和柵欄同一套（`.sd`）；三篇原文分段亮起、切段落時文字跳到那段的曲名、文字分頁下的音樂按鈕播該段的歌（切段落時跟著換）；空氣聲（Web Audio 合成，時大時小）；全景、看鳥。進入時相機 `near` 暫時 0.02。
- 獨立頁 `index.html` 自己有天空、海、太陽（真的陰影貼圖：晷針、邊樹、鳥都有影子）和 ACES 色調。世界沒有開陰影貼圖，所以 `core.js` 直接算晷針的影子（`gnShadow`：從地面、日晷盤、旗子往太陽打線，碰到 x = 0 的三角板就是影子，離晷針越遠邊緣越柔；`opts.fakeShadow`，世界裡預設打開），影子跟著世界的太陽轉。

## 本機測試流程

```bash
# Hugo 0.155.3（和部署一致）：github.com/gohugoio/hugo/releases 下載 hugo_extended_0.155.3_linux-amd64.tar.gz
hugo --minify -d /tmp/pub
find /tmp/pub/world -type f \( -name '*.js' -o -name '*.html' \) -exec sed -i "s/__BUILD__/test1234/g" {} +
# 沙盒連不到 jsdelivr 時：npm i three@0.170.0，複製 build/ 與 examples/ 到 /tmp/pub/_three/，
# 並把兩個 index.html 的 importmap 換成 /_three/...
cd /tmp/pub && python3 -m http.server 8765   # 背景程式在回合結束後會被停掉，每次測試前重開
```

用 puppeteer-core + `/usr/bin/google-chrome`，參數 `--use-angle=swiftshader --enable-unsafe-swiftshader`，等 8–10 秒再截圖。
可用 `window.__worldInfo()` 看每幀畫出的 points／lines／calls 與目前解析度。
測試項目：全景、點島與卡片、`#typhoon` 卡片、進入／配樂／Esc 離開、颱風獨立頁、`#fence` 卡片與進入、柵欄獨立頁（`?auto` 跳過「開始」按鈕）、手機尺寸（390×844）、首頁背景（`/`，等 12 秒，iframe 要有 `ready` class）。
測試時用 `evaluateOnNewDocument` 設 `localStorage` 的 `world.live='0'`、`world.time='14.5'`，截圖才會是白天。
截圖用 `SendUserFile` 給網站主人看。

## 擴充計畫（容量上限與升級時機）

目前的舒適上限：海上大作品（有 `at`）**4 件**（`uHoles` 只有 4 格）、文字石碑約 **300 塊**（每塊一個 Mesh＝一次繪製）。
網站主人的目標是 1200 篇文字、海上大作品最多約 **100 件**。接近上限時，一次做完以下升級（開分支＋PR）：

1. **按需載入作品**：`mountWorldWork` 改成鏡頭進入約 1500 範圍才 `import()` 並建立、離開約 2000 才 `exit()`＋dispose（geometry、material）並從場景移除；開場只載入看得到的。首頁背景模式也受惠。
2. **海洞改成「只傳最近的 N 個」**：每幀依距離挑最近的 8 個作品寫進 `uHoles`（shader 迴圈固定 8 次），不要把 100 個都塞進 shader。
3. **石碑合併繪製**：所有石碑改成一個 `InstancedMesh`（點選用 `intersection.instanceId` 對回文章），被選取的用 `setColorAt` 或另外疊一塊。
4. **無限海與大地圖**：海面跟著鏡頭的 xz 平移（浪用世界座標算，所以看不出移動），天空球、相機 far、`ROAM.maxDistance` 一起放大；大作品之間至少留約 300 的間距（颱風的海半徑 110）。島與作品的自動排位改成格狀或螺旋，避免重疊。
5. **導覽**：作品多了以後，目錄要能分類／搜尋，考慮加小地圖。
6. **多個世界＋傳送門（網站主人偏好的方向）**：世界太大時，與其無限延伸，不如分成多個世界。做法是「一個引擎、多份設定」——不要複製出 `/world2/`。
   - `world.js` 改成讀「目前是哪個世界」的設定（例如 `/world/` 是海，`/world/<name>/` 各有自己的 `config.js`：島、作品、天空、地面）。
   - 傳送門是一種作品：點了就切到另一個世界的網址（可帶 `#<id>` 落在指定位置）。
   - 世界時間（localStorage）本來就共用，切換世界時間會接續。
   - 主題可以依作者清單分組（例如瓶中系列、梵谷系列、悟空系列各成一個世界）。
   - 首頁背景仍只嵌一個世界。
   **時機**：作品較多時再做，由網站主人決定；做之前先確認要怎麼分世界。

## 已知限制與歷史

- GitHub Pages 對檔案有約 10 分鐘的瀏覽器快取 → 所以要版本號。
- 部署工具抓不到 1etbe.com（robots.txt 擋爬蟲），上線與否看 Actions 的執行結果。
- 鍵盤 WASD 曾經做過又拿掉；之後加角色時再設計。
