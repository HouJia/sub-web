import { test as base, expect } from '@playwright/test'

// 通过替换 config.js 把后端、短链、上传接口指到同源的假地址，由 page.route 应答
const BACKEND = '/__e2e/backend/sub?'
const SHORT_URL_API = '/__e2e/short'
const CONFIG_UPLOAD_API = '/__e2e/upload'
const SOURCE = 'https://source.example/sub?token=abc'

const test = base.extend({
  page: async ({ page, context, baseURL }, use, testInfo) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    // 被拦截的外部请求也会产生 console.error，可借此发现意外的网络依赖
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text())
    })

    // 只放行 preview 服务；其余外部请求一律拦截，测试不依赖网络
    await page.route(url => !url.href.startsWith(baseURL), route => route.abort())
    await page.route('**/config.js', route => route.fulfill({
      contentType: 'application/javascript',
      body: 'window.__SUB_WEB_CONFIG__ = ' + JSON.stringify({
        VITE_SUBCONVERTER_DEFAULT_BACKEND: new URL(BACKEND, baseURL).href,
        VITE_MYURLS_API: new URL(SHORT_URL_API, baseURL).href,
        VITE_CONFIG_UPLOAD_API: new URL(CONFIG_UPLOAD_API, baseURL).href
      })
    }))
    await page.route('**/__e2e/backend/version', route => route.fulfill({ body: 'subconverter v0.9.0-e2e backend\n' }))

    await use(page)
    const expected = testInfo.title.startsWith('新组合同源发布') ?
      ['Failed to load resource: the server responded with a status of 403 (Forbidden)'] : []
    expect(errors, '页面运行时错误').toEqual(expected)
  }
})

const sourceInput = page => page.getByPlaceholder(/订阅地址.*节点链接/)
const includeInput = page => page.getByPlaceholder('节点名包含的关键字')
const linkInput = (page, label) => page.locator('.el-form-item', { hasText: label }).locator('input')
const clipboard = page => page.evaluate(() => navigator.clipboard.readText())

async function generateLink(page) {
  await sourceInput(page).fill(SOURCE)
  await includeInput(page).fill('HK')
  await page.getByRole('button', { name: '生成订阅链接' }).click()
  await expect(linkInput(page, '定制订阅:')).not.toHaveValue('')
  return linkInput(page, '定制订阅:').inputValue()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByText('进阶模式',{exact:true}).click()
  await expect(page.locator('.versions dd').first()).toContainText(/v0\.1\.0/)
  await expect(page.locator('.versions dd').last()).toHaveText('v0.9.0-e2e')
  await expect(page.getByRole('link', { name: 'Subweb GitHub 仓库' })).toHaveAttribute('href', 'https://github.com/HouJia/sub-web')
})

test('生成订阅链接并复制', async ({ page, baseURL }) => {
  const link = new URL(await generateLink(page))

  expect(link.origin + link.pathname).toBe(new URL('/__e2e/backend/sub', baseURL).href)
  expect(link.searchParams.get('target')).toBe('clash')
  expect(link.searchParams.get('url')).toBe(SOURCE)
  expect(link.searchParams.get('include')).toBe('HK')
  expect(await clipboard(page)).toBe(link.href)
})

test('生成完整链接后短链仍可见且停用', async ({ page }) => {
  const button = page.getByRole('button', { name: '生成短链接' })
  let count = 0
  await page.route('**/__e2e/short', route => { count++; return route.abort() })
  await expect(button).toBeDisabled()
  const link = await generateLink(page)
  await expect(button).toBeVisible()
  await expect(button).toBeDisabled()
  await button.evaluate(el => el.click())
  await expect(linkInput(page, '订阅短链:')).toHaveValue('')
  expect(await clipboard(page)).toBe(link)
  expect(count).toBe(0)
})

test('解析完整链接并回填表单', async ({ page, baseURL }) => {
  const longUrl = new URL(BACKEND, baseURL).href + 'target=surge&ver=4&url=' + encodeURIComponent(SOURCE) + '&include=JP&udp=true'
  await page.route('**/__e2e/backend/sub?*', route => route.fulfill({ body: '' }))

  await page.getByRole('button', { name: '从 URL 解析' }).click()
  const dialog = page.locator('.el-dialog', { hasText: '解析 Subconverter 链接' })
  await dialog.getByRole('textbox').fill(longUrl)
  await dialog.getByRole('button', { name: '确 定' }).click()

  await expect(dialog).toBeHidden()
  await expect(sourceInput(page)).toHaveValue(SOURCE)
  await expect(includeInput(page)).toHaveValue('JP')
  await expect(page.locator('.el-form-item', { hasText: '客户端:' })).toContainText('Surge')
})

