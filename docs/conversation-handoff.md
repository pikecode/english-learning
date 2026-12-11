# 对话承接文档：上海中考英语学习应用

更新时间：2026-12-11。用途：迁移到本项目的新对话窗口，承接产品背景、用户反馈、代码状态和部署上下文。

**先读结论：线上已部署并完成公网验收 `20261211-games-v1`（在统一初三闯关首屏、「我的进步」成就战报、即时解锁弹层与轻音效、词卡 30 秒听音快检和动态换卷小模考基础上，新增借鉴 `Game-Anything`「活动优先 + 失败即内容」思想的两款按需懒加载情景微玩法：《词形拼装工坊》直连 100 道词形转换、《校园情报核对官》直连 4 段真实 Heart 女声校园广播）。本地 ARM64 容器、Impeccable 机械设计检查（0 告警）与公网 HTTPS 定向验证全部通过。技术与性能检查通过不代表所有学习路径已获真实学生长期试学验证。**

## 1. 新窗口如何开始

在项目目录打开新对话，把以下文字作为第一条消息：

```text
请先完整阅读 docs/conversation-handoff.md，再阅读 docs/product-experience-reset.md 和 AGENTS.md，承接这个项目的上下文。
如果本次任务涉及发布，必须再阅读 docs/release-runbook.md，并按其中步骤执行。
项目路径：/Users/ompeak/work/peak/worknas/english-learning。
请先核对工作区与线上/本地版本差异，不要重置未提交代码，不要把旧部署包用于新代码，也不要自动部署。
当前重点是：用户仍认为交互乱、没有重点、不吸引初中生。先依据文档和实际完整流程定位问题，再继续推进；不要再通过不断加模块、换海报、换标题来宣布产品已完善。
```

这份文件是截至更新时间的快照。之后发生的新指令和实际文件/运行状态优先；继续工作后应维护本文件的关键状态，而不是只追加互相矛盾的历史说明。

## 2. 项目与运行位置

| 项目 | 当前记录 |
| --- | --- |
| 项目根目录 | `/Users/ompeak/work/peak/worknas/english-learning` |
| 原工作区父目录 | `/Users/ompeak/work/peak/worknas` |
| 本地开发预览 | http://localhost:3100 ，此前持续运行；换窗口后先检查是否仍在运行 |
| 线上地址 | https://english.ompeak.com |
| 最新线上版本 | `20261211-games-v1`，已激活并完成公网定向验证 |
| 最新本地版本 | 与 `20261211-games-v1` 一致（含《词形拼装工坊》《校园情报核对官》双情景微玩法、即时解锁庆祝弹层与轻音效、词卡 30 秒听音快检、动态换题三档小模考、统一初三闯关首屏与「我的进步」成长战报） |
| Git | `main` 分支已与 `origin/main` 同步，含完整上线与公网验收证据 |

**未提交文件是本项目的真实工作成果。不要执行reset/clean或覆盖还原来“整理环境”。** 用户历史上要求过commit，但之后多轮修改尚未提交；不要误认为工作区只包含最近一轮。

## 3. 用户真正想做什么

面向上海初中生，主要目标是中考英语，不要求按某个教材组织。希望学生通过轻松、较快的学习，逐步掌握需要的知识与能力。

核心要求：

- 很多学生基础弱，单词不认识，不能一上来就让他们独立做题。
- 词汇要放进句子或小短文，能听、跟读、背诵，再应用。
- 不强迫人人从最基础学起；允许选择薄弱点，尊重已有基础，利用真实记录推荐。
- 知道今天学什么、预计学多久、自己已会什么、还差什么；但不要让学生先读懂复杂规划系统。
- 有独立账号、学习记录、进度同步，不能共用或串用不同学生的数据。
- 手机访问和触控操作优先；选择答案不要再多一次无必要的确认。
- 积分、即时反馈、成就感要看得见；求助不受惩罚，答错仍有下一步。
- 对游戏机制的期待包括反馈、期待、自主选择和身份认同；用户早期提到不确定奖励仅供参考，不意味着必须做随机抽奖。
- 英语声音要自然，明确选过 **Heart女声**；现有音频已部署，不要退回难听的默认浏览器发音。
- 产品规划与实施一起维护文档，先本地体验与检查，再部署。

不能许诺“几周掌握整个初中英语”或保证提分。当前资源并不等于全科、全年考试完整覆盖。

## 4. 最重要的产品反馈：尚未解决

用户多次反馈：

