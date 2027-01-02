import { recover } from './recoverProfile.mjs'
import { load, JSON_SCHEMA } from 'js-yaml'

export async function homeSubscription(source, home, conversion, authorize, personal=false, edition='work', homeOnly=false,format='clash',includeHome=edition==='work') {
  const cfg = window.__SUB_WEB_CONFIG__ || {}
  if (!window.isSecureContext || location.protocol !== 'https:' && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') throw Error('请通过本站 HTTPS 入口使用家庭 SOCKS5')
  const headers = {'Content-Type':'application/json'}
  if (home) {
    let u
    try { u = new URL(home) } catch { throw Error('请粘贴完整的 socks5:// 链接') }
    if (u.protocol !== 'socks5:' || !u.hostname || !Number(u.port) || u.search || u.pathname && u.pathname !== '/') throw Error('请检查家庭 SOCKS5 的地址和端口')
  }
  if (personal) headers['X-Subconverter-Defaults']='1'
  else {
    let key
    if (cfg.PRIVATE_PROFILE) {
      try { key = await recover(source,home,cfg.PRIVATE_PROFILE) } catch { /* 新组合需要私有发布权限 */ }
    }
    if (!cfg.PUBLISH) throw Error('本站未启用私有发布，未发送家庭入口')
    if (!key) key = (await authorize()).trim()
    if (!/^https:\/\/[^/]+\/terminal-profile\/[A-Za-z0-9_-]{43}\.yaml$/.test(key)) throw Error('验证未通过，请检查原订阅链接')
    const bytes = new TextEncoder().encode('subweb-publish-v1:' + key)
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
    const Authorization = 'Bearer ' + Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')
    headers.Authorization = Authorization
  }
  const options = {redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'}
  const alias = personal && /^[a-z][a-z0-9_-]{1,31}$/i.test(source) ? source.toLowerCase() : ''
  let sources = alias ? [] : source.split(/[|\n]/).map(x=>x.trim()).filter(Boolean)
  let nodes = []
  if (homeOnly && (edition !== 'work' || sources.length || (!home && !alias))) {
    throw Error('请仅填写家庭 SOCKS5 或已登记的账号')
  }
  if (!sources.every(x=>/^https:\/\//i.test(x))) {
    const url = new URL(conversion, location.href)
    if (url.origin !== location.origin || !url.pathname.endsWith('/sub') || url.username || url.password) throw Error('节点转换只支持本站后端')
    const r = await fetch(url,options)
    if (!r.ok) throw Error('节点转换失败')
    const text = await r.text()
    if (text.length > 4000000) throw Error('转换结果过大')
    const data = load(text,{schema:JSON_SCHEMA})
    sources = Object.values(data['proxy-providers'] || {}).map(p=>p.url)
    nodes = data.proxies || []
  }
  const r = await fetch('/subapi/profiles/v1/',{...options,method:'POST',headers,
    body:JSON.stringify({sources,nodes,home,edition,alias,homeOnly,format,includeHome})})
  if (personal && r.status === 403) throw Error('订阅链接格式不正确')
  if (r.status === 422) throw Error('请填写该用户的家庭 SOCKS5，或选择详尽版')
  if (r.status !== 201) throw Error('发布失败，请核对权限、订阅源与家庭入口')
  const id = await r.text()
  if (!/^[A-Za-z0-9_-]{43}\.(?:yaml|conf)$/.test(id) || id.endsWith('.conf') !== ['loon','quanx'].includes(format)) throw Error('发布结果异常')
  return location.origin+'/subapi/profiles/v1/'+id
}
