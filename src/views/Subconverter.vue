<template>
  <div>
    <main class="workspace">
        <el-card shadow="never">
          <template #header>
            <header class="topbar">
              <div class="brand">
                <h1>订阅转换</h1>
                <a href="https://github.com/HouJia/sub-web" target="_blank" rel="noopener noreferrer"
                  aria-label="Subweb GitHub 仓库" title="HouJia/sub-web">
                  <svg-icon icon-class="github" />
                </a>
              </div>
              <dl class="versions">
                <dt>Subweb</dt><dd>{{ webVersion }}</dd>
                <dt>SubConverter</dt><dd>{{ backendVersion || '未获取' }}</dd>
              </dl>
            </header>
          </template>
          <el-container>
            <el-form class="subconverter-form" :model="form" label-width="112px" label-position="left" style="width: 100%">
              <el-form-item label="模式设置:">
                <el-radio v-model="advanced" value="1">基础模式</el-radio>
                <el-radio v-model="advanced" value="2">进阶模式</el-radio>
              </el-form-item>
              <el-form-item label="订阅链接:">
                <el-input v-model="form.sourceSubUrl" type="textarea" :rows="3" :disabled="publishing"
                  :placeholder="sourceHint" autocomplete="off" @blur="saveSubUrl" />
              </el-form-item>
              <el-form-item label="订阅版本:">
                <el-radio v-model="edition" value="home" :disabled="publishing || nativeOnly">详尽版</el-radio>
                <el-radio v-model="edition" value="work" :disabled="publishing">精简版</el-radio>
              </el-form-item>
              <el-form-item v-if="managed && format !== 'shadowrocket'" label="家庭 SOCKS5:">
                <div class="home-line">
                  <el-checkbox v-model="homeOnly" :disabled="publishing">仅使用家庭 SOCKS5</el-checkbox>
                  <el-input v-model="home" type="password" autocomplete="off" clearable
                    :disabled="publishing || !secureHome" placeholder="家庭 SOCKS5 链接（可选）" />
                </div>
                <small v-if="!secureHome">请通过本站 HTTPS 地址生成订阅。</small>
                <el-checkbox v-else-if="alias && !homeOnly && !home" v-model="includeHome"
                  :disabled="publishing">包含家庭 SOCKS5</el-checkbox>
              </el-form-item>
              <el-form-item v-if="managed && sourceCount > 0" label="来源名称:">
                <el-input v-model="sourceNames" placeholder="新来源请填写名称，多个名称用 | 分隔" />
              </el-form-item>
              <el-form-item label="客户端:">
                <el-select v-model="form.clientType" popper-class="client-menu" :disabled="publishing" style="width: 100%">
                  <el-option-group v-for="(types, group) in clientGroups" :key="group" :label="group">
                    <el-option v-for="type in types" :key="type" :label="clientName(type)" :value="type">
                      <span class="client-name">{{ clientName(type) }}</span>
                      <span class="client-note">（{{ clientLabel(type) }}）</span>
                    </el-option>
                  </el-option-group>
                </el-select>
                <div v-if="details" class="client-details">
                  <span>① {{ details[0] }} · {{ details[1] }}</span>
                  <span>② {{ details[2] }}</span>
                  <span>③ {{ details[3] }}</span>
                  <div v-if="publicTemplate" class="template-link">
                    <a :href="publicTemplate" target="_blank" rel="noopener noreferrer">查看公开模板（Gist）</a>
                    <div>公开模板只有通用规则。导入私有配置请使用下方生成的订阅链接。</div>
                  </div>
                </div>
              </el-form-item>

              <div v-if="advanced === '2'">
                <el-form-item label="后端地址:">
                  <el-autocomplete style="width: 100%" v-model="form.customBackend" :fetch-suggestions="backendSearch"
                    placeholder="使用本站后端，或填写自建地址">
                    <template #append>
                      <el-button @click="gotoGayhub" :icon="Link" aria-label="前往项目仓库"><span class="backend-link-text">前往项目仓库</span></el-button>
                    </template>
                  </el-autocomplete>
                </el-form-item>
                <el-form-item label="远程配置:">
                  <el-select v-model="form.remoteConfig" allow-create filterable placeholder="请选择" style="width: 100%">
                    <el-option-group v-for="group in options.remoteConfig" :key="group.label" :label="group.label">
                      <el-option v-for="item in group.options" :key="item.value" :label="item.label"
                        :value="item.value"></el-option>
                    </el-option-group>
                  </el-select>
                </el-form-item>
                <el-form-item label="订阅拉取 UA">
                  <el-select v-model="form.subscriptionFetchUa" allow-create filterable clearable placeholder="使用后端默认值">
                    <el-option v-for="item in options.subscriptionFetchUa" :key="item.value" :label="item.label" :value="item.value" />
                  </el-select>
                </el-form-item>
                <el-form-item label="Include:">
                  <el-input v-model="form.includeRemarks" placeholder="节点名包含的关键字，支持正则" />
                </el-form-item>
                <el-form-item label="Exclude:">
                  <el-input v-model="form.excludeRemarks" placeholder="节点名不包含的关键字，支持正则" />
                </el-form-item>
                <el-form-item label="FileName:">
                  <el-input v-model="form.filename" placeholder="返回的订阅文件名" />
                </el-form-item>

                <el-form-item v-for="(param, i) in customParams" :key="i">
                  <template #label>
                    <el-input v-model="param.name" placeholder="自定义参数名">
                      <template #suffix>
                        <div style="width: 10px;">:</div>
                      </template>
                    </el-input>
                  </template>
                  <el-input v-model="param.value" placeholder="自定义参数内容">
                    <template #suffix>
                      <el-button link :icon="Delete" style="margin-right: 5px" @click="customParams.splice(i, 1)" />
                    </template>
                  </el-input>
                </el-form-item>

                <el-form-item label-width="0px">
                  <el-row class="options-row">
                    <el-col>
                      <el-checkbox v-model="form.nodeList" border>{{ form.clientType === 'clash' ? '平铺节点' : '仅输出节点列表' }}</el-checkbox>
                    </el-col>
                    <el-popover placement="bottom" trigger="click" v-model:visible="form.extraset">
                      <template #reference>
                        <el-button>更多选项</el-button>
                      </template>
                      <el-row>
                        <el-checkbox v-model="form.emoji">Emoji</el-checkbox>
                      </el-row>
                      <el-row>
                        <el-checkbox v-model="form.scv">跳过证书验证</el-checkbox>
                      </el-row>
                      <el-row>
                        <el-checkbox :model-value="form.udp === true" @change="form.udp = $event">启用 UDP</el-checkbox>
                      </el-row>
                      <el-row>
                        <el-checkbox v-model="form.appendType">节点类型</el-checkbox>
                      </el-row>
                      <el-row>
                        <el-checkbox v-model="form.sort">排序节点</el-checkbox>
                      </el-row>
                      <el-row>
                        <el-checkbox v-model="form.fdn">过滤非法节点</el-checkbox>
                      </el-row>
                      <el-row>
                        <el-checkbox v-model="form.expand">规则展开</el-checkbox>
                      </el-row>
                    </el-popover>
                    <el-popover placement="bottom" trigger="click">
                      <template #reference>
                        <el-button style="margin-left: 10px">定制功能</el-button>
                      </template>
                      <el-row>
                        <el-checkbox v-model="form.tpl.surge.doh">Surge.DoH</el-checkbox>
                      </el-row>
                      <el-row>
                        <el-checkbox v-model="form.tpl.clash.doh">Clash.DoH</el-checkbox>
                      </el-row>
                      <el-row>
                        <el-checkbox v-model="form.insert">网易云</el-checkbox>
                      </el-row>
                    </el-popover>
                    <el-popover placement="top-end" title="添加自定义转换参数" trigger="hover">
                      <template #reference>
                        <el-button @click="addCustomParam" style="margin-left: 10px">
                          <el-icon><Plus /></el-icon>
                        </el-button>
                      </template>
                      <el-link type="primary" :href="subDocAdvanced" target="_blank" :icon="InfoFilled">参考文档</el-link>
                    </el-popover>
                  </el-row>
                </el-form-item>
              </div>

              <el-divider />

              <el-form-item label="定制订阅:">
                <el-input class="copy-content" disabled :model-value="customSubUrl">
                  <template #append>
                    <el-button :icon="DocumentCopy" @click="copyToClipboard(customSubUrl)">复制</el-button>
                  </template>
                </el-input>
              </el-form-item>
              <el-form-item v-if="advanced === '2' || shortLinksEnabled" label="订阅短链:">
                <el-input class="copy-content" disabled :model-value="curtomShortSubUrl">
                  <template #append>
                    <el-button :disabled="!curtomShortSubUrl" :icon="DocumentCopy" @click="copyToClipboard(curtomShortSubUrl)">复制</el-button>
                  </template>
                </el-input>
              </el-form-item>

              <!-- 操作按钮组 -->
              <el-form-item class="actions-row" label-width="0px">
                <el-button
                  type="primary"
                  @click="makeUrlClick"
                  :disabled="!canGenerateUrl">
                  生成订阅链接
                </el-button>
                <el-button v-if="managed" :disabled="publishing" @click="editing = true">编辑已有订阅</el-button>
                <el-button
                  v-if="advanced === '2' || shortLinksEnabled" :title="shortLinkHint"
                  @click="makeShortUrlClick"
                  :loading="loading"
                  :disabled="!canGenerateShortUrl">
                  生成短链接
                </el-button>
              </el-form-item>

              <el-form-item class="actions-row" label-width="0px">
                <el-button
                  v-if="advanced === '2'" @click="dialogUploadConfigVisible = true"
                  :icon="UploadFilled"
                  :loading="loading">
                  上传配置
                </el-button>
                <el-button v-if="format === 'clash'"
                  @click="clashInstall"
                  :icon="Connection"
                  :disabled="!canImportClash">
                  一键导入 Clash
                </el-button>
                <el-button v-else-if="format === 'anywhere'" :disabled="!customSubUrl"
                  @click="importMobile">导入 Anywhere 节点</el-button>
                <el-button v-else-if="['loon','egern'].includes(format)"  :disabled="!customSubUrl"
                  @click="importMobile">一键导入 {{ form.clientType === 'loon' ? 'Loon' : 'Egern' }}</el-button>
                <span v-else-if="format === 'quanx' && customSubUrl">在 Quantumult X 的配置文件中粘贴订阅地址。</span>
                <el-button
                  v-if="advanced === '2'" @click="dialogLoadConfigVisible = true"
                  :icon="CopyDocument"
                  :loading="loading">
                  从 URL 解析
                </el-button>
              </el-form-item>
            </el-form>
          </el-container>
        </el-card>
    </main>

    <ProfileEditor v-if="editing" :address="customSubUrl" @close="editing = false" />
    <!-- 配置上传对话框 -->
    <ConfigUploadDialog
      v-model:visible="dialogUploadConfigVisible"
      :upload-config="uploadConfig"
      :result-url="uploadResultUrl"
      :loading="uploading"
      @cancel="handleUploadCancel"
      @confirm="handleConfigUpload"
    />

    <!-- URL解析对话框 -->
    <UrlParseDialog
      v-model:visible="dialogLoadConfigVisible"
      :load-config="loadConfig"
      :loading="parsing"
      @cancel="handleLoadCancel"
      @confirm="handleUrlParse"
    />
  </div>
