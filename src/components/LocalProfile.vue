<template>
  <details class="local-profile">
    <summary>本机生成 Clash 配置（可选家庭旁路由）</summary>
    <p>选择自己信任的转换结果 YAML。家庭入口只在本页内存处理，不进入转换链接。下载文件含凭据，请私密保存。</p>
    <input type="file" accept=".yaml,.yml" aria-label="本机配置文件" @change="file = $event.target.files[0]" />
    <el-input v-model="home" type="password" autocomplete="off" placeholder="可选家庭 SOCKS5 链接" />
    <el-button :disabled="!file" @click="download">生成本地文件</el-button>
    <section v-if="enabled">
      <h4>私有订阅</h4>
      <p>在上方转换新节点，选择下载的 Clash YAML，或粘贴本站生成的转换链接。可选填家庭入口。发布会将成品保存在本站，持有新链接的人能读取其中的凭据。规则变动后请重新生成。</p>
      <el-input v-model="source" type="password" autocomplete="off" placeholder="本站转换链接（和文件二选一）" />
      <el-input v-model="admin" type="password" autocomplete="off" placeholder="原终端订阅链接（用于验证发布权限）" />
      <el-button :disabled="busy || !admin || (Boolean(file) === Boolean(source))" @click="publish">生成私有订阅</el-button>
      <el-input v-model="link" type="password" autocomplete="off" placeholder="新订阅链接或待撤销的链接" />
      <el-button :disabled="!link" @click="copy">复制新订阅</el-button>
      <el-button :disabled="busy || !link || !admin" @click="revoke">撤销此链接</el-button>
    </section>
    <p role="status">{{ note }}</p>
  </details>
</template>
<script>
import { copyText } from '@/utils/clipboard.js'
import { composeProfile } from '@/utils/localProfile.mjs'
export default {
  data: () => ({ enabled: window.isSecureContext && window.__SUB_WEB_CONFIG__?.PUBLISH, admin: '', busy: false, source: '', link: '', file: null, home: '', note: '' }),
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
          if (u.origin !== location.origin || !u.pathname.endsWith('/sub') || u.username || u.password) throw Error()
          const r = await fetch(u, { redirect: 'error', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
          if (!r.ok) throw Error()
          text = await r.text()
        }
        const body = composeProfile(text, this.home)
        const r = await fetch('/subw/profiles/v1/', { method: 'POST', redirect: 'error', headers: { ...headers, 'Content-Type': 'application/octet-stream' }, body })
        if (r.status !== 201) throw Error()
        const id = await r.text()
        if (!/^[A-Za-z0-9_-]{43}\.yaml$/.test(id)) throw Error()
        this.link = location.origin + '/subw/profiles/v1/' + id
        this.source = this.home = ''
        this.note = '已发布。复制到客户端私密保存。撤销时需要这条链接。'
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
        if (this.file.size > 4000000) throw new Error('size')
        const body = composeProfile(await this.file.text(), this.home)
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([body], { type: 'application/yaml' }))
        a.download = 'terminal.yaml'
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 1000)
        this.home = ''
        this.note = '已生成。其余流量选择 PASS 时继续匹配公共规则。'
      } catch {
        this.note = '生成失败。请检查 YAML、家庭地址和文件大小。家庭模式要求新版模板，且已有组不能自动纳入所有节点。'
      }
    }
  }
}
</script>
<style scoped>
.local-profile { margin: 16px 0; line-height: 1.6; text-align: left; }
.local-profile summary { cursor: pointer; font-weight: 600; }
.local-profile input { max-width: 100%; }
.local-profile .el-input { margin: 12px 0; }
</style>
