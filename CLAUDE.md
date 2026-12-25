# 1etbe.com · 給 Claude 的工作說明

這是 1etbe（淚筆）的個人網站：Hugo + Blowfish 主題，發布在 https://1etbe.com 。
內容是「1 → 1200」編號計畫（writing／instrumental／guitarriff／roughdemo），以及 `/world/` 的 3D 世界。

## 規則

- **不要直接推 `main`**：每次改動都開新分支、推上去、用 REST API 開 PR（`gh api repos/1etbe/1etbe.github.io/pulls ...`；GraphQL 不能用）。推到 `main`（含合併 PR）會立刻自動部署。誰合併（網站主人 2026-12-25 定）：
  - **Claude 自己做的世界作品**（每天的排程：新作品、升級現有作品、為它們調整島與世界）：測試都過了，Claude 自己合併（`gh api -X PUT repos/1etbe/1etbe.github.io/pulls/<n>/merge -f merge_method=merge`），再確認 Actions 部署成功。測試沒過就不合併，留著 PR 並通知網站主人。
  - **網站主人要求的修改**：先做 preview（電腦＋手機截圖，能的話加 artifact 預覽）給他看，他說可以才開 PR；由他合併，或他說直接上才由 Claude 合併。
  - 世界以外的改動（網站設定、主題、`content/`）照舊：開 PR，由網站主人合併。
- **不改作者的文字**：`content/` 裡的文章、以及作品裡引用的原文，一字都不改寫；需要時只能原文照搬。
- **合併前先驗證**：用 Hugo **0.155.3** 本機建置（和部署一致），世界相關的改動要用瀏覽器實際打開測試（方法見 `.claude/skills/1etbe-world/SKILL.md`）。
- 回覆網站主人時用繁體中文。
- 文章與作品裡的曲名一律寫成 `《歌手 - 歌名》`（歌手在前、書名號內不留空格；網站主人 2026-12 定的）。

## 網站結構

- `hugo.toml`：網站設定。`[outputs]` 讓每個分類多輸出 `index.json`，世界用它讀文章清單。
- `themes/blowfish`：Blowfish **v2.98.0**，檔案直接放在 repo 裡（不是子模組）；不要隨便更新，也不要改裡面的檔案——客製一律放在網站自己的 `layouts/`、`assets/`。曾經改成子模組，但網站主人在 Windows 上 pull 時舊資料夾刪不掉，已還原（#19）；`exampleSite` 也因為同樣原因保留不刪。
- `layouts/_default/list.json`：分類的 JSON 輸出樣板。
- `layouts/partials/extend-head-uncached.html`：Blowfish 的擴充點；只在首頁把 `/world/?bg=1` 嵌成背景。
- `static/world/`：3D 世界（原封不動發布到 `/world/`）。細節見技能 `1etbe-world`。
- `.github/workflows/hugo.yaml`：推到 `main` 時建置並部署；Hugo 固定 0.155.3（Hugo 0.171 起移除了 Blowfish 還在用的 `.Site.Data`）；部署時把 `/world/` 裡的 `__BUILD__` 換成 commit 版本號。
- `.gitignore` 擋掉了所有音檔（mp3/wav/flac/ogg）；要放世界用的音檔時，要加例外。

## 每天的作品（2026-12-25 起）

每天的排程任務：Claude **自己挑一篇文章做成 3D 作品、直接放進世界**（不再先做測試頁），額度還夠再**升級一件現有作品**；網站主人偶爾進世界看，再說哪裡要改。流程、通用原則（**不做房間**、世界裡什麼都能動但顧效能）寫在技能 `1etbe-world` 的開頭。

## 收件匣（`_inbox/`）

網站主人丟給 Claude 參考的東西，規則寫在 `_inbox/README.md`：

- `_inbox/風格/`（以及其他不是四碼編號、不是 `_` 開頭的資料夾）：**風格參考**——喜歡的畫面、質感、草圖、`notes.md`。每次做作品或升級前都看；用過不刪。
- `_inbox/<四碼編號…>/`：**指定某篇**——想先做或有具體想法的文章（參考圖、`notes.md`，還沒發布的文章放 `text.md`）。排程先做這些。
- `_` 開頭的子資料夾（`_template`、`_done`）一律略過。`_inbox/`、`_outbox/` 都在 repo 根目錄，Hugo 不建置、不發布。
- `_outbox/` 是舊流程（每週初稿）留下的；不再產生新初稿。裡面的舊初稿可以當那篇作品的起點（房間、調整面板不要帶進世界）。
- **作品進世界時，同一個 PR 裡把它在 `_inbox/` 與 `_outbox/` 的資料夾刪掉**（以同一個四碼編號開頭的資料夾；網站主人 2026-12 定，節省空間）。風格參考資料夾不刪。
- 舊的 `draft/<編號>` 分支不再代表「做過了」；判斷做過沒有看 `config.js` 的 `WORKS[].posts`，做到一半看遠端的 `work/<編號>` 分支。

## 升級

Hugo、Blowfish、Three.js 都是固定版本。要升級時：開分支、一起升到互相相容的版本、本機建置與瀏覽器測試、發 PR。

## 技能

- `.claude/skills/1etbe-world/`：做作品的通用原則與每天的流程、這個世界的架構、作品格式、測試方法（改世界前先讀）。網站主人說的通用原則（例如不做房間）都寫進這裡。
- `.claude/skills/threejs-*`：通用 Three.js 知識（第三方，MIT）。它們以 r186 為準；網站目前用 **three@0.170.0**，寫法以網站實際版本為準。
