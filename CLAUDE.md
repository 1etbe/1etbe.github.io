# 1etbe.com · 給 Claude 的工作說明

這是 1etbe（淚筆）的個人網站：Hugo + Blowfish 主題，發布在 https://1etbe.com 。
內容是「1 → 1200」編號計畫（writing／instrumental／guitarriff／roughdemo），以及 `/world/` 的 3D 世界。

## 規則

- **不要直接推 `main`**：每次改動都開新分支、推上去、用 REST API 開 PR（`gh api repos/1etbe/1etbe.github.io/pulls ...`；GraphQL 不能用），由網站主人自己合併。推到 `main` 會立刻自動部署。
- **不改作者的文字**：`content/` 裡的文章、以及作品裡引用的原文，一字都不改寫；需要時只能原文照搬。
- **合併前先驗證**：用 Hugo **0.155.3** 本機建置（和部署一致），世界相關的改動要用瀏覽器實際打開測試（方法見 `.claude/skills/1etbe-world/SKILL.md`）。
- 回覆網站主人時用繁體中文。

## 網站結構

- `hugo.toml`：網站設定。`[outputs]` 讓每個分類多輸出 `index.json`，世界用它讀文章清單。
- `themes/blowfish`：git 子模組，固定在 Blowfish **v2.98.0**（commit `d0a1a5b`）；不要隨便更新。repo 裡只記這個版本號，主題檔案本身不在 repo 裡；clone 之後要跑 `git submodule update --init --depth 1` 才有檔案。主題的客製一律放在網站自己的 `layouts/`、`assets/`，不改子模組裡的檔案。
- `layouts/_default/list.json`：分類的 JSON 輸出樣板。
- `layouts/partials/extend-head-uncached.html`：Blowfish 的擴充點；只在首頁把 `/world/?bg=1` 嵌成背景。
- `static/world/`：3D 世界（原封不動發布到 `/world/`）。細節見技能 `1etbe-world`。
- `.github/workflows/hugo.yaml`：推到 `main` 時建置並部署；Hugo 固定 0.155.3（Hugo 0.171 起移除了 Blowfish 還在用的 `.Site.Data`）；部署時把 `/world/` 裡的 `__BUILD__` 換成 commit 版本號。
- `.gitignore` 擋掉了所有音檔（mp3/wav/flac/ogg）；要放世界用的音檔時，要加例外。

## 升級

Hugo、Blowfish、Three.js 都是固定版本。要升級時：開分支、一起升到互相相容的版本、本機建置與瀏覽器測試、發 PR。

升級 Blowfish：`cd themes/blowfish && git fetch --depth 1 origin tag vX.Y.Z && git checkout vX.Y.Z`，回到網站根目錄 `git add themes/blowfish` 提交（只會改一行版本指標）。

## 技能

- `.claude/skills/1etbe-world/`：這個世界的架構、作品格式、測試方法（改世界前先讀）。
- `.claude/skills/threejs-*`：通用 Three.js 知識（第三方，MIT）。它們以 r186 為準；網站目前用 **three@0.170.0**，寫法以網站實際版本為準。
