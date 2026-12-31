import test from 'node:test'
import assert from 'node:assert/strict'
import {seal,recover} from '../src/utils/recoverProfile.mjs'
test('只有同一组已登记输入可恢复，名称不影响结果',async()=>{
  const sub='https://example.org/sub?id=private', home='socks5://test:pass@home.example.org:1080'
  const link='https://example.org/terminal-profile/'+'a'.repeat(43)+'.yaml'
  const sealed=await seal(sub,home,link)
  assert.equal(await recover(sub,home+'#name',sealed),link)
  assert.ok(!JSON.stringify(sealed).includes('example.org'))
  await assert.rejects(recover(sub+'2',home,sealed))
  await assert.rejects(recover(sub,home.replace('pass','wrong'),sealed))
  await assert.rejects(recover(sub,home,{...sealed,data:'AA=='}))
  await assert.rejects(seal(sub,home,'http://example.org'))
})
