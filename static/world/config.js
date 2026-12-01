// ─────────────────────────────────────────────────────────────
//  1etbe 世界 · 設定檔
//  這是你平常唯一需要改的檔案。
//
//  文字作品不用登記：你在 content/writing/ 發的每一篇，
//  網站建置時會自動變成島上的一塊石碑。
//  這裡只登記兩件事：
//    1. SERIES：哪些標題開頭算同一個系列（同一座島）
//    2. WORKS ：已經做成 3D 的作品
// ─────────────────────────────────────────────────────────────

// 系列：標題以 match 裡任一個詞開頭的文章，會被放到同一座島。
// 沒有對上任何系列的文章，會一起放在「散篇」島。
// pos 是島在世界裡的位置 [x, z]；不寫就自動排。
export const SERIES = [
  { id: 'wind',     name: '風',       match: ['風 '],                  pos: [0, 0] },
  { id: 'sundial',  name: '日晷',     match: ['日晷'],                 pos: [-70, -40] },
  { id: 'freefall', name: '自由落體', match: ['自由落體'],             pos: [65, -45] },
  { id: 'marsyas',  name: '瑪西亞斯', match: ['瑪西亞斯', '瑪西雅斯'], pos: [-60, 60] },
  { id: 'anger',    name: '憤怒',     match: ['憤怒'],                 pos: [70, 55] },
];

// 散篇島的位置
export const MISC = { id: 'misc', name: '散篇', pos: [0, 100] };

// 3D 作品：
//   id      作品資料夾名稱（works/<id>/）
//   series  屬於哪個系列（對應上面的 id）
//   posts   這件作品對應的文章編號（number 的前四碼）
//   at      [x, z]：作品直接活在世界的這個位置（需要 works/<id>/work.js），
//           點一下就能在世界裡原地進入
//   preview 不寫 at 的小作品：放在島中央的小模型（works/<id>/preview.js），
//           點進去會開作品自己的頁面；兩個都沒有就顯示一座發光的塔
export const WORKS = [
  {
    id: 'typhoon',
    title: '颱風誕生',
    series: 'wind',
    posts: ['0056', '0058', '0060', '0061', '0062', '0063'],
    at: [0, -150],
  },
];

// 從哪些分類讀文章（之後也可以加 'instrumental' 等）
export const SECTIONS = ['writing'];
