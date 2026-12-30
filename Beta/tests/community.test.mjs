import test from 'node:test'
import {validateChatPlan,rehearseChat} from './chat-rehearsal.mjs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createApi,keyFor} from '../server/api.mjs'
import {communityRules} from '../server/rules.mjs'
import {sharedTotals} from '../server/library.mjs'
import {personalStore} from '../server/personal.mjs'
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8798')throw Error('Local emulator required')
const projectId='demo-leaf-community'
const origin='http://127.0.0.1:8798'
const base=origin+'/v1/projects/'+projectId+'/databases/(default)/documents'
const uid='Owner'+randomUUID().slice(0,8),key=keyFor(uid)
const encode=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url')
const claims=new Map()
function tokenFor(subject,provider='google.com'){
 const now=Math.floor(Date.now()/1000)
 const payload={sub:subject,user_id:subject,email_verified:true,email:subject+'@example.test',firebase:{sign_in_provider:provider,identities:{}},iat:now,exp:now+3600,auth_time:now,iss:'https://securetoken.google.com/'+projectId,aud:projectId}
 const token=encode({alg:'none',typ:'JWT'})+'.'+encode(payload)+'.'
 claims.set(token,{...payload,uid:subject})
 return token
}
const owner=tokenFor(uid),other=tokenFor('Other'+uid),third=tokenFor('Third'+uid)
const store=personalStore(projectId)
const api=createApi({personalStore:store,projectId,auth:{verifyIdToken:async token=>claims.get(token)}})
async function setRules(content){
 const r=await fetch(origin+'/emulator/v1/projects/'+projectId+':securityRules',{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer owner'},body:JSON.stringify({rules:{files:[{name:'firestore.rules',content}]}})})
 assert.equal(r.status,200,await r.text())
}
function call(action,input,token=owner){
 return api(new Request('https://example.test/api/'+action,{method:input?'POST':'GET',headers:{Authorization:'Bearer '+token,'X-LessonLeaf':'1','X-LessonLeaf-Library':keyFor(claims.get(token).uid),'content-type':'application/json'},body:input?JSON.stringify(input):undefined}))
}
async function run(action,input,code=200,token=owner){
 const r=await call(action,input,token)
 const data=await r.json()
 assert.equal(r.status,code,action+' '+JSON.stringify(data).slice(0,140))
 return data
}

async function direct(path,token=owner,body,method=body?'PATCH':'GET'){
 const headers={'Content-Type':'application/json'}
 if(token)headers.Authorization='Bearer '+token
 const response=await fetch(base+'/'+path,{method,headers,body:body?JSON.stringify(body):undefined})
 return response
}
const otherKey=keyFor(claims.get(other).uid)
const record={id:randomUUID(),s:1,unit:'Mechanics',lesson:'Velocity',title:'Velocity time graphs',y:'M7lc1UVf-VE',mark:false,t:588,at:1000,done:false,note:'Private test',d:4680,rev:0}
await setRules(communityRules)
test('Per-account access rules, verified sign-in, private notes and preferences',async()=>{
 for(const token of [owner,other,third]){
  const session=await run('session',null,200,token)
  assert.equal(session.setup,undefined)
  assert.equal(session.community,true)
 }
 const setup=await run('session?setup=1')
 assert.equal(setup.connected,true)
 assert.equal(setup.communityRules,communityRules)
 assert(setup.rules.includes(uid))
 await run('recordings',record)
 const data=await run('recordings')
 assert.equal(data.items[0].note,'Private test')
 assert.equal((await run('recordings',null,200,other)).items.length,0)
 await run('preferences',{rev:0,settings:{...data.preferences.current,typeface:'serif',custom:'#446688',accent:'custom'}})
 assert.equal((await run('recordings',null,200,tokenFor(uid))).preferences.current.custom,'#446688')
 assert.equal((await run('recordings',null,200,other)).preferences.current.typeface,'dm')
 for(const suffix of ['','/betaLibrary/'+record.id]){
  for(const token of [null,other,third,tokenFor(uid,'password')]){
   const path='soloState/'+key+suffix
   assert.equal((await direct(path,token)).status,403)
   assert.equal((await direct(path,token,{fields:{shared:{booleanValue:true}}})).status,403)
   assert.equal((await direct(path,token,null,'DELETE')).status,403)
  }
 }
 assert.equal((await direct('soloState',owner)).status,403)
})
test('Calendar totals handle the new year in the same school week',()=>{
 const localDay=s=>Math.floor(Date.parse(s+'T00:00:00Z')/86400000)
 const today=localDay('2026-01-01')
 const summary=sharedTotals({alias:'Leaf AAAAAAAA',history:{[today-4]:11000,[today-1]:7100,[today]:8010,[today+1]:5000}},today)
 assert.deepEqual(summary,{alias:'Leaf AAAAAAAA',day:today,today:8,week:15,month:8,year:8})
})
test('Only opted-in aggregate scores are visible and hiding removes them',async()=>{
 const watch={op:'watch',id:record.id,y:record.y,token:randomUUID(),seq:1,active:true,elapsed:0}
 assert.equal((await run('study',watch)).counted,true)
 await new Promise(r=>setTimeout(r,1100))
 await run('study',{...watch,active:false,elapsed:1500,seq:2})
 assert((await run('study')).me.seconds>=1)
 assert.equal((await direct('leafScores/'+key,other)).status,404)
 await run('study',{op:'visibility',show:true})
 const response=await direct('leafScores/'+key,other)
 assert.equal(response.status,200)
 assert.deepEqual(Object.keys((await response.json()).fields).sort(),['alias','day','month','today','week','year'])
 assert.equal((await direct('leafScores/'+key,null)).status,403)
 assert.equal((await direct('leafScores/'+key,other,null,'DELETE')).status,403)
 const leak={fields:{history:{stringValue:'restricted'}}}
 assert.equal((await direct('leafScores/'+key+'?updateMask.fieldPaths=history',owner,leak)).status,403)
 assert.equal((await direct('leafScores/'+key+'?updateMask.fieldPaths=today',other,{fields:{today:{integerValue:'50'}}})).status,403)
 assert.equal((await direct('soloState/'+key+'?updateMask.fieldPaths=shared',owner,{fields:{shared:{booleanValue:false}}})).status,403)
 for(const period of ['today','week','month','year']){
  const board=await run('study?period='+period,null,200,other)
  assert(board.rows.some(x=>x.seconds>0&&!x.mine))
  assert.equal(board.me.seconds,0)
 }
 await run('study',{op:'visibility',show:false})
 assert.equal((await direct('leafScores/'+key,other)).status,404)
 assert.equal((await run('study')).me.alias,null)
})
test('Two-person chat enforces consent, pagination, isolation, deduplication and blocking',async()=>{
 for(const token of [owner,other,third])await run('chat',{op:'join'},200,token)
 const myCode=(await run('chat')).code,code=(await run('chat',null,200,other)).code
 assert.equal((await direct('leafCodes',owner)).status,403)
 assert.equal((await direct('leafPeople/'+key,other)).status,403)
 await run('chat',{op:'invite',code})
 const id=(await run('chat')).contacts[0].id
 assert.equal((await run('chat',null,200,other)).contacts[0].outgoing,false)
 const forceAccept=token=>direct('leafRooms/'+id+'?updateMask.fieldPaths=status',token,{fields:{status:{stringValue:'accepted'}}})
 const post=token=>direct('leafRooms/'+id+'/messages/'+key+'.'+randomUUID(),token,{fields:{
  body:{stringValue:'Unapproved message'},sender:{stringValue:key},created:{integerValue:String(Date.now())},n:{integerValue:'1'}
 }})
 for(const t of [null,third,owner]){
  assert.equal((await direct('leafRooms',t)).status,403)
  assert.equal((await forceAccept(t)).status,403)
  assert.equal((await post(t)).status,403)
 }
 const msg={op:'send',id,clientId:randomUUID(),body:'Private synthetic message'}
 await run('chat',{op:'accept',id},403)
 await run('chat',msg,403)
 await run('chat?id='+id,null,403,third)
 assert.equal((await direct('leafRooms/'+id,third)).status,403)
 assert.equal((await direct('leafRooms/'+id+'/messages',owner)).status,403)
 await run('chat',{op:'accept',id},200,other)
 assert.equal((await post(third)).status,403)
 assert.equal((await post(owner)).status,403)
 await run('chat',msg)
 await run('chat',msg)
 await run('chat',{...msg,body:'A reply'},200,other)
 assert.deepEqual(await run('chat?id='+id+'&seen=2'),{unchanged:true})
 await run('chat?id='+id+'&seen=2',null,403,third)
 const log=await run('chat?id='+id+'&seen=1')
 assert.deepEqual(log.messages.map(x=>x.mine),[true,false])
 assert.equal((await run('chat?id='+id+'&before=2')).messages.length,1)
 const url='leafRooms/'+id+'/messages/'+key+'.'+msg.clientId
 assert.equal((await direct(url,other)).status,200)
 assert.equal((await direct(url,third)).status,403)
 assert.equal((await direct(url,null)).status,403)
 for(const t of [owner,other,third]){
  assert.equal((await direct(url+'?updateMask.fieldPaths=body',t,{fields:{body:{stringValue:'Changed'}}})).status,403)
  assert.equal((await direct(url,t,null,'DELETE')).status,403)
 }
 await run('chat',{op:'block',id},200,other)
 for(const t of [owner,other]){
  assert.equal((await forceAccept(t)).status,403)
  assert.equal((await post(t)).status,403)
 }
 assert.equal((await direct(url,owner)).status,403)
 await run('chat?id='+id,null,403)
 await run('chat',msg,403)
 await run('chat?id='+id+'&seen=2',null,403)
 await run('chat',{op:'invite',code},409)
 await run('chat',{op:'invite',code:myCode},409,other)
})

test('Declining a request closes messaging for both participants',async()=>{
 const code=(await run('chat',null,200,third)).code
 await run('chat',{op:'invite',code})
 const id=(await run('chat')).contacts[0].id
 await run('chat',{op:'decline',id},200,third)
 for(const token of [owner,third]){
  assert.equal((await run('chat',null,200,token)).contacts.length,0)
  await run('chat',{op:'accept',id},403,token)
  await run('chat',{op:'send',id,clientId:randomUUID(),body:'Not allowed'},403,token)
  assert.equal((await direct('leafRooms/'+id+'/messages',token)).status,403)
 }
})

test('A revision skips unchanged rows, preserves fresh settings and invalidates on edits or deletes',async()=>{
 const initial=await run('recordings')
 assert.equal(initial.items.length,1)
 assert.equal(typeof initial.libraryRevision,'string')
 const endpoint='recordings?since='+initial.libraryRevision
 const cached=await run(endpoint)
 assert.equal(cached.items,null)
 assert.equal(cached.unchanged,true)
 assert.equal(cached.preferences.current.typeface,'serif')
 const stranger=await run(endpoint,null,200,other)
 assert.equal(stranger.unchanged,false)
 assert.deepEqual(stranger.items,[])
 const another={...record,id:randomUUID(),title:'An additional lesson'}
 const insert=await run('recordings',another)
 assert.equal(insert.previous,initial.libraryRevision)
 assert.equal((await run(endpoint)).items.length,2)
 const change=await run('recordings',{...record,rev:1,note:'Saved from another device'})
 assert.equal(change.previous,insert.libraryRevision)
 assert.notEqual(change.libraryRevision,insert.libraryRevision)
 const update=await run('recordings?since='+insert.libraryRevision)
 assert.equal(update.items.find(item=>item.id===record.id).note,'Saved from another device')
 await run('recordings',{id:another.id,rev:1,remove:true})
 const after=await run('recordings?since='+change.libraryRevision)
 assert.equal(after.items.length,1)
 assert.notEqual(after.libraryRevision,change.libraryRevision)
 assert.equal(after.preferences.current.typeface,'serif')
 assert.equal((await run('recordings?since='+after.libraryRevision)).unchanged,true)
})

test('Synthetic chat transfer rejects incomplete accounts, unknown authors and unsafe merges',validateChatPlan)
test('Chat restore preserves consent, blocked histories, ordering, pagination and rollback safeguards',async()=>{
 await rehearseChat({projectId,run,direct,tokenFor})
})
