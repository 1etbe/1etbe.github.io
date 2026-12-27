# 石匠：捏人形的工具（不發布到網站）

`static/world/works/queue/people.bin` 是用這裡的程式算出來的，網站只放結果。

- `sdf.mjs`：用會互相融合的圓錐、橢球、方塊捏形狀（SDF），切成網格。
- `people.mjs`：十種人（身體、臉、手、髮型、衣服、包）。每個圖元標好材質（皮膚、頭髮、外衣⋯）和骨頭。
- `bake.mjs`：切網格 → 推到表面 → 減面（近看 4600、遠看 1400 個三角形，頭的誤差放大所以臉的細節留得住）→ 骨頭權重、方向遮蔽 → 一個通道一個通道存差值再 gzip。

```bash
mkdir -p /tmp/bake && cd /tmp/bake && npm i meshoptimizer
node <repo>/.claude/skills/1etbe-world/tools/people/bake.mjs <repo>/static/world/works/queue/people.bin '' 0.0045
# 第二個參數可以只做幾種（例如 suitM,oldM）；第三個是格子大小（公尺）
```
