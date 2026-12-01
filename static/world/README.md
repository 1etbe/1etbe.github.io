# 1etbe 的世界（/world/）

網址：https://1etbe.com/world/

## 它怎麼運作

- **文字會自動出現**：`content/writing/` 裡的每一篇文章，網站建置時會輸出到 `/writing/index.json`，世界讀它，把每篇變成島上的一塊石碑。發新文章不用改這裡任何東西。
- **哪篇放哪座島**：看 `config.js` 的 `SERIES`。標題開頭對上 `match` 的文章放同一座島，對不上的放「散篇」。
- **3D 作品**：登記在 `config.js` 的 `WORKS`，檔案放在 `works/<id>/`。

## 新增一件 3D 作品

1. 建資料夾 `works/<id>/`，放進作品的 `index.html`（獨立可以打開的一頁）。
2. 在作品頁放一個回到世界的連結：`<a href="../../#<id>">← 回到世界</a>`。
3. （選擇性）寫 `works/<id>/preview.js`，就是世界島上那個會動的小模型：

   ```js
   export function create(THREE) {
     const object = new THREE.Group();
     // …做你的小模型
     return { object, update(dt, ctx) { /* ctx.time 0–24、ctx.day 0–1 */ } };
   }
   ```

   沒有 preview.js 的話，島上會先放一座發光的塔。
4. 在 `config.js` 的 `WORKS` 加一筆：

   ```js
   { id: '<id>', title: '作品名', series: '系列 id', posts: ['0065', '0067'], preview: true },
   ```

5. 推上 GitHub，等 Actions 跑完就上線了。

## 世界時間

世界的時間預設跟著現實時間走；拖動時間拉桿後會記在瀏覽器的 `localStorage`（`world.time`、`world.live`），之後作品頁也能讀同一個時間來同步光線。

## 本機預覽

`hugo server` 之後打開 http://localhost:1313/world/
