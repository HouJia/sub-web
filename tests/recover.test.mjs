import test from 'node:test'
import assert from 'node:assert/strict'
import {homeSubscription,managementHeader} from '../src/utils/homeSubscription.mjs'

test('已登记输入由后端校验，未知组合请求独立密钥，链接不能充当管理密钥',async()=>{
 const saved=Object.getOwnPropertyDescriptors(globalThis)
 const source='https://example.org/sub?id=private'
 const home='socks5://test:pass@home.example.org:1080'
 const key='a'.repeat(43)
 const requests=[]
 try {
   globalThis.window={isSecureContext:true,__SUB_WEB_CONFIG__:{PUBLISH:true}}
   globalThis.location={origin:'https://example.org',protocol:'https:'}
   globalThis.fetch=async (url,options)=>{
     requests.push({url,headers:{...options.headers},body:options.body})
     const data=JSON.parse(options.body)
     if (data.home!==home && !options.headers.Authorization) return new Response('',{status:403})
     return new Response('b'.repeat(43)+'.yaml',{status:201})
   }
   await homeSubscription(source,home,'',()=>assert.fail('unexpected prompt'))
   assert.equal(requests[0].headers['X-Subconverter-Defaults'],'1')
   assert.equal(requests[0].headers.Authorization,undefined)
   await homeSubscription(source,home+'2','',()=>key)
   assert.equal(requests[2].headers.Authorization,'Bearer '+key)
   assert.ok(requests.every(x=>x.url==='/subapi/profiles/v1/' && !x.body.includes(key)))
   await assert.rejects(homeSubscription(source,home+'2','',()=>source),/管理密钥/)
 } finally {
   for(const name of ['window','location','fetch']){
     if(saved[name]) Object.defineProperty(globalThis,name,saved[name])
     else delete globalThis[name]
   }
 }
})

test('自设密码采用独立授权格式，拒绝短密码和链接',()=>{
  assert.match(managementHeader('long-sample-password'),/^Password /)
  assert.throws(()=>managementHeader('short'))
  assert.throws(()=>managementHeader('https://example.test/address'))
})
