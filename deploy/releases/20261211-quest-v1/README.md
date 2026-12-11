# 发布记录：20261211-quest-v1

- **状态**：已激活并完成公网 HTTPS 验收（`deployed-public-verified`）
- **基线版本**：`20261211-rescue-v1`
- **公网地址**：https://english.ompeak.com
- **镜像**：`english-learning:20261211-quest-v1`（linux/arm64，配置摘要 `sha256:d84763a451eac7f5298d2de461b1adfbe9dad5ca82eba94157c81a2ca0db7e12`）
- **数据库迁移**：无 SQL 迁移，无备份键格式变更

## 本次变更摘要

1. **首屏聚焦为统一「初三提分闯关主线」**：将默认首屏收敛为单一主舞台卡片（当前关卡、学习目标、三档闯关星级、今日 3 步闯关清单、单一主按钮与本周 7 天打卡条），把「听通知，找时间」融入第 3 步，并将 6 项常练模块收敛为清爽两列「自选换题」。
2. **线上 8 级段位与成就激励体系**：新增 `computeStudyRank`（`Lv.1 启航新手` 至 `Lv.8 中考冲刺王`）、顶栏可点击琥珀金段位胶囊、今日 3/3 通关庆祝横幅，以及「我的收藏与段位」页的段位展板 + 10 枚统一手绘 SVG 徽章图鉴。所有段位与徽章均按真实学习记录复算，不代替长期掌握与复测证据。
3. **温暖双色轻游戏视觉与移动端打磨**：采用护眼暖米底（`#faf7f0`）+ 深青主行动（`#146356`）+ 琥珀金星级/段位/徽章（`#d97706`），新增 14 枚统一线性 SVG 图标，修复窄屏 320px 换行、按钮悬停对比度与顶栏点击热区。

## 验证摘要

- 静态检查：`typecheck`、`check:learning`、`check:content`、`check:wordbank`、`check:audio`、`build`、`impeccable detect --json --changed`（0 告警）全通过。
- 本地 ARM64 容器（`localhost:3131`）：5,141 音频指纹、核心浏览器回归、真实账号备份/A-B 隔离/409/新上下文恢复、Range 206、词库分片 200 及性能预算（传输 287 KB / 解压 960 KB）全通过。
- NAS 激活与公网验收（`https://english.ompeak.com`）：数据库备份 `before-20261211-quest-v1-20261211-135432.dump`（37,155 字节），5,141 音频校验通过，`student-journey`、`notice-time-course`、`weak-review-and-shards` 与真实账号/Range 206/分片公网回归全通过。
