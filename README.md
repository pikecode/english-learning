# 知英语 · 上海中考英语学习应用

发布到NAS请按 [发布操作手册](docs/release-runbook.md) 执行：含构建、验证、上传、备份激活、公网验收与回退；凭据经本地安全脚本使用。

换对话窗口时先读 [对话承接文档](docs/conversation-handoff.md)：包含产品要求、最新反馈、线上/本地区别、验证与部署上下文，以及可复制的新窗口开场指令。

**本地待评审原型**：[打开](http://localhost:3100) · [产品主线与评审走法](docs/product-experience-reset.md)。三入口统一学习体验，未部署；公网仍为20261125-campus。

**20261125-campus已上线**：[打开应用](https://english.ompeak.com)。校园海报、任务选择、活动卡和积分可直接体验；生产定向回归、公网学习流程及真实账号恢复验证通过。以下此前本地/待发布说明为历史。[发布证据](deploy/releases/20261125-campus/release-evidence.json)。

本地默认首页已直接展示“社团开放日”海报与“进入校园挑战”，无需从更多寻找；原学习计划在下方展开。未部署公网。[本地查看](http://localhost:3100)。

本地新增“更多→校园挑战”：社团开放日双色海报选择、引导/自行尝试与可在我的进步回看的活动卡。仍是待学生试用的样板，未部署。[本地体验](http://localhost:3100) · [设计与边界](docs/personal-learning-route.md)。

本地最新首页仅显示具体任务、预计时长和开始按钮；学习设置/路线/进度从“更多”进入，课程内保留阶段提示。取代此前默认图形任务卡，尚未部署。[本地预览](http://localhost:3100)。

本地首页已改为图形任务卡：步骤节点、完成对勾与主按钮，设置和说明按需查看。相关检查通过，未部署。[查看本地](http://localhost:3100) · [方案与验证](docs/personal-learning-route.md)。

本地新增“更多→我的路线”：个人缺口、周安排和首轮节奏情景，避免把一节短课当作一天上限。15模块相关回归、生产构建与性能预算通过，尚未部署。[整体路线与边界](docs/overall-learning-route.md)。

本地已完成更精简的默认首页和练习页：次要功能收入更多入口，相关回归/账号/性能检查通过，尚未上线。[本地预览](http://localhost:3100) · [方案与验收](docs/personal-learning-route.md)。

引导步填写后无法检查的问题已修复上线；独立检查仍说明完整播放或文字帮助要求，Chrome/WebKit公网验证通过。

个人学习路线与能力课已随 **20261124-course-fix** 上线：[打开应用](https://english.ompeak.com)。支持选择薄弱方向、具体语法点、通知时间能力课、引导续学和到期复测。上线前13模块ARM64生产定向回归及上线后16项公网验收通过。[方案与验收](docs/personal-learning-route.md)。

界面简化、显著成长点与 Heart 女声已上线（20261124-heart）：本地5,135处音频替换及93模块完整回归通过，13项公网定向验收通过。见[本轮方案与验收](docs/visual-audio-refresh-plan.md)。

登录优先入口与做题成长回执已随20261123-entry上线；91项完整本地生产回归及公网定向验收通过。详见[账号入口方案](docs/account-entry-plan.md)。

公网试用版20261124-course-fix已上线：https://english.ompeak.com 。支持账号独立进度、跨设备同步、成长反馈与写作修改/版本对照。

面向基础薄弱的备考学生，采用词汇预习、场景短文、跟读回听、逐步回忆、专项练习和延迟复测组织学习。当前公网试用版为20261124-course-fix。

每日安排已接入整句轮换，预算保持不变，相关开发/生产镜像与公网检查通过。见[每日安排](docs/daily-plan.md)。

跨能力目标与下一小步已上线，定向及公网验收通过。详见[目标方案](docs/learning-goals-plan.md)。

成长点与私人过程成就已随20261123-stage1上线；旧growth候选不单独发布。见[成长点方案](docs/growth-points-plan.md)。

20261123-stage1包含成长点与写作修改/版本对照，已激活并通过公网验收。详见[写作方案](docs/writing-revision-plan.md)。

## 已提供

<!-- content-summary:start -->
- 36 篇场景短文、144 个句子、130 个目标词位置（同词可复现），其中 22 篇关联词卡。
- 1619 个词卡，覆盖 1600 个主表来源词及 19 个附表词，配 3238 句例句和 4857 段词卡音频。
- 51 个专项微课、306 道学习与复测题。
- 4 个短句听记及 4 段 12 题通知听记、4 个安排表阅读及 7 篇 21 题短文选择阅读、3 个写作任务，以及 5 篇 15 题阅读简答。另有 6 篇 24 空语篇词汇训练和 100 题原创词形练习，以及 3 个口头回应自评情境，另有 40 题 20 类整句改写。
<!-- content-summary:end -->

- 逐词释义、短语分块、预生成音频及换词练习；专项支持六题诊断、前置知识推荐、搜索和断点续学。
- 最近专项可展开逐题选择、参考答案和帮助事实，保留当时题目版本；旧记录不补造明细。
- 词汇一、三、七天复习，以及统一学习足迹和分层证据。
- 学习账号、匿名学习、PostgreSQL 备份、文件迁移、版本冲突预览和本机身份分区。
- 手机布局和麦克风录音回听。
- 新词自动朗读、一次继续直接切词及每轮进步汇总，可关闭自动朗读；复测分别记录独立与辅助完成。

## 本地启动

需要 Node.js 22.22 或以上版本，以及可用的 Docker。

```sh
npm install
npm run setup
docker compose up -d
npm run db:migrate
npm run dev -- --port 3100
```

打开 http://localhost:3100 。手机同一局域网使用开发机 IP 和 3100 端口。手机麦克风一般需要 HTTPS 安全上下文，朗读和文字学习可使用普通本地访问。

环境文件 `.env.local` 包含数据库地址和随机认证密钥，由 setup 生成并忽略。生产 HTTPS 托管时配置 AUTH_PUBLIC_URL 和独立数据库凭据。

## 可重复运行的检查

```sh
npm run check:learning
npm run check:content
npm run check:audio
npm run check:vocabulary-source
npm run check:dictionary
npm run check:supplements
npm run typecheck
npm run build
```

浏览器回归需先启动开发服务，并安装 Chrome：

```sh
npm run check:browser
npm run check:sync
```

逐题证据校验与实际备份容量：`npm run check:question-evidence`，需要先启动本机开发服务；使用独立匿名测试范围和构造数据。专项支持逐题选择、帮助标记、可见页面用时、刷新和历史回看；界面检查为`node scripts/browser/grammar-evidence-ui.mjs`，计时检查为`node scripts/browser/grammar-time.mjs`，回顾自评检查为`node scripts/browser/grammar-confidence.mjs`（可设置`GRAMMAR_ENGINE=webkit`），详见[逐题记录方案](docs/question-evidence-plan.md)。刷新后未确认题目的用时保持未知，逐题回看支持可选回顾自评，保留的是看过反馈后的自报感受，不是答题前信心。

生产构建的手机加载基线：先运行`npm run build`，再运行`npm run check:performance`。检查会启动并关闭独立本机服务；受限网络/CPU结果是模拟，详见[手机性能检查](docs/mobile-performance.md)。

`check:browser` 检查逐词理解、辅助记录、刷新恢复、阅读帮助重置、写作支架、基础微课及扩充短文完整路径、词卡主题与拼写、连续朗读与每轮分类、短句与通知多信息听记及错误后重练、短文选择阅读与目标统计、阅读简答、语篇选词/首字母和窄屏布局，截图保存在忽略的 `tmp/browser/`。`check:sync` 需要数据库和认证服务，会创建随机名称的本地测试账号，检查双设备合并、学习中延后应用与断网恢复。可通过 `TEST_BASE_URL` 指定开发端口；账号同步检查只允许本机地址。已有 Playwright Chromium 时可配置 `PLAYWRIGHT_CHANNEL=chromium`。

学习规则检查覆盖旧数据、延迟复测、去重、前置推荐、题目轮换、断点、备份校验和本机身份分区。内容检查覆盖课文词义、短语、音频、题目答案、前置关系和综合任务。结构检查不能替代教学准确性与真实学习效果验证。

## 设计与状态

- [产品规划](docs/product-plan.md)
- [学习设计](docs/learning-design.md)
- [每日时间安排](docs/daily-plan.md)
- [知识地图与专项学习](docs/curriculum-implementation.md)
- [句子成分基础起点](docs/sentence-roles.md)
- [基础否定陈述](docs/declarative-negatives.md)
- [动词与宾语基础](docs/verbs-and-objects.md)
- [指代与所属基础](docs/reference-and-possession.md)
- [明确选择与动作比较](docs/choices-and-adverb-comparison.md)
- [专名、合成词与语境词义](docs/names-compounds-and-context.md)
- [多义词语境核对](docs/context-meaning-review.md)
- [当前目标覆盖与缺口](docs/coverage-matrix.md)
- [微课来源与细分覆盖](docs/grammar-source-mapping.md)
- [真机与学习效果试用方案](docs/pilot-validation.md)
- [本地试用入口与交接](docs/local-trial-handoff.md)
- [原始目标与剩余项核对](docs/goal-audit.md)
- [词汇来源逐页核对](docs/vocabulary-source-review.md)
- [释义资源准备管线](docs/dictionary-resource-pipeline.md)
- [课标附表资源](docs/supplementary-vocabulary.md)
- [月份与星期微课](docs/calendar-foundation.md)
- [日期表达微课](docs/date-expressions.md)
- [疑问句简短回答](docs/yes-no-answers.md)
- [题目理解与基础支持](docs/question-understanding.md)
- [减少词汇学习操作](docs/low-friction-vocabulary.md)
- [基础短文资源扩充](docs/passage-expansion.md)
- [综合训练](docs/skills-training.md)
- [账号与跨设备备份](docs/account-sync.md)
- [自动同步与合并规则](docs/automatic-sync.md)
- [数据持久化](docs/data-persistence.md)
- [技术架构](docs/architecture.md)
- [开发状态](docs/development-status.md)

## 当前范围

当前课程及音频仍需教学复核，完整中考知识范围与词表尚在核验。扫描词表候选保存在 resources/drafts，未直接进入学生课程。写作反馈限词数与内容自评，背诵采用自评。账号使用用户名密码，当前未接入邮件找回。关联账号后后台自动合并学习记录，保留显式备份恢复。自动同步保留设备本地学习断点，完整断点迁移通过手动备份。

JSON内扩充短文的本地合成音频可使用 `npm run generate:audio` 重建，需要 macOS 的 Daniel 声音、say 和 afconvert；默认保留与文本、声音配置及生成记录一致的文件，缺失或版本变化时重新生成；传入 `-- --force` 才重新生成本批资源。其他平台可直接使用仓库内已有音频。

国家课标1600词主表的来源转录及1600/1600词卡入口已完成，另有19项日历词；其余附表与上海目标年份增补仍在核验。固定版本词典的候选释义供课程编写使用，可按释义资源准备文档重建；学生页面继续使用已准备的课程语境内容。

词卡覆盖家人与校园、基础语言词、生活主题、活动及学习交流等。每轮至多5词，到期按词义—拼写—词义推进，帮助作答不计独立掌握。已接入进步、备份与同步；不代表完整年度中考词汇覆盖。数量见上方自动生成的课程统计，详见 [词卡设计](docs/word-bank.md)。

词卡关联短文覆盖家人、校园、早餐、公园、邻里、球队、购物、出行与工作场景。首页在保留断点和到期复习的前提下推荐包含已学词汇的短文，关联不自动提高掌握等级。

词卡进度可按状态、主题或中英词义搜索，显示本批还剩多少词未学、多少词在巩固，并保留阶段通过后的到期复习提示。

阅读简答提供原创短文和问题。学生可用英语词组或短句回答，支持中文词义帮助、原文依据、刷新续题和已提交答案复查。核对结果区分参考事实吻合与待核对，不将未收录的合理改写自动判错，也不提供中考得分。见 [简答训练设计](docs/short-answer-training.md)。

主要文档中的课程数量由数据生成。新增内容和音频后运行 `npm run update:content-docs`，会先验证资源，再更新本页、开发状态、词卡及短文设计中的统计区块；`npm run check:content` 会拒绝统计与实际内容不一致的版本。历史批次记录保留原样。

## 后续设计与部署方案

- [即时反馈、成长点与过程成就](docs/gameful-learning-plan.md)
- [多用户支持与共享设备边界](docs/multi-user-boundaries.md)
- [参考Obsidian的NAS与云端HTTPS部署](docs/nas-deployment-plan.md)

游戏化仍处于规划阶段；NAS已部署试用版，实际结果见下节。多账号边界与后续验收分别记录。

## 公网试用版本

入口：**https://english.ompeak.com**。2026-11-22已部署NAS ARM64容器，经云端HTTPS/frp访问。公网账号隔离、保存同步、同账号独立登录备份读取和音频资源检查通过。每位学生使用独立账号，原开发地址的本地进度需显式迁移。

实际结果与真机、重启恢复、生产备份等剩余验收见[部署交接](docs/nas-deployment-plan.md)。游戏化反馈仍未接入。

2026-11-23线上已更新为20261122-g1：新增词卡具体成果、下一轮预告与基础路径近目标，公网Chrome/WebKit及账号保存复核通过。刷新页面可体验，整句改写和成长点仍按后续规划实施。
