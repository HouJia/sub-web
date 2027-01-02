# 自建订阅转换前端

使用 Node 24 和 Yarn 1。安装依赖后执行 node --test tests/*.mjs、yarn build、yarn test:e2e。Docker 默认 /subw/ 路径，配置脚本由容器生成。普通转换默认同源 /subapi，短链入口保持禁用，上传需要另配可信接口。禁止将敏感订阅交给第三方服务。普通链接可被反向代理记录。

Subweb 提供界面和请求转发。普通转换使用 /subapi，私有部署可启用 SUBWEB_PROFILES=true，将 /subw/profiles/v1/ 转发到同一私有网络内的 subconverter:18531。订阅服务保存输入，SubConverter 生成 YAML。详尽版使用统一模板，精简版增加家庭 SOCKS5。勾选「仅使用家庭 SOCKS5」时可以留空订阅链接，或用个人简称读取已登记的家庭入口。两个版本使用同一生成按钮，旧地址继续有效。

运行 bash deploy/nas/deploy-to-qnap.sh 只传送候选，不替换线上容器。先指定 NAS_HOST 与 DOCKER_REMOTE，在独立回环端口测试子路径、版本、默认后端和凭据存储，再按部署授权决定切换。失败保留原容器。

## 前端与网关的职责

[上游 Subweb](https://github.com/CareyWang/sub-web) 提供表单和订阅链接生成界面，转换由 [SubConverter](https://github.com/tindy2013/subconverter) 执行。本仓前端只收集输入、请求登记、展示链接。随前端部署的 Nginx 是独立的网关职责，见 [路由表](nginx.subw.conf)。

- /subw/ 提供页面。/subapi/sub 和版本接口转发到转换器的 25500 端口。
- /subw/profiles/v1/ 与 /profiles/v1/ 转发到转换器的 18531 端口。前端使用前者登记输入，客户端取回的是后端实时转换的结果。路径含 subw 不代表前端持有文件。
- /terminal-profile/ 由外层网关提供静态成品，发布者是终端配置维护工具。禁止在前端存放个人订阅、节点清单或静态成品。

迁移网关时先独立验证两种订阅的读写职责，再变更新链接的生成位置。旧链接需持续可用，切换后核对真实客户端刷新。

## 来源与发布

upstreams.json 记录本轮固定来源。merge 项用 git merge-base --is-ancestor 复核，review 只表示功能对照。开发线 jace/dev，交付线 jace/main。只读更新来源后先比较历史，再建独立任务树集成。不得将上游自动发行流程当成本仓发布授权。

## 为私有部署配置自动授权

维护者用 Node 24 运行 `node docker/seal-profile.mjs`。标准输入是包含 source、home、link 的 JSON，分别是 HTTPS 节点订阅、带认证的 SOCKS5 地址和既有 HTTPS 终端订阅。仅支持已登记的终端模板。用受控程序通过管道传入，禁止写进命令历史或构建目录。将标准输出单独保存到私有位置，以只读方式挂载到 /etc/subweb/profile.json。未挂载时需要手动验证。不要将记录发布到公共站点。

只在可信 HTTPS 页面操作。旧订阅继续可用，家庭凭据不写入转换 URL。新组合保存在私有服务，链接持有人可读，撤销继续使用已授权的 DELETE 接口。

更新时间 2027-01-02 12:47:26 CST (UTC+8)

私有目录 accounts.json 按账号保存 source 和可选 home。订阅框输入已登记的简称即可生成，无需浏览器票据或 Cookie。空值不采用默认账号。详尽版不含家庭入口，精简版可手填替换 SOCKS5。知道简称的人可以生成含凭据的订阅，部署时请自行评估访问范围。