test('上传远程配置并复制配置链接', async ({ page }) => {
  let content
  await page.route('**/__e2e/upload', async route => {
    content = route.request().postDataJSON().content
    await route.fulfill({ json: { code: 0, data: { url: 'https://cfg.example/e2e.ini' }, msg: '' } })
  })

  await page.getByRole('button', { name: '上传配置' }).click()
  const dialog = page.locator('.el-dialog', { hasText: 'Remote config upload' })
  await dialog.getByRole('textbox').fill('[custom]\nenable_rule_generator=true')
  await dialog.getByRole('button', { name: '确 定' }).click()

  await expect(dialog).toBeHidden()
  expect(content).toBe('[custom]\nenable_rule_generator=true')
  expect(await clipboard(page)).toBe('https://cfg.example/e2e.ini')
  await expect(page.locator('.el-form-item', { hasText: '远程配置:' })).toContainText('https://cfg.example/e2e.ini')
})

test('切换基础模式隐藏进阶选项', async ({ page }) => {
  await expect(includeInput(page)).toBeVisible()
  await page.getByText('基础模式').click()
  await expect(includeInput(page)).toBeHidden()
})

test('进阶模式完整渲染所有组件', async ({ page }) => {
  // 生产构建不输出 [Vue warn]：未注册的组件会以自定义标签原样留在 DOM 中
  const unresolved = await page.evaluate(() =>
    [...new Set([...document.querySelectorAll('*')]
      .filter(el => el.localName.includes('-') || el instanceof HTMLUnknownElement)
      .map(el => el.localName))])
  expect(unresolved, '未解析的组件标签').toEqual([])

  for (const label of ['模式设置:', '订阅链接:', '客户端:', '后端地址:', '远程配置:', 'Include:', 'Exclude:', 'FileName:', '定制订阅:', '订阅短链:']) {
    await expect(page.locator('.el-form-item__label', { hasText: label })).toBeVisible()
  }
  for (const name of ['前往项目仓库', '更多选项', '定制功能', '生成订阅链接', '生成短链接', '上传配置', '一键导入 Clash', '从 URL 解析']) {
    await expect(page.getByRole('button', { name })).toBeVisible()
  }
  await expect(page.getByText('平铺节点')).toBeVisible()
  await expect(page.locator('.el-form-item', { hasText: '客户端:' })).toContainText('Clash')
  await expect(page.locator('.el-card__header .svg-icon path')).toHaveCount(1)
  for (const name of ['上传配置', '一键导入 Clash', '从 URL 解析']) {
    await expect(page.getByRole('button', { name }).locator('.el-icon svg')).toBeVisible()
  }
  await expect(page.getByText('隐私提示')).toBeVisible()
})

const box = locator => locator.boundingBox()
const center = b => b.x + b.width / 2

async function expectNoHorizontalScroll(page) {
  const { scrollWidth, clientWidth } = await page.evaluate(() =>
    ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }))
  expect(scrollWidth, '页面出现横向滚动').toBeLessThanOrEqual(clientWidth)
}

async function expectOptionsInOneRow(page) {
  const tops = await Promise.all(['平铺节点', '更多选项', '定制功能'].map(async text => (await box(page.getByText(text, { exact: true }))).y))
  expect(Math.max(...tops) - Math.min(...tops), '选项行折行').toBeLessThanOrEqual(2)
}

