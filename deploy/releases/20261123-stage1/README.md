当前状态：20261123-stage1已激活且公网验收通过。以下激活命令仅作操作记录，无需重复执行。

# 成长点与写作版本统一发布

状态：本地88项完整生产回归通过，用户已要求部署；已上传NAS且目标侧校验通过，等待交互式sudo激活。

版本20261123-stage1，包含成长点、过程成就、写作保存后有限自检、修改入口和版本对照，以及手机48px选择框。无新学习键、快照格式或SQL迁移。

脚本仅接受当前goals或stage1版本，校验镜像后备份生产数据库和原Compose，只更新app；数据库和隧道保持运行。启动/健康失败恢复兼容的原应用配置，不覆盖生产数据库。激活后验证公网新功能、账号隔离/同步、原有每日目标及音频。

激活命令（仅上传且NAS校验通过后执行）：

```sh
ssh -t -i ~/.ssh/ugreen_peak_ed25519 peak@192.168.31.48 'sudo bash /volume1/docker/english-learning/releases/20261123-stage1/activate-update.sh'
```

证据见release-evidence.json。原growth候选不单独发布。

## Stage1已上线（2026-11-23）

20261123-stage1已在NAS激活并通过公网定向验收，入口 https://english.ompeak.com 。本轮交付成长点与私人过程成就、写作保存后有限自检、修改入口、历史版本对照及手机选择框优化。写作、成长、目标、每日安排通过Chrome/WebKit320px检查；真实A/B隔离、同账号双端离线合并（同题3点而非5点）、退出/重新载入、独立登录会话及音频Range206通过。上线前88项完整浏览器回归已在本地Linux ARM64生产镜像通过，源码摘要一致；公网为定向验收，不宣称公网重跑88项。

升级前备份before-stage1-20261123-180915.dump（16618字节）与compose-before-stage1-20261123-180915.yaml（2003字节）。用户完成交互式sudo激活，无需重复命令；无SQL迁移，数据库和隧道保持运行。证据：tmp/browser/stage1-release-status.json、stage1-public-result.json及stage1-public-*-result.json。先前本地候选、待上传或待激活记录为历史状态。实体手机、教学与实际学习效果、生产定期/异地备份恢复和整机重启恢复仍待分别验证。
