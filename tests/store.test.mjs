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
test('一次授权，仅同源可用，空项单独回填，重发不改旧地址',async()=>{
 const root=mkdtempSync(tmpdir()+'/profiles-')
 const {writeFileSync}=await import('node:fs')
 const {load}=await import('js-yaml')
 const ticket='a'.repeat(64)
 const policy={'proxy-providers':{base:{}},'proxy-groups':[],rules:['MATCH,DIRECT']}
 writeFileSync(root+'/ticket-'+createHash('sha256').update(ticket).digest('hex'),JSON.stringify({expires:Date.now()+60000,aliases:['alpha','beta']}))
 writeFileSync(root+'/accounts.json',JSON.stringify({alpha:{source:'https://example.org/default',home:'socks5://home.example:1080'},beta:{source:'https://example.org/beta'},gamma:{source:'https://example.org/gamma'}}))
 writeFileSync(root+'/policy.json',JSON.stringify({entry:'home',at:0,home:policy,work:policy}))
 const server=storage(root,'0'.repeat(64))
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 try {
  const url='http://127.0.0.1:'+server.address().port+'/subw/profiles/v1/'
  const bind=()=>fetch(url,{method:'POST',redirect:'manual',headers:{'content-type':'application/x-www-form-urlencoded'},body:'ticket='+ticket})
  const r=await bind()
  assert.equal(r.status,303)
  assert.equal((await bind()).status,403)
  const headers={'content-type':'application/json','x-subweb-defaults':'1','sec-fetch-site':'same-origin'}
  const anonymous=await fetch(url,{headers})
  assert.equal(anonymous.status,200)
  assert.equal(await anonymous.text(),'')
  assert.equal((await fetch(url,{method:'POST',headers,body:'{}'})).status,403)
  headers.cookie=r.headers.get('set-cookie').split(';')[0]
  assert.equal((await fetch(url,{headers})).status,204)
  assert.equal((await fetch(url,{headers:{...headers,'sec-fetch-site':'cross-site'}})).status,403)
  const submit=(alias,edition)=>fetch(url,{method:'POST',headers,body:JSON.stringify({alias,edition,home:'',nodes:[],sources:[]})})
  assert.equal((await submit('gamma','home')).status,403)
  assert.equal((await submit('absent','home')).status,403)
  assert.equal((await submit('beta','work')).status,422)
  const beta=await submit('beta','home')
  assert.equal(beta.status,201)
  const other=load(await (await fetch(url+await beta.text())).text())
  assert.equal(Object.values(other['proxy-providers'])[0].url,'https://example.org/beta')
  const keys=new Set()
  for(const [edition,sources,home] of [['home',[],''],['work',[],''],['work',[],''],['work',['https://example.org/new'],''],['work',[],'socks5://other.example:1080'],['work',['https://example.org/new'],'socks5://other.example:1080']]){
   const res=await fetch(url,{method:'POST',headers,body:JSON.stringify({edition,sources,home,nodes:[]})})
   assert.equal(res.status,201)
   const id=await res.text()
   keys.add(id)
   const profile=load(await (await fetch(url+id)).text())
   assert.equal(profile.proxies?.[0]?.server,edition==='home'?undefined:home?'other.example':'home.example')
   assert.equal(Object.values(profile['proxy-providers'])[0].url,sources[0]||'https://example.org/default')
  }
  assert.equal(keys.size,6)
 }finally{server.close();rmSync(root,{recursive:true})}
})
