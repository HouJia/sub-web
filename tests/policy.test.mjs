import test from 'node:test'
import assert from 'node:assert/strict'
import {load} from 'js-yaml'
import {render} from '../docker/profile.mjs'
const policy = {'proxy-providers':{base:{}},'proxy-groups':[{name:'auto',use:['base'],'empty-fallback':'REJECT'}],rules:['MATCH,auto']}
const bundle={work:policy,home:policy,at:0,entry:'home'}
const input={edition:'home',sources:['https://example.org/sub'],nodes:[],home:''}
test('两版共用分组，家庭入口只在工作版出现，节点源隔离',()=>{
 const a=load(render(bundle,input))
 const b=load(render(bundle,{...input,edition:'work',home:'socks5://test:demo@home.example.org:1000'}))
 assert.deepEqual(a['proxy-groups'],b['proxy-groups'])
 assert.equal(a.proxies,undefined)
 assert.equal(b.proxies[0].username,'test')
 assert.equal(b.rules[0],'DOMAIN,home.example.org,DIRECT')
 assert.equal(policy.rules.length,1)
 const nodes=[{name:'test',type:'socks5',server:'example.org',port:443}]
 assert.equal(Object.keys(load(render(bundle,{...input,nodes}))['proxy-providers']).length,2)
 for(const change of [{edition:'work'},{home:'socks5://example.org:1080'},{sources:['file:///etc']},{sources:[]},{nodes:[{...nodes[0],name:'auto'}]}])assert.throws(()=>render(bundle,{...input,...change}))
})
