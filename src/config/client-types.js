// 客户端类型配置
export const CLIENT_TYPES = {
  Clash: "clash",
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

const common = ['clash', 'loon', 'quanx', 'egern', 'shadowrocket', 'mihomo', 'singbox', 'xray']
export const CLIENT_GROUPS = {
  常用: common,
  其他: Object.values(CLIENT_TYPES).filter(type => !common.includes(type))
}
export const profileFormat = type => type === 'mihomo' ? 'clash' : type
