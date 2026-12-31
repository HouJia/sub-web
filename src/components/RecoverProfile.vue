<template>
  <details v-if="record" class="restore" @toggle="!$event.target.open && clear()">
    <summary>找回原链接 · 已登记的出门在外强化版</summary>
    <p>换机或重装时，填写当初登记的节点订阅和家庭 SOCKS5，找回同一条链接。这里无法创建新链接。输入留在本页，恢复后请将链接粘贴到自己的客户端。</p>
    <label>节点订阅<input v-model="source" type="password" autocomplete="off" /></label>
    <label>家庭 SOCKS5<input v-model="home" type="password" autocomplete="off" /></label>
    <el-button :disabled="!source || !home || busy" @click="restore">恢复并复制订阅链接</el-button>
    <p role="status">{{ note }}</p>
  </details>
</template>
<script>
import { recover } from '@/utils/recoverProfile.mjs'
export default {
  data: () => ({ record: window.__SUB_WEB_CONFIG__?.PRIVATE_PROFILE, source:'',home:'',note:'',busy:false,epoch:0 }),
  methods: {
    clear() { this.epoch++; this.home = this.source = this.note = '' },
    async restore() {
      const epoch = this.epoch
      this.busy = true
      try {
        if (!window.isSecureContext || !navigator.clipboard) throw Error('context')
        const link = await recover(this.source, this.home, this.record)
        if (epoch !== this.epoch) return
        await navigator.clipboard.writeText(link)
        this.note = '已复制。链接包含访问权限，请勿转发。'
      } catch {
        this.note = '未复制。请核对两条已登记链接、HTTPS 和剪贴板权限。'
      } finally {
        this.source = this.home = ''
        this.busy = false
      }
    }
  }
}
</script>
<style scoped>
.restore { margin:16px 0; text-align:left; }
.restore summary {cursor:pointer;font-weight:600}
.restore input { display:block; width:100%; box-sizing:border-box; margin:6px 0 12px; padding:8px }
</style>
