import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as read,readdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {randomUUID} from 'node:crypto'
import {JSDOM} from 'jsdom'
import main from './Main/dist/server/index.js'
import {transferPanel} from './Beta/ui/transfer.js'
import {createApi,keyFor} from './Beta/server/api.mjs'
import {privateRules,personalStore} from './Beta/server/personal.mjs'

test('A synthetic original account exports, previews privately, confirms, and verifies its Google library',async()=>{
 assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8798')
 const db=new DatabaseSync(':memory:')
 for(const name of readdirSync('Main/drizzle').sort())db.exec(read('Main/drizzle/'+name,'utf8'))
 const DB={prepare(sql){return {bind(...args){return {all:async()=>({results:db.prepare(sql).all(...args)})}}}},batch:stmts=>Promise.all(stmts.map(s=>s.all()))}
 const id=randomUUID()
 const item={s:1,unit:'Mechanics',lesson:'Motion',title:'වීඩියෝ',y:'M7lc1UVf-VE',t:156,d:712,mark:true,at:1100,done:false,note:'at 2:36 • නැවත බලන්න'}
 db.prepare('INSERT INTO recordings VALUES (?,?,?,?,?)').run('fixture',id,2,JSON.stringify(item),2000)
 db.prepare('INSERT INTO recordings VALUES (?,?,?,?,?)').run('another',randomUUID(),1,'{"note":"other-account"}',1000)
 const request=async(method,h)=>main.fetch(new Request('https://example.test/transfer',{method,headers:{'oai-authenticated-user-id':'fixture',...h}}),{DB})
 const page=await (await request('GET')).text()
 const scope=page.match(/'X-LessonLeaf-Library':'([a-f0-9]+)'/)[1]
 const download=await (await request('POST',{'X-LessonLeaf':'1','X-LessonLeaf-Library':scope})).text()
 assert(!download.includes('other-account'))
 const user='Student'+randomUUID().slice(0,8),key=keyFor(user),project='demo-leaf-copy'
 const rules=await fetch('http://127.0.0.1:8798/emulator/v1/projects/'+project+':securityRules',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({rules:{files:[{name:'firestore.rules',content:privateRules(user,key)}]}})})
 assert.equal(rules.status,200)
 const now=Math.floor(Date.now()/1000)
 const claims={sub:user,user_id:user,uid:user,email_verified:true,email:user+'@example.test',firebase:{sign_in_provider:'google.com'},iat:now,exp:now+3600,auth_time:now,aud:project,iss:'https://securetoken.google.com/'+project}
 const encode=o=>Buffer.from(JSON.stringify(o)).toString('base64url')
 const token=encode({alg:'none',typ:'JWT'})+'.'+encode(claims)+'.'
 const api=createApi({personalStore:personalStore(project),projectId:project,auth:{verifyIdToken:async t=>t===token?claims:null}})
 let sent=0
 const authorized=(path,options={})=>{
  sent++
  return api(new Request('https://example.test'+path,{...options,headers:{...options.headers,authorization:'Bearer '+token}}))
 }
 const dom=new JSDOM(read('Beta/dist/app.html','utf8'),{url:'https://example.test/app?transfer=1'})
 globalThis.document=dom.window.document;globalThis.window=dom.window
 const byId=id=>document.getElementById(id)
 try{
  transferPanel({authorized,account:claims.email,scope:key,logout:async()=>{}})
  assert.equal(byId('address').textContent,claims.email)
  const choose=async text=>{
   const input=byId('snapshot')
   Object.defineProperty(input,'files',{configurable:true,value:[{text:async()=>text,size:text.length}]})
   await input.onchange()
  }
  await choose('{"tables":{"recordings":[]}}')
  assert(byId('copy').disabled)
  await choose(download)
  assert(!byId('copy').disabled)
  assert(byId('facts').textContent.includes('1 with notes'))
  assert(!document.body.textContent.includes(item.note));assert.equal(sent,0)
  await byId('copy').onclick()
  assert.equal(sent,1);assert.equal(byId('welcome').textContent,'Library verified')
  const result=await authorized('/api/recordings',{headers:{'X-LessonLeaf-Library':key}})
  assert.deepEqual((await result.json()).items,[{...item,id,rev:2}])
  assert.equal(db.prepare('SELECT count(*) n from recordings').get().n,2)
 }finally{db.close();dom.window.close();delete globalThis.document;delete globalThis.window}
})
