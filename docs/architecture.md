# 技术架构

## 2026-12-11 「活动优先」双情景微玩法：词形拼装工坊与校园情报核对官（已随 `20261211-games-v1` 上线）

- **《词形拼装工坊》（Word Forge）**：`src/modules/learning/word-forge.ts` 与懒加载组件 `src/components/word-forge-game.tsx` 复用全量 100 道上海中考词形转换题库，按基础/词缀/随机三班次轮换派单；每道题生成 1 个正确答案与 3 个真实学习误区干扰项（原形未变、同词根易混形、硬加 `-s/-ed/-ly` 等），答错触发“拼装翻车现场”因果说明（Failure as content），并以 `assisted: true` 诚实写入 `english-skills-v1`（不冒充手写独立掌握）。
- **《校园情报核对官》（Notice Inspector）**：`src/modules/learning/notice-inspector.ts` 与懒加载组件 `src/components/notice-inspector-game.tsx` 复用全部 4 段 Heart 女声通知音频，将海报时间/地点/物品设为真假混合栏位，玩家收听广播（支持 `0.8×` 慢速与文字稿）逐栏裁定「盖章放行 ✓」或「拍桌纠错」，专治上海中考听力否定与转折陷阱。
- **按需懒加载与首屏零膨胀**：双微玩法均通过 `next/dynamic` 按需加载，首页首屏传输保持 293 KB（512 KB 预算内），「自选换题」顶部以琥珀金双卡直接呈现。

## 2026-12-11 即时成就弹层、轻音效、词卡 30 秒听音快检与小模考动态抽卷（已随 `20261211-delight-v1` 上线）

- **即时庆祝与轻音效引擎**：新增零外部资产的 Web Audio 合成器 `src/modules/client/sound-fx.ts`（`english-sound-fx-v1` 全局静音开关接入「学习设置」）与 `src/components/celebration-toast.tsx`（按身份静默记录基线 `english-celebration-seen-v1:<owner>`，在段位晋升、新徽章解锁或今日 3/3 通关瞬间弹出暖金庆祝横幅并播放和弦）；语法与词卡复测接入答对提示音与「连对 X 题」连击标识。
- **奖励时刻减噪**：将 `achievement-album.tsx`、`growth-progress.tsx`、`learning-goals.tsx` 与 `word-bank-learning.tsx` 中紧贴胜利标题的解释性免责文案收纳至折叠说明抽屉，兼顾正向情绪体验与诚实证据规则。
- **词卡 30 秒听音快检与动态组卷小模考**：`src/components/word-bank-learning.tsx` 在新词认读完成页新增可选「30 秒听音快检」即时听音选义互动（不伪造 24 小时独立复测记录）；`src/modules/learning/mini-mock.ts` 升级为三档全池动态轮换抽卷（优先避开近期已做题号），`src/components/mini-mock-exam.tsx` 支持「换一套新卷再战」与冲星音效反馈。

## 2026-12-11 「我的进步」成就战报与双色能力成长条升级（已随 `20261211-progress-v1` 上线）

- **顶部成长战报主角化**：`src/components/growth-progress.tsx` 紧凑态升级并置顶至「我的进步」首屏，聚合琥珀金段位勋章、大号成长点数（保持 `.growth-total > strong` 兼容）、连学火焰标、段位升级进度条、4 项带迷你进度条的核心 KPI、三档闯关星级条与下一枚可解锁徽章直达条。
- **双色专项能力成长条**：`src/components/learning-goals.tsx`（`simple` 模式）改为 8 个专项双层进度条（琥珀金=独立通过、深青=已练习覆盖，按活跃度排序），每一项支持一键「点亮 / 继续」，并保留完整范围与证据抽屉。
- **去重与视觉统一**：`src/components/weak-review-hub.tsx` 升级为「攻克薄弱项 · 逐个击破」；`src/components/weekly-parent-report.tsx` 移除重复 4 格统计卡与旧紫色眉标，聚焦下周 2 项重点、一键复制文字周报与小模考直达。

## 2026-12-11 统一初三闯关首屏、8 级线上段位奖励与温暖双色视觉升级（已随 `20261211-quest-v1` 上线）