- 页面信息、文字和模块太多，干扰学习。
- 入口难找；做完当天安排后没有下一步。
- 积分被藏起来，无法激励。
- 学习枯燥，缺少主动继续的兴趣。
- 海报/插画加上去后，仍然不像面向初中生的成熟产品。
- “你不是一个专业的产品”“如果从头设计，你会这样设计吗？”
- **最新一次反馈：交互还是乱、没有重点，找不到吸引之处。**

此前已明确承认的问题是：一直响应局部反馈，改入口、删字、加海报和积分，缺少先设计好完整学习体验的过程。不能把所有初中生偏好假定成卡通、游戏、排行榜；没有真实学生试学证据。

已同意的改进方法：先明确页面结构、学习主线和模块取舍，做可操作的端到端本地原型，评审完整路径，再推进实施/上线。不要每次只换文案或皮肤，又宣布“专业设计已完成”。

## 5. 线上现在是什么

2026-11-26 更新：当前线上为`20261126-focus-v1`，已包含第6节三导航与通知直接开练原型。证据位于`deploy/releases/20261126-focus-v1/`。四项本地生产浏览器回归、真实账号及5141段音频/性能预算通过；公网完整路径、通知课程、真实账号保存/A-B隔离/空本机恢复/Range206通过。无SQL迁移，仅更新app。以下campus为历史版本。

`20261125-campus`包含：

- 默认“社团开放日”校园海报，直接进入挑战。
- 美术社团引导任务与公园志愿者自行尝试任务。
- 小林对话、通知时间日历、提示纠正、活动记录卡。
- 首页累计成长点与保存后奖励回执。
- 原学习计划可展开，更多内可进入路线、设置和自选练习。
- 活动卡当时在“我的进步”回看。

对应发布证据：

- `deploy/releases/20261125-campus/release-evidence.json`
- `deploy/releases/20261125-campus/source-hashes.json`
- `tmp/browser/campus-release-status.json`
- `tmp/campus-nas-proof.log`

这些是**发布时的快照**。当前src已经变化，不应声称线上包含后续本地原型。

## 6. 当前原型（已随20261126-focus-v1上线）

### 6.1 主线重构原型

产品文档：`docs/product-experience-reset.md`。

- 三个固定一级入口：**今天学、我的进步、我的收藏**。
- 今天学直接展示按既有偏好/记录安排的任务，不再把校园海报和学习计划并排作为两套系统。
- 设置中保留时间、重点、人工选词卡/短文和专项练习；不重置已有偏好。
- 进步默认展示已练领域、独立/帮助/待巩固记录；完整范围、旧专项、备份等收进详情。
- 收藏独立回看活动卡。
- 学习中收起主导航；退出后恢复。

### 6.2 最新焦点修改

在用户继续认为没有重点后，本地通知样板又进行了收敛：

- 首页标题：**“活动改到几点了？”**
- 展示原定 `4:00 → 几点？`，主按钮“听通知，找时间”。
- 点击后直接进入可播放、可选时间的题目，撤掉必经的说明页。
- 当前课程阶段为 `guided / check / result`，不再有`prepare`。
- 前段是“一起试 · 1/2”，始终按辅助记录；后段“自己试 · 2/2”保留真实完整播放/明确文字帮助门槛。
- 理解帮助在需要时展开，错答可提示纠正，原错答不改写。
- 未作答时不叠加大插画；播放按钮为主要动作。
- 结果页保留活动卡、累计积分和完成操作；细节按需展开。

**这仍是待评审假设，用户没有说满意。** 当前深度样板只有通知时间；词汇、语法等仍沿用既有内容，不能说整个应用已统一为完整课程。

已有账号若学习重点不是通知时间，不会自动变成该样板。体验完整样板需从“学习设置→调整时间与重点”选择通知时间变化。不要为了展示原型强行覆盖用户偏好。

## 7. 知识、学习事实与奖励边界

已有主要资源约1619张词卡（1600主表+19补充）、51个语法微课/306题、短文/听记/阅读/整句/写作等。准确数量以当前内容检查和覆盖矩阵为准。

- `docs/coverage-matrix.md`：覆盖与缺口。
- `docs/exam-direction-review.md`：此前查过2026相关依据；尚未取得完整2027原始结构依据，不得编造变化、分值或年度完整词表。
- 当前“首轮工作量情景”不是全科掌握日期，词汇与语法不能相加成一个总掌握百分比。
- 六题诊断只是六个抽样点；通过可暂缓对应讲解，不写掌握等级，后续错误/帮助会撤销该线索。
- 同一道通知隔日复测不等于换新材料迁移。

