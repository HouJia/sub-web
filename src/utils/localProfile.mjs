import { load, dump, JSON_SCHEMA } from 'js-yaml'

// 只处理用户选择的本地配置。禁止将家庭入口加入已有的自动测速组。
export function composeProfile(text, uri = '') {
  if (text.length > 4000000) throw new Error('size')
  const c = load(text, { schema: JSON_SCHEMA })
  const groups = c?.['proxy-groups']
  if (!Array.isArray(groups) || !Array.isArray(c.rules) || !c.rules.every(x => typeof x === 'string') ||
    !c.rules.at(-1)?.startsWith('MATCH,') || c.rules.filter(x => x.startsWith('MATCH,')).length !== 1) throw new Error('rules')
  c.mode = 'rule'
  c['allow-lan'] = false
  for (const key of Object.keys(c)) {
    if (key.startsWith('external-controller') || key === 'secret') delete c[key]
  }
  if (!uri.trim()) return dump(c)
  const u = new URL(uri.trim())
  if (u.protocol !== 'socks5:' || !u.hostname || !Number(u.port) || u.search || (u.pathname && u.pathname !== '/')) throw new Error('socks')
  const home = '家庭 · 旁路由'
  const route = '系统 · 其余流量'
  const proxies = c.proxies || []
  if (!Array.isArray(proxies) || [...groups, ...proxies].some(g => [home, route].includes(g.name)) ||
    groups.some(g => g['include-all'] || g['include-all-proxies'])) throw new Error('unsafe group')
  const host = u.hostname.replace(/^\[|\]$/g, '')
  if (!/^[a-z0-9.:-]+$/i.test(host)) throw new Error('host')
  const node = {name:home,type:'socks5',server:host,port:Number(u.port),udp:true}
  if (u.username || u.password) {
    node.username = decodeURIComponent(u.username)
    node.password = decodeURIComponent(u.password)
  }
  const at = c.rules.findIndex(x => x.endsWith(',系统 · QUIC 控制'))
  if (at < 0 || !c.rules.slice(0, at).some(x => x.startsWith('PROCESS-NAME,Claude,'))) throw new Error('template')
  c.proxies = [...proxies,node]
  groups.unshift({name:route,type:'select',proxies:[home,'PASS']})
  c.rules.splice(at+1,0,'MATCH,'+route)
  const cidr = host.includes(':') ? 'IP-CIDR6,'+host+'/128' : /^\d+(\.\d+){3}$/.test(host) ? 'IP-CIDR,'+host+'/32' : ''
  c.rules.unshift(cidr ? cidr+',DIRECT,no-resolve' : 'DOMAIN,'+host+',DIRECT')
  return dump(c)
}
