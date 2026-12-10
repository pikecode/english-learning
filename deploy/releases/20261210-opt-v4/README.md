# 发布包 `20261210-opt-v4`

- 状态：**已上线并通过公网验收（`deployed-public-verified`）** · 入口：<https://english.ompeak.com>
- 基线版本：`20261210-opt-v3`
- 激活时间：`2026-12-10T22:50:46+08:00`（NAS `DH4300PLUS-2414` / `192.168.31.46`）
- 变更内容：
  - **语法专项高频体验升级**：第 2 题起自动折叠核心规则卡为「回看本课规则」，释放手机首屏答题空间；接入与词卡跨模块互通的「点选即提交」开关（`english-instant-choice-v1`）与安全键盘快捷键（`1–4` / `Enter`）；完课页提供「继续下一课 / 再练一次巩固」明确下一步；统一 3 处 `navigator.locks` 到 `runWithOwnerLock`
  - **短文课程听读体验升级**：慢速开关与全站 `0.8× / 1.0×` 音频语速双向同步；新增 `1 认词 · 2 听读 · 3 换词 · 4 理解` 顶部四步可视进度条；统一 2 处 `navigator.locks` 到 `runWithOwnerLock`
  - **首页完成态防断头**：通知时间课程完成后新增「顺手再练 3 分钟：补 5 个词卡 / 听读一篇短文」直达按钮
  - 无 SQL 或快照格式迁移，仅更新 `app` 容器，数据库与隧道保持运行
- 镜像与备份：
  - Tag：`english-learning:20261210-opt-v4`（`linux/arm64`）
  - Config 摘要：`sha256:3766f3663ac2564581e050a9b0f1729ef4ad184bb95d1224dfd8c63d07733f2a`
  - 归档：`english-learning-image.tar.gz`（341,613,248 字节）
  - 激活前数据库备份：`before-20261210-opt-v4-20261210-225032.dump`（35,409 字节，`pg_restore --list` 通过）
  - 激活前配置备份：`compose-before-20261210-opt-v4-20261210-225032.yaml`（2,005 字节）
- 验收摘要：
  - 本地 ARM64 生产容器（`localhost:3131`）：5,141 段音频校验、5 组 Chrome/WebKit 回归、真实账号同步/A-B 隔离/409/恢复/Range 206/分片 200、容器首屏性能（传输 **273,333 B**、解压 **905,674 B**、弱网 390/320px 就绪 **1,947 / 1,959 ms**）全部通过
  - 公网 HTTPS（`https://english.ompeak.com`）：`/api/health`、`student-journey`（Chrome/WebKit 320/390/1440）、`notice-time-course`、`weak-review-and-shards`（语法与词卡跨模块一触即提交同步、单分片加载、按需目录、慢速 `0.8×` 持久化、320px 零溢出）、真实账号同步/A-B 隔离/409/空本机恢复/音频 Range 206/分片 200 全部通过
