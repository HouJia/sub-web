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
test('已知空组只移除可选引用，未知来源、改过滤器、规则目标和中继保持可用',async()=>{
 const {createHash}=await import('node:crypto')
 const hash=createHash('sha256').update(input.sources[0]).digest('hex')
 const template=structuredClone(policy)
 template['proxy-groups'].push({name:'region',filter:'west',use:['base'],'empty-fallback':'REJECT'},
  {name:'choice',proxies:['region','auto']},{name:'only',proxies:['region']})
 const b={...bundle,home:template,inventory:{[hash]:{region:'west'}}}
 const groups=(over={})=>load(render(b,{...input,...over}))['proxy-groups']
 assert.deepEqual(groups().map(g=>g.name),['auto','choice','only'])
 assert.deepEqual(groups()[1].proxies,['auto'])
 assert.deepEqual(groups()[2].proxies,['REJECT'])
 assert.equal(groups({sources:[...input.sources,'https://example.org/unknown']}).length,4)
 b.inventory[hash].region='changed'
 assert.equal(groups().length,4)
 b.inventory[hash].region='west'
 template.rules.unshift('DOMAIN,example.org,region')
 assert.equal(groups().length,4)
 template.rules.shift()
 template['proxy-groups'][2].type='relay'
 assert.equal(groups().length,4)
})
