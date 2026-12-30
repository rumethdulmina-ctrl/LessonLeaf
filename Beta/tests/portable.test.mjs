import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createApi,keyFor} from '../server/api.mjs'
import {personalStore,privateRules} from '../server/personal.mjs'
const projectId='demo-leaf-copy'
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8798'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9198')throw Error('Use local emulators only')
const origin='http://127.0.0.1:8798'
const uid='User'+randomUUID().slice(0,8),key=keyFor(uid)
const store=personalStore(projectId)
const now=Math.floor(Date.now()/1000)
const claims={sub:uid,user_id:uid,uid,email_verified:true,email:uid+'@example.test',firebase:{sign_in_provider:'google.com'},iat:now,exp:now+3600,auth_time:now,aud:projectId,iss:'https://securetoken.google.com/'+projectId}
const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
const token=encode({alg:'none',typ:'JWT'})+'.'+encode(claims)+'.'
const api=createApi({personalStore:store,projectId,auth:{verifyIdToken:async t=>t===token?claims:null}})
async function send(path,data,scope=key,auth=token){
 const r=await api(new Request('https://example.test/api/'+path,{method:data?'POST':'GET',headers:{authorization:'Bearer '+auth,'x-lessonleaf-library':scope,'x-lessonleaf':'1','content-type':'application/json'},body:data?JSON.stringify(data):undefined}))
 return {status:r.status,body:await r.json()}
}
const id=randomUUID(),day=Math.floor((Date.now()+19800000)/86400000)
const lesson={s:1,unit:'Mechanics',lesson:'',title:'වේගය',y:'M7lc1UVf-VE',t:588,d:9150,mark:true,at:1000,done:false,note:'Halfway • නැවත බලන්න'}
const input={format:'lessonleaf-personal-1',data:{
 recordings:[{id,revision:2,body:JSON.stringify(lesson),updated:1234}],
 study_plan:[{rev:2,goal:150,sources:'[]'}],
 course_profile:[{rev:1,stream:'Physical Science',subjects:'[0,1,2,3]'}],
 dashboard_settings:[{revision:2,settings:'{"theme":"dark"}',previous:'{"theme":"light"}'}],
 video_days:[{recording:id,day,millis:55000}],study_days:[{day,seconds:100}],
 improvements:[{id:randomUUID(),detail:'Test',created:1000,status:'pending',answer:null,answered:null}]
}}
test('Personal copy requires Google, scopes reads, rejects unsafe files, commits once and reads back in another session',async()=>{
 const rules=privateRules(uid,key)
 const res=await fetch(origin+'/emulator/v1/projects/'+projectId+':securityRules',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({rules:{files:[{name:'firestore.rules',content:rules}]}})})
 assert.equal(res.status,200)
 assert.equal((await send('transfer',input,key,'bad')).status,401)
 assert.equal((await send('transfer',input,keyFor('other'))).status,409)
 assert.equal((await send('transfer')).status,405)
 for(const invalid of [{...input,owner:'other'},{...input,data:{...input.data,chat_messages:[]}},{format:'bulk',data:input.data},{...input,data:{...input.data,recordings:[...input.data.recordings,...input.data.recordings]}}]){
  assert.equal((await send('transfer',invalid)).status,400)
 }
 assert.equal((await send('recordings')).body.items.length,0)
 const copy=await send('transfer',input)
 assert.deepEqual(copy,{status:200,body:{verified:true,count:1,reused:false}})
 const again=await send('transfer',input)
 assert.equal(again.body.reused,true)
 const data=(await send('recordings')).body
 assert.deepEqual(data.items,[{...lesson,id,rev:2}])
 assert.equal(data.watchTotals[id],55000)
 assert.equal(data.week.days[data.week.index],55)
 assert.equal(data.plan.goal,150)
 assert.equal(data.preferences.current.theme,'dark')
 assert.equal(data.preferences.previous.theme,'light')
 assert.equal((await send('requests')).body.requests[0].detail,'Test')
 assert.equal((await send('recordings',{...lesson,id,rev:2,note:'Edited elsewhere'})).status,200)
 assert.equal((await send('transfer',input)).status,409)
 assert.equal((await send('recordings')).body.items[0].note,'Edited elsewhere')
 assert.equal((await send('recordings',{...lesson,id,rev:3,lesson:'Motion'})).status,200)
 assert.equal((await send('recordings',{...lesson,id,rev:4,unit:''})).status,400)
 assert.equal((await send('recordings',{...lesson,id,rev:4,lesson:null})).status,400)
 assert.equal((await send('recordings',{...lesson,id,rev:4,lesson:undefined})).status,200)
 const latest=(await send('recordings')).body
 assert.equal(latest.items[0].lesson,'')
 const settings={...latest.preferences.current,theme:'oled',accent:'custom',custom:'#e728cb'}
 assert.equal((await send('preferences',{settings,rev:latest.preferences.rev})).status,200)
 assert.equal((await send('recordings')).body.preferences.current.theme,'oled')
})
