# Voicebox英语音频能力核对

## 界面与Heart女声：已上线，公网验收通过（2026-11-24）

新版20261124-heart已可通过 https://english.ompeak.com 使用：首页突出今日主线，手机单列、电脑双列，页头成长点与完成回执更明显，学习默认Heart女声。无积分规则、学习记录格式或SQL迁移变更。

13项公网定向检查通过，包含Chrome/WebKit入口与手机布局、真实账号注册/关联/独立登录恢复/A-B隔离、离线同题成长点合并为3而非5、Secure/HttpOnly会话、每日/目标/写作、同步唤醒、试听播放及43段代表音频SHA-256匹配与Range206。上线前93模块完整本地生产回归通过，源码及音频摘要一致；公网并非重跑全部93模块。

最新用户激活后NAS SSH拒绝连接，版本标记、激活日志、全部5,135段目标容器校验结果和本次备份详情暂未读取确认；不将脚本设计视为这些步骤已完成的证明。公网健康、Heart资源与新界面已验证，无需重复激活。实体手机、逐条发音教学审核、真实学习效果及备份恢复仍单列。证据：tmp/browser/heart-release-status.json、heart-public-result.json及heart-public-*-result.json。先前待激活状态保留为历史。

2026-11-23依据本机Obsidian workflows/Voicebox使用与优化指南及2026-11-16运行记录核对。本机已有 /Users/ompeak/work/peak/voicebox 源码与独立Python环境，核对之初英语应用音频由macOS say Daniel、135词/分钟生成，当时尚未使用Voicebox。

原后端17493未运行；使用原独立环境、原数据目录启动后，health为healthy。models/status实时确认Kokoro、Qwen CustomVoice 1.7B、Qwen TTS 1.7B及Whisper Base已缓存，不代表都已加载或所有可选引擎可用。预设接口列出Kokoro英语女声Heart/Emma等，以及CustomVoice英语男声Ryan/Aiden。未修改Voicebox源码或全局生成设置，未使用个人克隆声音。另建ONNX环境与模型下载已停止，优先复用现有Voicebox。

后续音频改造：用现有课程原文制作英语试听（词、句、短文、缩写/数字边界），关闭personality改写，比较自然度、重音、尾音、读词准确性和音量；确认后离线批量生成、核对文本与音频摘要、替换静态资源再部署NAS。模型与生成服务不放在学生播放链路，不要求Mac常开。既有中文文博档案不直接作为英语教学默认音色。

用户试听后明确选择 Heart 女声。已补齐原 Voicebox 环境的英语 spaCy 模型及固定版本 af_heart 声音文件，复用 Kokoro 后端离线生成，未改用另一套 TTS 服务。Kokoro 此次实际在 CPU 上运行。

4,925 条不同文本全部生成成功，覆盖 5,135 处词、句、短文及听力通知音频；本地替换完成，原文件备份在 tmp/voicebox-batch/backup-2026-11-23T15-42-55-917Z。生成参数为英语、Heart、速度 1、固定模型版本、固定种子及既有音量归一化；24kHz 原始波形编码为 44.1kHz 单声道 AAC，不将重采样描述为音质提升。

文本、声音参数指纹、文件摘要和时长检查已通过。自动检查不能代替逐条发音教学审核，教学审核状态仍为 pending。短音频曾出现 Whisper 识别尾部幻觉，该识别结果未作为通过依据。线上仍使用上一发布版本，尚未部署本次变更。