test.describe('桌面布局', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('标签与输入框同行，操作按钮居中', async ({ page }) => {
    await expectNoHorizontalScroll(page)

    const item = page.locator('.el-form-item', { hasText: '后端地址:' })
    const label = await box(item.locator('.el-form-item__label'))
    const input = await box(page.getByPlaceholder('使用本站后端'))
    expect(label.x + label.width).toBeLessThanOrEqual(input.x)
    expect(Math.abs(label.y - input.y)).toBeLessThanOrEqual(4)
    await expect(page.locator('.backend-link-text')).toBeVisible()

    await expectOptionsInOneRow(page)
    expect((await box(page.locator('.el-card'))).width).toBeLessThanOrEqual(820)

    const content = await box(page.locator('.actions-row .el-form-item__content').first())
    const first = await box(page.getByRole('button', { name: '生成订阅链接' }))
    const last = await box(page.getByRole('button', { name: '生成短链接' }))
    expect(Math.abs((first.x + last.x + last.width) / 2 - center(content)), '操作按钮未居中').toBeLessThanOrEqual(2)
  })
})

test('极窄屏幕保留全部选项和操作入口', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 })
  await expectNoHorizontalScroll(page)
  const bounds = await box(page.locator('.options-row'))
  for (const control of await page.locator('.options-row button, .options-row .el-checkbox').all()) {
    const rect = await box(control)
    expect(rect.x + rect.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1)
  }
})

test.describe('移动端布局', () => {
  test.use({ viewport: { width: 375, height: 812 } })

  test('标签置顶，输入框不被挤压，按钮不溢出', async ({ page }) => {
    await expectNoHorizontalScroll(page)

    const item = page.locator('.el-form-item', { hasText: '后端地址:' })
    const label = await box(item.locator('.el-form-item__label'))
    const content = await box(item.locator('.el-form-item__content'))
    const input = await box(page.getByPlaceholder('使用本站后端'))
    expect(label.y + label.height, '标签未置顶').toBeLessThanOrEqual(input.y)
    expect(input.width, '后端地址输入框被挤压').toBeGreaterThanOrEqual(content.width * 0.7)
    await expect(page.locator('.backend-link-text')).toBeHidden()
    await expect(page.getByRole('button', { name: '前往项目仓库' })).toBeVisible()

    await expectOptionsInOneRow(page)

    for (const name of ['生成订阅链接', '生成短链接', '上传配置', '一键导入 Clash', '从 URL 解析']) {
      const button = await box(page.getByRole('button', { name }))
      expect(button.x, name + ' 左侧溢出').toBeGreaterThanOrEqual(0)
      expect(button.x + button.width, name + ' 右侧溢出').toBeLessThanOrEqual(375)
    }
  })

  test('弹窗、输入框和确认按钮不溢出', async ({ page }) => {
    for (const [name, title] of [['上传配置', 'Remote config upload'], ['从 URL 解析', '解析 Subconverter 链接']]) {
      await page.getByRole('button', { name, exact: true }).click()
      const dialog = page.locator('.el-dialog', { hasText: title })
      await expect(dialog).toBeVisible()

      const dialogBounds = await box(dialog)
      expect(dialogBounds.x, title + ' 左侧溢出').toBeGreaterThanOrEqual(0)
      expect(dialogBounds.x + dialogBounds.width, title + ' 右侧溢出').toBeLessThanOrEqual(375)

      for (const target of [dialog.getByRole('textbox'), dialog.getByRole('button', { name: '确 定' })]) {
        const bounds = await box(target)
        expect(bounds.x, title + ' 内容左侧溢出').toBeGreaterThanOrEqual(dialogBounds.x)
        expect(bounds.x + bounds.width, title + ' 内容右侧溢出').toBeLessThanOrEqual(dialogBounds.x + dialogBounds.width)
      }
      await dialog.getByRole('button', { name: '取 消' }).click()
      await expect(dialog).toBeHidden()
    }
  })
})

test('默认不缓存订阅地址', async ({ page }) => {
  await sourceInput(page).fill(SOURCE)
  await sourceInput(page).blur()
  expect(await page.evaluate(() => localStorage.getItem('sourceSubUrl'))).toBeNull()
})

test('普通 SOCKS5 节点支持直连转换链接', async ({ page }) => {
  await sourceInput(page).fill('socks5://demo:sample@home.example.org:1080')
  await page.getByRole('button', { name: '生成订阅链接' }).click()
  await expect(linkInput(page, '定制订阅:')).toHaveValue(/socks5%3A/i)
})

