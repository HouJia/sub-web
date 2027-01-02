# 自建订阅转换前端

推送前通过项目 Node 24、Yarn 1、Playwright Chromium 和 Docker 执行 bash deploy/nas/preflight.sh。与流水线共用检查入口。先运行静态检查、单测和生产构建、浏览器回归，再验证 amd64 镜像、Nginx 语法、同源转发及私有服务隔离。

使用 Node 24 和 Yarn 1。安装依赖后执行 node --test tests/*.mjs、yarn build、yarn test:e2e。Docker 默认 /subw/ 路径，配置脚本由容器生成。普通转换默认同源 /subapi，普通模式仅生成和解析完整链接，上传需要另配可信接口。禁止将敏感订阅交给第三方服务。普通链接可被反向代理记录。

Subweb 提供界面。私有部署启用 SUBWEB_PROFILES=true 后，默认基础模式和精简版。主框接收订阅地址、节点分享链接或已登记简称，普通 SOCKS5 与家庭入口分开。两个 Clash 版本都可以加入家庭入口。使用已登记的节点源或账号简称。每款应用独立生成地址，重新下载即可更新。在私有部署选择编辑短链，粘贴本站短链即可读取、预览和更新原址。短链同时授予下载和编辑权限，务必私下保存。新来源的首次登记仍由维护者授权。变更输入会取消预览。Anywhere 另行导入节点和路由，Everywhere 按内核选择输出。

运行 bash deploy/nas/deploy-to-qnap.sh 只传送候选，不替换线上容器。先指定 NAS_HOST 与 DOCKER_REMOTE，在独立回环端口测试子路径、版本、默认后端和凭据存储，再按部署授权决定切换。失败保留原容器。

## 前端与网关的职责

[上游 Subweb](https://github.com/CareyWang/sub-web) 提供表单和订阅链接生成界面，转换由 [SubConverter](https://github.com/tindy2013/subconverter) 执行。本仓前端只收集输入、请求登记、展示链接。随前端部署的 Nginx 是独立的网关职责，见 [路由表](nginx.subw.conf)。

- /subw/ 提供页面。/subapi/sub 和版本接口转发到转换器的 25500 端口。
- /subapi/profiles/v1/ 由外层网关直接转发至转换器 18531。前端只提交输入与显示地址。Loon 和 Egern 可在设备上唤起应用。Quantumult X 在配置文件中粘贴地址。
- /terminal-profile/ 由外层网关提供静态成品，发布者是终端配置维护工具。禁止在前端存放个人订阅、节点清单或静态成品。

迁移时核验客户端实际刷新、旧路径关闭和日志脱敏。不要通过外部跳转服务转发私有链接。

## 来源与发布

upstreams.json 记录本轮固定来源。merge 项用 git merge-base --is-ancestor 复核，review 只表示功能对照。开发线 jace/dev，交付线 jace/main。只读更新来源后先比较历史，再建独立任务树集成。不得将上游自动发行流程当成本仓发布授权。

## 为私有部署配置自动授权

维护者用 Node 24 运行 `node docker/seal-profile.mjs`。标准输入是包含 source、home、link 的 JSON，分别是 HTTPS 节点订阅、带认证的 SOCKS5 地址和既有 HTTPS 终端订阅。仅支持已登记的终端模板。用受控程序通过管道传入，禁止写进命令历史或构建目录。将标准输出单独保存到私有位置，以只读方式挂载到 /etc/subweb/profile.json。未挂载时需要手动验证。不要将记录发布到公共站点。

只在可信 HTTPS 页面操作。旧订阅继续可用，家庭凭据不写入转换 URL。新组合保存在私有服务，链接持有人可读，撤销继续使用已授权的 DELETE 接口。

更新时间 2027-01-02 14:03:22 CST (UTC+8)

私有目录 accounts.json 按账号保存 source 和可选 home。订阅框输入已登记的简称即可生成，无需浏览器票据或 Cookie。空值不采用默认账号。两版均可选择家庭入口。知道简称的人可以生成含凭据的订阅，部署时请自行评估访问范围。
