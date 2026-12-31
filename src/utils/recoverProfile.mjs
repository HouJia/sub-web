// 私有部署只提供加密的订阅地址。用户输入均留在浏览器内存。
const bytes = new TextEncoder()
const from64 = s => Uint8Array.from(atob(s), x => x.charCodeAt(0))
const to64 = b => btoa(String.fromCharCode(...new Uint8Array(b)))

async function key(source, home, salt) {
  const sub = new URL(source.trim())
  const proxy = new URL(home.trim())
  if (sub.protocol !== 'https:' || proxy.protocol !== 'socks5:' || !proxy.port ||
    !proxy.username || !proxy.password || proxy.search || !proxy.hostname) throw Error('input')
  sub.hash = ''
  const value = JSON.stringify([sub.href, proxy.hostname.toLowerCase(), Number(proxy.port),
    decodeURIComponent(proxy.username), decodeURIComponent(proxy.password)])
  const material = await crypto.subtle.importKey('raw', bytes.encode(value), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-256' },
    material, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt'])
}
function checked(link) {
  const u = new URL(link)
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash ||
      !/^\/terminal-profile\/[a-zA-Z0-9_-]{43}\.yaml$/.test(u.pathname)) throw Error('url')
  return u.href
}
export async function seal(source, home, link) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({name:'AES-GCM',iv}, await key(source,home,salt),bytes.encode(checked(link)))
  return {salt:to64(salt),iv:to64(iv),data:to64(data)}
}
export async function recover(source, home, record) {
  const data = await crypto.subtle.decrypt({name:'AES-GCM',iv:from64(record.iv)},
    await key(source,home,from64(record.salt)),from64(record.data))
  return checked(new TextDecoder().decode(data))
}
