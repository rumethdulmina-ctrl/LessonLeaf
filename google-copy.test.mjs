// Run after building Main, from the repo root. The only network destination
// permitted by this rehearsal is the local Firestore emulator.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createApi,keyFor} from './Beta/server/api.mjs'
import {personalStore} from './Beta/server/personal.mjs'
import {communityRules} from './Beta/server/rules.mjs'
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8798')throw Error('Requires the loopback emulator')
const local='http://127.0.0.1:8798',projectId='demo-leaf-copy',uid='copy'+randomUUID()
const localFetch=globalThis.fetch
const set=await localFetch(local+'/emulator/v1/projects/'+projectId+':securityRules',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({rules:{files:[{name:'firestore.rules',content:communityRules}]}})})
assert.equal(set.status,200)
process.chdir('Main')
const {jwt,db,env,main,client}=await import('./Main/scripts/google-test.mjs')
const worker=(await import('./Main/dist/server/index.js')).default
const signed=jwt(uid),email='student@example.test'
const now=Math.floor(Date.now()/1000)
const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
const claims={sub:uid,user_id:uid,uid,email_verified:true,email,firebase:{sign_in_provider:'google.com'},iat:now,exp:now+3600,auth_time:now,aud:projectId,iss:'https://securetoken.google.com/'+projectId}
const emulatorToken=encode({alg:'none',typ:'JWT'})+'.'+encode(claims)+'.'
const api=createApi({personalStore:personalStore(projectId),projectId:'lessonleaf-beta',auth:{verifyIdToken:async t=>t===emulatorToken?claims:null}})
const scope=(await (await worker.fetch(new Request(main+'/phone?legacy=1',{headers:{'oai-authenticated-user-id':'a'}}),env)).text()).match(/name="leaf-library" content="([a-f0-9]+)"/)[1]
let writes=0,issue='',drop=false
globalThis.fetch=async (url,o)=>{
 if(url.startsWith(local+'/'))return localFetch(url,o)
 assert([client+'/api/transfer',client+'/api/session?setup=1'].includes(url))
 assert.equal(o.redirect,'error')
 assert.equal(o.headers.Authorization,'Bearer '+signed)
 if(o.method==='POST'){
  writes++
  assert.equal(o.headers['X-LessonLeaf-Library'],keyFor(uid))
  assert(!o.body.includes('other-user-data')&&!o.body.includes('google_id')&&!o.body.includes('access_token'))
 }else if(issue)return Response.json({projectId:'lessonleaf-beta',connected:true,community:true,scope:keyFor(uid),[issue]:false})
 const res=await api(new Request(url,{...o,headers:{...o.headers,Authorization:'Bearer '+emulatorToken}}))
 if(drop&&o.method==='POST'&&res.ok){drop=false;throw Error('Simulated loss after commit')}
 return res
}
const post=async (api,body,status=200,host=false)=>{
 const headers={'Content-Type':'application/json','X-LessonLeaf':'1','X-LessonLeaf-Library':scope,Origin:host?main:client}
 if(host)headers['oai-authenticated-user-id']='a'
 else headers['X-LessonLeaf-Google']=signed
 const r=await worker.fetch(new Request(main+'/api/google-'+api,{method:'POST',body:JSON.stringify(body),headers}),env)
 assert.equal(r.status,status,api+' '+body.action+' '+r.status)
 return await r.json()
}
const {code}=await post('login',{action:'pair'})
assert((await post('link',{action:'allow',code,email},200,true)).approved)
db.prepare('INSERT INTO recordings VALUES (?,?,?,?,?)').run('b',randomUUID(),1,'{"note":"other-user-data"}',1000)
for(issue of ['projectId','connected','community','scope'])await post('copy',{action:'preview'},503)
issue=''
const preview=await post('copy',{action:'preview'})
assert.equal(preview.email,email)
assert.equal(preview.count,1)
assert.deepEqual(Object.keys(preview).sort(),['count','digest','email'])
const commit={action:'copy',email,digest:preview.digest}
await post('copy',{...commit,email:'different@example.test'},409)
db.exec("UPDATE recordings SET revision=revision+1 WHERE owner='a'")
await post('copy',commit,409)
assert.equal(writes,0)
commit.digest=(await post('copy',{action:'preview'})).digest
drop=true
await post('copy',commit,503)
assert.deepEqual(await post('copy',commit),{verified:true,count:1})
db.exec("UPDATE recordings SET revision=revision+1 WHERE owner='a'")
commit.digest=(await post('copy',{action:'preview'})).digest
await post('copy',commit,409)
const rows=await (await api(new Request(client+'/api/recordings',{headers:{Authorization:'Bearer '+emulatorToken,'X-LessonLeaf-Library':keyFor(uid)}}))).json()
assert.equal(rows.items.length,1)
assert.equal(rows.items[0].t,210)
assert.equal(rows.items[0].note,'My private note')
assert.equal(db.prepare('select count(*) as n from recordings').get().n,2)
console.log('PASS original approval → scoped Google copy via Netlify function and Firestore emulator, read-back, drift rejection, lost response, collision and account isolation')