通知样板标准内容：

| 情境 | 正确时间 | 现有题目ID |
| --- | --- | --- |
| 美术社团改时 | 4:30 | `listen-art-time` |
| 公园志愿活动 | 9:20 | `listen-volunteer-time` |

时间来自题库答案，不另造音频或答案。音频为现有Heart资源。

学习数据沿用现有存储与同步，例如`english-learning-v1`、`english-skills-v1`、`english-wordbank-v1`、`english-passages-v1`、`english-sentences-v1`。通知阶段使用既有`roundId`前缀`notice-time-v1:guided:`与`notice-time-v1:check:`。目前改动没有SQL迁移。

关键约束：

- 保存成功后才显示奖励回执；失败不能给出成功/积分增加的假象。
- 提示纠正只改变本页日历展示，不覆盖原错答，不另造独立通过记录。
- 点数规则`growth-v1`按已有事实复算，没有新积分表：同目标同日尝试2点，核对通过最多3点，重复不叠加，求助不扣点。
- 页面显示的是**累计**成长点，不要当作本次新增。
- 活动卡从已保存的有效通知检查记录派生；区分参与、协助完成、独立挑战，不另加收藏积分，不代表长期掌握。
- 损坏记录要保留并提示，不能悄悄当成0进度；身份变化/恢复必须重读。

## 8. 代码与技术架构

Next.js 16 App Router、React、TypeScript、Better Auth、PostgreSQL；浏览器本地学习事实、部分IndexedDB事务存储与账号备份同步并存。不要把同步简单理解为只有localStorage。

开始修改前读项目`AGENTS.md`。它要求读安装包内相关Next文档，不能照旧版本记忆操作：`node_modules/next/dist/docs/`。

关键文件：

| 文件 | 作用 |
| --- | --- |
| `src/app/page.tsx` | 精简后的主页面协调层（三导航、按需懒加载各学习视图、账号与同步协调） |
| `src/components/grammar-workspace.tsx` | 从 `page.tsx` 拆出的独立语法专项练习与诊断工作区（含前台计时、断点锁与事务保存） |
| `src/components/progress-details-drawer.tsx` | 从 `page.tsx` 拆出的按需加载进步详情抽屉（含总览、词卡进度、知识地图、历史回顾与备份） |
| `src/components/passage-learning.tsx` | 精简后的短文课程协调层，配合 `passage-selector` / `passage-word-stage` / `passage-sentence-stage` / `passage-transfer-check` / `passage-goal-panel` 五个子组件 |
| `src/components/skills-training.tsx` | 精简后的综合能力训练协调层，配合 `skills-overview` / `skills-listening-stage` / `skills-reading-stage` / `skills-writing-stage` 并按需懒加载各类训练视图 |
| `src/modules/learning/word-bank-meta.ts` | 轻量词库索引与严格校验模块（依赖 53KB `word-bank-index.json`，避免首页打入 1.7MB 完整词库） |
| `src/app/globals.css` | 多轮样式叠加，需谨慎处理优先级；最新原型样式在尾部 |
| `src/components/student-navigation.tsx` | 三入口固定导航 |
| `src/components/daily-plan.tsx` | 当天任务、时长/重点、通知状态与进入动作 |
| `src/components/notice-time-course.tsx` | 当前通知完整学习流程与保存/播放控制 |
| `src/components/notice-mission-scene.tsx` | 现有SVG场景/日历，当前不在未作答页堆叠 |
| `src/components/learning-goals.tsx` | 进步概览及详细证据；simple模式用于新原型 |
| `src/components/campus-collection.tsx` | 活动卡展示及派生读取 |
| `src/components/growth-progress.tsx` | 累计积分、简短奖励回执与规则 |
| `src/modules/storage/growth-reader.ts` | 从已提交事实读取积分，含事务与身份保护 |
| `src/modules/learning/notice-time-course.ts` | 内容映射、进度、续学和24小时复测 |
| `src/modules/learning/daily-plan.ts` | 任务安排规则 |
| `src/modules/learning/curriculum.ts` | 诊断线索、语法推荐与前置关系 |
| `src/components/learning-entrance.tsx` | 真实登录、主动体验、身份关联入口 |
| `src/components/learning-sync.tsx` | 备份同步及冲突/离线提示 |

进步组件和整体路线已使用dynamic按需加载，原因是首屏资源预算很紧，不要随意改回首页静态加载。

## 9. 验证现状与正确用法

常规命令：

