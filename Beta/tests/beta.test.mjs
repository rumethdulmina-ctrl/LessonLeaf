import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import test,{after} from 'node:test'
import {identity,db,createSandbox} from './emulated.mjs'
import {keyFor} from '../server/api.mjs'
import netlify from '../netlify/functions/library.mjs'
const suffix=randomUUID()
const names=['sam','al','rose'].map(n=>n+suffix)
const api=createSandbox(names)
const tokens=await Promise.all([...names,'guest'+suffix].map(n=>identity(n)))
const scopes=[]
const call=(i,path,body,override={})=>api(new Request('https://example.test/api/'+path,{
 method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-LessonLeaf':'1','X-LessonLeaf-Library':scopes[i]||'',
 Authorization:'Bearer '+tokens[i],...override},body:body?JSON.stringify(body):undefined}))
async function run(i,path,body,status=200){
 const result=await call(i,path,body)
 const payload=await result.json()
 assert.equal(result.status,status,path+' '+(payload.message||''))
 return payload
}
for(const i of [0,1,2])scopes.push((await run(i,'session')).scope)
const id=randomUUID()
const record={s:1,title:'Study velocity',unit:'Mechanics',lesson:'Motion',t:588,d:9150,mark:true,y:'M7lc1UVf-VE',at:1000,done:false,note:'Synthetic only',rev:0,id}
test('Firebase Google ID tokens, allowlist, scoped requests and fail-closed Netlify configuration',async()=>{
 assert.notEqual(scopes[0],scopes[1])
 await run(3,'session',null,403)
 assert.equal((await call(0,'session',null,{Authorization:'','oai-authenticated-user-id':'owner'})).status,401)
 const bad=await identity('unverified'+suffix,false)
 assert.equal((await call(0,'session',null,{Authorization:'Bearer '+bad})).status,401)
 assert.equal((await call(0,'recordings',null,{'X-LessonLeaf-Library':scopes[1]})).status,409)
 assert.equal((await netlify(new Request('https://example.test/api/config'))).status,503)
 await run(1,'personal-folder',null,404)
})
test('Firestore rules deny client access even to a signed-in user',async()=>{
 const direct=await fetch('http://127.0.0.1:8798/v1/projects/demo-lessonleaf/databases/(default)/documents/betaState/'+scopes[1],{headers:{Authorization:'Bearer '+tokens[0]}})
 assert.equal(direct.status,403)
})
test('recordings, conflicting revisions, isolation and edit',async()=>{
 await run(0,'recordings',{...record,t:99999},400)
 assert.equal((await run(0,'recordings',record)).rev,1)
 assert.equal((await run(0,'recordings')).items[0].note,record.note)
 assert.equal((await run(1,'recordings')).items.length,0)
 await run(1,'recordings',{id,remove:true,rev:1},409)
 const result=await Promise.all([call(0,'recordings',{...record,rev:1,t:600}),call(0,'recordings',{...record,rev:1,t:601})])
 assert.deepEqual(result.map(r=>r.status).sort(),[200,409])
 assert.equal((await run(0,'recordings')).items[0].rev,2)
})
test('subject selection, theme, undo, public source validation and suggestions',async()=>{
 const pref=(await run(0,'recordings')).preferences
 await run(0,'preferences',{settings:{...pref.current,theme:'dark'},rev:0})
 const undo=await run(0,'preferences',{undo:true,rev:1})
 assert.equal(undo.preferences.current.theme,'light')
 await run(0,'profile',{stream:'Commerce',ids:[10,11,12],rev:0})
 await run(0,'profile',{stream:'Commerce',ids:[10,11,12],rev:0},409)
 await run(0,'plan',{goal:600,sources:[{kind:'telegram',id:'AP2026Theory'}],rev:0})
 await run(0,'plan',{goal:20,sources:[{kind:'telegram',id:'../private'}],rev:1},400)
 await run(0,'requests',{op:'send',id,detail:'Synthetic test'})
 assert.equal((await run(1,'requests')).requests.length,0)
 assert.equal((await run(0,'requests',{op:'withdraw',id})).requests.length,0)
})
test('private default, no replay or double credit, opt in, hide, weekly totals',async()=>{
 const start={op:'watch',id,y:record.y,active:true,token:randomUUID(),seq:1,elapsed:0}
 assert.equal((await run(0,'study',start)).counted,true)
 await new Promise(r=>setTimeout(r,1100))
 const end={...start,seq:2,elapsed:60000,active:false}
 const r=await run(0,'study',end)
 assert(r.millis>=1000&&r.millis<15000)
 assert.equal((await run(0,'study',end)).counted,false)
 assert.equal((await run(1,'study')).rows.length,0)
 await run(0,'study',{op:'visibility',show:true})
 for(const period of ['today','week','month','year']){
  const data=await run(1,'study?period='+period)
  assert(data.rows.some(x=>!x.mine&&x.seconds>=1&&!x.uid&&!x.email))
 }
 await run(0,'study',{op:'visibility',show:false})
 assert.equal((await run(1,'study')).rows.length,0)
 assert.equal((await run(0,'recordings')).watchTotals[id],r.millis)
})
test('private chat, invitation consent, unrelated account, deduplication and block',async()=>{
 await run(0,'chat',{op:'join'})
 await run(1,'chat',{op:'join'})
 const {code}=await run(1,'chat')
 await run(0,'chat',{op:'invite',code})
 const room=(await run(1,'chat')).contacts[0].id
 const msg={op:'send',id:room,clientId:randomUUID(),body:'Hi'}
 await run(0,'chat',msg,403)
 await run(0,'chat',{op:'accept',id:room},403)
 await run(1,'chat',{op:'accept',id:room})
 await run(0,'chat',msg);await run(0,'chat',msg)
 await run(2,'chat?id='+room,null,403)
 const log=await run(1,'chat?id='+room)
 assert.equal(log.messages.length,1);assert.equal(log.messages[0].mine,false)
 await run(1,'chat',{op:'block',id:room})
 await run(0,'chat?id='+room,null,403)
 await run(0,'chat',msg,403)
})
test('removal is scoped to the test account',async()=>{
 await run(0,'recordings',{id,rev:2,remove:true})
 assert.equal((await run(0,'recordings')).items.length,0)
})
after(()=>db.terminate())
