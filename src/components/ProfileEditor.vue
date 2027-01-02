<template>
  <el-dialog :model-value="true" title="编辑已有订阅" width="min(560px, 94vw)"
    :close-on-click-modal="false" @closed="$emit('close')">
    <el-form label-position="top" :disabled="busy">
      <el-form-item label="动态订阅链接">
        <el-input v-model.trim="url" :disabled="!!revision" placeholder="粘贴 /subapi/profiles/v1/ 订阅地址" autocomplete="off" />
      </el-form-item>
      <el-form-item label="订阅管理密码或密钥">
        <div class="key-input">
          <el-input v-model.trim="key" type="password" autocomplete="off" :disabled="!!revision"
            placeholder="输入管理密码或选择密钥文件" />
          <el-button v-if="!revision" @click="fileInput.click()">选择文件</el-button>
          <input ref="fileInput" type="file" accept=".txt" hidden @change="loadKey" />
        </div>
        <small v-if="!revision">首次使用可选 editor-key.txt。读取后可设置自己的管理密码。</small>
      </el-form-item>
      <template v-if="revision">
        <el-button text type="primary" @click="changing = !changing">设置管理密码</el-button>
        <template v-if="changing">
          <p>所有订阅共用此密码。设置后原密钥失效，已导入的订阅地址继续使用。</p>
          <el-form-item label="新密码（12 至 128 个字符）">
            <el-input v-model="password" type="password" autocomplete="new-password" />
          </el-form-item>
          <el-form-item label="确认新密码">
            <el-input v-model="confirmPassword" type="password" autocomplete="new-password" />
          </el-form-item>
          <el-button :disabled="!password || password !== confirmPassword" @click="submit('password')">确认更换管理密码</el-button>
        </template>
        <el-form-item label="订阅地址与节点">
          <el-input v-model="source" type="textarea" :rows="4" autocomplete="off" />
        </el-form-item>
        <el-form-item v-if="source.includes('https://')" label="来源名称">
          <el-input v-model="names" placeholder="按订阅顺序填写，新来源必填，用 | 分隔" />
        </el-form-item>
        <el-form-item label="家庭 SOCKS5">
          <el-input v-model.trim="home" type="password" show-password autocomplete="off" clearable />
        </el-form-item>
        <el-form-item v-if="format === 'clash'" label="订阅版本">
          <el-radio v-model="edition" value="work">精简版</el-radio>
          <el-radio v-model="edition" value="home">详尽版</el-radio>
        </el-form-item>
        <p v-if="preview">预览通过，{{ preview.sources }} 个订阅源，{{ preview.home ? '含' : '无' }}家庭节点。
          {{ preview.groups?.join('、') }}</p>
      </template>
      <p role="status">{{ message }}</p>
    </el-form>
    <template #footer>
      <el-button @click="$emit('close')">关闭</el-button>
      <el-button v-if="!revision" type="primary" :loading="busy" @click="submit('edit')">读取配置</el-button>
      <template v-else>
        <el-button :disabled="busy" @click="submit('preview')">预览</el-button>
        <el-button type="primary" :loading="busy" :disabled="!preview" @click="submit('save')">更新原链接</el-button>
      </template>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import { splitSources, managementHeader } from '@/utils/homeSubscription.mjs'

const props = defineProps({address: String})
defineEmits(['close'])
const url = ref(props.address)
const key = ref('')
const changing = ref(false)
const password = ref('')
const confirmPassword = ref('')
const fileInput = ref(null)
async function loadKey(event) {
  const file = event.target.files[0]
  if (!file) return
  event.target.value = ''
  key.value = ''
  message.value = ''
  try {
    if (file.size > 128) throw Error()
    const value = (await file.text()).trim()
    if (!/^[A-Za-z0-9_-]{43}$/.test(value)) throw Error()
    key.value = value
  } catch {
    message.value = '请重新选择订阅管理密钥文件。'
  }
}
const revision = ref('')
const format = ref('')
const edition = ref('')
const source = ref('')
const names = ref('')
const home = ref('')
const preview = ref(null)
const busy = ref(false)
const message = ref('')
watch([source, names, home, edition], () => {
  preview.value = null
  message.value = ''
})

async function submit(action) {
  if (!window.isSecureContext || !url.value.startsWith(location.origin + '/subapi/profiles/v1/') ||
    !/^\/subapi\/profiles\/v1\/[A-Za-z0-9_-]{43}\.(yaml|json|conf)$/.test(url.value.slice(location.origin.length))) {
    message.value = '请填写本站的 HTTPS 动态订阅链接。'
    return
  }
  if (!key.value) {
    message.value = '请填写订阅管理密码或密钥。'
    return
  }
  busy.value = true
  message.value = ''
  try {
    const headers = {'content-type':'application/json', authorization:managementHeader(key.value)}
    const payload = {}
    if (action === 'password') {
      if (password.value !== confirmPassword.value || managementHeader(password.value).startsWith('Bearer ')) throw Error()
      payload.password = password.value
    } else if (action !== 'edit') {
      const {sources, links} = splitSources(source.value)
      Object.assign(payload, {sources, links, home:home.value, edition:edition.value,
        labels:names.value ? names.value.split('|').map(x=>x.trim()) : [],
        homeOnly:!sources.length && !links.length && !!home.value})
      headers['if-match'] = revision.value
    }
    const result = await fetch(url.value + (action === 'save' ? '' : '/'+action), {
      method:action === 'save' ? 'PUT' : 'POST', headers, body:JSON.stringify(payload),
      redirect:'error', cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer'
    })
    if (!result.ok) {
      message.value = ({400:'密码需有 12 至 128 个字符，避免使用账号简称。',403:'管理密码或密钥验证失败。',404:'订阅不存在。',409:'请关闭并重新读取最新配置。',
        422:'转换失败，请检查来源、节点和家庭地址。'})[result.status] || '操作失败，请重新读取配置。'
      preview.value = null
      return
    }
    const data = await result.json()
    if (action === 'password') {
      key.value = password.value
      password.value = confirmPassword.value = ''
      changing.value = false
      message.value = '管理密码已更新。'
    } else if (action === 'edit') {
      const input = data.input
      source.value = [...input.sources,...(input.links || [])].join('\n')
      names.value = (input.labels || []).join('|')
      home.value = input.home
      edition.value = input.edition
      format.value = input.format
      revision.value = data.revision
    } else if (action === 'preview') preview.value = data
    else {
      revision.value = data.revision
      preview.value = null
      message.value = '已更新。请在客户端刷新原订阅。'
    }
  } catch {
    message.value = '请检查输入及网络，重新读取配置确认状态。'
    preview.value = null
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.key-input { display: flex; gap: 8px; width: 100%; }
.key-input :deep(.el-input) { min-width: 0; }
small { color: #52657c; line-height: 1.6; margin-top: 6px; }
</style>
