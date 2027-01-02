// 客户端类型配置
export const CLIENT_TYPES = {
  Clash: "clash",
  Anywhere: "anywhere",
  Surge: "surge&ver=4",
  QuantumultX: "quanx",
  Mellow: "mellow",
  Surfboard: "surfboard",
  Loon: "loon",
  Egern: "egern",
  Shadowrocket: "shadowrocket",
  "Everywhere · Mihomo": "mihomo",
  "Everywhere · sing-box": "singbox",
  "Everywhere · Xray": "xray",
  ss: "ss",
  ssd: "ssd",
  sssub: "sssub",
  ssr: "ssr",
  ClashR: "clashr",
  V2Ray: "v2ray",
  Trojan: "trojan",
  Surge3: "surge&ver=3",
};

const common = ['clash', 'anywhere', 'loon', 'quanx', 'egern', 'shadowrocket', 'mihomo', 'singbox', 'xray']
export const CLIENT_GROUPS = {
  常用: common,
  其他: Object.values(CLIENT_TYPES).filter(type => !common.includes(type))
}
export const profileFormat = type => type === 'mihomo' ? 'clash' : type


// 这里描述当前导出内容，应用自身支持的协议可能更多。
const clash = ['Mihomo', 'Clash YAML', 'VLESS、HY2、SOCKS5 等', 'OpenClash、ClashMac、Clash Verge、FlClash、ClashMi']
const mobile = ['HY2、SOCKS5、部分 VLESS', '完整配置，含策略组和分流规则']
export const clientDetails = {
  clash,
  anywhere: ['Anywhere 原生', '节点订阅', 'VLESS、HY2、SOCKS5 等', '路由单独导入 .arrs'],
  loon: ['Loon 原生', '配置文件', mobile[0], '适用 Loon 和 Loon Lite，含分流规则'],
  quanx: ['Quantumult X 原生', '配置文件', ...mobile],
  egern: ['Egern 原生', 'YAML', ...mobile],
  shadowrocket: ['Shadowrocket 原生', '节点订阅', 'VLESS、HY2 等', '家庭 SOCKS5 单独添加'],
  mihomo: ['Mihomo', 'Clash YAML', clash[2], 'Everywhere 的 Mihomo 内核'],
  singbox: ['sing-box', 'JSON', 'VLESS、HY2、SOCKS5', '虚拟网卡与分流规则'],
  xray: ['Xray-core', 'JSON', 'VLESS、HY2、SOCKS5', '本地 SOCKS 入站与分流规则'],
  'surge&ver=4': ['Surge 4', '配置文件', 'SS、VMess、Trojan 等', '按目标版本转换'],
  'surge&ver=3': ['Surge 3', '配置文件', 'SS、VMess 等', '按目标版本转换'],
  mellow: ['Mellow', '配置文件', 'VMess、SS 等', '按客户端能力转换'],
  surfboard: ['Surfboard', '配置文件', 'SS、VMess、Trojan 等', '按客户端能力转换'],
  ss: ['Shadowsocks', '节点订阅', 'SS', '仅导出节点'],
  ssd: ['Shadowsocks', 'SSD 订阅', 'SS', '仅导出节点'],
  sssub: ['Shadowsocks', 'JSON 订阅', 'SS', '仅导出节点'],
  ssr: ['ShadowsocksR', '节点订阅', 'SSR', '仅导出节点'],
  clashr: ['ClashR', 'YAML', 'SS、SSR、VMess 等', '按客户端能力转换'],
  v2ray: ['V2Ray', '节点订阅', 'VMess', '仅导出节点'],
  trojan: ['Trojan', '节点订阅', 'Trojan', '仅导出节点']
}

export function clientLabel(type) {
  const [engine, format, protocols] = clientDetails[type]
  return [engine, format, protocols].join(' · ')
}

export const publicTemplates = Object.freeze({
  quanx: 'https://gist.githubusercontent.com/HouJia/732a59a549af9436661ba7bfc3b8f63e/raw/QuantumultX.conf',
  loon: 'https://gist.githubusercontent.com/HouJia/41d03c2b556c789e81ed4e078412352e/raw/Loon.conf',
  egern: 'https://gist.githubusercontent.com/HouJia/11782542504efba6231ff7db0d0e432e/raw/Egern.yaml'
})
