<template>
  <details v-if="enabled" class="local-profile">
    <summary>生成订阅链接 · 出门在外强化版 / 家庭日用版</summary>
    <p>新设备想继续用原来的链接？请用下方「找回原链接」。换节点或要创建独立链接时再用这里。</p>
    <label>1 选择版本
      <select v-model="edition" :disabled="busy" @change="home = ''">
        <option value="work">出门在外强化版</option>
        <option value="home">家庭日用版</option>
      </select>
    </label>
    <p>{{ edition === 'home' ? '家人和旁路由使用。按统一规则分流，无需家庭入口。' : '在公司或外出使用。含应用分组、双向纠偏和回家线路。' }}</p>
    <label>2 填写节点来源</label>
    <el-input v-model="source" type="password" autocomplete="off" placeholder="本站转换链接或 Mihomo 节点订阅 HTTPS 地址" />
    <label>也可选择节点 YAML 文件，和链接二选一
      <input type="file" accept=".yaml,.yml" aria-label="节点配置文件" @change="file = $event.target.files[0]" />
    </label>
    <el-input v-if="edition === 'work'" v-model="home" type="password" autocomplete="off" placeholder="家庭 SOCKS5 链接（强化版必填）" />
    <p>3 验证发布权限。粘贴已登记的原订阅链接，无需另设密码。原链接仅在本页用于计算凭证。</p>
    <el-input v-model="admin" type="password" autocomplete="off" placeholder="原终端订阅链接（可在下方找回）" />
    <p>节点来源及强化版家庭凭据保存在本站。持有新链接的人能读取配置，请私密保存。</p>
    <el-button type="primary" :disabled="busy || !admin || (edition === 'work' && !home.trim()) || (Boolean(file) === Boolean(source))" @click="publish">生成{{ edition === 'home' ? '家庭日用版' : '出门在外强化版' }}订阅链接</el-button>
    <el-input v-model="link" type="password" autocomplete="off" placeholder="新订阅链接或待撤销的链接" />
    <el-button :disabled="!link" @click="copy">复制新订阅</el-button>
    <el-button :disabled="busy || !link || !admin" @click="revoke">撤销此链接</el-button>
    <p role="status">{{ note }}</p>
  </details>
  <details class="local-file">
    <summary>高级 · 导出一次性 YAML 文件</summary>
    <p>仅供已有 Clash 配置、想离线导入的人使用。选择可信的 YAML，可选添加回家线路，再把下载文件导入客户端。文件含凭据，不上传、不自动更新，也不包含完整强化版策略。</p>
    <input type="file" accept=".yaml,.yml" aria-label="本机配置文件" @change="localFile = $event.target.files[0]" />
    <el-input v-model="localHome" type="password" autocomplete="off" placeholder="可选家庭 SOCKS5 链接" />
    <el-button :disabled="!localFile" @click="download">下载 YAML 文件</el-button>
    <p role="status">{{ fileNote }}</p>
  </details>
</template>
<script>
import { load, JSON_SCHEMA } from 'js-yaml'
import { copyText } from '@/utils/clipboard.js'
import { composeProfile } from '@/utils/localProfile.mjs'
export default {
  data: () => ({ localFile:null,localHome:'',fileNote:'',edition:'work', enabled: window.isSecureContext && window.__SUB_WEB_CONFIG__?.PUBLISH, admin: '', busy: false, source: '', link: '', file: null, home: '', note: '' }),
  methods: {
    async auth() {
      const u = new URL(this.admin.trim())
      if (!/^https:\/\/[^/]+\/terminal-profile\/[A-Za-z0-9_-]{43}\.yaml$/.test(u.href)) throw Error()
      const bytes = new TextEncoder().encode('subweb-publish-v1:' + u.href)
      const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
      return { Authorization: 'Bearer ' + Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') }
    },
    async publish() {
      this.busy = true
      this.note = ''
      try {
        const headers = await this.auth()
        let text
        if (this.file) {
          if (this.file.size > 4000000) throw Error()
          text = await this.file.text()
        } else {
          const u = new URL(this.source.trim())
          if (u.protocol !== 'https:' || u.username || u.password || u.hash) throw Error()
          if (u.origin === location.origin && u.pathname.endsWith('/sub')) {
            const r = await fetch(u, { redirect: 'error', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
            if (!r.ok) throw Error()
            text = await r.text()
          } else if (u.origin === location.origin) throw Error()
        }
        if (text?.length > 4000000) throw Error()
        const data = text === undefined ? null : load(text, { schema: JSON_SCHEMA })
        const sources = data ? Object.values(data['proxy-providers'] || {}).map(p => p.url) : [this.source.trim()]
        const nodes = data?.proxies || []
        if (!sources.length && !nodes.length) throw Error()
        const body = JSON.stringify({edition:this.edition,home:this.edition === 'work' ? this.home.trim() : '',sources,nodes})
        const r = await fetch('/subw/profiles/v1/', { method: 'POST', redirect: 'error', headers: { ...headers, 'Content-Type': 'application/json' }, body })
        if (r.status !== 201) throw Error()
        const id = await r.text()
        if (!/^[A-Za-z0-9_-]{43}\.yaml$/.test(id)) throw Error()
        this.link = location.origin + '/subw/profiles/v1/' + id
        this.source = this.home = ''
        this.note = '已发布。复制到客户端私密保存，刷新可获取已发布的新策略。撤销时需要这条链接。'
      } catch {
        this.note = '发布失败。核对原终端链接、本站转换结果、模板和服务状态。'
      } finally { this.busy = false }
    },
    async copy() {
      this.note = await copyText(this.link) ? '已复制，注意剪贴板隐私。' : '复制失败，请手动复制。'
    },
    async revoke() {
      if (!window.confirm('撤销后使用该链接的客户端无法再刷新，继续吗？')) return
      this.busy = true
      try {
        const u = new URL(this.link.trim())
        if (u.origin !== location.origin || !/^\/subw\/profiles\/v1\/[A-Za-z0-9_-]{43}\.yaml$/.test(u.pathname)) throw Error()
        const r = await fetch(u.pathname, { method: 'DELETE', redirect: 'error', headers: await this.auth() })
        if (r.status !== 204) throw Error()
        this.link = ''
        this.note = '已撤销。已下载的配置仍在设备上。'
      } catch { this.note = '撤销未确认，请检查原终端链接和待撤销地址。' } finally { this.busy = false }
    },
    async download() {
      try {
        if (this.localFile.size > 4000000) throw new Error('size')
        const body = composeProfile(await this.localFile.text(), this.localHome)
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([body], { type: 'application/yaml' }))
        a.download = 'terminal.yaml'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
        this.localHome = ''
        this.fileNote = '已生成。其余流量选择 PASS 时继续匹配公共规则。'
      } catch {
        this.fileNote = '生成失败。请检查 YAML、家庭地址和文件大小。家庭模式要求新版模板，且已有组不能自动纳入所有节点。'
      }
    }
  }
}
</script>
<style scoped>
.local-file, .local-profile { margin: 16px 0; line-height: 1.6; text-align: left; }
.local-file summary, .local-profile summary { cursor: pointer; font-weight: 600; }
.local-profile input { max-width: 100%; }
.local-file .el-input, .local-profile .el-input { margin: 12px 0; }
select { padding: 6px; border-radius: 4px; }
.local-profile input, .local-file input { max-width: 100%; }
</style>