test('已登记组合自动授权新建，仅向同源私有服务提交', async ({page}) => {
  const source='https://example.org/private-canary'
  const home='socks5://demo:secret-canary@home.example.org:1080'
  await page.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.__SUB_WEB_CONFIG__='+JSON.stringify({PUBLISH:true,VITE_SUBCONVERTER_DEFAULT_BACKEND:new URL(BACKEND,page.url()).href})}))
  await page.reload()
  const id='b'.repeat(43)+'.yaml'
  await page.route('**/profiles/v1/**', r=>r.fulfill({status:201,body:id}))
  const leaks=[]
  page.on('request',r=>{if(/canary|editor-key/.test(r.url()+(new URL(r.url()).pathname==='/subapi/profiles/v1/'?'':r.postData()||'')))leaks.push(true)})
  await sourceInput(page).fill(source)
  await page.getByText('详尽版',{exact:true}).click()
  await expect(page.getByPlaceholder(/家庭 SOCKS5 链接/)).toHaveCount(1)
  await page.getByText('精简版',{exact:true}).click()
  await page.getByPlaceholder(/家庭 SOCKS5 链接/).fill(home)
  await expect(page.locator('.restore,.local-profile,.local-file')).toHaveCount(0)
  await page.getByRole('button',{name:'生成订阅链接'}).click()
  const result=new URL('/subapi/profiles/v1/'+id,page.url()).href
  await expect(linkInput(page,'定制订阅:')).toHaveValue(result)
  expect(await clipboard(page)).toBe(result)
  await page.getByText('详尽版',{exact:true}).click()
  await expect(linkInput(page,'定制订阅:')).toHaveValue('')
  await page.getByText('精简版',{exact:true}).click()
  await expect(page.getByPlaceholder(/家庭 SOCKS5 链接/)).toHaveValue(home)
  expect(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))).not.toMatch(/canary|editor-key/)
  expect(leaks).toEqual([])
})

test('新组合同源发布不发送原链接，清空家庭入口后重置结果，撤销由服务端测试覆盖', async ({page}) => {
  await page.route('**/config.js', r=>r.fulfill({contentType:'application/javascript',body:'window.__SUB_WEB_CONFIG__='+JSON.stringify({PUBLISH:true,VITE_SUBCONVERTER_DEFAULT_BACKEND:new URL(BACKEND,page.url()).href})}))
  await page.reload()
  const seen=[]
  const id='a'.repeat(43)+'.yaml'
  await page.route('**/profiles/v1/**',async r=>{
    const q=r.request()
    if(q.method()==='GET') return r.fulfill({status:200,body:''})
    if(q.headers()['x-subconverter-defaults']) return r.fulfill({status:403})
    seen.push([q.method(),JSON.stringify([q.headers(),q.postData(),q.url()]).includes('editor-key'),q.headers().authorization?.length])
    await r.fulfill(q.method()==='POST'?{status:201,body:id}:{status:204})
  })
  await sourceInput(page).fill('https://example.org/new')
  await expect(page.getByPlaceholder(/家庭 SOCKS5 链接/)).toHaveCount(1)
  await page.getByText('精简版',{exact:true}).click()
  await page.getByPlaceholder(/家庭 SOCKS5 链接/).fill('socks5://test:pw@home.example.org:1080')
  await page.getByRole('button',{name:'生成订阅链接'}).click()
  await page.locator('.el-message-box input').fill('x'.repeat(43))
  await page.locator('.el-message-box').getByRole('button',{name:'生成',exact:true}).click()
  await expect(linkInput(page,'定制订阅:')).toHaveValue(new URL('/subapi/profiles/v1/'+id,page.url()).href)
  expect(seen).toEqual([['POST',false,50]])
  await page.getByText('详尽版',{exact:true}).click()
  await expect(linkInput(page,'定制订阅:')).toHaveValue('')
})
test('普通浏览器按输入生成两版，空输入禁用',async({page})=>{
  await page.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.__SUB_WEB_CONFIG__={PUBLISH:true}'}))
  const posted=[]
  await page.route('**/profiles/v1/**',r=>{
    expect(r.request().method()).toBe('POST')
    posted.push(r.request().postDataJSON())
    return r.fulfill({status:201,body:'c'.repeat(43)+'.yaml'})
  })
  await page.reload()
  const source=sourceInput(page)
  await expect(source).toHaveValue('')
  const go=page.getByRole('button',{name:'生成订阅链接'})
  await expect(go).toBeDisabled()
  await source.fill('alpha')
  await page.getByText('详尽版',{exact:true}).click()
  await go.click()
  await expect.poll(()=>posted.length).toBe(1)
  await page.getByText('精简版',{exact:true}).click()
  const home=page.getByPlaceholder(/家庭 SOCKS5 链接/)
  await expect(home).toHaveValue('')
  await go.click()
  await expect.poll(()=>posted.length).toBe(2)
  await home.fill('socks5://demo.example:1080')
  await go.click()
  await expect.poll(()=>posted.length).toBe(3)
  await source.fill('beta')
  await go.click()
  await expect.poll(()=>posted.length).toBe(4)
  await home.fill('')
  await source.fill('Alpha')
  await go.click()
  await expect.poll(()=>posted.length).toBe(5)
  await page.getByText('仅使用家庭 SOCKS5',{exact:true}).click()
  await go.click()
  await expect.poll(()=>posted.length).toBe(6)
  expect(posted.pop()).toMatchObject({alias:'alpha',sources:[],home:'',edition:'work',homeOnly:true})
  expect(posted.pop()).toMatchObject({alias:'alpha',sources:[],home:'',edition:'work'})
  expect(posted.map(x=>[x.edition,x.sources,x.home])).toEqual([['home',[],''],['work',[],''],['work',[],'socks5://demo.example:1080'],['work',[],'socks5://demo.example:1080']])
})