- **首屏单一主舞台重构**：在 `src/components/daily-plan.tsx` 中将默认首屏统一为「第 X 关 · 初一打底/初二提分/初三保底」主舞台（目标一句话、三档星级进度条、今日 3 步闯关清单含第 3 步「听通知，找时间」、今日 3/3 通关庆祝横幅、单一深青主按钮与内嵌本周 7 天打卡条），并精简 `src/components/study-checkin-strip.tsx` 为低噪「自选换题」两列入口，消除首屏多卡割裂与信息重复。
- **线上 8 级段位与徽章奖励系统**：在 `src/modules/learning/study-rhythm.ts` 新增 `computeStudyRank`（`Lv.1 启航新手` → `Lv.8 中考冲刺王`，按既有真实成长点复算，不代替掌握度）与 `activeStageIndex` 自动推进；`src/components/growth-progress.tsx` 升级为顶栏琥珀金段位胶囊并支持一键直达收藏段位页；`src/components/achievement-album.tsx` 升级为段位展板 + 10 枚统一几何 SVG 徽章图鉴；`src/components/campus-collection.tsx` 精简为辅助纪念卡条。
- **温暖双色轻游戏视觉系统**：新增 `src/components/study-icons.tsx`（14 枚统一线性 SVG 图标），在 `src/app/globals.css` 建立暖米画布（`#faf7f0`）+ 深青主行动（`#146356`）+ 琥珀金奖励（`#d97706`）体系，通过 `impeccable detect --json --changed` 零告警检查及 320px/390px/1440px 截图走查与公网全链路验证。

## 2026-12-11 初三基础提分题库、每日 3 步闯关、15 分钟小模考与家长周报（已随 `20261211-rescue-v1` 上线）

- **上海高频保底题库扩充**：词形转换扩充至 **100 题**（50 组基础 + 换语境，全量通过 `check-word-form`）；整句改写扩充至 **40 题 / 20 类上海中考必考句型**（`sentenceGoals` 改为由内容动态推导，全量通过 `check-content` 与 `check-learning`）。
- **持续打卡 + 每日 3 步闯关 + 三档关卡星级 + 10 张成就图鉴**：`src/modules/learning/study-rhythm.ts` 按上海时区只读汇总本周 7 天打卡灯、今日 3 步轻闯关任务（词汇热身 / 必拿分套路 / 听读语感，按真实记录自动打勾不锁死）、三档小模考星级（≥8/10 获 ★★★ 通关）与 10 张收集卡；首页 `study-checkin-strip.tsx` 直接展示打卡、闯关、星级与 6 大模块直达入口，「我的收藏」懒加载 `achievement-album.tsx`。
- **15 分钟三档闯关小模考与家长一页周报**：新增按需懒加载组件 `src/components/mini-mock-exam.tsx`（初一打底 / 初二提分 / 初三保底，交卷出星级、分项得分、逐题解析与一键回流补弱，本地历史存于独立键 `english-mini-mock-v1:<owner>`，不改动既有 9 键同步格式）及 `src/components/weekly-parent-report.tsx`（1 分钟速览并支持一键复制文字周报）。

## 2026-12-10 第四轮高频学习流与跨模块偏好体验升级（已随 `20261210-opt-v4` 上线）

- **跨模块共享「点选即提交」与语法移动端优化**：抽出 `src/modules/client/preferences.ts`（`english-instant-choice-v1`）供词卡与语法双向同步；`src/components/grammar-workspace.tsx` 支持一触即提交、安全键盘快捷键（`1–4` / `Enter`）、第 2 题起自动折叠规则卡（`.grammar-rule-recall`）以释放手机答题视口，并在完课页提供「继续下一课 / 再练一次巩固」明确下一步；3 处断点与作答锁统一收敛至 `runWithOwnerLock`。
- **短文听读与进度可视化升级**：`src/components/passage-learning.tsx` 将慢速开关与全站 `0.8× / 1.0×` 音频语速双向同步，顶部新增 `1 认词 · 2 听读 · 3 换词 · 4 理解` 四步进度条（`.passage-stepper`），并统一收敛 2 处客户端 Web Locks。
- **首页完成态防断头**：`src/components/daily-plan.tsx` 在通知时间课程完成后直接提供「补 5 个词卡 / 听读一篇短文」顺手再练入口。