</template>

<script>
import { h } from 'vue';
import {
  Connection,
  CopyDocument,
  Delete,
  DocumentCopy,
  InfoFilled,
  Link,
  Plus,
  UploadFilled
} from '@element-plus/icons-vue';

// 导入配置
import { CONSTANTS } from '@/config/constants';
import { CLIENT_TYPES, CLIENT_GROUPS, profileFormat, clientLabel, clientDetails, publicTemplates } from '@/config/client-types';
import { SUBSCRIPTION_FETCH_UA_OPTIONS } from '@/config/subscription-fetch-ua';
import { homeSubscription, nodeSchemes } from '@/utils/homeSubscription.mjs'
import { REMOTE_CONFIGS, HOUJIA_DEFAULT_REMOTE_CONFIG } from '@/config/remote-configs';

// 导入Composables
import { useSubscriptionForm, addCustomParam, saveSubUrl as saveSubscriptionUrl } from '@/composables/useSubscriptionForm';
import { useSubscription } from '@/composables/useSubscription';
import { useGeneratedLinks } from '@/composables/useGeneratedLinks'

// 导入工具函数
import { getLocalStorageItem } from '@/utils/storage';
import { copyText } from '@/utils/clipboard';
import { formatErrorMessage } from '@/utils/formatters'

