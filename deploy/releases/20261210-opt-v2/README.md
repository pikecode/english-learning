# 发布包 `20261210-opt-v2`

- 状态：**已上线并通过公网验收（`deployed-public-verified`）** · 入口：<https://english.ompeak.com>
- 基线版本：`20261210-opt-v1`
- 激活时间：`2026-12-10T21:09:19+08:00`（NAS `DH4300PLUS-2414` / `192.168.31.46`）
- 变更内容：
  - 首页题库目录元数据轻量抽离（`catalog-meta.json` + `catalog-meta.ts` + `passage-state.ts` + `scripts/generate-indexes.mjs`），将语法、短文与各项综合训练大 JSON 移出首屏
  - 1.7 MB 词库拆分为 17 个静态分片 `public/data/word-bank/chunk-00.json`..`chunk-16.json`，词卡按需仅拉取当前轮次所需分片
  - 「我的进步」新增薄弱项一键巩固中心（`weak-review.ts` + `weak-review-hub.tsx`）；词卡新增可选「点选即提交」开关；移动端专注界面增加底部吸底操作栏（`.sticky-action-bar`）
  - 抽出共享 Web Locks（`locked-storage.ts`）与音频播放器（`audio-player.ts`），新增统一 E2E 入口 `npm run check:e2e`
  - 无 SQL 或快照格式迁移，仅更新 `app` 容器，数据库与隧道保持运行
- 镜像与备份：
  - Tag：`english-learning:20261210-opt-v2`（`linux/arm64`）
  - Config 摘要：`sha256:b5748467b55aaba167e2550a2ec244eb3c4c2a415bc19c83baec90cbbb70e6c5`
  - 归档：`english-learning-image.tar.gz`（343,534,162 字节）
  - 激活前数据库备份：`before-20261210-opt-v2-20261210-210904.dump`（33,726 字节，`pg_restore --list` 通过）
  - 激活前配置备份：`compose-before-20261210-opt-v2-20261210-210904.yaml`（2,005 字节）
- 验收摘要：
  - 本地 ARM64 生产容器（`localhost:3131`）：5,141 个音频校验、5 组 Chrome/WebKit 回归（含 `weak-review-and-shards`）、真实账号备份/隔离/409/恢复/Range 206/分片 200、容器首屏性能（传输 **272,403 B**、解压 **902,457 B**、模拟弱网 390/320px 就绪 **1,951 / 1,945 ms**）全部通过
  - 公网 HTTPS（`https://english.ompeak.com`）：`/api/health`、`student-journey`（Chrome/WebKit 320/390/1440）、`notice-time-course`、`weak-review-and-shards`（单分片加载/一触即提交/薄弱项直达/320px 零溢出）、真实账号同步/A-B 隔离/409/空本机恢复/音频 Range 206/分片 200 全部通过
