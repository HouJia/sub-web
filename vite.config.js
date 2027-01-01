import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'
import ElementPlus from 'unplugin-element-plus/vite'

const srcDir = fileURLToPath(new URL('./src', import.meta.url))

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)))
const revision = process.env.VITE_BUILD_SHA?.slice(0, 7)

export default defineConfig({
  define: {
    'import.meta.env.VITE_BUILD_VERSION': JSON.stringify('v' + version + (revision ? '+' + revision : ''))
  },
  plugins: [
    vue(),
    // 按需注入组件样式，避免引入 element-plus 全量 CSS
    ElementPlus()
  ],
  resolve: {
    alias: {
      '@': srcDir
    }
  },
  server: {
    host: '0.0.0.0'
  }
})
