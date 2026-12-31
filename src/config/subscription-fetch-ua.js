// list=true 拉取远程订阅时的 User-Agent（对应后端 ?ua=；留空则后端使用上游默认值）
export const SUBSCRIPTION_FETCH_UA_OPTIONS = [
  { label: "使用后端默认值", value: "" },
  { label: "ClashMeta", value: "ClashMeta" },
  { label: "Clash/1.0", value: "Clash/1.0" },
  { label: "mihomo", value: "mihomo" },
  { label: "clash.meta", value: "clash.meta" },
];
