import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createApi,keyFor} from '../server/api.mjs'
import {personalStore,privateRules} from '../server/personal.mjs'
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8798')throw Error('Local emulator required')
const projectId='demo-leaf-solo'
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
const owner=tokenFor(uid),other=tokenFor('AnotherUser')
const store=personalStore(projectId)
const api=createApi({personalStore:store,projectId,auth:{verifyIdToken:async token=>claims.get(token)}})
async function setRules(content){
 const r=await fetch(origin+'/emulator/v1/projects/'+projectId+':securityRules',{method:'PUT',headers:{'Content-Type':'application/json',Authorization:'Bearer owner'},body:JSON.stringify({rules:{files:[{name:'firestore.rules',content}]}})})
 assert.equal(r.status,200,await r.text())
}
function call(action,input,token=owner){
 return api(new Request('https://example.test/api/'+action,{method:input?'POST':'GET',headers:{Authorization:'Bearer '+token,'X-LessonLeaf':'1','X-LessonLeaf-Library':key,'content-type':'application/json'},body:input?JSON.stringify(input):undefined}))
}
async function run(action,input,code=200){
 const r=await call(action,input)
 const data=await r.json()
 assert.equal(r.status,code,action+' '+JSON.stringify(data).slice(0,140))
 return data
}
test('Private sign-in, restrictive rules, device sync, conflicts and watch time',async()=>{
 await setRules("rules_version = '2'; service cloud.firestore {match /databases/{database}/documents {match /{all=**} {allow read,write: if true;}}}")
 const setup=await run('session')
 assert.equal(setup.setup,true)
 assert.equal(setup.rules,privateRules(uid,key))
 await run('plan',{goal:30,sources:[],rev:0},403)
 await setRules(setup.rules)
 assert.equal((await call('session',null,tokenFor(uid,'password'))).status,401)
 assert.equal((await (await call('session',null,other)).json()).setup,true)
 assert.equal((await run('session')).setup,undefined)
 assert.equal((await run('recordings')).items.length,0)
 const id=randomUUID(),y='M7lc1UVf-VE'
 const record={s:1,title:'Study velocity',unit:'Mechanics',lesson:'Motion',t:588,d:9150,mark:true,y,at:1000,done:false,note:'Synthetic only',rev:0,id}
 assert.equal((await run('recordings',record)).rev,1)
 await run('recordings',record,409)
 const secondDevice=tokenFor(uid)
 const row=(await (await call('recordings',null,secondDevice)).json()).items[0]
 assert.deepEqual(row,{...record,rev:1})
 await run('plan',{goal:180,sources:[{kind:'telegram',id:'AP2026Theory'}],rev:0})
 assert.equal((await run('recordings')).plan.goal,180)
 const watch={op:'watch',id,y,token:randomUUID(),seq:1,active:true,elapsed:0}
 assert.equal((await run('study',watch)).counted,true)
 assert.equal((await run('study',{...watch,active:false,seq:2,elapsed:1000})).counted,true)
 assert.equal((await run('study?period=week')).rows.length,0)
 await run('study',{op:'visibility',show:true},403)
 await run('chat',undefined,404)
 for(const suffix of ['', '/betaLibrary/'+id]){
  for(const token of [null,other,tokenFor(uid,'password')]){
   const response=await fetch(base+'/soloState/'+key+suffix,{headers:token?{Authorization:'Bearer '+token}:{}})
   assert.equal(response.status,403)
  }
 }
 await run('recordings',{remove:true,rev:1,id})
 assert.equal((await run('recordings')).items.length,0)
})