## 2026-12-10 第三轮客户端清零与听读体验优化（已随 `20261210-opt-v3` 上线）

- **彻底清零 1.0 MB 词库客户端包**：将 `src/components/word-bank-progress.tsx` 改用轻量 `word-bank-meta.ts`（`nearbyWordGoalMeta`、`wordStageDistributionMeta`、`bankProgressMeta`、`bankStageTextMeta`）与展开全词列表时按需拉取的静态 `public/data/word-bank/catalog.json`（106 KB 原始 / ~28 KB gzip）。`word-bank-content.json`（1.7 MB）现已从全站所有客户端 JS 分块彻底移除，`.next/static/chunks/` 最大分块由 1.0 MB 降至 **224 KB**，ARM64 镜像归档缩小约 2 MB。
- **全站持久化音频语速切换**：在 `src/modules/client/audio-player.ts` 与 `src/components/audio-speed-toggle.tsx` 中实现 `0.8× 慢速 / 1.0× 常速` 切换与跨组件状态同步（`english-audio-speed-v1`），已接入通知时间能力课、词卡学习与听记专项训练。
- **统一客户端并发锁与快捷键**：将 `notice-time-course.tsx`、`sentence-expression-training.tsx`、`progress-details-drawer.tsx` 统一收敛到 `runWithOwnerLock`；词卡复测新增 `1-4` 选义与 `R` 重播快捷键（输入框聚焦时自动忽略）。

## 2026-12-10 第二轮深化优化（已随 `20261210-opt-v2` 上线）

- **首页目录元数据全面轻量抽离**：新增生成脚本 `scripts/generate-indexes.mjs` 与 12.5 KB 元数据 `src/modules/learning/catalog-meta.json` / `src/modules/learning/catalog-meta.ts` 及纯状态模块 `src/modules/learning/passage-state.ts`，使 `daily-plan.ts`、`growth.ts`、`components/daily-plan.tsx` 不再在首页静态导入 `grammar-lessons.json`（142 KB）、`passage-expansion.json`（76 KB）及阅读/完形/词形/简答/听记题库；`scripts/check-content.mjs` 强制校验 `catalog-meta.json` 与全量源数据一致。
- **词库静态分片按需加载**：`scripts/generate-indexes.mjs` 将 1.7 MB 词库按每 100 词拆分为 17 个静态分片 `public/data/word-bank/chunk-00.json`..`chunk-16.json`（单分片 ~58 KB 原始 / ~14 KB gzip），新增 `src/modules/learning/word-bank-shards.ts`（带内存缓存与并发请求去重），`src/components/word-bank-learning.tsx` 不再静态导入 `word-bank-content.json`，首次进入仅按需加载当前轮次所需的 1 个分片；`scripts/check-word-bank.mjs` 逐词校验分片完整性。
- **薄弱项一键巩固与手机拇指区体验**：新增只读薄弱项聚合器 `src/modules/learning/weak-review.ts` 与按需加载组件 `src/components/weak-review-hub.tsx`（置于“我的进步”页），支持基于既有真实作答证据一键直达薄弱词卡、待复习/薄弱专项微课、听读写综合任务或整句改写；词卡新增持久化可选开关“点选即提交”；专注学习会话底部在移动端（`<= 720px`）支持 `.sticky-action-bar` 吸底主操作。
- **客户端共用基础能力与统一 E2E 入口**：抽出 `src/modules/client/locked-storage.ts`（统一 Web Locks 排队、超时与取消）与 `src/modules/client/audio-player.ts`（`ManagedAudioClip` 单路播放协调与超时控制），新增 `scripts/check-e2e.mjs`（`npm run check:e2e`）串联 5 项核心浏览器回归（含新增 `scripts/browser/weak-review-and-shards.mjs`），清理 `deploy/releases/20261126-focus/` 残留的 327 MB 历史未上线镜像包。
- **实测性能提升**（本地生产构建，`npm run check:performance`）：
  - 首屏传输由 `opt-v1` 的 288,421 B 进一步降至 **269,563 B（较优化前 506,882 B 下降 46.8%）**，解压由 960,526 B 降至 **894,936 B（较优化前 2,089,885 B 下降 57.2%）**。
  - 模拟弱网手机进入词卡学习（`word-round` `learningEntryMs`）由 `opt-v1` 的 1,383 / 1,376 ms 降至 **860 / 862 ms（-37.8% / -37.4%）**，且首次进入仅请求 1 个词库分片。