// 导入服务
import { BackendService } from '@/services/backendService';
import { ShortUrlService, shortLinksEnabled, shortLinkNotice } from '@/services/shortUrlService';
import { ConfigUploadService } from '@/services/configUploadService';

// 导入组件
import ProfileEditor from '@/components/ProfileEditor.vue'
import ConfigUploadDialog from '@/components/ConfigUploadDialog.vue';
import UrlParseDialog from '@/components/UrlParseDialog.vue';

export default {
  name: 'Subconverter',
  components: {
    ProfileEditor,
    ConfigUploadDialog,
    UrlParseDialog,
      Plus
  },
  data() {
    const subscriptionForm = useSubscriptionForm();

    return {
      // 配置选项
      options: {
        backendOptions: [{ value: CONSTANTS.DEFAULT_BACKEND || "http://127.0.0.1:25500/sub?" }],
        subscriptionFetchUa: SUBSCRIPTION_FETCH_UA_OPTIONS,
        remoteConfig: REMOTE_CONFIGS
      },

      // 状态
      webVersion: import.meta.env.VITE_BUILD_VERSION,
      backendVersion: "",
      editing: false,
      sourceNames: "",
      clientGroups: CLIENT_GROUPS,
      shortLinksEnabled,
      home: '',
      homeOnly: false,
      edition: typeof window !== 'undefined' && window.__SUB_WEB_CONFIG__?.PUBLISH ? 'work' : 'home',
      includeHome: true,
      secureHome: typeof window !== 'undefined' && window.isSecureContext,
      publishing: false,
      generatedLinks: useGeneratedLinks(),
      uploading: false,
      parsing: false,
      dialogUploadConfigVisible: false,
      loadConfig: "",
      dialogLoadConfigVisible: false,
      uploadConfig: "",
      uploadResultUrl: "",
      subDocAdvanced: CONSTANTS.DOC_ADVANCED,

      // 是否为 PC 端
      isPC: true,

      // 合并表单状态
      ...subscriptionForm
    };
  },
  computed: {
    // 图标组件经 computed 暴露，避免放入 data 被转换为响应式对象
    Connection() {
      return Connection;
    },

    CopyDocument() {
      return CopyDocument;
    },

    Delete() {
      return Delete;
    },

    DocumentCopy() {
      return DocumentCopy;
    },

    InfoFilled() {
      return InfoFilled;
    },

    Link() {
      return Link;
    },

    UploadFilled() {
      return UploadFilled;
    },

    shortLinkHint() { return shortLinksEnabled ? "" : shortLinkNotice },
    canGenerateShortUrl() {
      return shortLinksEnabled && this.customSubUrl.length > 0 && !this.loading;
    },

    sourceHint() {
      const intro = this.managed ? 'HTTPS 订阅地址、账号简称或节点链接' : '订阅地址或节点链接'
      return intro + '，多个链接每行一个或用 | 分隔\n' + nodeSchemes.join(' / ')
    },
    details() { return clientDetails[this.form.clientType] },
    publicTemplate() { return publicTemplates[this.form.clientType] },
    format() { return profileFormat(this.form.clientType) },
    managed() { return typeof window !== 'undefined' && !!window.__SUB_WEB_CONFIG__?.PUBLISH && CLIENT_GROUPS.常用.includes(this.form.clientType) },
    alias() { return /^[a-z][a-z0-9_-]{1,31}$/i.test(this.form.sourceSubUrl.trim()) },
    sourceCount() { return this.form.sourceSubUrl.split(/[|\n]/).filter(x=>/^https:\/\//i.test(x.trim())).length },
    nativeOnly() { return this.format !== 'clash' && this.managed },
    mobile() {
      return ['quanx', 'loon', 'egern', 'anywhere'].includes(this.form.clientType)
    },
    canGenerateUrl() {
      const hasSource = this.form.sourceSubUrl.trim().length > 0
      return !this.publishing && this.form.clientType &&
        (hasSource || (this.homeOnly && this.home.trim()));
    },

    canImportClash() {
      return this.customSubUrl.length > 0;
    },

    customSubUrl() {
      return this.generatedLinks.longUrl
    },

    curtomShortSubUrl() {
      return this.generatedLinks.shortUrl
    },

    loading() {
      return this.uploading || this.parsing || this.generatedLinks.pending
    }
  },
  watch: {
    'form.clientType'() {
      if (this.format === 'shadowrocket') this.includeHome = false
      if (this.nativeOnly) this.edition = 'work'
      this.generatedLinks.setLongUrl('')
    },
    includeHome() {
      this.generatedLinks.setLongUrl('')
    },
    homeOnly() { this.generatedLinks.setLongUrl('') },
    edition() { this.generatedLinks.setLongUrl('') },
    home() { this.generatedLinks.setLongUrl('') },
    sourceNames() { this.generatedLinks.setLongUrl('') },
    'form.sourceSubUrl'() { this.sourceNames = ''; this.generatedLinks.setLongUrl('') },
    dialogUploadConfigVisible(visible) {
      if (!visible) {
        this.uploadResultUrl = "";
      }
    }
  },
  created() {
    document.title = "订阅转换助手";
    this.form.remoteConfig = HOUJIA_DEFAULT_REMOTE_CONFIG;
    this.isPC = this.$getOS().isPc;

    // 关闭缓存时清除旧版遗留值。
    if (!CONSTANTS.USE_STORAGE) {
      try { localStorage.removeItem('sourceSubUrl') } catch { /* 浏览器可能禁止存储 */ }
    }
    if (CONSTANTS.USE_STORAGE && !window.__SUB_WEB_CONFIG__?.PUBLISH) {
      const cachedUrl = getLocalStorageItem('sourceSubUrl');
      if (cachedUrl) {
        this.form.sourceSubUrl = cachedUrl;
      }
    }
  },
  mounted() {
    this.form.clientType = CONSTANTS.DEFAULT_CLIENT_TYPE;
    this.getBackendVersion();
    // 延迟加载隐私提示，避免阻塞页面初始化
    this.notifyTimer = setTimeout(() => {
      this.notify();
    }, 1000);
  },
  beforeUnmount() {
    clearTimeout(this.notifyTimer);
  },
  methods: {
    async copyToClipboard(text, successMessage = "Copied!") {
      if (!text) {
        return false;
      }

      const copied = await copyText(text);
      if (copied) {
        this.$message.success(successMessage);
      } else {
        this.$message.error("复制失败，请手动选中链接复制");
      }

      return copied;
    },

    gotoGayhub() {
      window.open(CONSTANTS.BACKEND_RELEASE);
    },

    importMobile() {
      if (this.format === 'anywhere') {
        window.location.assign('anywhere://add-proxy?link=' + this.customSubUrl)
        return
      }
      const url = encodeURIComponent(this.customSubUrl)
      const scheme = this.form.clientType === 'loon' ? 'loon://import?sub=' : 'egern:/profiles/new?url='
      window.location.assign(scheme + url)
    },
    clashInstall() {
      if (this.customSubUrl === "") {
        this.$message.error("请先填写必填项，生成订阅链接")
        return false
      }

      window.open('clash://install-config?url=' + encodeURIComponent(this.generatedLinks.importUrl))
    },

    clientLabel,
    clientName(type) { return Object.keys(CLIENT_TYPES).find(key => CLIENT_TYPES[key] === type) },
    async makeUrlClick() {
      const alias = this.alias
      if (alias && !window.__SUB_WEB_CONFIG__?.PUBLISH) return this.$message.warning('订阅链接格式不正确')
      if (this.homeOnly && !alias && this.form.sourceSubUrl.trim()) {
        return this.$message.warning('仅使用家庭 SOCKS5 时，请清空订阅链接')
      }
      if (this.mobile && !window.__SUB_WEB_CONFIG__?.PUBLISH) return this.$message.warning('本站未启用私有订阅')
      const includeHome = Boolean(this.home.trim() || this.homeOnly || (alias && this.includeHome))
      const url = this.managed ? '' : this.makeUrl({...this.form,clientType:this.format}, this.advanced, this.customParams)
      if (this.managed) {
        if (this.format === 'shadowrocket' && includeHome) return this.$message.warning('请先清空家庭地址或改用 Clash')
        this.generatedLinks.setLongUrl('')
        if (this.form.remoteConfig !== HOUJIA_DEFAULT_REMOTE_CONFIG || this.form.nodeList ||
            this.form.includeRemarks || this.form.excludeRemarks || this.form.customBackend || this.form.filename || this.form.subscriptionFetchUa || this.form.sort || this.form.appendType) {
          this.$message.warning('请使用统一分流内置模板和默认转换参数')
          return
        }
        const source = this.form.sourceSubUrl.trim()
        this.publishing = true
        try {
          const result = await homeSubscription(source,this.home.trim(),url,async () => {
            const r = await this.$prompt('请填写管理密码或密钥，新来源需填写来源名称。','验证发布权限',{inputType:'password',confirmButtonText:'生成',cancelButtonText:'取消'})
            return r.value
          },alias,this.edition,this.homeOnly,this.format,includeHome,this.sourceNames.split('|').map(s=>s.trim()))
          if (source !== this.form.sourceSubUrl.trim()) return
          this.generatedLinks.setLongUrl(result)
          await this.copyToClipboard(result,'订阅链接已复制')
        } catch (e) {
          if (e !== 'cancel' && e !== 'close') this.$message.error(/^(请|本站|发布|验证|节点|转换|订阅链接格式不正确)/.test(e?.message) ? e.message : '生成失败，请核对本站地址和输入')
        } finally { this.publishing = false }
        return
      }
      if (url) {
        this.generatedLinks.setLongUrl(url)
        this.copyToClipboard(this.customSubUrl, "定制订阅已复制到剪贴板")
      } else {
        this.$message.error("订阅链接与客户端为必填项")
      }
    },

    async makeShortUrlClick() {
      if (!shortLinksEnabled) return this.$message.warning(shortLinkNotice)
      if (this.customSubUrl === '') {
        this.$message.warning('请先生成订阅链接，再获取对应短链接')
        return false
      }
      try {
        const shortUrl = await this.generatedLinks.shorten(
          url => ShortUrlService.generateShortUrl(this.$axios, url)
        )
        if (shortUrl) await this.copyToClipboard(shortUrl, '短链接已复制到剪贴板')
      } catch (error) {
        this.$message.error('短链接获取失败：' + formatErrorMessage(error))
      }
    },

    async confirmUploadConfig() {
      if (this.uploading) return
      if (this.uploadConfig.trim() === '') {
        this.$message.warning('远程配置不能为空')
        return false
      }
      this.uploading = true
      try {
        const result = await ConfigUploadService.uploadConfig(this.$axios, this.uploadConfig, copyText)
        this.form.remoteConfig = result.url
        if (result.copied) {
          this.$message.success('远程配置上传成功，配置链接已复制到剪贴板，有效期三个月望知悉')
          this.dialogUploadConfigVisible = false
          this.uploadConfig = ''
          this.uploadResultUrl = ''
        } else {
          this.$message.error('复制失败，请手动选中链接复制')
          this.uploadResultUrl = result.url
        }
      } catch (error) {
        this.$message.error('远程配置上传失败: ' + formatErrorMessage(error))
      } finally {
        this.uploading = false
      }
    },

    handleUploadCancel() {
      if (this.uploading) return
      this.uploadConfig = ""
      this.uploadResultUrl = ""
      this.dialogUploadConfigVisible = false
    },

    handleConfigUpload(configContent) {
      if (this.uploading) return
      this.uploadConfig = configContent
      return this.confirmUploadConfig()
    },

    handleLoadCancel() {
      if (this.parsing) return
      this.loadConfig = ""
      this.dialogLoadConfigVisible = false
    },

    handleUrlParse(url) {
      if (this.parsing) return
      this.loadConfig = url
      return this.confirmLoadConfig()
    },

    async confirmLoadConfig() {
      if (this.parsing) return
      this.parsing = true
      try {
        const url = await ShortUrlService.resolveUrl(this.loadConfig)
        const result = this.parseUrl(url)
        if (!result.success) {
          this.$message.error(result.message)
          return false
        }
        this.advanced = '2'
        this.form = result.form
        this.customParams = result.customParams
        this.dialogLoadConfigVisible = false
        this.loadConfig = ''
        this.$message.success('链接已成功解析为订阅信息')
        return true
      } catch (error) {
        this.$message.error(formatErrorMessage(error))
        return false
      } finally {
        this.parsing = false
      }
    },

    backendSearch(queryString, cb) {
      const results = this.backendSearchSuggestions(queryString, this.options.backendOptions);
      cb(results);
    },

    backendSearchSuggestions(queryString, backends) {
      if (queryString) {
        return backends.filter(backend => {
          return backend.value.toLowerCase().indexOf(queryString.toLowerCase()) === 0;
        });
      }
      return backends;
    },

    async getBackendVersion() {
      this.backendVersion = await BackendService.getBackendVersion(this.$axios);
    },

    notify() {
      this.$notify({
        title: "隐私提示",
        type: "warning",
        message: h(
          "i",
          { style: "color: teal" },
          "完整订阅链接可能含凭据，请仅在可信设备及自建后端使用。"
        )
      });
    },

    // 表单相关方法
    saveSubUrl() {
      if (!this.managed && this.edition !== 'work' && !/^[a-z][a-z0-9_-]{1,31}$/i.test(this.form.sourceSubUrl.trim()) && !/socks5?:/i.test(this.form.sourceSubUrl)) saveSubscriptionUrl(this.form);
    },

    addCustomParam() {
      addCustomParam(this.customParams);
    },

    // 使用 composables
    ...useSubscription(CONSTANTS.DEFAULT_BACKEND)
  }
};
</script>

<style scoped>
:global(body) {
  margin: 0;
  background: #f4f6f9;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
}

.workspace {
  max-width: 820px;
  margin: 28px auto;
  padding: 0 16px;
  --el-color-primary: #2360c9;
  --el-border-radius-base: 6px;
}
.workspace :deep(.el-card) {
  border-radius: 14px;
  border-color: #dfe5ed;
  box-shadow: 0 6px 22px #213d6008;
}
.workspace :deep(.el-card__header) { padding: 18px 26px; }
.workspace :deep(.el-card__body) { padding: 20px 26px 16px; }
.topbar, .brand {
  display: flex;
  align-items: center;
  gap: 14px;
}
.topbar { justify-content: space-between; flex-wrap: wrap; }
.brand h1 { margin: 0; font-size: 19px; color: #1d293b; }
.brand a { display: inline-flex; color: #37465a; font-size: 18px; }
.brand a:hover { color: var(--el-color-primary); }
.versions {
  margin: 0;
  display: grid;
  grid-template-columns: max-content max-content;
  gap: 3px 12px;
  font-size: 12px;
  line-height: 1.55;
  color: #5b697e;
  font-variant-numeric: tabular-nums;
}
.versions dd { margin: 0; font-weight: 500; color: #263a56; }
.template-link {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 12px;
  flex-basis: 100%;
}
.template-link a { color: #2059b4; text-decoration: underline; }
.client-details {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.7;
  color: #52657c;
}
:global(.client-menu .el-select-group__title) { color: #405570; font-weight: 600; }
:global(.client-menu .el-select-group__wrap + .el-select-group__wrap) {
  margin-top: 6px;
  border-top: 1px solid #c5d2e3;
  padding-top: 6px;
}
:global(.client-menu .el-select-group__wrap::after) { display: none; }
:global(.client-menu .el-select-dropdown__item) {
  height: auto;
  min-height: 36px;
  line-height: 1.55;
  padding-block: 8px;
  white-space: normal;
}
:global(.client-menu .client-note) { color: #65758a; font-size: 12px; }
:global(.client-menu .el-select-dropdown__item.is-selected .client-note) { color: #2156a5; }
.subconverter-form :deep(.el-form-item) { margin-bottom: 12px; }
.subconverter-form :deep(.el-form-item__label) { font-weight: 500; color: #3e4d63; }
.subconverter-form :deep(.el-input__wrapper),
.subconverter-form :deep(.el-select__wrapper) { min-height: 34px; box-sizing: border-box; }
.subconverter-form :deep(.el-divider) { margin: 18px 0; }
.subconverter-form :deep(.el-textarea__inner) { padding: 9px 12px; }
.subconverter-form :deep(.el-radio) { margin-right: 22px; }
.subconverter-form :deep(.el-textarea__inner::placeholder) { color: #69788c; }
.home-line { display: flex; align-items: center; gap: 16px; width: 100%; }
.home-line :deep(.el-checkbox) { flex: none; margin: 0; }
.home-line :deep(.el-input) { min-width: 0; flex: 1; }
@media (max-width: 480px) {
  .home-line { gap: 8px; }
  .home-line :deep(.el-checkbox__label) { font-size: 12px; }
}
.actions-row :deep(.el-button) { min-width: 128px; height: 36px; }
.actions-row + .actions-row :deep(.el-button) { min-width: 0; height: 32px; }

.actions-row :deep(.el-form-item__content) {
  justify-content: center;
}

/* el-form-item__content 为 flex 容器，行宽默认由内容撑开，需显式占满 */
/* 同时覆盖 Element Plus 中 el-row 默认的 flex-wrap: wrap，保持选项与按钮同行 */
.options-row {
  width: 100%;
  flex-wrap: nowrap;
}

/* 占满剩余空间，将右侧选项按钮推至行尾 */
.options-row :deep(.el-col) {
  flex: 1;
}

/* 窄屏下标签置顶，避免 140px 标签和 append 按钮挤压输入框 */
@media (max-width: 640px) {
  .workspace { margin: 10px auto; padding: 0 10px; }
  .workspace :deep(.el-card__header),
  .workspace :deep(.el-card__body) { padding: 14px; }
  .topbar { gap: 9px; }
  .versions { gap: 2px 8px; font-size: 11px; }
  .subconverter-form :deep(.el-form-item) {
    display: block;
  }

  .subconverter-form :deep(.el-form-item__label) {
    width: auto !important;
    height: auto;
    line-height: 1.5;
    justify-content: flex-start;
    padding: 0 0 4px;
  }

  .subconverter-form :deep(.el-form-item__content) {
    margin-left: 0 !important;
  }

  .actions-row :deep(.el-form-item__content) {
    flex-wrap: wrap;
    gap: 8px;
  }

  .actions-row :deep(.el-button) {
    max-width: 100%;
    margin-left: 0;
  }
}

@media (max-width: 480px) {
  .options-row {
    gap: 6px;
  }
  .options-row :deep(.el-button),
  .options-row :deep(.el-checkbox) {
    padding: 8px;
    margin-left: 0 !important;
  }
  .options-row :deep(.el-checkbox__label) {
    padding-left: 4px;
  }
  .backend-link-text {
    display: none;
  }
}
@media (max-width: 365px) {
  .options-row { flex-wrap: wrap; }
  .options-row :deep(.el-col) {
    flex: 0 0 100%;
  }
}
</style>
