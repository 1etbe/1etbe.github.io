# 1etbe 的世界（/world/）

網址：https://1etbe.com/world/

## 它怎麼運作

- **文字會自動出現**：`content/writing/` 裡的每一篇文章，網站建置時會輸出到 `/writing/index.json`，世界讀它，把每篇變成島上的一塊石碑。發新文章不用改這裡任何東西。
- **不放進世界的文章**：列在 `config.js` 的 `HIDE`（編號前四碼）就不會變成石碑，網站的 writing 頁照樣有。目前日晷的午、夕、夜（之後收進日晷作品）和 0048 Well 都在裡面；一座島的文章全被藏起來、島上也沒作品，島就先不出現。
- **哪篇放哪座島**：看 `config.js` 的 `SERIES`。標題開頭對上 `match` 的文章放同一座島，對不上的放「散篇」。
- **島上石碑的順序**：預設照編號繞一圈。系列可以加 `order`（標題開頭的清單）自訂順序，例如日晷是 `['日晷 朝', '日晷 午', '日晷 夕', '日晷 夜']`；同一組裡照編號，島的卡片清單也照這個順序。
- **3D 作品**：登記在 `config.js` 的 `WORKS`，檔案放在 `works/<id>/`。

## 新增一件 3D 作品

作品有兩種放法：

**A. 直接活在世界裡（像颱風）**：在海上某個位置一直運作，點一下就在世界裡原地進入，不換頁。

1. 建資料夾 `works/<id>/`，寫一個 `work.js`：

   ```js
   export function mount(THREE, world) {
     // world.skyGLSL / world.shared：世界的天空與時間，讓作品跟世界同一個太陽
     const object = new THREE.Group();
     return {
       object,                       // 世界會把它擺到 config 的 at 位置
       hitRadius: 30,                // 點選範圍
       view: { side: [0, 30, 84], aim: [0, 4, 0], minDistance: 8, maxDistance: 220 },
       update(dt, ctx) {},           // ctx.time 0–24、ctx.day 0–1、ctx.pointScale
       enter(env) {},                // 進入：掛上作品自己的介面；env.onExit() 回到世界
       exit() {},
       resize() {},
     };
   }
   ```

   選填：`seaHole: 0`（作品沒有自己的海，世界的海就不挖洞；例如柵欄、日晷）、`labelY`（名牌高度）、`focusDistance`（鏡頭飛過去的距離）。
   進入後作品可以用 `env.setTime(h)` 暫時接管世界的時間（日晷的朝：凌晨 → 日出），`env.setTime(null)` 還給世界；離開作品時世界也會自動還原。
2. （建議）同一個資料夾放 `index.html`，讓作品也能單獨打開。颱風的做法是把本體寫在 `core.js`、介面寫在 `ui.js`，獨立頁和世界共用同一份。
3. 在 `config.js` 的 `WORKS` 加一筆，用 `at: [x, z]` 指定位置。不屬於任何系列的作品，`series` 寫 `'misc'`。

現在的作品：颱風誕生（海上，`works/typhoon/`）、日晷（海上，自己帶著整座島，`works/sundial/`，目前做到朝 0028／0031／0032）、路邊的交叉鐵柵欄（散篇島上的路，`works/fence/`，對應 0004）、窗台上的盆栽（散篇島路邊的大樓，`works/pothos/`，對應 0006）。

**A′. 住在系列的島上（像柵欄那條路）**：和 A 一樣用 `work.js`、一樣能原地進入，只是放在島上。`config.js` 不寫 `at`，改寫 `onIsland: true`，可加 `scale`（縮放）、`angle`（方向，度）、`clear`（路兩側不放石碑的寬度）、`spot`（`[沿島的長軸, 橫過長軸]`，在島上的位置，不寫就放島中心）。
島本身可以在 `SERIES`／`MISC` 加 `size`（整體放大）、`stretch`（沿 `axis` 方向拉長的倍數）、`axis`（長軸方向，度）、`grass`（長會隨風擺的草，有幾片枯黃；`true`＝每平方單位 28 根，寫數字就是每平方單位幾根，越大越密，手機自動減半）；柵欄的路會跟著島的長度變長；島上的柵欄可用 `fenceHeight`（高度）和 `fenceSpan`（沿路從哪裡到哪裡）等比例縮小、拉長。

**B. 放在島上的小作品**：島中央放一個小模型，點進去開作品自己的頁面。

1. `works/<id>/index.html`（作品頁，記得放 `<a href="../../#<id>">← 回到世界</a>`）
2. （選擇性）`works/<id>/preview.js`：`export function create(THREE) { return { object, update(dt, ctx) {} }; }`
3. `config.js` 加一筆，不寫 `at`，寫 `preview: true`（沒有 preview.js 就省略，島上會先放一座發光的塔）。

推上 GitHub，等 Actions 跑完就上線了。

## 操作

滑鼠拖曳轉視角、右鍵拖曳平移、滾輪縮放、點選島嶼與作品；進入作品後按 Esc 或「← 回到世界」離開（文字面板開著時，第一下 Esc 先收起面板）。文字面板可以按分頁「文字」或它上方的箭頭（‹ 打開、› 收起）開關，手機上文字面板是從下面拉上來的半版，可以邊看作品邊讀，把手往上滑拉滿、往下滑收起；面板拉起來時底部的控制列會先藏起來，收起面板再出現。作品標題卡上有「分享」，手機會跳出分享選單、電腦會複製連結，打開連結直接進到那件作品。作品裡開始播的配樂，回到世界會繼續播；有歌在播時進入別的作品，歌不會換，那件作品的音符分頁會輕輕亮一下，按了才換成那件的歌；在世界裡用控制列的音符按鈕打開或收起播放器。
（鍵盤移動先拿掉了，之後放角色時再加回來。）

## 版本號（避免瀏覽器快取舊檔）

所有 `/world/` 裡互相引用的 js 都要在網址後面加 `?v=__BUILD__`，例如
`import { x } from './core.js?v=__BUILD__';`。部署時 GitHub Actions 會把 `__BUILD__` 換成這次的版本號，
訪客的瀏覽器就一定會拿到最新的檔案。
網址加 `#<id>` 會飛到那件作品，加 `#<id>/in` 會直接進入。

## 世界時間

世界的時間預設跟著現實時間走；太陽照高雄真實的路徑（`sun.js`：東升西落、正午在南邊、依今天的日期冬天低夏天高），日晷的影子也照它畫；拖動時間拉桿後會記在瀏覽器的 `localStorage`（`world.time`、`world.live`），之後作品頁也能讀同一個時間來同步光線。

## 本機預覽

`hugo server` 之後打開 http://localhost:1313/world/