## 2026-12-10 架构拆分与首屏优化（已随 `20261210-opt-v1` 上线）

- **词库索引拆离**：新增 53 KB 轻量索引 `src/modules/learning/word-bank-index.json` 与 `src/modules/learning/word-bank-meta.ts`，供 `daily-plan.ts`、`growth.ts`、`learning-goals.ts`、`summary.ts`、`backup.ts` 等模块做校验与计数，将 1.7 MB 的 `word-bank-content.json` 彻底移出首屏。`scripts/check-word-bank.mjs` 强制校验索引与全量词库一致。
- **页面单体拆分与按需加载**：从 `src/app/page.tsx`（原 827 行）拆出独立组件 `src/components/grammar-workspace.tsx`（语法专项与诊断状态机、前台计时器与断点锁）和 `src/components/progress-details-drawer.tsx`（进步详情抽屉）；将 `src/components/passage-learning.tsx`（原 1,339 行）拆分为协调层 + 5 个阶段/视图组件（`passage-selector.tsx`、`passage-word-stage.tsx`、`passage-sentence-stage.tsx`、`passage-transfer-check.tsx`、`passage-goal-panel.tsx`）；将 `src/components/skills-training.tsx`（原 658 行）拆分为协调层 + `skills-overview.tsx` / `skills-listening-stage.tsx` / `skills-reading-stage.tsx` / `skills-writing-stage.tsx`，并将全部 8 类综合训练子视图改为 `next/dynamic` 按需加载。首页非首屏组件同样采用 `next/dynamic` 按需加载。
- **样式与死代码清理**：移除未引用的历史组件 `src/components/learning-steps.tsx`，清理 `src/app/globals.css` 中 31 个已废弃历史类及重复覆盖规则（源码中零未引用类名），并将首页、词卡、语法、短文、综合能力训练统一到同一套专注卡片视觉语言。
- **实测首屏性能改善**（本地生产构建，`npm run check:performance`）：首屏传输由 506,882 字节降至 **288,421 字节（-43.1%）**，解压由 2,089,885 字节降至 **960,526 字节（-54.0%）**，390/320 模拟弱网就绪由 3,120/3,112 ms 降至 **1,937/1,939 ms（-37.9%）**。

## F2当前交付状态

2026-11-23：F2整句改写4类8题的开发与验收完成，83项完整浏览器回归在同一进程通过，源码摘要一致。最终Linux ARM64生产镜像通过学习、并发恢复、双设备同步、原有账号/音频及首屏检查。20261123-f2已在NAS激活并通过公网定向验收，入口 https://english.ompeak.com 。Chrome/WebKit 320px整句保存、刷新进度、实际第9键备份、原首屏入口均通过；真实账号隔离/同步、独立登录会话及音频Range通过。

完整结果：`tmp/browser/full-regression-83-sentences-layout-final-result.json`；生产定向日志：`tmp/browser/f2-final-production.log`。后文分批记录保留历史状态，以本节为准。

## 技术选择

采用模块化单体，Next.js App Router 承载响应式 Web 和服务端 HTTP 接口，TypeScript 提供类型检查，PostgreSQL 保存账号和学习快照，浏览器保存当前学习记录。关系化作答事件和内容库属于后续演进。首期使用原生 CSS，减少基础依赖。包锁定文件固定实际安装版本。

学习路径为浏览器页面与领域规则读写本地记录，备份路径为页面到 Next.js API 再到 PostgreSQL。认证由 Better Auth 使用同一数据库。

