# 发布包 `20261210-opt-v1`

- 状态：**已上线并通过公网验收（`deployed-public-verified`）** · 入口：<https://english.ompeak.com>
- 基线版本：`20261126-focus-v1`
- 激活时间：`2026-12-10T20:01:40+08:00`（NAS `DH4300PLUS-2414` / `192.168.31.46`）
- 变更内容：
  - 词库轻量索引拆离（`word-bank-index.json` + `word-bank-meta.ts`），将 1.7 MB 词库移出首屏
  - `page.tsx`、`passage-learning.tsx`、`skills-training.tsx` 模块化拆分与全量非首屏 `next/dynamic` 按需加载
  - 首页、词卡、语法、短文、综合能力训练视觉与交互统一
  - 清理 31 个废弃 CSS 类及未使用组件 `learning-steps.tsx`
  - 无 SQL 或快照格式迁移，仅更新 `app` 容器，数据库与隧道保持运行
- 镜像与备份：
  - Tag：`english-learning:20261210-opt-v1`（`linux/arm64`）
  - Config 摘要：`sha256:6ed060bde1079f4f22663011f106109353e6f1eb6a36ab49d60ea57fb7c4ea65`
  - 归档：`english-learning-image.tar.gz`（342,876,401 字节）
  - 激活前数据库备份：`before-20261210-opt-v1-20261210-200122.dump`（31,959 字节，`pg_restore --list` 通过）
  - 激活前配置备份：`compose-before-20261210-opt-v1-20261210-200122.yaml`（2,009 字节）
- 验收摘要：
  - 本地 ARM64 生产容器（`localhost:3131`）：5,141 个音频校验、4 组 Chrome/WebKit 回归、真实账号备份/隔离/409/恢复/Range 206、容器首屏性能（传输 **288,421 B**、解压 **960,526 B**、模拟弱网 390/320px 就绪 **1,956 / 1,962 ms**）全部通过
  - 公网 HTTPS（`https://english.ompeak.com`）：`/api/health`、`student-journey`（Chrome/WebKit 320/390/1440）、`notice-time-course`、真实账号同步/Secure+HttpOnly/A-B 隔离/409/空本机恢复活动卡与音频 Range 206 全部通过
