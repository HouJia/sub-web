import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {storage} from '../docker/store.mjs'
test('同域私有订阅需要授权生成和撤销，禁止枚举，原文回读',async()=>{
 const root=mkdtempSync(tmpdir()+'/profiles-')
 const authorization='Bearer sample'
 const digest=createHash('sha256').update(authorization).digest('hex')
 const server=storage(root,digest)
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 try {
  const url='http://127.0.0.1:'+server.address().port+'/subw/profiles/v1/'
  const body='proxy-groups: []\nrules: [MATCH]\n'
  const headers={authorization,'Content-Type':'application/octet-stream'}
  assert.equal((await fetch(url,{method:'POST',body})).status,403)
  assert.equal((await fetch(url,{method:'POST',headers,body:'bad'})).status,400)
  const r=await fetch(url,{method:'POST',body,headers})
  assert.equal(r.status,201)
  const file=url+await r.text()
  assert.equal(await (await fetch(file)).text(),body)
  assert.equal((await fetch(url)).status,403)
  assert.equal((await fetch(file,{method:'DELETE'})).status,403)
  assert.equal((await fetch(file,{method:'DELETE',headers})).status,204)
  assert.equal((await fetch(file)).status,404)
 } finally { server.close();rmSync(root,{recursive:true}) }
})
