import { createHash } from 'node:crypto'
import { isIP } from 'node:net'
import { dump } from 'js-yaml'

function requireValid(ok) {
  if (!ok) throw Error('invalid profile')
}

export function render(bundle, input) {
  const { edition, home, sources, nodes } = input
  requireValid(['work', 'home'].includes(edition) && (edition === 'work') === Boolean(home))
  const config = structuredClone(bundle[edition])
  const groups = config['proxy-groups']
  const providers = config['proxy-providers']
  const [base] = Object.keys(providers)
  requireValid(Object.keys(providers).length === 1 && Array.isArray(sources) && Array.isArray(nodes))
  requireValid(sources.length <= 20 && nodes.length <= 200 && (nodes.length || sources.length))
  const template = providers[base]
  const names = new Set([...groups.map(g => g.name),bundle.entry,'DIRECT','REJECT','PASS','GLOBAL','COMPATIBLE'])
  for (const node of nodes) {
    requireValid(typeof node.name === 'string' && node.name && !names.has(node.name) &&
      typeof node.server === 'string' && node.server && Number.isInteger(node.port) && node.port > 0 &&
      node.port <= 65535 && !node['dialer-proxy'] && !node['routing-mark'] && !node['interface-name'] &&
      /^(ss|ssr|vmess|vless|trojan|hysteria2?|tuic|anytls|socks5|http|snell|wireguard)$/.test(node.type))
    names.add(node.name)
  }
  const entries = [...new Set(sources)].map(url => {
    const u = new URL(url)
    requireValid(u.protocol === 'https:' && !u.username && !u.password && !u.hash && !/[\s\x00-\x1f]/.test(url))
    const key = createHash('sha256').update(url).digest('hex').slice(0,24)
    return { ...template, type:'http', url, path:'./providers/'+key+'.yaml' }
  })
  if (nodes.length) entries.push({ type:'inline', payload:nodes })
  config['proxy-providers'] = Object.fromEntries(entries.map((p,i) => ['订阅 · 节点 '+(i+1),p]))
  for (const group of groups) {
    if (home) requireValid(!group['include-all-proxies'] && !group['include-all'])
    if (group.use?.includes(base)) group.use = Object.keys(config['proxy-providers'])
    if (group.use && !group.proxies?.length) requireValid(group['empty-fallback'] === 'REJECT')
  }
  // 与转换器共用已核实的过滤条件。任一来源未知时保留动态组。
  const snapshots = sources.map(url=>bundle.inventory?.[createHash('sha256').update(url).digest('hex')])
  if (!nodes.length && snapshots.length && snapshots.every(Boolean)) {
    const empty = new Set(groups.filter(g=>g.use?.length && !g.proxies?.length && g.filter &&
      snapshots.every(s=>s[g.name]===g.filter)).map(g=>g.name))
    for (const name of empty) {
      if (config.rules.some(rule=>rule.includes(name)) ||
          groups.some(g=>g.type==='relay' && g.proxies?.includes(name))) empty.delete(name)
    }
    config['proxy-groups']=groups.filter(g=>!empty.has(g.name))
    for (const group of config['proxy-groups']) {
      if (!group.proxies?.some(name=>empty.has(name))) continue
      group.proxies=group.proxies.filter(name=>!empty.has(name))
      if (!group.proxies.length) {
        if (group.use?.length) {
          delete group.proxies
          group['empty-fallback']='REJECT'
        } else group.proxies=['REJECT']
      }
    }
  }
  if (home) {
    const u = new URL(home)
    const server = u.hostname.replace(/^\[|\]$/g,'')
    requireValid(u.protocol === 'socks5:' && Number(u.port)>0 && !u.search && (!u.pathname || u.pathname==='/') &&
      (isIP(server) || /^[a-z0-9.-]+$/i.test(server)))
    const entry = { name:bundle.entry,type:'socks5',server,port:Number(u.port),udp:true }
    if (u.username || u.password) Object.assign(entry,{ username:decodeURIComponent(u.username),password:decodeURIComponent(u.password) })
    config.proxies = [entry]
    config.rules.splice(bundle.at,0,isIP(server) === 6 ? 'IP-CIDR6,'+server+'/128,DIRECT,no-resolve' :
      isIP(server) ? 'IP-CIDR,'+server+'/32,DIRECT,no-resolve' : 'DOMAIN,'+server+',DIRECT')
  }
  return dump(config,{noRefs:true,lineWidth:-1})
}
