// Local fixtures only. Never call Firebase or read an existing user's data.
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {generateKeyPairSync,sign} from 'node:crypto'
import {Script} from 'node:vm'
import worker from '../dist/server/index.js'
export const db=new DatabaseSync(':memory:')
for(const file of readdirSync('drizzle').sort())db.exec(readFileSync('drizzle/'+file,'utf8'))
const DB={
 prepare(sql){const q=db.prepare(sql);return {bind(...a){return {read:!!q.columns().length,all:()=>({results:q.all(...a)}),run:()=>({meta:q.run(...a)})}}}},
 batch(statements){db.exec('BEGIN');try{const out=statements.map(s=>s.read?s.all():s.run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}
}
export const main='https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site'
export const client='https://lessonleaf-google-beta.netlify.app'
const project='lessonleaf-beta'
export const config={projectId:project,authDomain:project+'.firebaseapp.com',apiKey:'AIza'+'0'.repeat(35),appId:'1:1080182173237:web:123'}
export const env={DB,LESSONLEAF_REVIEW_OWNER:'a',LESSONLEAF_FOLDER_0:btoa('{}'),LESSONLEAF_FIREBASE_WEB:JSON.stringify(config)}
const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048})
const keys=[{...publicKey.export({format:'jwk'}),kid:'test',alg:'RS256',use:'sig'}]
globalThis.fetch=async u=>{
 if(u.startsWith('https://identitytoolkit.googleapis.com/v1/projects?'))return Response.json({authorizedDomains:[new URL(main).hostname]})
 assert.equal(u,'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
 return Response.json({keys})
}
const now=Math.floor(Date.now()/1000),email='student@example.test'
export function jwt(uid,patch={},headers={}){
 const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
 const claims={sub:uid,auth_time:now-60,iat:now-1,exp:now+3599,aud:project,iss:'https://securetoken.google.com/'+project,email_verified:true,email,firebase:{sign_in_provider:'google.com',identities:{'google.com':['google-'+uid]}},...patch}
 const msg=encode({alg:'RS256',kid:'test',...headers})+'.'+encode(claims)
 return msg+'.'+sign('RSA-SHA256',Buffer.from(msg),privateKey).toString('base64url')
}
const google=jwt('one'),other=jwt('two')
const run=async(path,{id,origin,token,body,scope,status=200,method}={})=>{
 const headers={'Content-Type':'application/json','X-LessonLeaf':'1'}
 if(id)headers['oai-authenticated-user-id']=id
 if(token)headers['X-LessonLeaf-Google']=token
 if(scope)headers['X-LessonLeaf-Library']=scope
 if(origin)headers.Origin=origin
 const r=await worker.fetch(new Request(main+path,{headers,method:method||(body?'POST':'GET'),body:body?JSON.stringify(body):undefined}),env)
 assert.equal(r.status,status,path+' returned '+r.status+' expected '+status)
 if(origin===client&&status!==403){
  assert.equal(r.headers.get('Access-Control-Allow-Origin'),client)
  assert(!r.headers.has('access-control-allow-credentials'))
 }
 if(status===204)return
 if(path.startsWith('/api/')&&status!==403)assert.match(r.headers.get('Cache-Control'),/no-store/)
 return r.headers.get('content-type')?.includes('application/json')?r.json():r.text()
}
const scopeOf=html=>html.match(/name="leaf-library" content="([a-f0-9]+)"/)[1]
const guest=await run('/phone?google=1')
assert(guest.includes('Continue with Google')&&!guest.includes('%%'))
for(const s of guest.matchAll(/<script>([\s\S]+?)<\/script>/g))new Script(s[1])
assert.equal((await run('/api/google-config')).direct,true)
assert(!(await run('/transfer')).includes('Continue with Google'))
const owner={id:'a',scope:scopeOf(await run('/phone',{id:'a'})),origin:main}
const b={id:'b',scope:scopeOf(await run('/phone',{id:'b'})),origin:main}
const login=(body,status=200,token=google)=>run('/api/google-login',{body,token,status,origin:client})
const manage=(body,status=200,params=owner)=>run('/api/google-link',{...params,status,body})
await run('/api/google-login',{origin:client,method:'OPTIONS',status:204})
await run('/api/google-link',{origin:client,method:'OPTIONS',status:403})
await run('/api/google-login',{origin:'https://another.example',token:google,body:{action:'check'},status:403})
await run('/api/recordings',{origin:client,id:'a',status:401})
await manage({action:'status'},403,{...owner,origin:'https://another.example'})
await manage({action:'status'},403,{...b,scope:owner.scope})
for(const bad of [{aud:'other'},{iss:main},{sub:''},{iat:now+30},{exp:now-120},{auth_time:now+60},{email_verified:false},{firebase:{sign_in_provider:'password'}},{firebase:{sign_in_provider:'google.com',tenant:'x'}}]){
 await login({action:'check'},401,jwt('one',bad))
}
for(const token of ['bad.token.here',jwt('one',{}, {kid:'other'}),jwt('one',{}, {alg:'none'}),google.slice(0,-10)+'AA'])await login({action:'check'},401,token)
await login({action:'pair'},401,jwt('one',{auth_time:now-900}))
assert.equal((await login({action:'check'})).state,'choose')
await run('/api/recordings',{token:google,id:'a',status:401})
console.log('PASS Google token verification, cross-origin and missing-library gates')
let {code}=await login({action:'pair'})
assert.equal(code.length,10)
assert.equal((await login({action:'check',code})).state,'pending')
assert.equal((await login({action:'check',code},200,other)).state,'closed')
assert.equal((await manage({action:'review',code})).email,email)
await manage({action:'deny',code,email})
assert.equal((await login({action:'check',code})).state,'closed')
await manage({action:'allow',code,email},404)
code=(await login({action:'pair'})).code
db.exec('UPDATE google_library_requests SET expires_at=0')
await manage({action:'allow',code,email},404)
const previous=(await login({action:'pair'})).code
code=(await login({action:'pair'})).code
await manage({action:'allow',code:previous,email},404)
await manage({action:'allow',code,email:'unrelated@example.test'},409)
assert.equal((await manage({action:'allow',code,email})).approved,true)
await manage({action:'allow',code,email},404,b)
assert.equal((await login({action:'check',code})).state,'linked')
assert.equal((await login({action:'check'},200,other)).state,'choose')
const secondCode=(await login({action:'pair'},200,other)).code
await manage({action:'allow',code:secondCode,email},409)
console.log('PASS explicit approval, rejection, expiry, replay prevention, same-email isolation')
const item={id:crypto.randomUUID(),s:1,unit:'Heat',lesson:'',y:'',d:500,t:105,done:false,mark:false,at:2,title:'Test class',note:'My private note',rev:0}
await run('/api/recordings',{...owner,body:item})
const linked={origin:client,token:google,scope:owner.scope}
for(const page of ['/phone','/desktop']){
 const html=await run(page,{...linked,id:'b'})
 assert.equal(scopeOf(html),owner.scope)
 assert(!html.includes(google))
}
assert((await run('/release/0.20.2.js',linked)).includes('leafStudy'))
for(const origin of [main,client]){
 const view=await run('/api/recordings',{...linked,origin})
 assert.equal(view.items[0].note,item.note)
 assert(!view.personalFolder&&view.reviewCount===undefined)
}
await run('/api/recordings',{...linked,scope:b.scope,status:409})
await run('/api/recordings',{...linked,body:{...item,rev:1,t:210}})
assert.equal((await run('/api/recordings',owner)).items[0].t,210)
for(const path of ['/api/google-link','/api/reports','/api/personal-folder','/internal/review','/transfer'])await run(path,{...linked,origin:main,status:403})
await login({action:'new'},200,other)
const otherScope=scopeOf(await run('/phone',{token:other}))
assert.notEqual(otherScope,owner.scope)
assert.equal((await run('/api/recordings',{token:other,scope:otherScope})).items.length,0)
assert.equal((await run('/api/recordings',b)).items.length,0)
await run('/api/google-copy',{...linked,body:{action:'preview'},origin:main,status:403})
await run('/api/google-copy',{...linked,body:{action:'preview'},scope:b.scope,status:409})
await run('/api/google-copy',{...owner,body:{action:'preview'},status:401})
await run('/api/google-copy',{...linked,body:{action:'invalid'},status:400})
const {grant}=await manage({action:'status'})
await manage({action:'revoke',grant:grant-1},409)
await manage({action:'revoke',grant})
await run('/api/recordings',{...linked,status:401})
assert.equal((await run('/api/recordings',owner)).items[0].t,210)
assert.equal(db.prepare('SELECT count(*) AS n FROM google_library_requests').get().n,0)
console.log('PASS shared playback position, separate new library, no admin privileges, revocation')
