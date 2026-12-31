# 自建订阅转换前端

使用 Node 24 和 Yarn 1。安装依赖后执行 node --test tests/*.mjs、yarn build、yarn test:e2e。Docker 默认 /subw/ 路径，配置脚本由容器生成。普通转换默认同源 /subapi，短链与上传需要另配可信接口。禁止将敏感订阅交给第三方服务。普通链接可被反向代理记录。

使用自建转换器选择 config/houjia.local-template.ini，下载转换结果。展开「本机生成 Clash 配置」，选择可信 YAML，可选填家庭 SOCKS5 后生成本地文件。支持新版公共规则模板。已有组自动吸收所有节点时拒绝合成。新文件含凭据，不能公开。家庭入口不会写入普通转换链接。此入口生成静态文件，基础规则更新后需重新生成。

运行 bash deploy/nas/deploy-to-qnap.sh 只传送候选，不替换线上容器。先指定 NAS_HOST 与 DOCKER_REMOTE，在独立回环端口测试子路径、版本、默认后端和凭据存储，再按部署授权决定切换。失败保留原容器。

## 来源与发布

upstreams.json 记录本轮固定来源。merge 项用 git merge-base --is-ancestor 复核，review 只表示功能对照。开发线 jace/dev，交付线 jace/main。只读更新来源后先比较历史，再建独立任务树集成。不得将上游自动发行流程当成本仓发布授权。

更新时间 2027-01-01 03:14:44 CST (UTC+8)
