# 发布包 `20261210-opt-v3`

- 状态：**已上线并通过公网验收（`deployed-public-verified`）** · 入口：<https://english.ompeak.com>
- 基线版本：`20261210-opt-v2`
- 激活时间：`2026-12-10T21:54:22+08:00`（NAS `DH4300PLUS-2414` / `192.168.31.46`）
- 变更内容：
  - **彻底消灭全站最后一个 1.0 MB 词库客户端包**：将 `word-bank-progress.tsx` 迁移至轻量 `word-bank-meta.ts` + 仅在展开全部 1,619 词列表时按需加载的 `public/data/word-bank/catalog.json`（106 KB 原始 / ~28 KB gzip），全站客户端最大 JS 分块由 1.0 MB 降至 224 KB，镜像归档同步减小约 2 MB
  - **全站持久化音频慢速开关（`慢速 0.8× / 常速 1.0×`）**：新增 `AudioSpeedToggle` 与共享 `english-audio-speed-v1` 偏好，覆盖通知时间能力课、词卡学习、听记专项训练，弱基础学生可一键放慢自然英语朗读语速
  - **统一客户端并发锁与快捷键**：将 `notice-time-course.tsx`、`sentence-expression-training.tsx`、`progress-details-drawer.tsx` 统一接入 `runWithOwnerLock`，并为词卡复测增加安全键盘快捷键（`1-4` 选义、`R` 重播，输入框聚焦时自动忽略）
  - 无 SQL 或快照格式迁移，仅更新 `app` 容器，数据库与隧道保持运行
- 镜像与备份：
  - Tag：`english-learning:20261210-opt-v3`（`linux/arm64`）
  - Config 摘要：`sha256:c9fcc21c52e3dd7ed675d5e185167356c769ded9d0ec1c23b57d3a7fda20ae4b`
  - 归档：`english-learning-image.tar.gz`（341,530,305 字节）
  - 激活前数据库备份：`before-20261210-opt-v3-20261210-215408.dump`（34,572 字节，`pg_restore --list` 通过）
  - 激活前配置备份：`compose-before-20261210-opt-v3-20261210-215408.yaml`（2,005 字节）
- 验收摘要：
  - 本地 ARM64 生产容器（`localhost:3131`）：5,141 个音频校验、`catalog.json` 200、5 组 Chrome/WebKit 回归、真实账号备份/隔离/409/恢复/Range 206/分片 200、容器首屏性能（传输 **273,008 B**、解压 **903,933 B**、模拟弱网 390/320px 就绪 **1,955 / 1,960 ms**）全部通过
  - 公网 HTTPS（`https://english.ompeak.com`）：`/api/health`、`catalog.json` 200、`student-journey`（Chrome/WebKit 320/390/1440）、`notice-time-course`、`weak-review-and-shards`（单分片加载/按需目录/慢速 0.8× 持久化/一触即提交/薄弱项直达/320px 零溢出）、真实账号同步/A-B 隔离/409/空本机恢复/音频 Range 206/分片 200 全部通过