test('普通窗口错误输入只提示格式，不能透露内部处理',async({page})=>{
  await sourceInput(page).fill('sample45')
  await page.getByRole('button',{name:'生成订阅链接'}).click()
  await expect(page.getByText('订阅链接格式不正确',{exact:true})).toBeVisible()
  await expect(page.locator('body')).not.toContainText(/简称|浏览器授权/)
  await expect(linkInput(page,'定制订阅:')).toHaveValue('')
})

test('三款手机客户端使用专属地址，切换家庭入口后清除旧结果',async({page})=>{
  await page.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.__SUB_WEB_CONFIG__={PUBLISH:true}'}))
  const requests=[]
  await page.route('**/subapi/profiles/v1/', r=>{
    const input = r.request().postDataJSON()
    requests.push(input)
    return r.fulfill({status:201, body:'d'.repeat(43)+(input.format==='egern'?'.yaml':'.conf')})
  })
  await page.reload()
  await sourceInput(page).fill('alpha')
  for(const [name,format] of [['QuantumultX','quanx'],['Loon','loon'],['Egern','egern']]){
    await page.locator('.el-form-item').filter({hasText:'客户端:'}).locator('.el-select').click()
    await page.getByRole('option',{name:new RegExp('^'+name)}).click()
    await expect(page.getByText('精简版',{exact:true}).locator('..').locator('input')).toBeChecked()
    await page.getByRole('button',{name:'生成订阅链接'}).click()
    await expect.poll(()=>requests.at(-1)?.format).toBe(format)
    await expect(linkInput(page,'定制订阅:')).toHaveValue(/\/subapi\/profiles\/v1\//)
    const label=page.getByText('包含家庭 SOCKS5',{exact:true})
    await label.click()
    await expect(linkInput(page,'定制订阅:')).toHaveValue('')
    await page.getByRole('button',{name:'生成订阅链接'}).click()
    await expect.poll(()=>requests.at(-1)?.includeHome).toBe(false)
    await label.click()
  }
})

test('默认基础模式，第三方 SOCKS 与家庭入口同行独立提交', async ({page})=>{
  await page.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.__SUB_WEB_CONFIG__={PUBLISH:true}'}))
  await page.reload()
  await expect(page.getByText('基础模式',{exact:true}).locator('..').locator('input')).toBeChecked()
  const home=page.getByPlaceholder(/家庭 SOCKS5 链接/)
  const button=page.getByText('仅使用家庭 SOCKS5',{exact:true})
  expect(Math.abs((await home.boundingBox()).y-(await button.boundingBox()).y)).toBeLessThan(14)
  const hint=await sourceInput(page).getAttribute('placeholder')
  expect(hint.split('\n')[1].split(' / ')).toEqual(['ss','ssr','vmess','vless','trojan','hysteria2','hy2','tuic','anytls','socks','socks5'])
  const node='socks5://third.example:1080#office'
  const family='socks5://home.example:1080'
  await sourceInput(page).fill(node)
  await home.fill(family)
  await page.getByText('详尽版',{exact:true}).click()
  await expect(home).toHaveValue(family)
  const data=[]
  await page.route('**/profiles/v1/',r=>{
    if(r.request().headers()['x-subconverter-defaults'])return r.fulfill({status:403})
    data.push(r.request().postDataJSON())
    return r.fulfill({status:201,body:'s'.repeat(43)+'.yaml'})
  })
  await page.getByRole('button',{name:'生成订阅链接'}).click()
  await page.locator('.el-message-box input').fill('a'.repeat(43))
  await page.locator('.el-message-box').getByRole('button',{name:'生成',exact:true}).click()
  await expect.poll(()=>data.length).toBe(1)
  expect(data[0]).toMatchObject({links:[node],home:family,edition:'home',homeOnly:false})
})

test('预览后原址更新，编辑密钥不进入链接', async ({page})=>{
  await page.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.__SUB_WEB_CONFIG__={PUBLISH:true}'}))
  await page.reload()
  const address = new URL('/subapi/profiles/v1/'+'t'.repeat(43)+'.yaml',page.url()).href
  const calls=[]
  await page.route('**/profiles/v1/**',r=>{
    const q=r.request()
    calls.push([q.method(),q.url(),q.headers()['if-match'],q.postDataJSON()])
    const input={sources:[SOURCE],home:'',format:'clash',edition:'work'}
    return r.fulfill({json:q.url().endsWith('/edit')?{input,revision:'first'}:{revision:'second',sources:1}})
  })
  await page.getByRole('button',{name:'编辑已有订阅'}).click()
  const dialog=page.getByRole('dialog')
  await dialog.locator('input').first().fill(address)
  await dialog.locator('input[type=file]').setInputFiles({name:'editor-key.txt',mimeType:'text/plain',buffer:Buffer.from('k'.repeat(43))})
  await expect(dialog.locator('input[type=password]')).toHaveValue('k'.repeat(43))
  await dialog.getByText('读取配置').click()
  await expect(dialog.locator('textarea')).toHaveValue(SOURCE)
  await dialog.locator('textarea').fill('https://example.org/new')
  await dialog.getByText('预览',{exact:true}).click()
  const save=dialog.getByRole('button',{name:'更新原链接'})
  await expect(save).toBeEnabled()
  await save.click()
  await expect(dialog.getByText(/已更新/)).toBeVisible()
  expect(calls.map(x=>x[0])).toEqual(['POST','POST','PUT'])
  expect(calls[2].slice(1,3)).toEqual([address,'first'])
  expect(calls[2][3].sources).toEqual(['https://example.org/new'])
  expect(JSON.stringify(calls)).not.toContain('k'.repeat(43))
})

test('双版本纵排、客户端注释、分组线和 Anywhere 独立入口',async({page})=>{
  await page.route('**/config.js',r=>r.fulfill({contentType:'application/javascript',body:'window.__SUB_WEB_CONFIG__={PUBLISH:true}'}))
  await page.reload()
  const versions=page.locator('.versions dd')
  const boxes=await versions.evaluateAll(items=>items.map(i=>i.getBoundingClientRect().toJSON()))
  expect(boxes[0].x).toBe(boxes[1].x)
  expect(boxes[0].y).toBeLessThan(boxes[1].y)
  const select=page.locator('.el-select').first()
  for(const name of ['Anywhere','QuantumultX','Loon','Egern','Everywhere · Xray']){
    await select.click()
    const options=page.locator('.client-menu .el-select-group__wrap')
    await expect(options).toHaveCount(2)
    await expect(options.last()).toHaveCSS('border-top-style','solid')
    const item=page.getByRole('option',{name:new RegExp('^'+name)})
    await expect(item).toContainText('（')
    await item.click()
    await expect(page.locator('.client-details span')).toHaveCount(3)
    const template = page.locator('.template-link a')
    if (['QuantumultX', 'Loon', 'Egern'].includes(name)) {
      await expect(template).toHaveAttribute('href', /^https:\/\/gist\.githubusercontent\.com\/HouJia\/[a-f0-9]{32}\/raw\//)
    } else await expect(template).toHaveCount(0)
    if(name==='Anywhere')await expect(page.locator('.client-details')).toContainText('.arrs')
  }
})