当前已实现本地学习流程和 PostgreSQL 会话备份接口，compose.yaml 使用 PostgreSQL 16，复用开发机已有镜像。已实现学习账号认证和跨设备备份读取，已实现基于三方快照及作答事件的自动合并同步，服务端作答评分仍待后续实现。备份接口采用会话哈希隔离、修订号并发控制和同源请求校验。

## 模块边界

- curriculum 管理中考目标、知识点、依赖关系及内容版本。
- assessment 管理题目、诊断与规则评分。
- learning 管理每日任务、掌握状态和复习安排。
- identity 管理学习者身份及数据访问权限。

模块先随功能建立。领域规则使用普通 TypeScript，不依赖页面组件。数据库访问放在服务端仓储中，客户端通过 API 获取必要数据。

## 关系化目标数据模型

以下为后续内容库与作答事件的目标结构。当前运行中的表包括 learning_backups 和认证库生成的 user、session、account、verification。

- learners 保存学习者及目标考试年份及备考设置。
- knowledge_points 保存知识类型、适用考试年份和审核状态。
- prerequisites 保存知识点前置关系。
- vocabulary_entries 保存词形、释义、发音资源及搭配。
- questions 和 question_versions 保存题目及不可变发布版本。
- question_knowledge_points 关联题目与知识点。
- study_plans、study_tasks 保存每日计划和任务顺序。
- attempts 保存作答事件，使用唯一 submission_id 防止重试重复写入。
- learning_progress 保存学习者与知识点的当前状态及下次复习时间，二者组成唯一约束。

关系化作答接口接入后，应在同一数据库事务内保存作答、更新任务与进度。并发更新使用行锁或乐观版本检查。服务端完成评分并校验所属用户，所有时间以 UTC 存储，按学习者时区计算学习日。

## 内容与掌握度

知识点和题目保留课程版本与来源，已发布题目修改后生成新版本，历史作答仍能还原。初版复习使用可解释的分级间隔，答错缩短间隔，连续正确且通过延迟复测后延长。参数通过试用校准。保留作答事实以支持将来重新计算进度。

## 安全与验证

身份接入使用成熟认证库，业务接口校验访问权限。数据库密码通过环境变量配置，compose 中的默认值仅供本机开发。当前练习答案随本地课程提供，AI 接口尚未接入。将来考试式服务端评分及 AI 调用的凭据保留在服务端。

每次交付运行类型检查和生产构建。业务实现时优先验证作答重试、并发更新、复习日期边界、旧内容版本和用户数据隔离。

## 部署方向

按用户指定的NAS方式规划：NAS运行Linux ARM64的Next.js应用与独立PostgreSQL，frpc主动连接云端frps，47.92.236.28上的Nginx提供HTTPS入口。具体环境、域名、端口、生产配置、备份与回退见[nas-deployment-plan.md](nas-deployment-plan.md)；当前只是方案，尚未巡检或部署。现有每日推荐与复习仍按浏览器领域规则计算，不能把目标关系模型或服务端评分写成已实现。

## 能力训练客户端保存协作

SkillsTraining统一拥有听记、阅读、语篇词汇、简答和写作的保存入口，子任务通过Promise<boolean>等待提交结果，成功后才显示反馈。保存期间输入和帮助入口冻结，任务自身的引用标记防止同一事件重复提交；稳定提交ID用于失败重试。写作通过文本、清单与辅助状态识别当前版本，选题按不同任务ID推进。

支持Web Locks时，同一学习身份的能力训练写入共用english-skills锁，在短同步临界区内读取最新数据、严格校验并追加整批事件后一次写入。获取锁等待最多5秒；退出任务会取消等待，身份或任务变更也会使旧提交失效。无锁环境回退到同步读改写，不声称具备真正跨页原子性。网络同步沿用服务端修订号和三方合并，与本地保存分开，锁内不执行网络或媒体操作。

### 专项微课练习事实

Home的诊断逐题与普通练习/复测末题保存异步等待成功。专项权威历史保存在english-learning-grammar-v1数据库的owners存储，按身份分区，在IndexedDB读写事务内读取、核对并追加稳定ID事实；english-learning-v1保留为页面和原备份格式的镜像。反馈等待事务完成。Web Locks保留5秒排队与取消，但无锁时仍由数据库事务串行化；数据库不可用时提示失败，不回退到不可靠的跨页读改写。会话代次、身份和存活检查阻止旧操作写入，备份恢复、账号切换和同步应用也进入事务；细节见automatic-sync.md。

