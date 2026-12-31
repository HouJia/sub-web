<template>
  <details class="local-profile">
    <summary>本机生成 Clash 配置（可选家庭旁路由）</summary>
    <p>选择自己信任的转换结果 YAML。家庭入口只在本页内存处理，不进入转换链接。下载文件含凭据，请私密保存。</p>
    <input type="file" accept=".yaml,.yml" aria-label="本机配置文件" @change="file = $event.target.files[0]" />
    <el-input v-model="home" type="password" autocomplete="off" placeholder="可选家庭 SOCKS5 链接" />
    <el-button :disabled="!file" @click="download">生成本地文件</el-button>
    <p role="status">{{ note }}</p>
  </details>
</template>
<script>
import { composeProfile } from '@/utils/localProfile.mjs'
export default {
  data: () => ({ file: null, home: '', note: '' }),
  methods: {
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