```sh
npm run typecheck
npm run check:learning
npm run check:content
npm run build
```

本地开发通常为`npm run dev -- --port 3100`。先查服务，不要重复启动或覆盖本地环境；本地应用配置在忽略文件`.env.local`，不要在对话输出它。

最新原型相关浏览器检查（运行前确保localhost:3100可用）：

```sh
node scripts/browser/student-journey.mjs
node scripts/browser/student-prototype-states.mjs
node scripts/browser/notice-time-course.mjs
node scripts/browser/account-entry.mjs
```

- `student-journey`：Chrome/WebKit，320/390/1440；320用实际音频结束验证独立作答，其他尺寸覆盖求助、错答原事实、积分和收藏恢复。
- `student-prototype-states`：既有语法偏好、知识点直达、键盘导航、损坏保护、真实到期复测。
- `notice-time-course`：真实播放、失败原子重试、辅助标记、身份/恢复保护。
- `account-entry`：真实注册、明确关联、登录恢复、退出和离线身份。

最新相关证据：`tmp/focus-challenge-*.log`、`tmp/browser/student-journey-result.json`、`tmp/browser/student-prototype-states-result.json`、`tmp/browser/student-prototype-status.json`。

性能：2026-12-10 本地架构拆包与死样式清理后（词库索引拆离 + 非首屏组件 `next/dynamic` 按需加载 + 清理 31 个废弃 CSS 类），正式脚本 `npm run check:performance` 已适配当前入口并通过：首屏传输降至 **288,421 字节**（原 506,882 字节，-43.1%）、解压降至 **960,526 字节**（原 2,089,885 字节，-54.0%）；390/320 模拟弱网就绪降至 **1,937 / 1,939 ms**（能力课）与 **1,937 / 1,941 ms**（词卡），远低于 512 KiB / 2 MiB 预算。仍是模拟，非实体手机实测。正式命令：

```sh
LEARNING_TEST_COURSE_DEFAULT=1 npm run check:performance
npm run check:performance
```

**注意测试债务：**

- 全套浏览器脚本没有随每轮重跑；许多旧脚本还期待旧海报/旧导航/更多入口或旧prepare阶段。
- `npm run check:browser`不能被描述为当前全绿；后续定稿需系统更新受影响的旧选择器与入口断言，不能简单删掉失败检查。
- 既有`npm run check:performance`仍含旧入口假设，最新原型使用上述临时版本；后续应整理进正式脚本。
- `scripts/browser/lib/experience-fixture.mjs`会为老测试展开菜单/自选内容；新原型测试会关闭它。不要把人工展开的旧测试状态当成默认首屏。
- `tmp/`被Git忽略，迁移到另一台机器时不保证存在。正式代码与设计文档在项目中，临时证据/脚本缺失时应依据当前UI重建，不能宣称旧验证仍覆盖新源码。
- 运行回归时冻结src与scripts，完成后再改；失败保留原日志，说明是实现错误还是旧流程断言。

## 10. 部署与凭据：已有授权及操作边界

**实际发布请按[发布操作手册](release-runbook.md)执行。** 手册包含缓存准备、ARM64构建、新发布包生成、本地生产验证、scp -O上传、安全激活、公网检查及回退代码。本节是背景，不能替代操作步骤。

用户已明确授权部署，并授权使用项目`.env`里的NAS密码代为执行，不需要每次让用户跑sudo脚本。**本文不含任何密码。**

| 项目 | 记录 |
| --- | --- |
| NAS | `192.168.31.46`（旧地址 `192.168.31.48` 作为严格主机校验 `HostKeyAlias`），用户`peak`，ARM64/aarch64 |
| SSH密钥 | `~/.ssh/ugreen_peak_ed25519` |
| NAS目录 | `/volume1/docker/english-learning` |
| 当前release标记 | NAS根目录的`current-release` |
| app | loopback3130，Docker Compose |
| 云服务器 | `47.92.236.28`，此前SSH别名`solecare`；nginx/TLS、frps经NAS隧道转发 |
| 公开域名 | `english.ompeak.com` |
| 本地生产检查 | `english-release-check`项目，app端口3131；数据库保留 |

凭据安全与特殊情况：

