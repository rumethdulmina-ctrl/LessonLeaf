import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync as read,readdirSync} from 'node:fs'
import worker from '../dist/server/index.js'
import {Script} from 'node:vm'
const base='https://localhost/api/recordings', raw=new DatabaseSync(':memory:')
for(const file of readdirSync('drizzle').sort())raw.exec(read('drizzle/'+file,'utf8'))
const env={LESSONLEAF_REVIEW_OWNER:'a',DB:{prepare(sql){let q=raw.prepare(sql);return {bind(...args){return {run:()=>({meta:q.run(...args)}),all:()=>({results:q.all(...args)})}}}}}}
async function call(owner,data,expected=200){
 const headers={'Content-Type':'application/json','X-LessonLeaf':'1'}
 if(owner)headers['oai-authenticated-user-id']=owner
 const r=await worker.fetch(new Request(base,{headers,method:data?'POST':'GET',body:data?JSON.stringify(data):undefined}),env)
 assert.equal(r.status,expected);return r.json()
}
const html=await (await worker.fetch(new Request('https://localhost/',{headers:{'oai-authenticated-user-id':'a'}}),env)).text()
assert(!html.includes('%%'))
{
 const folderUrl='https://localhost/api/personal-folder'
 const scope=html.match(/name="leaf-library" content="([^"]+)"/)[1]
 const config={...env,LESSONLEAF_FOLDER_0:btoa('{"fixture":true}')}
 for(const [id,library,status] of [['','',401],['b',scope,409],['a','',404],['b','',404],['a',scope,200]]){
  const response=await worker.fetch(new Request(folderUrl,{headers:{'oai-authenticated-user-id':id,'X-LessonLeaf-Library':library}}),config)
  assert.equal(response.status,status)
  assert.match(response.headers.get('Cache-Control'),/no-store/)
  assert.equal(!!(await response.json()).fixture,status===200)
 }
 const b=await (await worker.fetch(new Request('https://localhost/',{headers:{'oai-authenticated-user-id':'b'}}),env)).text()
 const headers={'oai-authenticated-user-id':'b','X-LessonLeaf-Library':b.match(/name="leaf-library" content="([^"]+)"/)[1]}
 assert.equal((await worker.fetch(new Request(folderUrl,{headers}),config)).status,404)
 assert.equal((await (await worker.fetch(new Request(base,{headers}),config)).json()).personalFolder,undefined)
}
new Script(html.split('<script>')[1].split('</script>')[0])
const x={s:3,title:'Vectors',unit:'Unit 1',lesson:'Addition',t:2340,d:4680,mark:false,y:'M7lc1UVf-VE',at:1000,done:false,note:'half',rev:0,id:crypto.randomUUID()}
await call(null,null,401)
await call(null,x,401)
await call('a',{...x,y:'bad url'},400)
await call('a',x)
const second=await call('a')
assert.deepEqual(second.items,[{...x,rev:1}])
assert.deepEqual((await call('other')).items,[])
let update={...second.items[0],note:'Start here',mark:true}
await call('other',update,409)
await call('a',update)
await call('a',second.items[0],409)
await call('a',{...x,id:crypto.randomUUID(),title:'Next lecture'})
let after=await call('a')
assert.equal(after.items.length,2)
assert.equal(after.items.find(r=>r.id===x.id).note,'Start here')
await call('a',{...x,rev:2,remove:true})
assert.equal((await call('a')).items.length,1)
console.log('PASS: bundled client parsing, identity checks, video validation, owner isolation, second session, conflict check, new recording, removal')
const getFile=(path,auth=true)=>worker.fetch(new Request('https://localhost'+path,{headers:auth?{'oai-authenticated-user-id':'test'}:{}}),env)
const downloadHtml=await (await getFile('/downloads')).text()
assert(!downloadHtml.includes('%%'))
assert.equal(await (await getFile('/downloads',false)).text(),downloadHtml)
assert(!downloadHtml.includes('leaf-library'))
new Script(downloadHtml.split('<script>')[1].split('</script>')[0])
assert(html.includes('href="/downloads"'))
for(const [,path] of downloadHtml.matchAll(/(?:src="|href="|url\()(\/[^"\s)]*)/g)){
  assert.equal((await getFile(path)).status,200,path)
}
assert(downloadHtml.includes('id="iphone"'))
assert(downloadHtml.includes('Ready to study')&&downloadHtml.includes('Sideloadly'))
assert(downloadHtml.indexOf('href="/iphone-test"')<downloadHtml.indexOf('href="/iphone-030"'))
assert(downloadHtml.indexOf('href="/iphone-032"')<downloadHtml.indexOf('href="/iphone-test"'))
assert(downloadHtml.includes('id="reportHelp"'))
assert(downloadHtml.indexOf('href="/iphone-050"')<downloadHtml.indexOf('href="/iphone-032"'))
const assetLinks=await getFile('/.well-known/assetlinks.json')
assert.match(assetLinks.headers.get('Content-Type'),/^application\/json/)
assert.deepEqual(await assetLinks.json(),JSON.parse(read('native/android/assetlinks.json')))
for(const [path,file] of [['/android-050','LessonLeaf-0.5.0-Android.apk'],['/android-060','LessonLeaf-0.6.0-Android.apk']]){
 const response=await getFile(path)
 assert.deepEqual(Buffer.from(await response.arrayBuffer()),read('downloads/'+file))
}
for(const [path,file] of [['/focus-extension','LessonLeaf-Focus-0.6.zip'],['/windows','LessonLeaf-0.5.0-Windows-Setup.exe'],['/android','LessonLeaf-0.6.0-Android.apk'],['/linux','LessonLeaf-0.5.0-Linux-all.deb'],['/linux-portable','LessonLeaf-0.5.0-Linux.tar.gz'],['/iphone','LessonLeaf-0.8.1-iPhone.ipa'],['/iphone-081','LessonLeaf-0.8.1-iPhone.ipa'],['/iphone-080','LessonLeaf-0.8.0-iPhone.ipa'],['/iphone-070','LessonLeaf-0.7.0-iPhone.ipa'],['/iphone-060','LessonLeaf-0.6.0-iPhone.ipa'],['/mac-040','LessonLeaf-0.4.0-Mac.zip'],['/iphone-051','LessonLeaf-0.5.1-iPhone.ipa'],['/iphone-050','LessonLeaf-0.5.0-iPhone.ipa'],['/iphone-032','LessonLeaf-0.3.2-iPhone.ipa'],['/mac','LessonLeaf-0.3-Mac.zip'],['/iphone-test','LessonLeaf-0.3.1-iPhone-LaunchCheck.ipa'],['/iphone-030','LessonLeaf-0.3-iPhone.ipa'],['/xcode','LessonLeaf-0.3-Xcode.zip']]){
 assert(downloadHtml.includes('href="'+(path==='/iphone'?'/iphone-081':path)+'" download="'+file+'"'))
 const res=await getFile(path)
 assert.equal(res.status,200)
 assert.equal(res.headers.get('Content-Disposition'),'attachment; filename="'+file+'"')
 assert.deepEqual(Buffer.from(await res.arrayBuffer()),read('downloads/'+file))
 assert.deepEqual(Buffer.from(await (await getFile(path,false)).arrayBuffer()),read('downloads/'+file))
}
console.log('PASS: page assets, public download routes and attachment bytes')

async function api(path,owner,body,status=200,extras={}){
 const headers={'Content-Type':'application/json','X-LessonLeaf':'1',...extras}
 if(owner)headers['oai-authenticated-user-id']=owner
 const res=await worker.fetch(new Request('https://localhost'+path,{method:body?'POST':'GET',headers,body:body&&JSON.stringify(body)}),env)
 assert.equal(res.status,status,path)
 return res.json()
}
const prefs='/api/preferences',tickets='/api/requests',service='/internal/review'
const original=(await call('a')).preferences.current
const setting={settings:{...original,accent:'purple',first:3},rev:0}
await api(prefs,null,setting,401)
await api(prefs,'a',{settings:{...original,x:'unexpected'},rev:0},400)
await api(prefs,'a',{settings:{...original,first:6},rev:0},400)
await api(prefs,'a',setting)
await api(prefs,'a',setting,409)
assert.equal((await call('a')).preferences.current.first,3)
assert.deepEqual((await call('other')).preferences.current,original)
assert.deepEqual((await api(prefs,'a',{undo:true,rev:1})).preferences.current,original)
await api(prefs,'a',{undo:true,rev:2},400)
await api(prefs,'a',setting,403,{'X-LessonLeaf':'0'})
const specimen={op:'send',id:crypto.randomUUID(),detail:'Suggest a new colour.'}
await api(tickets,null,specimen,401)
await api(tickets,'a',{...specimen,detail:' '},400)
await api(tickets,'a',specimen)
await api(tickets,'a',specimen)
assert.equal((await api(tickets,'a')).requests.length,1)
assert.deepEqual((await api(tickets,'other')).requests,[])
await api(tickets,'other',specimen,429)
assert.equal((await call('a')).canReview,true)
assert.equal((await call('other')).canReview,true)
for(const op of ['pending','read','probe','reply']){
 await api(service,'a',{op},403)
 await api(service,null,{op},403)
}
const oneUseKey=id=>raw.prepare('SELECT review_key FROM improvements WHERE id=?').get(id)?.review_key
{
 const shot={...specimen,id:crypto.randomUUID(),screenshot:'data:image/jpeg;base64,/9j/4AAQ/9k='}
 const scope={'X-LessonLeaf-Library':html.match(/name="leaf-library" content="([^"]+)"/)[1]}
 await api(tickets,'a',shot,403)
 await api(tickets,'a',{...shot,screenshot:shot.screenshot+'x'},400,scope)
 const receipt=await api(tickets,'a',shot,200,scope)
 assert(!JSON.stringify(receipt).includes('base64'))
 assert.equal(receipt.requests.find(r=>r.id===shot.id).attached,1)
 const payload={op:'screenshot',id:shot.id,replyKey:oneUseKey(shot.id)}
 await api(service,null,{...payload,replyKey:'0'.repeat(64)},403)
 await api(service,'a',payload,403)
 const file=await worker.fetch(new Request('https://localhost/internal/review',{method:'POST',headers:{'Content-Type':'application/json','X-LessonLeaf':'1'},body:JSON.stringify(payload)}),env)
 assert.equal(file.headers.get('content-type'),'image/jpeg')
 assert.equal(Buffer.from(await file.arrayBuffer()).toString('base64'),shot.screenshot.slice(23))
 await api(tickets,'a',{op:'withdraw',id:shot.id})
 await api(service,null,payload,403)
 assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM review_images').get().n,0)
}
{
 const mine={'X-LessonLeaf-Library':html.match(/name="leaf-library" content="([^"]+)"/)[1]}
 const other=await(await worker.fetch(new Request('https://localhost/',{headers:{'oai-authenticated-user-id':'other'}}),env)).text()
 const theirs={'X-LessonLeaf-Library':other.match(/name="leaf-library" content="([^"]+)"/)[1]}
 const issue={op:'send',id:crypto.randomUUID(),detail:'A strip on the left side',version:'0.17.0',screenshot:'data:image/jpeg;base64,/9j/4AAQ/9k='}
 const receipt=await api(tickets,'other',issue,200,theirs)
 assert.equal(receipt.requests[0].check.area,'Display')
 assert.equal(receipt.requests[0].check.build,'0.17.0')
 const url='/api/reports',attachment={op:'attachment',id:issue.id}
 await api(url,null,null,401)
 await api(url,'a',null,403)
 await api(url,'other',null,403,theirs)
 await api(url,'other',attachment,403,theirs)
 await api(url,'other',attachment,409,mine)
 const reports=await api(url,'a',null,200,mine)
 assert(!JSON.stringify(reports).includes('review_key')&&!JSON.stringify(reports).includes('base64'))
 assert(reports.reports.some(r=>r.id===issue.id&&r.attached))
 assert((await call('a')).reviewCount>=2)
 assert.equal((await call('other')).reviewCount,undefined)
 assert.equal((await api(url,'a',attachment,200,mine)).image,issue.screenshot)
 const respond={op:'respond',id:issue.id,answer:'Fixed the banner.'}
 await api(url,'other',respond,403,theirs)
 await api(url,'a',respond,200,mine)
 await api(url,'a',respond,409,mine)
 await api(url,'a',attachment,404,mine)
 assert.equal((await api(tickets,'other')).requests[0].answer,respond.answer)
 raw.prepare('DELETE FROM improvements WHERE id=?').run(issue.id)
 console.log('PASS immediate report check, owner gate, reply isolation and attachment disposal')
}
const probeId='00000000-0000-4000-8000-000000000005'
const probe={id:probeId,op:'reply',replyKey:oneUseKey(probeId),status:'reviewed',answer:'Verified'}
await api(service,null,probe)
await api(service,null,{...probe,op:'cleanup'})
const answer={op:'reply',id:specimen.id,status:'reviewed',answer:'Try purple accent.',replyKey:oneUseKey(specimen.id)}
assert.match(answer.replyKey,/^[0-9a-f]{64}$/)
assert(!JSON.stringify(await api(tickets,'a')).includes(answer.replyKey))
await api(service,null,{...answer,replyKey:'0'.repeat(64)},403)
await api(service,null,answer,403,{Origin:'https://other.example'})
await api(service,null,answer,403,{'X-LessonLeaf':'0'})
await api(service,null,answer)
await api(service,null,answer,403)
assert.equal(oneUseKey(specimen.id),null)
assert.equal((await api(tickets,'a')).requests[0].answer,answer.answer)
const newId=crypto.randomUUID()
await api(tickets,'a',{...specimen,id:newId})
await api(tickets,'other',{op:'withdraw',id:newId},409)
const withdrawnKey=oneUseKey(newId)
await api(tickets,'a',{op:'withdraw',id:newId})
await api(service,null,{...answer,id:newId,replyKey:withdrawnKey},403)
assert.equal(raw.prepare('SELECT count(*) AS n FROM improvements').get().n,1)
const another={...specimen,id:crypto.randomUUID(),detail:'New idea from another account'}
await api(tickets,'other',another)
const otherKey=oneUseKey(another.id)
await api(service,null,{...answer,replyKey:otherKey},403)
await api(service,null,{...answer,id:another.id,replyKey:otherKey})
assert.equal((await api(tickets,'other')).requests[0].answer,answer.answer)
assert.equal((await api(tickets,'a')).requests.length,1)
assert.equal(oneUseKey(another.id),null)
console.log('PASS: settings sync, validation, conflicts, undo, queue isolation, withdrawal, private reader, writer and readback')

// Simulate the complete download-page script without network or filesystem access.
const controls={},local=id=>controls[id]??={value:'',textContent:'',open:false,files:[]}
let copied=''
const reportEnv={document:{getElementById:local},location:{hash:'#reportHelp'},
 window:{addEventListener(){}},navigator:{userAgent:'test',clipboard:{writeText(t){copied=t}}}}
new Script(downloadHtml.split('<script>')[1].split('</script>')[0]).runInNewContext(reportEnv)
assert(local('reportHelp').open)
const fixture={procName:'LessonLeaf',incident:'do-not-copy',exception:{type:'EXC_BAD_ACCESS',signal:'SIGSEGV'},
termination:{namespace:'SIGNAL',code:11,indicator:'private message'},threads:[{triggered:true,frames:[{imageIndex:0,imageOffset:0x5048}]}],
usedImages:[{name:'LessonLeaf',uuid:'4C4C4417-5555-3144-A12D-849201985403',path:'private path'}]}
const analyze=async text=>{
 const input=local('reportInput')
 input.files=[{size:text.length,text:async()=>text}]
 await input.onchange()
 return local('summary').textContent
}
const report=await analyze('{"app_name":"LessonLeaf","app_version":"0.3.1"}\n'+JSON.stringify(fixture))
assert.equal(report,'LessonLeaf · 0.3.1 · EXC_BAD_ACCESS · SIGSEGV · SIGNAL · code 11 · App frame Ready screen + 4')
await local('copySummary').onclick()
assert.equal(copied,report)
const current={...fixture,usedImages:[{name:'LessonLeaf',uuid:'4c4c44ec55553144a13fcc0bf5848f13'}],lastExceptionBacktrace:[{imageIndex:0,imageOffset:0x40e4}]}
assert.match(await analyze(JSON.stringify(current)),/0\.3\.2.*Window setup \+ 16/)
for(const [ns,advice] of [['DYLD',/loader/],['CODESIGNING',/signing/],['WATCHDOG',/timeout/]]){
 const value=await analyze(JSON.stringify({...fixture,termination:{namespace:ns,code:2},usedImages:[]}))
 assert.match(value,new RegExp(ns))
 assert(!value.includes('App frame'))
 assert.match(local('advice').textContent,advice)
}
assert.equal(await analyze(JSON.stringify({...fixture,procName:'OtherApp'})),'')
assert.equal(await analyze('<html>unrelated</html>'),'')
assert(local('copySummary').hidden)
console.log('PASS: on-device report handling, matched native frames, private field filtering, invalid file handling')

const deviceWorker=await getFile('/lessonleaf-sw.js',false)
assert.match(deviceWorker.headers.get('Content-Type'),/javascript/)
assert.equal(deviceWorker.headers.get('Service-Worker-Allowed'),'/')
new Script(await deviceWorker.text())
const localPage=await (await getFile('/library-offline.html',false)).text()
assert(localPage.includes('data-leaf-reader=')&&!localPage.includes('name="leaf-library"'))
new Script(localPage.split('<script>')[1].split('</script>')[0])
await api('/api/connected',null,null,401)
assert.equal((await api('/api/connected','a')).scope,html.match(/name="leaf-library" content="([^"]+)"/)[1])
const phoneUI=await (await getFile('/phone')).text()
const lightShell=await (await getFile('/phone/app')).text()
for(const template of [phoneUI,lightShell,html]){
 assert(!template.includes('id="launchRetry"')&&template.includes('id="launch"')&&template.includes('prefers-reduced-motion'))
 assert(template.includes('/assets/study.ttf')&&template.includes('/assets/landscape.webp'))
 assert(!template.includes('data:font/ttf;base64,'))
}
for(const path of ['/assets/study.ttf','/assets/landscape.webp']){
 const res=await getFile(path)
 assert.equal(res.status,200)
 assert.match(res.headers.get('cache-control'),/max-age=[1-9]/)
}
for(const control of ['id=filmSeek','id=miniToggle','id=turnMovie','id="filmUpright"','id=filmMini','id=filmMark']){
 assert(phoneUI.includes(control)&&lightShell.includes(control))
 assert(!html.includes(control))
}
for(const page of [phoneUI,lightShell]){
 assert(!page.includes('data-layout=turned')&&!page.includes('&fs=0'))
 assert(page.includes('&controls=1&fs=1')&&page.includes('Portrait Orientation Lock'))
}
new Script(phoneUI.split('<script>')[1].split('</script>')[0])
assert(!phoneUI.includes('%%')&&phoneUI.includes('phoneBoot()')&&phoneUI.includes('Continue watching'))
assert(lightShell.includes('id="leafPhone05"')&&lightShell.includes('phoneBoot()')&&lightShell.includes('window.leafMounted=true'))
assert.match(await analyze(JSON.stringify({...fixture,usedImages:[{name:'LessonLeaf',uuid:'4c4c4473-5555-3144-a184-760bbfbe2161'}]})),/0\.5\.0.*Phone layout/)
console.log('PASS: iPhone 0.5.0, public download, full preview, native shell and crash mapping')

for(const link of ['/','/?demo=1','/phone','/phone/app','/desktop','/phone?topic=0-2-4','/desktop?topic=3-10-5']){
 const guest=await getFile(link,false)
 const body=await guest.text()
 assert(body.includes('Continue with ChatGPT')&&body.includes('return_to='+encodeURIComponent(link)))
 assert(!body.includes('%%')&&!body.includes('leaf-library')&&!body.includes('phoneBoot()')&&!body.includes('Add recording'))
 assert.equal(guest.headers.get('cache-control'),'private, no-store')
}
const tag=html.match(/name="leaf-library" content="([a-f0-9]+)"/)[1]
await api('/api/recordings','other',null,409,{'X-LessonLeaf-Library':tag})
await api('/api/recordings','other',{...x,rev:0},409,{'X-LessonLeaf-Library':tag})
await api('/api/recordings','a',null,200,{'X-LessonLeaf-Library':tag})
assert.equal((await call('other')).items.length,0)
const existing=(await call('a')).items[0]
await call('other',{...existing,owner:'a',remove:true},409)
await call('other',{...existing,owner:'a',note:'Separate account',rev:0})
assert.equal((await call('other')).items[0].note,'Separate account')
assert.notEqual((await call('a')).items[0].note,'Separate account')
await call('other',{...existing,remove:true,rev:1})
assert.equal((await call('a')).items.length,1)
console.log('PASS: signed-out gates, cross-account session check, same recording ID safely isolated')

// Saving to a unit is the default. A lesson name can still be added or cleared.
const unitItem={...x,id:crypto.randomUUID(),s:1,unit:'තාපය',lesson:'',note:'unit note'}
await call('unit-user',{...unitItem,unit:'  '},400)
await call('unit-user',{...unitItem,lesson:42},400)
await call('unit-user',{...unitItem,lesson:'a'.repeat(181)},400)
await call('unit-user',unitItem)
assert.equal((await call('unit-user')).items[0].lesson,'')
await call('unit-user',{...unitItem,rev:1,lesson:'තාපමිතිය'})
assert.equal((await call('unit-user')).items[0].lesson,'තාපමිතිය')
await call('unit-user',{...unitItem,rev:2,lesson:undefined})
const unitRead=(await call('unit-user')).items[0]
assert.equal(unitRead.lesson,'')
assert.equal(unitRead.unit,'තාපය')
assert.equal(unitRead.note,unitItem.note)
const oled={...original,theme:'oled',accent:'custom',custom:'#da66e1',typeface:'system',motion:'reduce'}
await api(prefs,'unit-user',{settings:{...oled,custom:'bad'},rev:0},400)
await api(prefs,'unit-user',{settings:oled,rev:0})
assert.deepEqual((await call('unit-user')).preferences.current,oled)
await api(prefs,'unit-user',{undo:true,rev:1})
assert.deepEqual((await call('unit-user')).preferences.current,original)
for(const user of [true,false]){
 const phoneHTML=await (await getFile('/phone',user)).text()
 assert(phoneHTML.includes('/phone.webmanifest')&&phoneHTML.includes('apple-touch-icon'))
}
assert.equal((await (await getFile('/phone.webmanifest',false)).json()).start_url,'/phone')
assert(html.includes('Made by Rumeth Dulmina'))
console.log('PASS optional lesson, unit notes, synced OLED appearance, undo and phone home screen')