断点english-grammar-session-v1继续独立保存题号、选择和本轮累计分数；练习事实与断点不是跨键事务。最终事实已保存但断点失败时，刷新重答相同事实沿用已有时间，不重复计入；不同事实的同ID冲突拒绝，不自动覆盖。保存失败不显示本次结果，当前选择保留。所有专项统计在严格读取失败时隐藏，保留原始导出和修复入口。

### 专项断点写入与清理

english-grammar-session-v1采用严格读取，合法旧结构兼容，无断点与损坏断点分开处理。进入/恢复时重新读取当前原始串作为本页基准；恢复使用最新会话而非旧内存副本。写入在同身份english-grammar-cursor锁内比较基准，基准变化拒绝覆盖并提示返回地图继续最新专项。快速状态变化取消旧请求，仅保存最新状态；退出/身份变化阻止排队操作，5秒超时明确提示，保存失败可原样重试。

完成后的清理也共享该锁，并比较关闭时捕获的原始基准及会话ID；不能因为返回地图后的刷新更新了内存基准，就删除另一页的新断点。事实记录与断点仍不是跨键事务；无锁回退仅有本页同步比较，不保证跨页原子性。真实手机和更高压力争用仍待验证。

### 口头回应自评

OralResponseTraining复用SkillsTraining的异步保存入口和身份锁，任务内容位于oral-response-content.json。设备朗读是可选增强；文字始终可读，退出或其他音频开始时取消本组件的朗读。口头练习使用现有能力记录键，不增加存储键或语音上传服务。oralResponseProgress仅按已知任务ID去重自报记录，不生成口语正确率。

### 阅读任务推荐

readingRecommendation仅对当前题库已有taskId的最近证据判断24小时薄弱复习，使用latestSkillRecords的同时间保守规则；到期题最久未练优先。无到期题时复用旧nextSkillTaskIndex兼容未练/轮换与无ID历史。nextReadingTaskIndex是该推荐的索引接口。推荐和目标统计均只读，提交继续复用能力记录的异步成功协议，不能因推荐而生成掌握证据。

### 专项回顾自评

english-learning-v1的可选reviewConfidence以独立追加事件引用原作答和题号，0/1/2表示主要靠猜、不太确定、有把握。它仅在逐题回看中按需展开，明确为看过反馈后的回想，不改变Attempt、阶段、到期日或学习次数。与专项作答共用身份锁、最新严格读取和保存成功协议，失败复用同一事件重试。三方合并对既有自评拒绝修改/删除，新增取并集；展示按实际时间，同时间保守显示，不按数组末项判断。通用映射合并仅读写自身属性，特殊事件ID不会被对象继承属性吞掉。

## F2整句改写增量（2026-11-23，开发验收中）

新增独立学习键`english-sentences-v1`，备份由8键扩展为9键，旧文件仍可读取。句子快照、作答与提示曝光在既有IndexedDB数据库的owners存储中使用复合主键，与原专项记录分开；整份恢复在同一事务中替换两行，同步前同时核对两种记录未变化。文件明确恢复按快照替换；日常账号本机缓存切换保留对应账号较新的句子事实。镜像身份标记阻止跨账号展示和导出。

8题4目标、保存后参考反馈、帮助跨刷新保留、24小时复习、原版本历史和学习足迹已接入。Chrome/WebKit 320px定向流程、并发事务/旧文件恢复、真实双设备离线合并通过。类型、内容、规则和生产构建通过；83项完整回归及Linux ARM64生产镜像验收正在进行。公网仍为20261122-g1，未将开发版冒充上线。每日预算、句子用时与自评未接入。

第9键不兼容G1的读取器，上线后需刷新旧标签页。F2激活前备份生产库和原Compose，只更新应用，无SQL迁移，不重启数据库或隧道。启动失败保留现场，不自动降级G1；不要恢复旧数据库覆盖新增学习。详见sentence-expression-plan.md及deploy/releases/20261123-f2/README.md。
