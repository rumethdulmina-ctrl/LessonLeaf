// Development server only. No production credentials or real user accounts.
import {createServer} from 'node:http'
import {readFileSync,existsSync, readdirSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {resolve,extname} from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
if(process.env.NETLIFY||process.env.BETA_FIREBASE_ADMIN_JSON)throw Error('Keep local emulation separate from cloud credentials.')
process.env.FIRESTORE_EMULATOR_HOST='127.0.0.1:8798'
process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9198'
process.env.GCLOUD_PROJECT='demo-lessonleaf'
const {identity,db,auth,createSandbox}=await import('../tests/emulated.mjs')
const {keyFor}=await import('../server/api.mjs')
const accounts=['mira','kavi']
const api=createSandbox(accounts)
const aliases={'/app':'/index.html','/':'/index.html','/desktop':'/index.html','/phone':'/index.html','/phone/app':'/index.html','/telegram':'/telegram.html','/recordings':'/recordings.html'}
const types={'.js':'application/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.ttf':'font/ttf','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json'}
const files=new Set(readdirSync('dist',{recursive:true}).filter(f=>types[extname(f)]).map(f=>'/'+f))
const kit=resolve('../LessonLeaf-Beta.zip')
const cloud=!!process.env.CODEX_PREVIEW_HOST
let child,ready=false
async function running(){
 try{
  const resp=await fetch('http://127.0.0.1:4400/emulators',{signal:AbortSignal.timeout(1000)})
  const data=await resp.json()
  return data.auth?.port===9198&&data.firestore?.port===8798
 }catch{return false}
}
async function boot(){
 if(!await running()){
  const env={...process.env,CI:'1',FIREBASE_CLI_DISABLE_USAGE:'1'}
  if(cloud)Object.assign(env,{HOME:resolve('../emulator'),XDG_CONFIG_HOME:resolve('../emulator/config'),FIREBASE_EMULATORS_PATH:resolve('../emulator/jars')})
  child=spawn(process.execPath,[resolve('node_modules/firebase-tools/lib/bin/firebase.js'),'emulators:start','--only','auth,firestore','--project','demo-lessonleaf'],{env,stdio:'inherit'})
  for(let i=0;i<120&&!await running();i++)await delay(500)
 }
 let uid
 for(let i=0;i<20;i++){
  try{uid=(await auth.verifyIdToken(await identity('mira'))).uid;break}
  catch{await delay(500)}
 }
 if(!uid)throw Error('Local sign-in unavailable.')
 const ref=db.collection('betaState').doc(keyFor(uid))
 if(!(await ref.get()).exists){
  const topics=JSON.parse(readFileSync('dist/assets/classes.json'))
  const syllabus=JSON.parse(readFileSync('view/subjects.json'))
  const initial=db.batch()
  initial.set(ref,{seeded:true})
  for(const [name,t] of [['Atomic structure',588],['Motion',0],['Vectors',0]]){
   const topic=topics.find(t=>t[2]===name)
   if(!topic)continue
   const [s,u,j]=topic[1],unit=syllabus[s][u],[y,title]=topic[4][0]
   initial.set(ref.collection('betaLibrary').doc(randomUUID()),{s,unit:'Unit '+String(u+1).padStart(2,'0')+' · '+unit[0],lesson:j?unit[j]:name,title,y,t,d:0,at:t?Date.now():0,done:false,note:t?'Sample note · Review the example at 09:48.':'',mark:!!t,rev:1,updated:Date.now()})
  }
  await initial.commit()
 }
 ready=true
 console.log('LessonLeaf test accounts ready')
}
const server=createServer(async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','strict-origin-when-cross-origin')
 const finish=(status,text='',type='text/plain')=>{res.writeHead(status,{'Content-Type':type});res.end(text)}
 try{
  const url=new URL(req.url,'http://localhost')
  const path=url.pathname
  if(path==='/health')return finish(ready?200:503,ready?'LessonLeaf beta ready':'Starting')
  if(path.startsWith('/_test/')){
   const name=path.slice(7)
   if(!ready)return finish(503)
   if(req.method!=='POST'||!accounts.includes(name)||req.headers['x-beta-preview']!=='1')return finish(403)
   return finish(200,JSON.stringify({token:await identity(name)}),'application/json')
  }
  // The offline dashboard checks availability before returning to the emulator.
  if(path==='/api/config')return finish(ready?200:503,JSON.stringify({projectId:'demo-lessonleaf'}),'application/json')
  if(path.startsWith('/api/')){
   let body=''
   req.setEncoding('utf8')
   for await(const chunk of req){body+=chunk;if(body.length>100000)return finish(413)}
   const headers=new Headers()
   for(const k of ['authorization','content-type','x-lessonleaf-library','x-lessonleaf'])if(req.headers[k])headers.set(k,req.headers[k])
   const response=await api(new Request(url,{headers,method:req.method,body:body||undefined}))
   return finish(response.status,await response.text(),'application/json')
  }
  if(!['GET','HEAD'].includes(req.method))return finish(405)
  if(cloud&&path==='/source.zip'&&existsSync(kit)){
   res.setHeader('Content-Disposition','attachment; filename="LessonLeaf-Beta.zip"')
   return finish(200,readFileSync(kit),'application/zip')
  }
  if(path==='/auth.js')return finish(200,readFileSync('local/preview-auth.js'),types['.js'])
  const file=aliases[path]||path
  if(!files.has(file))return finish(404)
  let data=readFileSync('dist'+file)
  if(file==='/index.html'){
   data=String(data).replace('<head>','<head>'+(cloud&&existsSync(kit)?'<meta name=has-kit>':''))
    .replace('GOOGLE BETA','TEST MODE').replace(/<button disabled id="google">[\s\S]*?<\/button>/,'<button disabled>Opening preview…</button>')
  }
  return finish(200,data,types[extname(file)])
 }catch{return finish(503,'Test service starting. Please try again.')}
})
server.listen(3000,cloud?'0.0.0.0':'127.0.0.1')
boot().catch(()=>console.error('Unable to start the local Firebase emulators.'))
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{child?.kill('SIGINT');server.close();process.exit(0)})
