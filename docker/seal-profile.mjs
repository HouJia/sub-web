// 只接受标准输入。输出只含随机盐、初始向量和密文。
import { readFileSync } from 'node:fs'
import { seal } from '../src/utils/recoverProfile.mjs'
try {
  const { source, home, link } = JSON.parse(readFileSync(0,'utf8'))
  console.log(JSON.stringify(await seal(source,home,link)))
} catch {
  console.error('无法生成恢复数据，请检查登记参数')
  process.exitCode = 1
}
