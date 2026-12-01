---
name: 1etbe-world
description: 1etbe.com 的 /world/ 3D 世界：島嶼與石碑、活在世界裡的作品（work.js）、世界時間、遠近分級、版本號與測試方法。修改 static/world/ 或新增 3D 作品之前先讀。
---

# 1etbe 世界（static/world/）

一片海上的群島。島＝一個系列，石碑＝一篇 writing 文章（自動讀取），活在海上的是 3D 作品（目前：颱風誕生）。
Three.js 0.170.0（jsdelivr importmap）、純 ES modules、沒有打包工具。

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
3. 標題以 `SERIES[].match` 任一字串開頭 → 那座島；否則 → 散篇。
4. 列在「有 `at` 的作品」`posts` 裡的文章不當石碑（「搬進」作品）；沒有文章也沒有島上作品的島不建。

## 作品的兩種放法

### A. 活在世界裡（`config.js` 寫 `at: [x, z]`）——例如颱風

`works/<id>/work.js`：

```js
export function mount(THREE, world) {   // world = { skyGLSL, shared: { uSun, uDay, uDusk } }
  return {
    object,            // 世界擺到 at；Y=0 是海平面
    hitRadius,         // 點選圓柱半徑
    view: { side: [x,y,z], aim: [x,y,z], minDistance, maxDistance },  // 進入時鏡頭（相對中心）
    update(dt, ctx),   // ctx: time(0–24), day, dusk, sun, pointScale, reduce, dist, inView
    enter(env),        // env: camera, controls, center, onExit, setLite(bool)；掛上作品自己的介面
    exit(), resize(),
  };
}
```

- 進入時世界會隱藏自己的介面、改 controls 限制、飛到 `view.side`；離開時還原。Esc 也會離開。
- 網址 `#<id>` 飛到作品、`#<id>/in` 直接進入。
- **海**：世界的海用 `uHoles`（最多 4 個，`(x, z, 半徑)`）在作品位置挖洞並讓周圍浪變平；作品自己的海要畫滿到那個半徑、邊緣顏色漸變成世界的海（颱風 `core.js` 的 `#ifdef WORLD` 區塊是範例）。
- **天空與光**：用 `world.skyGLSL`（提供 `uSun`、`uDay`、`uDusk`、`skyCol()`），作品的光就會跟世界時間同步。
- **LOD 規則**：用 `ctx.dist` 決定細節（颱風：<260 → 1、<600 → 0.3、<1100 → 0.1、更遠 → 0 只留海面）；`!ctx.inView` 時跳過昂貴的更新；進入後一律完整。粒子作品給 geometry 手動 `boundingSphere` 並開 `frustumCulled`。
- **建議結構**（颱風的做法）：`core.js`（本體，不碰 DOM）＋ `ui.js`（介面）＋ `work.js`（世界接頭）＋ `index.html`（獨立頁，同一份 core/ui）。

### B. 放在島上（不寫 `at`）

島中央放 `works/<id>/preview.js`（`export function create(THREE) { return { object, update(dt, ctx) } }`），點進去開 `works/<id>/index.html`；沒有 preview 就是一座發光的塔。作品頁要有 `<a href="../../#<id>">← 回到世界</a>`。

## 必守的細節

- **版本號**：`/world/` 裡所有相對路徑的 import／`<script src>`／動態 `import()` 都要寫 `?v=__BUILD__`（例如 `'./core.js?v=__BUILD__'`），同一個模組在各處的網址要完全一樣，否則會載入兩份。部署時會被換成 commit 版本號，避免瀏覽器用到舊快取。
- **世界時間**：`localStorage` 的 `world.time`（0–24）與 `world.live`（'1' 跟著現實時間、'0' 手動）。讀寫要包 try/catch。
- **鍵盤**：目前沒有鍵盤移動（保留給之後的角色）；滑鼠：左鍵轉、右鍵平移、滾輪縮放。
- **手機**：版面最多兩欄、按鈕 ≥44px、卡片在下方；`flyTo` 在窄螢幕會拉遠並把目標往上挪。
- **自動解析度**：`quality` 0.55–1，每 2 秒依平均幀時間調整；`applyPR()` 統一設定（輕量模式固定 1）。
- **背景模式 `?bg=1`**：首頁用 iframe 嵌入 `/world/?bg=1` 當背景（`layouts/partials/extend-head-uncached.html`，只在首頁；不支援 WebGL 就不加）。背景模式下：`body.bg` 隱藏所有介面、`controls.enabled=false`、鏡頭以 0.12 速度自動環繞（減少動態時不轉）、不讀網址 hash、不畫島名標籤、解析度再乘 0.8（窄螢幕 0.6）。iframe 是 `pointer-events:none`，前面有一層半透明遮罩（深色／淺色模式各一）。世界的任何改動首頁背景都會自動跟著變。

## 颱風（works/typhoon/）

- `core.js`：雲、海、海鳥、血霧、強度邏輯（`state.Lt` 目標、`state.Lc` 目前、`state.birth`）；`setDetail(0–1)`；`seaRadius` 有值＝世界模式。
- `ui.js`：標題、控制列、五階段文字（`STAGES`，原文照搬，不可改寫）、配樂（YouTube nocookie 嵌入，在文字面板頂端）、BPM 對照：≤40% 「—」、41–60% 144/233/377/610/987、≤70% 1200、<80% 1597、80–83% 0、>83% 2584。
- 五階段對應文章：0056、0058、0060、0061、0063（0062 也列在 posts 裡）。

## 本機測試流程

```bash
# Hugo 0.155.3（和部署一致）：github.com/gohugoio/hugo/releases 下載 hugo_extended_0.155.3_linux-amd64.tar.gz
git submodule update --init --depth 1
hugo --minify -d /tmp/pub
find /tmp/pub/world -type f \( -name '*.js' -o -name '*.html' \) -exec sed -i "s/__BUILD__/test1234/g" {} +
# 沙盒連不到 jsdelivr 時：npm i three@0.170.0，複製 build/ 與 examples/ 到 /tmp/pub/_three/，
# 並把兩個 index.html 的 importmap 換成 /_three/...
cd /tmp/pub && python3 -m http.server 8765   # 背景程式在回合結束後會被停掉，每次測試前重開
```

用 puppeteer-core + `/usr/bin/google-chrome`，參數 `--use-angle=swiftshader --enable-unsafe-swiftshader`，等 8–10 秒再截圖。
可用 `window.__worldInfo()` 看每幀畫出的 points／lines／calls 與目前解析度。
測試項目：全景、點島與卡片、`#typhoon` 卡片、進入／配樂／Esc 離開、颱風獨立頁、手機尺寸（390×844）、首頁背景（`/`，等 12 秒，iframe 要有 `ready` class）。
截圖用 `SendUserFile` 給網站主人看。

## 已知限制與歷史

- GitHub Pages 對檔案有約 10 分鐘的瀏覽器快取 → 所以要版本號。
- 部署工具抓不到 1etbe.com（robots.txt 擋爬蟲），上線與否看 Actions 的執行結果。
- 鍵盤 WASD 曾經做過又拿掉；之後加角色時再設計。