- 项目`.env`此前是**单行原始NAS密码**，不是标准dotenv。不要cat、source、打印、插值进命令参数，或上传/提交。
- `deploy/activate-with-local-secret.py`兼容单行密码/命名字段，使用现有SSH密钥，密码仅经stdin交给sudo，并对日志脱敏。
- 激活形式：`python3 deploy/activate-with-local-secret.py --release 新版本名`。**不要为了检查状态重复激活线上当前版本。**
- `.env*`和镜像归档被Git忽略；Dockerfile/`.dockerignore`采用白名单，不能把凭据打进镜像。
- NAS经常关闭SSH，连接拒绝时让用户开启SSH即可；开启后由助手继续，不再要求手动执行部署脚本。
- NAS的SFTP传输曾不支持绝对路径；实际成功方式是`scp -O -i ~/.ssh/ugreen_peak_ed25519 ...`。

上次成功发布：

- 发布目录：`deploy/releases/20261125-campus/`。
- 镜像：`english-learning:20261125-campus`。
- 归档配置摘要：`sha256:045ef6e4dbc7f29acb1859e399ddef1608536abb8bd345eb7194dfacbacf86d0`。
- 数据库备份：`before-campus-20261125-143700.dump`，30313字节。
- 配置备份：`compose-before-campus-20261125-143700.yaml`，2013字节。
- 7项ARM64定向生产回归、实际账号隔离/恢复及4项公网定向验收通过；5135音频摘要和Range206验证通过。不是全套回归。
- 数据库和隧道未重启，无SQL迁移。

下次发布必须注意：

1. 当前本地代码比线上新，先完成原型评审及相关验证；用户这次要的是承接文档，不是再次部署。
2. 重新构建ARM64镜像，先在本地生产容器验证，校验音频/身份/备份恢复/资源预算。
3. 重新导出、计算归档SHA及manifest配置摘要。Docker Desktop的index ID不一定等于NAS Engine镜像`.Id`，不能直接拿两者比较；应核对归档Config摘要与rootfs diff_ids。
4. 新建发布目录与脚本，不复用旧归档冒充新版本。旧campus激活脚本只接受特定前版本，更新时检查兼容范围。
5. 使用发布锁，激活前pg_dump备份及pg_restore列表核验、配置备份，仅更新app，健康及全部音频核验，失败恢复旧compose。
6. 激活后核对NAS版本/镜像与公网完整路径、实际账号同步/恢复，再更新发布证据和文档。不要只见容器healthy就宣布完成。

## 11. 用户协作偏好

- 已多次要求自主推进，例行可逆开发不必不断征询确认；确实依赖SSH开启等外部操作时，说明具体原因和最小配合项。
- 用户不喜欢一直开发不完、不断换皮却没有成熟结果。明确一轮交付边界、哪些真正改善、哪些仍不成立。
- 变化要在实际默认入口可见，不能只藏在更多，再让用户自己找。
- 本地和线上必须说清楚；用户以前多次因看不到变化而不满。
- 不用“专业”“已完善”“更有趣”等词替代真实验证。产品是否吸引学生仍需试用，不要将浏览器检查当作学生认可。
- 不发送邮件/消息，不创建外部发布或新服务；现有NAS部署方式继续沿用。

## 12. 下一步应如何承接

本次任务只整理承接资料，不继续加功能或上线。新窗口接手后：

1. 核对工作区、当前运行页面与本文件，读取最新产品文档。
2. 重走用户当前偏好下的默认入口，必要时明确区分通知样板与其他领域；不要只演示新用户/新账号的理想流程。
3. 面对“乱、无重点、不吸引”，先定位一个具体阻力并提出可检验的改变，避免再次全面重做颜色/标题/海报后宣称解决。
4. 如果继续开发，优先保证一个端到端单元清楚、做得下去、能感到能力变化；不盲目扩主题或复杂游戏机制。
5. 原型评审后再整理正式测试入口、清理累积样式和旧脚本、扩大必要回归，随后按用户要求部署。

## 13. 文档阅读顺序

1. 本文：当前事实与对话承接。
2. `docs/product-experience-reset.md`：当前产品主线、取舍、最新焦点修正。
3. `docs/personal-learning-route.md`：多轮路线/校园样板/积分的设计历史与边界。
4. `docs/coverage-matrix.md`、`docs/exam-direction-review.md`：内容覆盖及考试依据。
5. `docs/overall-learning-route.md`：个人缺口、诊断与工作量情景。
6. `docs/nas-deployment-plan.md`及最新release-evidence：部署。
7. `docs/development-status.md`、`docs/acceptance-status.md`：当前顶部记录及历史证据。

历史文档经多轮追加，会同时出现“待SSH”“未部署”“已上线”。请按版本/时间和发布证据判断；不能只搜到一句“已完成”就当成最新状态。
