export async function homeSubscription(source, home, conversion, authorize, personal=false, edition='work', homeOnly=false,format='clash',includeHome=edition==='work', names=[]) {
  const cfg = window.__SUB_WEB_CONFIG__ || {}
  if (!window.isSecureContext || location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') throw Error('请通过本站 HTTPS 入口使用家庭 SOCKS5')
  const headers = {'Content-Type':'application/json'}
  if (home) {
    let u
    try { u = new URL(home) } catch { throw Error('请粘贴完整的 socks5:// 链接') }
    if (u.protocol !== 'socks5:' || !u.hostname || !Number(u.port) || u.hash || u.search || u.pathname && u.pathname !== '/') throw Error('请检查家庭 SOCKS5 的地址和端口')
  }
  if (!cfg.PUBLISH && !personal) throw Error('本站未启用私有发布，未发送家庭入口')
  const registered = personal || !names.some(Boolean) && /^https:\/\//i.test(source) && Boolean(home)
  if (registered) headers['X-Subconverter-Defaults']='1'
  const authenticate = async () => {
    const key = (await authorize()).trim()
    headers.Authorization = managementHeader(key)
    delete headers['X-Subconverter-Defaults']
  }
  if (!registered) await authenticate()
  const options = {redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'}
  const alias = personal && /^[a-z][a-z0-9_-]{1,31}$/i.test(source) ? source.toLowerCase() : ''
  const {sources, links} = splitSources(alias ? '' : source)
  if (homeOnly && (sources.length || links.length || (!home && !alias))) {
    throw Error('请仅填写家庭 SOCKS5 或已登记的账号')
  }
  const nodes = []
  const labels = names.some(Boolean) ? sources.map((url,i) => names[i] || '') : []
  const submit = () => fetch('/subapi/profiles/v1/',{...options,method:'POST',headers,
    body:JSON.stringify({sources,nodes,home,edition,alias,homeOnly,format,includeHome,links,labels})})
  let r = await submit()
  if (r.status === 403 && registered && !personal) {
    await authenticate()
    r = await submit()
  }
  if (personal && r.status === 403) throw Error('订阅链接格式不正确')
  if (r.status === 422) throw Error('请填写家庭 SOCKS5 或取消家庭节点选项')
  if (r.status !== 201) throw Error('发布失败，请检查来源名称、节点格式和家庭地址')
  const id = await r.text()
  const suffix = ['loon','quanx','shadowrocket','anywhere'].includes(format) ? 'conf' : ['singbox','xray'].includes(format) ? 'json' : 'yaml'
  if (!/^[A-Za-z0-9_-]{43}\.(?:yaml|conf|json)$/.test(id) || !id.endsWith('.'+suffix)) throw Error('发布结果异常')
  return location.origin+'/subapi/profiles/v1/'+id
}


export const nodeSchemes = Object.freeze([
  'ss', 'ssr', 'vmess', 'vless', 'trojan', 'hysteria2', 'hy2', 'tuic', 'anytls', 'socks', 'socks5'
])

export function splitSources(source) {
  const sources = []
  const links = []
  for (const item of source.split(/[|\n]/).map(x => x.trim()).filter(Boolean)) {
    const scheme = item.match(/^([a-z0-9]+):\/\//i)?.[1].toLowerCase()
    if (scheme === 'https') sources.push(item)
    else if (nodeSchemes.includes(scheme)) links.push(item)
    else throw Error('请检查订阅地址和节点协议')
  }
  return {sources, links}
}

export function managementHeader(value) {
  if (/^[A-Za-z0-9_-]{43}$/.test(value)) return 'Bearer ' + value
  if (value.length < 12 || value.length > 128 || /\s|:\/\//.test(value)) throw Error('请填写管理密钥或密码，不能使用订阅地址')
  const bytes = new TextEncoder().encode(value)
  return 'Password ' + btoa(String.fromCharCode(...bytes))
}
