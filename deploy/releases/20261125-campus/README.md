# 校园挑战发布 20261125-campus

状态：20261125-campus已上线，7项本地ARM64生产回归、真实账号检查及4项公网定向验收通过；无需重复激活。

默认首页校园海报、社团任务选择、小林对话、提示纠正、活动卡收藏、可见成长点，以及精简原学习计划/整体路线。组合练习入口会展开原计划。保持账号、学习记录、积分与Heart音频格式；无SQL迁移。

归档配置摘要、归档SHA256与源文件摘要见release-evidence.json、image.sha256、source-hashes.json。activate-update.sh仅接受当前20261124-course-fix或本版本，使用发布锁、数据库pg_dump及pg_restore列表检查、配置备份，仅更新app，检查健康和5135个音频摘要；失败恢复原compose。数据库及隧道不重启。

SSH开启后由本地忽略凭据经stdin激活，无需用户执行脚本；密码不放入发布包、参数或证据。激活命令由deploy/activate-with-local-secret.py执行。上传仅此文件夹的归档、校验、compose、激活脚本与音频核验文件。

验证范围是相关定向生产回归及真实账号隔离/恢复，不代表完整浏览器套件或真实学生效果验证。具体结果与部署状态以release-evidence.json为准。
