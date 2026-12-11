# 发布记录：20261211-games-v1

- **状态**：已激活并完成公网 HTTPS 验收（`deployed-public-verified`）
- **基线版本**：`20261211-delight-v1`
- **公网地址**：https://english.ompeak.com
- **镜像**：`english-learning:20261211-games-v1`（linux/arm64，配置摘要 `sha256:1088b93253eeb44c5cdbf020554f9894eeee672c7b566d00fe54d1ea0fef0569`）
- **数据库迁移**：无 SQL 迁移，无备份键格式变更

## 本次变更摘要

借鉴 `Game-Anything` 的「活动优先（Activity-First）」与「失败即内容（Failure as content）」设计思想，在不增加首屏包负担（按需懒加载，首屏传输 293 KB / 512 KB 预算）的前提下，新增两款直连上海中考真实题库与 Heart 女声真实音频的情景微玩法：

1. **《词形拼装工坊》**（`src/modules/learning/word-forge.ts` + `src/components/word-forge-game.tsx`）：接入全量 100 道上海中考词形转换，设「基础零件班 / 词缀炼金班 / 全题库随机单」3 个班次，每单配 3 个基于真实学习误区的干扰零件；选错立刻触发直观幽默的“拼装翻车现场”因果说明，每单以 `assisted: true` 诚实记入 `word-form` 练习记录，结算后支持一键跳转「词形转换」手写独立检验。
2. **《校园情报核对官》**（`src/modules/learning/notice-inspector.ts` + `src/components/notice-inspector-game.tsx`）：接入全部 4 段真实 Heart 女声广播音频（`art-club-change`、`park-volunteers`、`lost-wallet-office`、`library-visit`），每案呈现含真假混合条目的「校园公告牌」，玩家听广播逐栏判断「没错，盖章放行 ✓」或「有破绽！拍桌纠错」并选出正确细节，支持 `0.8×` 慢速与可选文字稿，漏判或误判时展示现场翻车回放，并诚实记录 `listening`（`assisted: true`）练习参与。
3. **首页自选区接入与返回修复**：在「今天学 · 自选换题」顶部以暖琥珀双卡呈现两款情景微玩法，并确保从小模考/微玩法点击「返回今日学习」稳定回到「今天学」主视图。
